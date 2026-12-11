import { supabase } from "../supabaseClient.js";
import { submitToSupabase } from "../parsers/dataFormatter.js";
import { schoolReviewEnabled } from "./schoolSubmissionReview.js";

const MIME_EXTENSION = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heif" };

export function bindPhotoSubmission(profile) {
  const form = document.getElementById("schoolPhotoForm");
  if (!form) return;
  const status = form.querySelector("[role=status]");
  const button = form.querySelector("button");
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (button.disabled) return;
    const fields = new FormData(form);
    const file = fields.get("photo");
    const extension = MIME_EXTENSION[file?.type];
    if (!extension || !file.size || file.size > 10 * 1024 * 1024) {
      status.textContent = "Choose a JPG, PNG, WebP, or HEIC photo up to 10 MB.";
      return;
    }

    button.disabled = true;
    status.textContent = "Sending photo…";
    const bucket = supabase.storage.from("school-submission-evidence");
    const path = `${profile.id}/${crypto.randomUUID()}.${extension}`;
    try {
      if (!await schoolReviewEnabled()) throw new Error("Photo submissions are unavailable in this environment.");
      const { error } = await bucket.upload(path, file, { contentType: file.type });
      if (error) throw error;
      const [sport, category] = String(fields.get("sport")).split(":");
      const format = { 6: "6-man", 8: "8-man", 11: "11-man" }[category] ?? null;
      const result = await submitToSupabase({
        submitted_by: profile.id,
        submitter_school_id: profile.school_id,
        sport,
        gender: format ? null : category || null,
        game_date: null,
        submission_method: "manual_form",
        status: "pending",
        school_review_required: true,
        game_data: {
          football_format: format,
          submission_scope: "archive_only",
          school_evidence_path: path,
          parse_review: { route_label: "Photo evidence · verify date, names, and stats before publication" },
        },
      });
      if (!result.success) {
        await bucket.remove([path]).catch(() => {});
        throw new Error(result.error || "The photo could not be submitted.");
      }
      form.reset();
      status.textContent = "Photo submitted. It is waiting for school review.";
    } catch (error) {
      status.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
}
