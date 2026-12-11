import { supabase } from "../supabaseClient.js";
import { roleLabel } from "../portal/schoolAccess.js";

const accountStatus = {
  approved: "Approved account",
  archived: "Archived account",
  invited: "Invited",
  pending: "Pending account",
  rejected: "Rejected account",
};
const requestStatus = {
  pending: "Access requested",
  approved: "Approved request",
  activated: "Access activated",
  rejected: "Rejected request",
};
const nameOrder = new Intl.Collator(undefined, { sensitivity: "base" });

async function listRows(table, fields) {
  const rows = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase.from(table).select(fields)
      .order("id", { ascending: true }).range(offset, offset + pageSize - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < pageSize) return rows;
  }
}

async function fetchProfiles() {
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session) throw new Error("Sign in again to view school accounts.");
  const response = await fetch("/.netlify/functions/admin-school-accounts", {
    headers: { Authorization: `Bearer ${data.session.access_token}` },
    cache: "no-store",
  });
  if ([404, 503].includes(response.status)) return null;
  if (!response.ok) throw new Error("Could not verify admin access.");
  return (await response.json()).accounts;
}

function buildGroups(schools, accounts, requests) {
  const groups = new Map(schools.map(school => [
    school.id, { name: school.full_name, shortName: school.short_name, people: [] },
  ]));
  function add(row, role, label, kind) {
    const id = row.school_id || null;
    if (!groups.has(id)) {
      groups.set(id, { name: row.school_name || id || "No school assigned", shortName: "", people: [] });
    }
    groups.get(id).people.push({
      name: row.full_name || "Name missing",
      role: roleLabel(role),
      status: label,
      kind,
    });
  }
  const accountsById = new Map(accounts.map(row => [row.id, row]));
  for (const row of accounts) {
    add(row, row.role, row.archived_at ? "Archived account" : accountStatus[row.status] || "Registered account", "account");
  }
  for (const row of requests) {
    const profile = accountsById.get(row.activated_user_id) || accountsById.get(row.auth_user_id);
    if (profile) continue;
    add(row, row.approved_role || row.role, requestStatus[row.status] || "Access request", "request");
  }
  const sorted = Array.from(groups.values()).sort((a, b) => nameOrder.compare(a.name, b.name));
  sorted.forEach(school => school.people.sort((a, b) => nameOrder.compare(a.name, b.name)));
  return sorted;
}

function textElement(tag, value, className) {
  const node = document.createElement(tag);
  node.textContent = value;
  if (className) node.className = className;
  return node;
}

export function mountAdminSchoolDirectory(root) {
  if (!root) return;
  const query = root.querySelector("#schoolDirectoryQuery");
  const filter = root.querySelector("#schoolDirectoryFilter");
  const refresh = root.querySelector("#schoolDirectoryRefresh");
  const status = root.querySelector("#schoolDirectoryStatus");
  const results = root.querySelector("#schoolDirectoryResults");
  let groups = [];
  let loaded = false;
  let profilesAvailable = false;

  function render() {
    if (!loaded) return;
    const phrase = query.value.toLowerCase().trim();
    const fragment = document.createDocumentFragment();
    let count = 0;
    for (const school of groups) {
      if (filter.value === "with" && !school.people.length) continue;
      if (filter.value === "without" && school.people.length) continue;
      const nameMatches = [school.name, school.shortName].some(value =>
        String(value || "").toLowerCase().includes(phrase)
      );
      const visible = nameMatches ? school.people : school.people.filter(person =>
        [person.name, person.role, person.status].some(value => value.toLowerCase().includes(phrase))
      );
      if (!nameMatches && !visible.length) continue;
      count++;
      const entry = document.createElement("details");
      entry.className = "school-directory-group";
      entry.open = Boolean(phrase && visible.length);
      const summary = textElement("summary", school.name);
      const accountCount = visible.filter(person => person.kind === "account").length;
      const requestCount = visible.length - accountCount;
      const counts = [
        profilesAvailable ? `${accountCount} ${accountCount === 1 ? "account" : "accounts"}` : "",
        requestCount || !profilesAvailable ? `${requestCount} ${requestCount === 1 ? "request" : "requests"}` : "",
      ].filter(Boolean);
      summary.append(textElement("span", ` · ${counts.join(" · ")}`, "school-directory-count"));
      const emptyLabel = profilesAvailable ? "No accounts or requests on file." : "No requests on file. Accounts are unavailable.";
      const peek = textElement("span", "", "school-directory-peek");
      peek.setAttribute("aria-hidden", "true");
      if (visible.length) {
        for (const person of visible.slice(0, 2)) {
          peek.append(textElement("span", `${person.name} · ${person.status}`));
        }
        if (visible.length > 2) peek.append(textElement("span", `Open for ${visible.length - 2} more`));
      } else {
        peek.textContent = emptyLabel;
      }
      summary.append(peek);
      entry.append(summary);
      if (visible.length) {
        const list = document.createElement("ul");
        for (const person of visible) {
          const item = document.createElement("li");
          item.append(textElement("strong", person.name), textElement("span", ` · ${person.role} · ${person.status}`, "school-directory-role"));
          list.append(item);
        }
        entry.append(list);
      } else {
        entry.append(textElement("p", emptyLabel));
      }
      fragment.append(entry);
    }
    const coverage = profilesAvailable ? "" : " Showing access requests. Account profiles are temporarily unavailable.";
    status.textContent = (count ? `${count} ${count === 1 ? "group" : "groups"} shown.` : "No groups match your search.") + coverage;
    results.replaceChildren(fragment);
  }

  async function load() {
    if (refresh.disabled) return;
    refresh.disabled = true;
    loaded = false;
    status.textContent = "Loading schools and accounts…";
    results.replaceChildren();
    try {
      const [schools, profiles, requests] = await Promise.all([
        listRows("schools", "id,full_name,short_name"),
        fetchProfiles(),
        listRows("school_access_requests", "id,full_name,school_id,school_name,role,approved_role,status,auth_user_id,activated_user_id"),
      ]);
      profilesAvailable = profiles !== null;
      groups = buildGroups(schools, profiles ?? [], requests);
      loaded = true;
      render();
    } catch (error) {
      status.textContent = error.message || "Could not load the school directory.";
    } finally {
      refresh.disabled = false;
    }
  }

  query.addEventListener("input", render);
  filter.addEventListener("change", render);
  refresh.addEventListener("click", load);
  root.addEventListener("toggle", () => { if (root.open && !loaded) void load(); });
  root.hidden = false;
}
