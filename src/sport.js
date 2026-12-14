import { mountPublicTopNav } from "./components/publicTopNav.js";
import { SPORTS, researchHref, schoolHref, sportsHref } from "./archiveCatalog.js";
import { displayArchiveSeason, escapeHtml } from "./archiveUi.js";
import { getArchiveSchools, getSportSeasons, archiveNameKey, archiveDivision, winsPercentage, compareArchiveSeasons } from "./services/publicArchiveService.js";
import { ISD_PREVIEW } from "./archivePreviewData.js";

mountPublicTopNav({ active: "sports" });

const params = new URLSearchParams(location.search);
const sport = SPORTS.find(item => item.id === params.get("sport")) || SPORTS.find(item => item.id === "football");
const tab = sport.choices?.find(([id]) => id === params.get("tab")) || sport.choices?.[0];
const title = document.querySelector("#sportTitle");
const description = document.querySelector("#sportDescription");
const tabs = document.querySelector("#sportTabs");
const status = document.querySelector("#standingStatus");
const seasonPicker = document.querySelector("#standingSeasons");
const seasonList = document.querySelector("#standingSeasonList");
const newer = document.querySelector("#newerSeasons");
const older = document.querySelector("#olderSeasons");
let selectedSeason = "";
const divisionSelect = document.querySelector("#standingDivision");
const standings = document.querySelector("#standings");
const research = document.querySelector("#sportResearch");
const schoolDirectory = document.querySelector("#sportSchoolDirectory");
const schoolStatus = document.querySelector("#sportSchoolStatus");
const schoolLinks = document.querySelector("#sportSchoolLinks");

title.textContent = sport.label;
document.title = `${sport.label} | National Prep Deaf Sports`;
description.textContent = tab ? `${tab[1]} · Team records by season and division` : "Team records by season and division.";

if (sport.choices) {
  tabs.hidden = false;
  tabs.innerHTML = sport.choices.map(([id, label]) => {
    const href = new URL(sportsHref(sport.id, id), location.href);
    for (const key of ["season", "division"]) {
      if (params.has(key)) href.searchParams.set(key, params.get(key));
    }
    return `<a href="${escapeHtml(href.href)}"${id === tab[0] ? ' aria-current="page"' : ""}>${escapeHtml(label)}</a>`;
  }).join("");
}

const facts = sport.id === "basketball"
  ? tab[0] === "boys"
    ? ["Indiana put up 95 points in a Clerc Classic boys game in 2004."]
    : ["Maryland scored 80 points in a Clerc Classic girls game in 2000."]
  : sport.id === "football" && tab[0] === "8-man" && ISD_PREVIEW
    ? ["ISD finished its fall 2026 season 5–3.", "ISD recorded 964 passing yards in fall 2026.", "ISD recorded 1,276 rushing yards in fall 2026."]
    : [];
if (facts.length) {
  const panel = document.querySelector("#archiveHighlight");
  const fact = document.querySelector("#highlightText");
  const next = document.querySelector("#highlightNext");
  let index = 0;
  panel.hidden = false;
  fact.textContent = facts[index];
  next.hidden = facts.length < 2;
  next.addEventListener("click", () => {
    index = (index + 1) % facts.length;
    fact.textContent = facts[index];
  });
}

const hasDivisions = sport.id !== "track-field";
divisionSelect.closest("label").hidden = !hasDivisions;
divisionSelect.value = hasDivisions ? archiveDivision(params.get("division")) : "";
research.href = researchHref({ sport: sport.id, tab: tab?.[0] });
status.textContent = "Loading standings…";

const [seasonRequest, schoolRequest] = await Promise.allSettled([
  getSportSeasons(sport.id, tab?.[0]),
  getArchiveSchools(),
]);
const schools = schoolRequest.value || [];
const byName = new Map(schools.map(school => [archiveNameKey(school.full_name), school]));
const byId = new Map(schools.map(school => [school.id, school]));

if (seasonRequest.status === "rejected") {
  status.textContent = "Standings are temporarily unavailable.";
  schoolDirectory.querySelector("h2").textContent = "School directory";
  divisionSelect.addEventListener("change", () => renderSchoolDirectory([]));
  renderSchoolDirectory([]);
} else {
  const requestedSeason = params.get("season");
  const seasons = [...new Set(seasonRequest.value.map(row => row.season).concat(requestedSeason || []).filter(Boolean))]
    .sort(compareArchiveSeasons);
  selectedSeason = requestedSeason || seasons[0] || "";
  mountSeasonStrip(seasons);
  divisionSelect.addEventListener("change", render);
  render();
}

