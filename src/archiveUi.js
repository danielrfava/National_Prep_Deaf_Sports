export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);
}

export function displayArchiveSeason(value) {
  const match = /^(\d{2})-(\d{2})$/.exec(String(value));
  if (!match) return String(value || "");
  const [start, end] = match.slice(1).map(Number);
  const prefix = start > 50 ? 1900 : 2000;
  return `${prefix + start}–${String(end).padStart(2, "0")}`;
}

export function sourceLink(url, label) {
  let source;
  try { source = new URL(String(url || "")); } catch { return ""; }
  if (source.protocol !== "https:") return "";
  if (/(^|\.)(maxpreps|clercclassic)\.com$/i.test(source.hostname)) {
    const credit = label === "Season source" ? `Data source · ${source.hostname.toLowerCase().endsWith("maxpreps.com") ? "MaxPreps" : "Clerc Classic"}` : label;
    return `<span class="archive-source-credit">${escapeHtml(credit)}</span>`;
  }
  return `<a class="archive-text-link" href="${escapeHtml(source.href)}">${escapeHtml(label)}</a>`;
}
