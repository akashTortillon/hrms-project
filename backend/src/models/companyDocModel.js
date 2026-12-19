import mongoose from "mongoose";

const companyDocSchema = new mongoose.Schema({
    name: { type: String, required: true },
    type: { type: String, required: true }, // License, Tax, Insurance
    location: { type: String }, // e.g. "Main Office"
    issueDate: { type: Date },
    expiryDate: { type: Date }, // Optional now
    filePath: { type: String, required: true }, // saved filename
    fileUrl: { type: String, default: "" },
    storage: {
        type: String,
        enum: ["LOCAL", "S3"],
        default: "S3"
    },
    status: {
        type: String,
        enum: ["Valid", "Expiring Soon", "Expired", "Critical"],
        default: "Valid"
    },
    // Version history. All versions of one document share `versionGroup` (the first
    // version's _id). Only the current version is active; uploading a renewal marks the
    // old one isActive:false + supersededAt/By instead of leaving two live rows.
    // Rows saved before versioning have no versionGroup - their own _id stands in.
    isActive: { type: Boolean, default: true, index: true },
    versionGroup: { type: mongoose.Schema.Types.ObjectId, index: true },
    supersededAt: { type: Date },
    supersededBy: { type: mongoose.Schema.Types.ObjectId, ref: "CompanyDocument" },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    uploaderRole: { type: String }, // e.g. "Admin", "HR"
    uploadedAt: { type: Date, default: Date.now }
}, { timestamps: true });



export default mongoose.model("CompanyDocument", companyDocSchema);
