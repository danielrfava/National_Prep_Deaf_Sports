import { supabase } from "../supabaseClient.js";

const BUCKET = "submission-evidence";
export const MAX_EVIDENCE_BYTES = 10 * 1024 * 1024;

const formats = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export async function inspectEvidenceFile(file) {
  const extension = file?.name.split(".").pop().toLowerCase();
  const contentType = Object.hasOwn(formats, extension) ? formats[extension] : null;
  if (!contentType) throw new Error("Choose a PDF, JPEG, PNG, or WebP file.");
  if (!file.size || file.size > MAX_EVIDENCE_BYTES) throw new Error("Choose a nonempty file up to 10 MB.");

  const header = [...new Uint8Array(await file.slice(0, 16).arrayBuffer())];
  const startsWith = (...signature) => signature.every((byte, index) => header[index] === byte);
  const matches = {
    "application/pdf": startsWith(37, 80, 68, 70, 45),
    "image/jpeg": startsWith(255, 216, 255),
    "image/png": startsWith(137, 80, 78, 71, 13, 10, 26, 10),
    "image/webp": startsWith(82, 73, 70, 70) && header.slice(8, 12).join(",") === "87,69,66,80",
  };
  if (!matches[contentType]) throw new Error("The file contents do not match its extension. Export the scan or photo again.");
  return { extension, contentType, label: contentType === "application/pdf" ? "PDF" : "Image" };
}

export async function uploadEvidence({ file, format, owner, submissionId }) {
  const path = `${owner}/${submissionId}.${format.extension}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: format.contentType, upsert: false });
  if (error) {
    const alreadyStored = error.statusCode === "409" || error.statusCode === 409 || error.error === "Duplicate";
    if (!alreadyStored) throw new Error("The original file could not be uploaded. Try again or contact NPDS support.");
  }
  return path;
}

export async function downloadEvidence(submission) {
  const review = submission.game_data?.parse_review;
  const path = review?.evidence_path;
  const prefix = `${submission.submitted_by}/${submission.id}.`;
  const extension = typeof path === "string" && path.startsWith(prefix) ? path.slice(prefix.length) : "";
  if (!Object.hasOwn(formats, extension)) throw new Error("This submission has no original file attached.");
  const { data, error } = await supabase.storage.from(BUCKET).download(path);
  if (error || !data) throw new Error("The original file could not be downloaded. Try again.");
  const url = URL.createObjectURL(data);
  const link = document.createElement("a");
  link.href = url;
  link.download = `evidence-${submission.id}.${extension}`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
