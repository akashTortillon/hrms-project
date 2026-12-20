import CompanyDocument from "../models/companyDocModel.js";
import EmployeeDocument from "../models/employeeDocumentModel.js";
import Employee from "../models/employeeModel.js";
import Master from "../models/masterModel.js";
import mongoose from "mongoose";
import { escapeRegex } from "../utils/stringUtils.js";
import { deleteStoredFile, getSignedFileUrl, storeUploadedFile } from "../utils/storage.js";
import { computeExpiryStatus } from "../utils/expiryStatus.js";

// Company documents carry no company field, only `location` (a branch name). A doc's
// company is derived from its branch: BRANCH masters point at their COMPANY via
// parentId. Returns a Mongo condition on `location` for the given COMPANY master id,
// or null when no filter is requested. An invalid or unknown id (or a company with no
// branches) yields a condition that matches nothing. Docs whose location is not a
// branch name (e.g. "Main Office") therefore only appear under "All Companies".
// `branch` (a BRANCH master id) narrows further to that one branch; it must belong to the
// selected company when one is given, else nothing matches.
const companyLocationCondition = async (company, branch) => {
    const noCompany = !company || company === "All Companies";
    if (branch && branch !== "All Branches") {
        if (!mongoose.Types.ObjectId.isValid(branch)) return { $in: [] };
        const b = await Master.findOne({ _id: branch, type: "BRANCH" }, { name: 1, parentId: 1 }).lean();
        if (!b || !(b.name || "").trim()) return { $in: [] };
        if (!noCompany && String(b.parentId || "") !== String(company)) return { $in: [] };
        return { $in: [new RegExp(`^\\s*${escapeRegex(b.name.trim())}\\s*$`, "i")] };
    }
    if (noCompany) return null;
    if (!mongoose.Types.ObjectId.isValid(company)) return { $in: [] };
    const branches = await Master.find({ type: "BRANCH", parentId: company }, { name: 1 }).lean();
    const names = branches.map(b => (b.name || "").trim()).filter(Boolean);
    if (names.length === 0) return { $in: [] };
    return { $in: names.map(n => new RegExp(`^\\s*${escapeRegex(n)}\\s*$`, "i")) };
};

// Only the current version of each document; older versions are history.
const ACTIVE_ONLY = { isActive: { $ne: false } };

const groupIdOf = (doc) => String(doc.versionGroup || doc._id);

const signDocVersion = async (doc) => ({
    ...doc,
    status: computeExpiryStatus(doc.expiryDate),
    fileUrl: await getSignedFileUrl(doc)
});

// Attaches `previousVersions` (newest first, signed) to each current document.
const attachCompanyDocVersions = async (docs) => {
    const groupIds = [...new Set(docs.map(groupIdOf))];
    if (groupIds.length === 0) return docs;
    const old = await CompanyDocument.find({ versionGroup: { $in: groupIds }, isActive: false })
        .sort({ supersededAt: -1, createdAt: -1 })
        .populate("uploadedBy", "name")
        .lean();
    const signedOld = await Promise.all(old.map(signDocVersion));
    const byGroup = {};
    signedOld.forEach((v) => { (byGroup[String(v.versionGroup)] ||= []).push(v); });
    return docs.map((d) => ({ ...d, previousVersions: byGroup[groupIdOf(d)] || [] }));
};

// Same document identity = same type, branch/location and name (case and spacing ignored).
const sameText = (value) => new RegExp(`^\\s*${escapeRegex(String(value || "").trim())}\\s*$`, "i");
const findCurrentVersion = async ({ replaces, name, type, location }) => {
    if (replaces && mongoose.Types.ObjectId.isValid(replaces)) {
        const doc = await CompanyDocument.findOne({ _id: replaces, ...ACTIVE_ONLY });
        if (doc) return doc;
    }
    if (!name || !type) return null;
    const locationCond = String(location || "").trim()
        ? sameText(location)
        : { $in: [null, ""] };
    return CompanyDocument.findOne({ ...ACTIVE_ONLY, type, name: sameText(name), location: locationCond })
        .sort({ createdAt: -1 });
};

