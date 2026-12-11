import { sampleFiles } from "./communitySampleFiles.js";

const endpoint = "/.netlify/functions/community-intake";
const demoKey = "npds-community-preview-v1";
export const hostedPreview = /^deploy-preview-\d+--[a-z0-9-]+\.netlify\.app$/.test(location.hostname);
export const previewHost = hostedPreview || ["localhost", "127.0.0.1"].includes(location.hostname);

function sampleRows() {
  const timestamp = "2026-12-10T18:00:00.000Z";
  return [
    { id: "d2786b1e-7bae-4312-bd89-724cda7b9cd3", kind: "contact", status: "new", created_at: timestamp, updated_at: timestamp,
      payload: { name: "Sample contributor", email: "alumni@example.org", topic: "archive",
        message: "I have a school newspaper with the 1985 volleyball standings. Which page would be most useful?", sourceUrl: "" }, replies: [] },
    { id: "b9cc2c9c-0b3e-4175-a59c-eb3eab724016", kind: "athlete", status: "new", created_at: timestamp, updated_at: timestamp,
      payload: { name: "Sample athlete", email: "athlete@example.org", athlete: "Jordan Example", school: "Sample Central High",
        schoolType: "mainstream", season: "2024-2025", sport: "volleyball", sportDetail: "Varsity", grade: "12th grade",
        stats: "Assists 125\nAces 19", sourceNote: "Sample yearbook, page 42", sourceUrl: "" }, replies: [] },
  ];
}

function demoRows() {
  return JSON.parse(localStorage.getItem(demoKey) || "null") ?? sampleRows();
}

export async function clearSampleInbox() {
  await sampleFiles("readwrite", store => store.clear());
  localStorage.removeItem(demoKey);
}

function encodeFile(bytes) {
  let text = "";
  for (let index = 0; index < bytes.length; index += 16_384) {
    text += String.fromCharCode(...bytes.subarray(index, index + 16_384));
  }
  return btoa(text);
}

export async function communityRequest({ method, body, kind, before, download, attachment, token, demo = false }) {
  if (demo) {
    if (!previewHost) throw new Error("Sample mode is available on the preview site.");
    if (download) {
      const file = await sampleFiles("readonly", store => store.get(download));
      if (!file) throw new Error("The sample file is unavailable in this browser.");
      return file;
    }
    const rows = demoRows();
    if (method === "GET") return { items: rows.filter(row => row.kind === kind) };
    const timestamp = new Date().toISOString();
    if (method === "POST") {
      if (!rows.some(row => row.id === body.id)) {
        if (attachment) {
          const file = new Blob([attachment.bytes], { type: "application/octet-stream" });
          await sampleFiles("readwrite", store => store.put(file, body.id));
        }
        rows.unshift({
          id: body.id, kind: body.kind,
          payload: { ...body.payload, ...(attachment ? { attachment: attachment.metadata } : {}) },
          status: "new", created_at: timestamp, updated_at: timestamp, replies: [],
        });
      }
      localStorage.setItem(demoKey, JSON.stringify(rows));
      return { id: body.id };
    }
    const item = rows.find(row => row.id === body.id);
    if (!item || item.updated_at !== body.updatedAt) throw new Error("This entry changed. Refresh the queue.");
    const verified = Boolean(item.payload.attachment && body.attachmentVerified);
    if (item.kind === "athlete" && body.status === "approved" && item.payload.attachment && !verified) {
      throw new Error("Confirm that you reviewed the original file before approving.");
    }
    item.status = body.status;
    item.attachment_verified = verified;
    item.review_note = body.note;
    item.updated_at = timestamp;
    if (body.reply) item.replies.push({ text: body.reply, at: timestamp });
    localStorage.setItem(demoKey, JSON.stringify(rows));
    return { item };
  }

  const params = new URLSearchParams();
  if (kind) params.set("kind", kind);
  if (before) params.set("before", before);
  if (download) params.set("download", download);
  const requestBody = attachment
    ? { ...body, attachment: { name: attachment.metadata.name, base64: encodeFile(attachment.bytes) } }
    : body;
  const response = await fetch(params.size ? `${endpoint}?${params}` : endpoint, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: requestBody ? JSON.stringify(requestBody) : undefined,
  });
  if (response.ok && download) return response.blob();
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.message || "The inbox is temporarily unavailable.");
  return result;
}