function mountSeasonStrip(seasons) {
  if (!seasons.length) return;
  seasonPicker.hidden = false;
  const buttons = seasons.map(season => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = displayArchiveSeason(season);
    button.setAttribute("aria-pressed", String(season === selectedSeason));
    button.addEventListener("click", () => {
      seasonList.querySelector('[aria-pressed="true"]')?.setAttribute("aria-pressed", "false");
      button.setAttribute("aria-pressed", "true");
      selectedSeason = season;
      render();
    });
    return button;
  });
  seasonList.replaceChildren(...buttons);

  function updateArrows() {
    const overflow = seasonList.scrollWidth > seasonList.clientWidth + 1;
    newer.disabled = !overflow || seasonList.scrollLeft <= 1;
    older.disabled = !overflow || seasonList.scrollLeft + seasonList.clientWidth >= seasonList.scrollWidth - 1;
  }
  newer.addEventListener("click", () => seasonList.scrollBy({ left: -seasonList.clientWidth * .8 }));
  older.addEventListener("click", () => seasonList.scrollBy({ left: seasonList.clientWidth * .8 }));
  seasonList.addEventListener("scroll", updateArrows, { passive: true });
  new ResizeObserver(updateArrows).observe(seasonList);

  const active = buttons[seasons.indexOf(selectedSeason)];
  if (active && active.offsetLeft + active.offsetWidth > seasonList.clientWidth) {
    seasonList.scrollLeft = active.offsetLeft - Math.round(seasonList.clientWidth / 2);
  }
  updateArrows();
}

function render() {
  const season = selectedSeason;
  const division = divisionSelect.value;
  const url = new URL(location.href);
  for (const [key, value] of [["season", season], ["division", division]]) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  history.replaceState(null, "", url);
  tabs.querySelectorAll("a").forEach(link => {
    const destination = new URL(link.href);
    for (const [key, value] of [["season", season], ["division", division]]) {
      if (value) destination.searchParams.set(key, value);
      else destination.searchParams.delete(key);
    }
    link.href = destination;
  });
  research.href = researchHref({ sport: sport.id, tab: tab?.[0], season });

  const rows = seasonRequest.value.filter(row => row.season === season).map(row => ({
    ...row,
    school: byId.get(row.school_id) || byName.get(archiveNameKey(row.school_name)),
    percentage: winsPercentage(row),
  })).filter(row => !division || archiveDivision(row.school?.division) === division)
    .sort((a, b) => (b.percentage ?? -1) - (a.percentage ?? -1) || a.school_name.localeCompare(b.school_name));

  renderSchoolDirectory(rows);

  if (!rows.length) {
    status.textContent = tab?.[0] === "11-man" ? "No verified 11-Man results for this selection." : "No verified team records for this selection.";
    standings.replaceChildren();
    return;
  }
  status.textContent = `${rows.length} ${rows.length === 1 ? "team" : "teams"} with published records.${
    tab?.[0] === "unknown" ? " Football format is unverified for these records." : ""}${
    rows.some(row => row.archive_snapshot) ? " Includes MaxPreps team records captured December 14, 2026." : ""}`;
  const football = sport.id === "football";
  standings.innerHTML = `<div class="archive-table-scroll"><table class="archive-table">
    <thead><tr><th scope="col">School</th><th scope="col">W</th><th scope="col">L</th>
    ${football ? '<th scope="col">T</th>' : ""}<th scope="col">Win %</th>
    ${football ? '<th scope="col">Points/G</th><th scope="col">Allowed/G</th>' : ""}</tr></thead>
    <tbody>${rows.map(row => {
      const href = new URL(row.school ? schoolHref(row.school.id) : `school.html?name=${encodeURIComponent(row.school_name)}`, location.href);
      href.searchParams.set("sport", row.sport);
      href.searchParams.set("season", row.season);
      if (football) href.searchParams.set("football_format", tab[0]);
      return `<tr><th scope="row"><a href="${escapeHtml(href.href)}">${escapeHtml(row.school_name)}</a></th>
        <td>${escapeHtml(row.public_wins ?? "—")}</td><td>${escapeHtml(row.public_losses ?? "—")}</td>
        ${football ? `<td>${escapeHtml(row.public_ties ?? "—")}</td>` : ""}
        <td>${row.percentage === null ? "—" : (row.percentage * 100).toFixed(1) + "%"}</td>
        ${football ? `<td>${row.gameCount ? (row.scored / row.gameCount).toFixed(1) : "—"}</td>
        <td>${row.gameCount ? (row.allowed / row.gameCount).toFixed(1) : "—"}</td>` : ""}</tr>`;
    }).join("")}</tbody></table></div>`;
}

function renderSchoolDirectory(rows) {
  const rankedSchools = new Set(rows.map(row => row.school?.id).filter(Boolean));
  const directory = schools.filter(school => !rankedSchools.has(school.id)
    && (!divisionSelect.value || archiveDivision(school.division) === divisionSelect.value));
  schoolDirectory.hidden = !directory.length && schoolRequest.status === "fulfilled";
  schoolStatus.textContent = schoolRequest.status === "rejected"
    ? "The school directory is temporarily unavailable."
    : "Browse school profiles for available records across seasons.";
  schoolLinks.innerHTML = directory.map(school =>
    `<li><a href="${schoolHref(school.id)}">${escapeHtml(school.full_name)}</a></li>`
  ).join("");
}
