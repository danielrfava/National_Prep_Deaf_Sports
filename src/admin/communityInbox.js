import { inspectCommunityStats } from "../communityStats.js";
import { escapeHtml } from "../archiveUi.js";
import { clearSampleInbox, communityRequest, previewHost } from "../communityClient.js";

const labels = {
  new: "New", waiting: "Waiting for reply", resolved: "Resolved",
  needs_correction: "Needs correction", approved: "Approved for archive", declined: "Declined",
};
const topics = {
  correction: "Record correction", "school-access": "School access", "school-branding": "School branding",
  archive: "Historical records", general: "General question",
};
const schoolTypes = { "deaf-school": "Deaf school", mainstream: "Mainstream school", other: "Other program" };
const statusByKind = {
  contact: ["new", "waiting", "resolved"],
  athlete: ["new", "needs_correction", "approved", "declined"],
};
const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

function sourceLink(value) {
  try {
    const source = new URL(value);
    if (source.protocol === "https:" && !source.username && !source.password) {
      return `<a href="${escapeHtml(source.href)}" target="_blank" rel="noopener noreferrer">Open source</a>`;
    }
  } catch { /* The contributor can also give a print citation. */ }
  return "";
}

function nameKey(value) {
  return String(value || "").normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

function nearbyEntries(item, all) {
  const record = item.payload;
  const athlete = nameKey(record.athlete);
  const school = nameKey(record.school);
  return all.filter(other => other.id !== item.id &&
    nameKey(other.payload.athlete) === athlete && other.payload.sport === record.sport &&
    (other.payload.season === record.season || nameKey(other.payload.school) !== school));
}

function compareEntries(item, all) {
  const record = item.payload;
  const matches = nearbyEntries(item, all);
  if (!matches.length) return "<p>No matching record among the loaded submissions. Check Research before approving.</p>";
  const signature = inspectCommunityStats(record.stats, record.sport).signature;
  return `<div><strong>Similar submissions in this queue</strong>
    ${matches.map(other => {
      const data = other.payload;
      const sameRecord = nameKey(data.school) === nameKey(record.school) && data.season === record.season;
      const label = sameRecord
        ? inspectCommunityStats(data.stats, data.sport).signature === signature ? "Same reported totals" : "Possible conflicting totals"
        : "Check athlete identity";
      return `<blockquote><strong>${label}</strong> · ${escapeHtml(data.school)} · ${escapeHtml(data.season)}
        <p class="community-copy">${escapeHtml(data.stats)}</p>${sourceLink(data.sourceUrl)}</blockquote>`;
    }).join("")}
  </div>`;
}

function dateLabel(date) {
  const value = new Date(date);
  return Number.isNaN(value.getTime()) ? "" : dateFormat.format(value);
}

function reviewOptions(kind, selected) {
  return statusByKind[kind].map(status =>
    `<option value="${status}"${status === selected ? " selected" : ""}>${labels[status]}</option>`
  ).join("");
}

function renderEntry(item, all, demo) {
  const record = item.payload;
  const athlete = item.kind === "athlete";
  const attachment = record.attachment;
  const title = athlete
    ? `${record.athlete} · ${record.season} · ${record.sportDetail || record.sport}`
    : `${topics[record.topic] || "Contact"} · ${record.name}`;
  const previous = item.replies || [];
  const emailDraft = !demo && previous.length
    ? `<p><a href="mailto:${encodeURIComponent(record.email)}?subject=${encodeURIComponent("NPDS · " + (topics[record.topic] || "Your message"))}&amp;body=${encodeURIComponent(previous.at(-1).text)}">Open saved reply in email</a></p>`
    : "";
  const reviewStats = athlete ? inspectCommunityStats(record.stats, record.sport) : null;
  const stats = athlete
    ? `<p class="community-meta">${escapeHtml(record.school)} · ${escapeHtml(schoolTypes[record.schoolType])}
       ${record.grade ? " · " + escapeHtml(record.grade) : ""}</p>
       <p class="community-copy">${escapeHtml(record.stats)}</p>
       ${reviewStats.recognized.length ? `<p>Recognized labels · ${reviewStats.recognized.map(escapeHtml).join(" · ")}</p>` : ""}
       ${reviewStats.ambiguous.length ? `<p>Ask what kind of yards these values refer to · ${reviewStats.ambiguous.map(escapeHtml).join(" · ")}</p>` : ""}
       ${record.sourceNote ? `<p>Source citation · ${escapeHtml(record.sourceNote)}</p>` : ""}
       ${compareEntries(item, all)}`
    : `<p class="community-copy">${escapeHtml(record.message)}</p>
       ${previous.length ? `<h4>Saved replies</h4>${previous.map(reply =>
         `<blockquote><time>${dateLabel(reply.at)}</time><p class="community-copy">${escapeHtml(reply.text)}</p></blockquote>`
       ).join("")}` : ""}${emailDraft}`;
  return `<details class="community-item" data-entry="${escapeHtml(item.id)}">
    <summary><strong>${escapeHtml(title)}</strong> · ${labels[item.status] || "New"}</summary>
    <p class="community-meta">${dateLabel(item.created_at)} · ${escapeHtml(record.name)} · ${escapeHtml(record.email)}</p>
    ${stats}
    ${attachment ? `<p><button class="community-action" type="button" data-original>Download original</button>
      <span>${escapeHtml(attachment.name)} · ${Math.ceil(attachment.size / 1024)} KB</span></p>` : ""}
    <p>${sourceLink(record.sourceUrl)}${athlete
      ? ` <a href="../search.html?q=${encodeURIComponent(record.athlete)}">Search athlete records</a>`
      : ""}</p>
    <form class="community-decision">
      <label>Review status<select name="status">${reviewOptions(item.kind, item.status)}</select></label>
      <label>${athlete ? "Review note or correction request" : "Internal note"}
        <textarea name="note" rows="2" maxlength="1500">${escapeHtml(item.review_note || "")}</textarea></label>
      ${athlete
        ? '<p>Approval records your review. Publishing athlete stats is a separate step.</p>'
        : '<label>Reply draft<textarea name="reply" rows="3" maxlength="1500"></textarea></label>'}
      ${attachment ? `<label><input type="checkbox" name="attachmentVerified"${item.attachment_verified ? " checked" : ""} /> I reviewed the original file</label>` : ""}
      <button type="submit" class="community-action">${athlete ? "Save review decision" : "Save inbox update"}</button>
    </form>
  </details>`;
}

export function mountCommunityInbox(root, { getToken, demo = false } = {}) {
  if (!root || (demo && !previewHost)) return;
  const controls = document.createElement("div");
  controls.className = "community-controls";
  controls.innerHTML = `
    <label>Queue<select name="kind"><option value="contact">Contact inbox</option><option value="athlete">Athlete submissions</option></select></label>
    <label>Status<select name="filter"></select></label>
    <label>Search<input type="search" name="search" placeholder="Name, school, or topic" /></label>
    <button type="button" class="community-action" data-reload>Refresh</button>
    ${demo ? '<button type="button" class="community-action" data-reset>Reset sample data</button>' : ""}`;
  const banner = document.createElement("p");
  banner.className = "community-status";
  banner.setAttribute("role", "status");
  const list = document.createElement("div");
  list.className = "community-items";
  const more = document.createElement("button");
  more.type = "button";
  more.className = "community-action";
  more.textContent = "Load older entries";
  more.hidden = true;
  root.append(controls, banner, list, more);

  const kind = controls.querySelector("[name=kind]");
  const filter = controls.querySelector("[name=filter]");
  const search = controls.querySelector("[name=search]");
  let items = [];
  let revision = 0;

  async function request(options) {
    return communityRequest({ ...options, demo, token: demo ? "" : await getToken() });
  }

  function setStatus(message, error = false) {
    banner.textContent = message;
    banner.dataset.error = String(error);
  }

  function render(openId) {
    const query = search.value.trim().toLowerCase();
    const filtered = items.filter(item => {
      const payload = item.payload;
      return (!filter.value || item.status === filter.value) &&
        [payload.name, payload.athlete, payload.school, payload.topic, topics[payload.topic], payload.season, payload.message]
          .some(value => String(value || "").toLowerCase().includes(query));
    });
    list.innerHTML = filtered.length ? filtered.map(item => renderEntry(item, items, demo)).join("") : "<p>No entries match.</p>";
    for (const details of list.querySelectorAll("[data-entry]")) details.open = details.dataset.entry === openId;
  }

  async function load(append = false) {
    const currentRevision = ++revision;
    const queue = kind.value;
    const cursor = append ? items.at(-1)?.created_at : "";
    setStatus("Loading…");
    list.setAttribute("aria-busy", "true");
    more.disabled = true;
    if (!append) {
      items = [];
      list.replaceChildren();
      more.hidden = true;
    }
    try {
      const response = await request({ method: "GET", kind: queue, before: cursor });
      if (currentRevision !== revision) return;
      items = append ? [...items, ...response.items] : response.items;
      more.hidden = demo || response.items.length < 50;
      render();
      setStatus("");
    } catch (error) {
      if (currentRevision === revision) setStatus(error.message, true);
    } finally {
      if (currentRevision === revision) {
        list.removeAttribute("aria-busy");
        more.disabled = false;
      }
    }
  }

  function switchQueue() {
    filter.innerHTML = '<option value="">All statuses</option>' + reviewOptions(kind.value, "");
    load();
  }

  kind.addEventListener("change", switchQueue);
  filter.addEventListener("change", () => render());
  search.addEventListener("input", () => render());
  more.addEventListener("click", () => load(true));
  controls.querySelector("[data-reload]").addEventListener("click", () => load());
  controls.querySelector("[data-reset]")?.addEventListener("click", async () => {
    if (!confirm("Clear this browser’s sample entries and files?")) return;
    try {
      await clearSampleInbox();
      load();
    } catch (error) {
      setStatus(error.message, true);
    }
  });
  root.addEventListener("click", async event => {
    const button = event.target.closest("[data-original]");
    if (!button || button.disabled) return;
    const item = items.find(entry => entry.id === button.closest("[data-entry]").dataset.entry);
    if (!item?.payload.attachment) return;
    button.disabled = true;
    try {
      const file = await request({ method: "GET", download: item.id });
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = item.payload.attachment.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
      setStatus("Original downloaded.");
    } catch (error) {
      setStatus(error.message, true);
    } finally {
      button.disabled = false;
    }
  });
  root.addEventListener("submit", async event => {
    const form = event.target.closest(".community-decision");
    if (!form) return;
    event.preventDefault();
    const entry = items.find(item => item.id === form.closest("[data-entry]").dataset.entry);
    if (!entry) return;
    const button = form.querySelector("button[type=submit]");
    if (button.disabled) return;
    const values = Object.fromEntries(new FormData(form));
    values.attachmentVerified = Boolean(form.elements.attachmentVerified?.checked);
    if (entry.kind === "athlete" && values.status === "approved" && entry.payload.attachment && !values.attachmentVerified) {
      setStatus("Confirm that you reviewed the original file before approving.", true);
      form.elements.attachmentVerified.focus();
      return;
    }
    if (["needs_correction", "declined"].includes(values.status) && !values.note.trim()) {
      setStatus("Add a note explaining what needs attention.", true);
      form.elements.note.focus();
      return;
    }
    const activeRevision = revision;
    button.disabled = true;
    try {
      const result = await request({
        method: "PATCH", body: { ...values, id: entry.id, updatedAt: entry.updated_at },
      });
      if (activeRevision !== revision) return;
      items = items.map(item => item.id === entry.id ? result.item : item);
      render(entry.id);
      setStatus(values.reply?.trim()
        ? demo ? "Sample reply saved." : "Reply saved. Open it in email when you’re ready to send."
        : "Review saved.");
    } catch (error) {
      if (activeRevision === revision) setStatus(error.message, true);
    } finally {
      button.disabled = false;
    }
  });
  switchQueue();
}
