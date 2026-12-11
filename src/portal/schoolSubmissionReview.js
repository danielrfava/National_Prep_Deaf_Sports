import { supabase } from "../supabaseClient.js";

const evidenceBucket = () => supabase.storage.from("school-submission-evidence");

function element(tag, text) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
}

export async function schoolReviewEnabled() {
  const { error } = await supabase.from("game_submissions").select("school_review_required").limit(0);
  return !error;
}

export function bindSchoolReview(profile) {
  const section = document.getElementById("schoolSubmissionReview");
  if (!section || profile.role !== "athletic_director") return;
  const results = section.querySelector("[data-results]");
  const status = section.querySelector("[role=status]");
  section.hidden = false;

  async function refresh() {
    status.textContent = "Loading school review…";
    const { data, error } = await supabase.from("game_submissions")
      .select("id,sport,gender,game_date,game_data,created_at")
      .eq("submitter_school_id", profile.school_id)
      .eq("school_review_required", true).eq("status", "pending").is("school_review_decision", null)
      .order("created_at", { ascending: false }).limit(50);
    if (error) {
      results.replaceChildren();
      status.textContent = "The school review queue is unavailable in this environment.";
      return;
    }
    results.replaceChildren();
    status.textContent = data.length ? "" : "No submissions are waiting for school review.";

    for (const row of data) {
      const details = element("details");
      const game = row.game_data?.game || {};
      const match = [game.home_team?.name, game.away_team?.name].filter(Boolean).join(" vs. ");
      details.append(element("summary", [row.sport, row.gender, row.game_date, match].filter(Boolean).join(" · ")));
      const evidence = row.game_data?.school_evidence_path;
      if (evidence) {
        const open = element("button", "Open original photo");
        open.type = "button";
        const link = element("a", "View original photo");
        link.hidden = true;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        open.addEventListener("click", async () => {
          const { data: signed, error: signError } = await evidenceBucket().createSignedUrl(evidence, 120);
          if (signError) {
            status.textContent = "Could not open the original photo.";
            return;
          }
          link.href = signed.signedUrl;
          link.hidden = false;
          link.focus();
        });
        details.append(open, link);
      }

      if (row.game_data?.players?.length) {
        details.append(element("pre", JSON.stringify(row.game_data.players, null, 2)));
      }

      const form = element("form");
      form.className = "portal-workflow-form";
      const checkedLabel = element("label", "I checked the source and stats");
      const checked = element("input");
      checked.type = "checkbox";
      checkedLabel.append(checked);
      const reasonLabel = element("label", "Reason if returning");
      const reason = element("textarea");
      reason.maxLength = 500;
      reasonLabel.append(reason);
      const approve = element("button", evidence ? "Verify photo evidence" : "Approve and publish");
      const returnButton = element("button", "Return for correction");
      approve.value = "approved";
      returnButton.value = "returned";
      form.append(checkedLabel, reasonLabel, approve, returnButton);
      form.addEventListener("submit", async event => {
        event.preventDefault();
        const decision = event.submitter?.value;
        if (!decision) return;
        if (decision === "approved" && !checked.checked) {
          status.textContent = "Check the source and stats before approving.";
          return;
        }
        if (decision === "returned" && !reason.value.trim()) {
          status.textContent = "Give the contributor a reason for the return.";
          return;
        }
        approve.disabled = returnButton.disabled = true;
        const { data: outcome, error: reviewError } = await supabase.rpc("review_school_submission", {
          submission_id: row.id, decision, review_note: reason.value.trim() || null,
        });
        if (reviewError) {
          status.textContent = reviewError.message;
          approve.disabled = returnButton.disabled = false;
          return;
        }
        await refresh();
        status.textContent = {
          published: "Approved and published.",
          evidence_verified: "Photo verified. Enter and check its stats before publication.",
          returned: "Returned to the contributor for correction.",
        }[outcome] || status.textContent;
      });
      details.append(form);
      results.append(details);
    }
  }

  refresh();
}

export function bindContributorInvitation(profile) {
  const box = document.getElementById("contributorInvite");
  if (profile.role !== "athletic_director" || !box) return;
  box.hidden = false;
  const form = box.querySelector("form");
  const status = form.querySelector("[role=status]");
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const button = event.submitter;
    if (button?.disabled) return;
    if (button) button.disabled = true;
    status.textContent = "Sending invitation…";
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error || !data.session?.access_token) throw new Error("Sign in again to send an invitation.");
      const response = await fetch("/.netlify/functions/invite-school-contributor", {
        method: "POST",
        headers: { Authorization: `Bearer ${data.session.access_token}`, "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "The invitation could not be sent.");
      form.reset();
      status.textContent = result.message;
    } catch (error) {
      status.textContent = error.message;
    } finally {
      if (button) button.disabled = false;
    }
  });
}
