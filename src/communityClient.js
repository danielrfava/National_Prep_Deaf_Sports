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

export function clearSampleInbox() {
  localStorage.removeItem(demoKey);
}

export async function communityRequest({ method, body, kind, before, token, demo = false }) {
  if (demo) {
    if (!previewHost) throw new Error("Sample mode is available on the preview site.");
    const rows = demoRows();
    if (method === "GET") return { items: rows.filter(row => row.kind === kind) };
    const timestamp = new Date().toISOString();
    if (method === "POST") {
      if (!rows.some(row => row.id === body.id)) rows.unshift({
        id: body.id, kind: body.kind, payload: body.payload, status: "new", created_at: timestamp, updated_at: timestamp, replies: [],
      });
      localStorage.setItem(demoKey, JSON.stringify(rows));
      return { id: body.id };
    }
    const item = rows.find(row => row.id === body.id);
    if (!item || item.updated_at !== body.updatedAt) throw new Error("This entry changed. Refresh the queue.");
    item.status = body.status;
    item.review_note = body.note;
    item.updated_at = timestamp;
    if (body.reply) item.replies.push({ text: body.reply, at: timestamp });
    localStorage.setItem(demoKey, JSON.stringify(rows));
    return { item };
  }

  const params = new URLSearchParams();
  if (kind) params.set("kind", kind);
  if (before) params.set("before", before);
  const response = await fetch(params.size ? `${endpoint}?${params}` : endpoint, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.message || "The inbox is temporarily unavailable.");
  return result;
}
