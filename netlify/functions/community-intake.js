const attachmentModule = () => import("../../src/communityAttachment.mjs");
const { createHmac } = require("node:crypto");
const { ISOLATED_PILOT, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, getUserFromAccessToken, getUserProfile, respond } = require("./_supabase.js");

const previewUrl = process.env.NPDS_COMMUNITY_SUPABASE_URL;
const previewKey = process.env.NPDS_COMMUNITY_SERVICE_ROLE_KEY;
const topics = new Set(["correction", "school-access", "school-branding", "archive", "general"]);
const sports = new Set(["baseball", "basketball", "football", "soccer", "softball", "track-field", "volleyball", "wrestling", "other"]);
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const decisionStatuses = {
  contact: new Set(["new", "waiting", "resolved"]),
  athlete: new Set(["new", "needs_correction", "approved", "declined"]),
};

function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

function readText(value, max, label, required = true) {
  const text = typeof value === "string" ? value.trim() : "";
  if ((required && !text) || text.length > max) {
    throw httpError(400, `Check ${label}. The maximum is ${max} characters.`);
  }
  return text;
}

function safeSource(value, required = false) {
  const text = readText(value, 1000, "the source link", required);
  if (!text) return "";
  let url;
  try { url = new URL(text); } catch { throw httpError(400, "Enter a valid source link."); }
  if (url.protocol !== "https:" || url.username || url.password) {
    throw httpError(400, "Use a public HTTPS link for the source.");
  }
  return url.href;
}

