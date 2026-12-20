/**
 * Links company documents that were renewed BEFORE version history existed.
 *
 * Before versioning, renewing a document (e.g. an expired Trade License) meant uploading
 * it again as a separate row, so the expired and the new copy both show as live rows.
 * This groups live company documents by type + name + location (case and spacing ignored)
 * and, in every group with more than one row, keeps the copy with the latest expiry date
 * as the current version. The others become its earlier versions (Version 1, 2, ...),
 * exactly as an in-app "Upload new version" would have left them:
 *   isActive:false, shared versionGroup, supersededAt = next version's upload, supersededBy.
 *
 * Nothing is deleted and no file is touched. Rows without an expiry date sort as oldest.
 *
 * SAFE BY DEFAULT: runs in DRY RUN - prints every group it would link, writes nothing.
 * Pass --live to write.
 *
 * Usage:
 *   node src/scripts/linkCompanyDocVersions.js                     # dry run
 *   node src/scripts/linkCompanyDocVersions.js --live              # write
 *   node src/scripts/linkCompanyDocVersions.js --uri=mongodb://...  # override .env DB_URL
 */
import mongoose from "mongoose";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const norm = (v) => String(v || "").trim().replace(/\s+/g, " ").toLowerCase();
const time = (v) => (v ? new Date(v).getTime() : Number.NEGATIVE_INFINITY);
const uploadedTime = (d) => time(d.uploadedAt || d.createdAt);

// Oldest -> newest: by expiry date, then by upload date.
const byVersionOrder = (a, b) =>
  (time(a.expiryDate) - time(b.expiryDate)) || (uploadedTime(a) - uploadedTime(b));

/**
 * Pure planning step (no DB): given live company docs, returns one entry per group
 * that needs linking: { key, versionGroup, ordered: [oldest..current], updates: [...] }.
 */
export const planVersionLinks = (docs) => {
  const groups = new Map();
  for (const d of docs) {
    const key = [norm(d.type), norm(d.name), norm(d.location)].join(" | ");
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(d);
  }

  const plans = [];
  for (const [key, rows] of groups) {
    if (rows.length < 2) continue;
    const ordered = [...rows].sort(byVersionOrder);
    // Keep an existing group id if any row already has one, else the oldest row's id.
    const versionGroup = (ordered.find((r) => r.versionGroup) || ordered[0]).versionGroup || ordered[0]._id;
    const updates = ordered.map((row, i) => {
      const next = ordered[i + 1];
      return next
        ? { _id: row._id, set: { isActive: false, versionGroup, supersededAt: new Date(next.uploadedAt || next.createdAt || Date.now()), supersededBy: next._id } }
        : { _id: row._id, set: { isActive: true, versionGroup }, unset: { supersededAt: "", supersededBy: "" } };
    });
    plans.push({ key, versionGroup, ordered, updates });
  }
  return plans;
};

const fmt = (v) => (v ? new Date(v).toISOString().slice(0, 10) : "no expiry");

const main = async () => {
  dotenv.config({ path: path.resolve(__dirname, "../../.env") });
  const args = process.argv.slice(2);
  const LIVE = args.includes("--live");
  const uriArg = args.find((a) => a.startsWith("--uri="));
  const DB_URI = (uriArg && uriArg.slice(6)) || process.env.DB_URL;
  if (!DB_URI) throw new Error("No database URI (DB_URL in .env or --uri=)");

  const { default: CompanyDocument } = await import("../models/companyDocModel.js");
  await mongoose.connect(DB_URI);

  const docs = await CompanyDocument.find({ isActive: { $ne: false } })
    .select("name type location expiryDate uploadedAt createdAt versionGroup")
    .lean();
  const plans = planVersionLinks(docs);

  console.log(`${LIVE ? "LIVE" : "DRY RUN"}: ${docs.length} live company documents, ${plans.length} group(s) to link.\n`);
  for (const p of plans) {
    console.log(`- ${p.key}`);
    p.ordered.forEach((d, i) => {
      const tag = i === p.ordered.length - 1 ? "current" : "-> history";
      console.log(`    Version ${i + 1}: expiry ${fmt(d.expiryDate)}, uploaded ${fmt(d.uploadedAt || d.createdAt)}  [${tag}]  ${d._id}`);
    });
  }

  if (LIVE && plans.length) {
    const ops = plans.flatMap((p) => p.updates.map((u) => ({
      updateOne: {
        filter: { _id: u._id },
        update: u.unset ? { $set: u.set, $unset: u.unset } : { $set: u.set }
      }
    })));
    const res = await CompanyDocument.bulkWrite(ops);
    console.log(`\nUpdated ${res.modifiedCount} document(s).`);
  } else if (plans.length) {
    console.log("\nNothing written. Re-run with --live to link these.");
  }

  await mongoose.disconnect();
};

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
