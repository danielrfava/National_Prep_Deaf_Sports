import { getArchiveSchools, archiveDivision } from "./services/publicArchiveService.js";
import { mountPublicTopNav } from "./components/publicTopNav.js";
import { schoolHref } from "./archiveCatalog.js";
import { escapeHtml } from "./archiveUi.js";

mountPublicTopNav({ active: "schools" });

const status = document.querySelector("#schoolsStatus");
const grid = document.querySelector("#schoolsGrid");
const query = document.querySelector("#schoolDirectoryQuery");
const division = document.querySelector("#schoolDirectoryDivision");
const schools = await getArchiveSchools().catch(() => null);

if (!schools) {
  status.textContent = "The school directory is temporarily unavailable.";
} else {
  query.addEventListener("input", render);
  division.addEventListener("change", render);
  render();
}

function render() {
  const term = query.value.trim().toLowerCase();
  const filtered = schools.filter(school => {
    const matches = [school.full_name, school.short_name, school.city, school.state, school.conference]
      .some(value => String(value || "").toLowerCase().includes(term));
    return matches && (!division.value || archiveDivision(school.division) === division.value);
  });
  status.textContent = filtered.length ? `${filtered.length} ${filtered.length === 1 ? "school" : "schools"}` : "No schools match.";
  grid.innerHTML = [["d1", "Division 1"], ["d2", "Division 2"], ["", "Division unlisted"]].map(([key, label]) => {
    const divisions = filtered.filter(school => archiveDivision(school.division) === key);
    if (!divisions.length) return "";
    const groups = [...new Set(divisions.map(school => school.conference?.trim() || ""))]
      .sort((a, b) => a && b ? a.localeCompare(b) : a ? -1 : 1);
    return `<section><h2>${label}</h2>${groups.map(group => `
      <h3>${escapeHtml(group || "Conference unlisted")}</h3>
      <ul class="archive-directory-list">${divisions.filter(school => (school.conference?.trim() || "") === group).map(school =>
        `<li><a href="${schoolHref(school.id)}">${escapeHtml(school.full_name || school.short_name || school.id)}</a></li>`
      ).join("")}</ul>`).join("")}</section>`;
  }).join("");
}