// GET all docs with Filters & Search
export const getDocs = async (req, res) => {
    try {
        const { search, type, status, company, branch } = req.query;

        let query = { ...ACTIVE_ONLY };

        // Search by Name (Case Insensitive)
        if (search) {
            query.name = { $regex: escapeRegex(search), $options: "i" };
        }

        // Filter by Company (derived from the doc's branch location)
        const locationCond = await companyLocationCondition(company, branch);
        if (locationCond) query.location = locationCond;

        // Filter by Type
        if (type && type !== "All Types") {
            query.type = type;
        }

        // Status is recomputed from expiryDate below (the stored field goes stale as
        // time passes), so filter on it after fetching rather than in the DB query.
        const docs = await CompanyDocument.find(query).sort({ expiryDate: 1 }).populate("uploadedBy", "name").lean();
        let signedDocs = await attachCompanyDocVersions(await Promise.all(docs.map(signDocVersion)));

        if (status && status !== "All Status") {
            signedDocs = signedDocs.filter(d => d.status === status);
        }

        res.json(signedDocs);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// UPLOAD new doc
export const uploadDoc = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: "No file uploaded" });
        }

        const { name, type, location, issueDate, expiryDate, replaces } = req.body;
        const uploaderId = req.user.id || req.user._id;
        const uploaderRole = req.user.role || "Admin"; // Fallback to Admin if undefined

        // Calculate Status
        let status = "Valid";

        if (expiryDate) {
            const today = new Date();
            const expiry = new Date(expiryDate);
            const diffTime = expiry - today;
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

            if (diffDays < 0) status = "Expired";
            else if (diffDays <= 10) status = "Critical";
            else if (diffDays <= 30) status = "Expiring Soon";
        }

        const storedFile = await storeUploadedFile({
            file: req.file,
            folder: "company-documents",
            preferS3: true
        });

        // Re-uploading an existing document (same name/type/branch, or via "Upload new
        // version") becomes its next version; the old one moves to history.
        const previous = await findCurrentVersion({ replaces, name, type, location });
        const newId = new mongoose.Types.ObjectId();

        const newDoc = new CompanyDocument({
            _id: newId,
            versionGroup: previous ? (previous.versionGroup || previous._id) : newId,
            name,
            type,
            location,
            issueDate,
            expiryDate: expiryDate || null,
            status, // Save calculated status
            uploadedBy: uploaderId,
            uploaderRole: uploaderRole,
            filePath: storedFile.filePath,
            fileUrl: storedFile.fileUrl,
            storage: storedFile.storage,
        });

        const savedDoc = await newDoc.save();

        if (previous) {
            previous.isActive = false;
            previous.supersededAt = new Date();
            previous.supersededBy = savedDoc._id;
            if (!previous.versionGroup) previous.versionGroup = previous._id;
            await previous.save();
        }

        res.status(201).json({ ...savedDoc.toObject(), replacedId: previous ? previous._id : null });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// DELETE doc
export const deleteDoc = async (req, res) => {
    try {
        const doc = await CompanyDocument.findById(req.params.id);
        if (!doc) return res.status(404).json({ message: "Document not found" });

        deleteStoredFile(doc.filePath, doc.storage);
        await CompanyDocument.findByIdAndDelete(req.params.id);

        // Deleting the current version brings back the latest older one, so a wrong
        // renewal upload can be undone without losing the document.
        let restored = null;
        if (doc.isActive !== false) {
            restored = await CompanyDocument.findOne({ versionGroup: doc.versionGroup || doc._id, isActive: false })
                .sort({ supersededAt: -1, createdAt: -1 });
            if (restored) {
                restored.isActive = true;
                restored.supersededAt = undefined;
                restored.supersededBy = undefined;
                await restored.save();
            }
        }

        res.json({ message: "Document deleted", restoredId: restored ? restored._id : null });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};
// GET Doc Stats
// Default scope unifies three expiry sources so the Dashboard card reflects the whole
// org: Company documents, per-employee uploaded documents (passport/visa/EID scans via
// EmployeeDocument), and the expiry fields stored directly on Employee
// (passportExpiry/emiratesIdExpiry/visaExpiry) for employees who never uploaded a scan.
// Pass ?scope=company (used by the Document Library page) to count Company documents only;
// with scope=company, ?company=<COMPANY master id> narrows the count the same way getDocs does.
// Status is recomputed from expiryDate at request time, not read from the stored
// `status` field, which is only set once at upload time and goes stale.
export const getDocStats = async (req, res) => {
    try {
        const counts = { total: 0, valid: 0, expiring: 0, expired: 0, critical: 0 };
        const bump = (expiryDate) => {
            counts.total++;
            const status = computeExpiryStatus(expiryDate);
            if (status === "Valid") counts.valid++;
            else if (status === "Expiring Soon") counts.expiring++;
            else if (status === "Expired") counts.expired++;
            else if (status === "Critical") counts.critical++;
        };

        const isCompanyScope = req.query.scope === "company";
        const companyDocQuery = { ...ACTIVE_ONLY };
        if (isCompanyScope) {
            const locationCond = await companyLocationCondition(req.query.company, req.query.branch);
            if (locationCond) companyDocQuery.location = locationCond;
        }
        const companyDocs = await CompanyDocument.find(companyDocQuery, { expiryDate: 1 });
        companyDocs.forEach(d => bump(d.expiryDate));

        if (!isCompanyScope) {
            const employeeDocs = await EmployeeDocument.find({ isActive: { $ne: false } }, { expiryDate: 1 });
            employeeDocs.forEach(d => bump(d.expiryDate));

            const employees = await Employee.find(
                { $or: [{ passportExpiry: { $ne: null } }, { emiratesIdExpiry: { $ne: null } }, { visaExpiry: { $ne: null } }] },
                { passportExpiry: 1, emiratesIdExpiry: 1, visaExpiry: 1 }
            );
            employees.forEach(e => {
                if (e.passportExpiry) bump(e.passportExpiry);
                if (e.emiratesIdExpiry) bump(e.emiratesIdExpiry);
                if (e.visaExpiry) bump(e.visaExpiry);
            });
        }

        res.json(counts);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};
