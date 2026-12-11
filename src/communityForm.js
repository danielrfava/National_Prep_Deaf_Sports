import { inspectAttachment, maxAttachmentBytes } from "./communityAttachment.mjs";
import { communityRequest, previewHost } from "./communityClient.js";

const form = document.querySelector("[data-community-form]");
const mode = document.querySelector("#communityMode");
const status = document.querySelector("#communityStatus");
const responseTime = document.querySelector("#responseTime").textContent;
const params = new URLSearchParams(location.search);
const kind = form.dataset.communityForm;
const demo = previewHost && params.get("sample") === "1";
let requestId;
let lastPayload;
form.elements.attachment.addEventListener("change", () => { lastPayload = null; });

if (previewHost) {
  mode.hidden = false;
  mode.textContent = demo
    ? "Sample mode. Use invented names and records. This browser keeps the sample entries."
    : "Preview. Use sample mode to try the form without sending personal information.";
  if (!demo) {
    const url = new URL(location.href);
    url.searchParams.set("sample", "1");
    const link = document.createElement("a");
    link.href = url;
    link.textContent = " Open sample mode.";
    mode.append(link);
  }
}

if (!previewHost) {
  const button = form.querySelector("button[type=submit]");
  button.disabled = true;
  fetch("/.netlify/functions/community-intake?availability=1", { signal: AbortSignal.timeout(6000) })
    .then(response => {
      if (!response.ok) throw new Error("Intake unavailable");
      button.disabled = false;
    })
    .catch(() => {
      form.hidden = true;
      mode.hidden = false;
      mode.textContent = "Online intake is temporarily unavailable. ";
      const link = document.createElement("a");
      link.href = "mailto:danielrfava@gmail.com?subject=NPDS%20records%20and%20submissions";
      link.textContent = "Email NPDS";
      mode.append(link);
    });
}

for (const link of document.querySelectorAll("[data-sample-inbox]")) link.hidden = !previewHost;
if (demo) {
  for (const link of document.querySelectorAll("#contactLink, #athleteSubmissionLink")) {
    const url = new URL(link.href);
    url.searchParams.set("sample", "1");
    link.href = url;
  }
}

if (kind === "athlete") {
  const syncSport = () => {
    form.elements.sportDetail.required = form.elements.sport.value === "other";
  };
  form.elements.sport.addEventListener("change", syncSport);
  form.addEventListener("reset", () => queueMicrotask(syncSport));
}
if (kind === "contact" && params.get("topic") === "correction") {
  form.elements.topic.value = "correction";
  const record = params.get("record");
  if (record?.startsWith("https://") && record.length <= 1000) form.elements.sourceUrl.value = record;
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  const button = form.querySelector("button[type=submit]");
  if (button.disabled) return;
  const payload = Object.fromEntries(new FormData(form));
  delete payload.attachment;
  const file = form.elements.attachment.files?.[0];
  if (kind === "athlete") {
    const [start, end] = payload.season.split("-").map(Number);
    if (start < 1800 || end !== start + 1) {
      status.textContent = "Enter consecutive years, such as 2024-2025.";
      status.dataset.error = "true";
      form.elements.season.focus();
      return;
    }
    if (!file && !payload.sourceUrl.trim() && !payload.sourceNote.trim()) {
      status.textContent = "Add an original file, source link, or citation.";
      status.dataset.error = "true";
      form.elements.sourceUrl.focus();
      return;
    }
    payload.consent = form.elements.consent.checked;
  }
  const serialized = JSON.stringify([payload, file?.name, file?.size, file?.lastModified]);
  if (serialized !== lastPayload) requestId = crypto.randomUUID();
  lastPayload = serialized;

  status.dataset.error = "false";
  status.textContent = "Sending…";
  button.disabled = true;
  try {
    let attachment;
    if (file) {
      if (!file.size || file.size > maxAttachmentBytes) throw new Error("Choose a nonempty file up to 3 MB.");
      const bytes = new Uint8Array(await file.arrayBuffer());
      attachment = { bytes, metadata: inspectAttachment(file.name, bytes) };
    }
    const result = await communityRequest({ method: "POST", body: { id: requestId, kind, payload }, attachment, demo });
    const confirmation = demo
      ? "Sample saved. Open the sample inbox to review it."
      : `Received for review. Reference ${result.id.slice(0, 8).toUpperCase()}.`;
    status.textContent = `${confirmation} ${responseTime}`;
    form.reset();
    lastPayload = null;
  } catch (error) {
    status.dataset.error = "true";
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});