function normalizeKey(value) {
  return value.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

function validatePayload(kind, data, attachment) {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw httpError(400, "Check the form and try again.");
  const email = readText(data.email, 254, "your email");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw httpError(400, "Enter a valid email.");
  const name = readText(data.name, 100, "your name");

  if (kind === "contact") {
    if (!topics.has(data.topic)) throw httpError(400, "Choose a contact topic.");
    return {
      name, email, topic: data.topic,
      message: readText(data.message, 2500, "your message"),
      sourceUrl: safeSource(data.sourceUrl),
    };
  }

  const athlete = readText(data.athlete, 120, "the athlete name");
  const school = readText(data.school, 150, "the school");
  const season = readText(data.season, 9, "the school year");
  const parts = /^(\d{4})-(\d{4})$/.exec(season);
  if (!parts || Number(parts[1]) < 1800 || Number(parts[2]) !== Number(parts[1]) + 1) {
    throw httpError(400, "Enter the school year as YYYY-YYYY, such as 2024-2025.");
  }
  if (!sports.has(data.sport) || !["deaf-school", "mainstream", "other"].includes(data.schoolType)) {
    throw httpError(400, "Choose the school type and sport.");
  }
  const sourceUrl = safeSource(data.sourceUrl);
  const sourceNote = readText(data.sourceNote, 450, "the source citation", false);
  if (!sourceUrl && !sourceNote && !attachment) throw httpError(400, "Add an original file, source link, or citation.");
  if (data.consent !== true) throw httpError(400, "Confirm that NPDS may review these records.");
  return {
    name, email, athlete, school, season, sport: data.sport, schoolType: data.schoolType,
    sportDetail: readText(data.sportDetail, 75, "the event or team", data.sport === "other"),
    grade: readText(data.grade, 25, "the grade and level", false),
    stats: readText(data.stats, 1800, "the stat lines", true),
    sourceUrl, sourceNote,
    matchKey: [athlete, school, season, data.sport].map(normalizeKey).join("|"),
  };
}

function getConfig(event) {
  const platformUrl = event.rawUrl || "";
  const requestHost = /^https:\/\/(www\.nationalprepdeafsports\.com|nationalprepdeafsports\.com)(?:[/?]|$)/i.test(platformUrl);
  if (requestHost && !ISOLATED_PILOT &&
      (!process.env.CONTEXT || process.env.CONTEXT === "production") &&
      SUPABASE_URL === "https://qsxbtgkezugiaovkxrup.supabase.co" && SUPABASE_SERVICE_ROLE_KEY) {
    return { base: SUPABASE_URL, key: SUPABASE_SERVICE_ROLE_KEY };
  }
  // The pilot's app, admin auth, and community intake share the test project.
  // Netlify scopes these server settings to Deploy Previews only.
  if (ISOLATED_PILOT) {
    const key = process.env.NPDS_PILOT_SUPABASE_SERVICE_ROLE_KEY;
    return key ? { base: SUPABASE_URL, key } : null;
  }
  if (!previewUrl || !previewKey || !SUPABASE_URL || process.env.CONTEXT !== "deploy-preview") return null;
  try {
    const url = new URL(previewUrl);
    const main = new URL(SUPABASE_URL);
    if (url.protocol !== "https:" || url.hostname === "qsxbtgkezugiaovkxrup.supabase.co" ||
        url.hostname === main.hostname || url.username || url.password) return null;
    return { base: url.origin, key: previewKey };
  } catch { return null; }
}

async function store(config, path, { method = "GET", body, prefer } = {}) {
  const response = await fetch(`${config.base}/rest/v1/${path}`, {
    method,
    redirect: "error",
    headers: {
      apikey: config.key,
      Authorization: `Bearer ${config.key}`,
      "Content-Type": "application/json",
      ...(prefer ? { Prefer: prefer } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 429) throw httpError(429, "Please wait before sending another submission.");
  if (!response.ok) throw httpError(503, "The inbox is temporarily unavailable.");
  return response.json();
}

async function requireAdmin(event) {
  const token = /^Bearer ([^\s]+)$/i.exec(event.headers.authorization || "")?.[1];
  if (!token) throw httpError(401, "Sign in to the admin dashboard.");
  let profile;
  try {
    const user = await getUserFromAccessToken(token);
    profile = user?.id ? await getUserProfile(user.id) : null;
  } catch {
    throw httpError(401, "Sign in again to continue.");
  }
  if (profile?.role !== "admin" || profile.archived_at) throw httpError(403, "Admin access is required.");
  return profile;
}

async function validateAttachment(value) {
  if (value == null) return null;
  const { maxAttachmentBytes, inspectAttachment } = await attachmentModule();
  const { name, base64 } = value;
  if (typeof base64 !== "string" || !base64 || base64.length > Math.ceil(maxAttachmentBytes / 3) * 4) {
    throw httpError(400, "Choose a nonempty file up to 3 MB.");
  }
  const bytes = Buffer.from(base64, "base64");
  if (bytes.toString("base64") !== base64) throw httpError(400, "The attachment could not be read. Choose the original file again.");
  try {
    return { metadata: inspectAttachment(name, bytes), base64 };
  } catch (error) {
    throw httpError(400, error.message);
  }
}

async function receive(event, config, body) {
  const { id, kind, payload } = body;
  if (!uuid.test(id) || !decisionStatuses[kind] || !["contact", "athlete"].includes(kind)) {
    throw httpError(400, "Check the submission type and try again.");
  }
  if (payload?.website) throw httpError(400, "Check the form and try again.");
  const attachment = await validateAttachment(body.attachment);
  const data = validatePayload(kind, payload, attachment);
  if (attachment) data.attachment = attachment.metadata;
  const address = event.headers["x-nf-client-connection-ip"] || "unknown";
  const fingerprint = createHmac("sha256", config.key).update(address).digest("hex");
  const parameters = { request_id: id, request_kind: kind, request_payload: data, fingerprint_key: fingerprint };
  if (attachment) parameters.attachment_base64 = attachment.base64;
  await store(config, attachment ? "rpc/receive_community_attachment" : "rpc/receive_community_intake", {
    method: "POST", body: parameters,
  });
  return respond(201, { id });
}

async function review(event, config, body) {
  const admin = await requireAdmin(event);
  if (event.httpMethod === "GET") {
    const id = event.queryStringParameters?.download;
    if (id) {
      if (!uuid.test(id)) throw httpError(400, "Choose an original file from the inbox.");
      const original = await store(config, "rpc/get_community_attachment", { method: "POST", body: { request_id: id } });
      if (!original) throw httpError(404, "The original file is unavailable.");
      return {
        statusCode: 200,
        isBase64Encoded: true,
        headers: {
          "Content-Type": "application/octet-stream",
          "Content-Disposition": "attachment",
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
        body: original,
      };
    }
    const kind = event.queryStringParameters?.kind;
    const cursor = event.queryStringParameters?.before;
    if (!["contact", "athlete"].includes(kind)) throw httpError(400, "Choose a review queue.");
    const filters = new URLSearchParams({ kind: `eq.${kind}`, order: "created_at.desc", limit: "50" });
    if (cursor && !Number.isNaN(Date.parse(cursor))) filters.set("created_at", `lt.${cursor}`);
    return respond(200, { items: await store(config, `community_intake?${filters}`) });
  }

  if (!uuid.test(body.id) || !body.updatedAt) throw httpError(400, "Choose an entry to review.");
  const query = new URLSearchParams({ id: `eq.${body.id}`, limit: "1" });
  const [entry] = await store(config, `community_intake?${query}`);
  if (!entry || entry.updated_at !== body.updatedAt) throw httpError(409, "This entry changed. Refresh and try again.");
  if (!decisionStatuses[entry.kind].has(body.status)) throw httpError(400, "Choose a valid review status.");
  const attachmentVerified = Boolean(entry.payload.attachment && body.attachmentVerified === true);
  if (entry.kind === "athlete" && body.status === "approved" && entry.payload.attachment && !attachmentVerified) {
    throw httpError(400, "Confirm that you reviewed the original file before approving.");
  }
  const note = readText(body.note, 1500, "the review note", body.status === "needs_correction" || body.status === "declined");
  const reply = readText(body.reply, 1500, "the reply", false);
  if (reply && entry.kind !== "contact") throw httpError(400, "Replies are available for contact messages.");

  query.delete("limit");
  query.set("updated_at", `eq.${entry.updated_at}`);
  const now = new Date().toISOString();
  const updates = { status: body.status, review_note: note, reviewer_id: admin.id, updated_at: now, attachment_verified: attachmentVerified };
  if (reply) updates.replies = [...entry.replies, { text: reply, at: now, reviewer: admin.id }];
  const [updated] = await store(config, `community_intake?${query}`, {
    method: "PATCH", body: updates, prefer: "return=representation",
  });
  if (!updated) throw httpError(409, "This entry changed. Refresh and try again.");
  return respond(200, { item: updated });
}

exports.handler = async event => {
  const config = getConfig(event);
  if (!config) return respond(503, { message: "Online intake is temporarily unavailable." });
  if (event.httpMethod === "GET" && event.queryStringParameters?.availability === "1") {
    try {
      await store(config, "community_intake?select=id&limit=0");
      return respond(200, { available: true });
    } catch {
      return respond(503, { available: false });
    }
  }
  if (!["POST", "GET", "PATCH"].includes(event.httpMethod)) return respond(405, { message: "Method not allowed." });
  const bodyLimit = event.httpMethod === "POST" ? 4 * 1024 * 1024 + 24_000 : 12_000;
  if (event.body?.length > bodyLimit) return respond(413, { message: "The submission is too long. Attachments can be up to 3 MB." });

  try {
    const body = event.body ? JSON.parse(event.body) : {};
    return await (event.httpMethod === "POST" ? receive(event, config, body) : review(event, config, body));
  } catch (error) {
    if (error instanceof SyntaxError) return respond(400, { message: "Check the form and try again." });
    return respond(error.status || 503, { message: error.status ? error.message : "The inbox is temporarily unavailable." });
  }
};
