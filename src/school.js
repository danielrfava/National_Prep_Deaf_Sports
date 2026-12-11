import { mountPublicTopNav } from "./components/publicTopNav.js";
import { SPORTS, researchHref } from "./archiveCatalog.js";
import { displayArchiveSeason, escapeHtml, sourceLink } from "./archiveUi.js";
import { getArchiveSchools, getSchoolSeasons, getSchoolSeasonGames, archiveNameKey, archiveDivision, archiveSportForRecord, archiveTeamForRecord, compareArchiveSeasons } from "./services/publicArchiveService.js";
import { ISD_PREVIEW } from "./archivePreviewData.js";

mountPublicTopNav({ active: "schools" });

const params = new URLSearchParams(location.search);
const title = document.querySelector("#schoolTitle");
const details = document.querySelector("#schoolDetails");
const tabs = document.querySelector("#schoolSports");
const seasonSelect = document.querySelector("#schoolSeason");
const status = document.querySelector("#schoolStatus");
const recordHost = document.querySelector("#schoolRecord");
const gamesHost = document.querySelector("#schoolGames");
const research = document.querySelector("#schoolResearch");
const id = params.get("school") || "";
const name = params.get("name") || "";
const requestedSport = params.get("sport") || "";
const preview = ISD_PREVIEW && (id === ISD_PREVIEW.school.id || archiveNameKey(name) === archiveNameKey(ISD_PREVIEW.school.full_name));

seasonSelect.disabled = true;
status.textContent = "Loading the school archive…";

const schools = preview ? [ISD_PREVIEW.school] : await getArchiveSchools().catch(() => null);
const school = schools?.find(item => id ? item.id === id : archiveNameKey(item.full_name) === archiveNameKey(name));

if (!school) {
  title.textContent = schools ? "School not found" : "School archive";
  status.textContent = schools ? "Choose a school in the directory." : "The school directory is temporarily unavailable.";
} else {
  title.textContent = school.full_name;
  document.title = `${school.full_name} | National Prep Deaf Sports`;
  const division = archiveDivision(school.division);
  details.textContent = [school.city, school.state].filter(Boolean).join(", ") +
    (division ? `${school.city || school.state ? " · " : ""}Division ${division.slice(1)}` : "");
  research.href = researchHref({ school: school.id });
  const data = await getSchoolSeasons(school).catch(() => preview ? [ISD_PREVIEW.record] : null);
  if (!data?.length) {
    status.textContent = data ? "No verified team-season records are available yet. Use Research for player records." : "Team-season records are temporarily unavailable.";
  } else {
    const sports = [...new Set(data.map(row => row.sport))].sort();
    const selected = sports.includes(requestedSport) ? requestedSport : sports[0];
    let revision = 0;
    tabs.hidden = false;
    tabs.innerHTML = sports.map(value => {
      const matching = data.find(row => row.sport === value);
      const base = SPORTS.find(sport => sport.id === archiveSportForRecord(matching))?.label || value;
      const category = archiveTeamForRecord(matching);
      const label = category ? `${category === "girls" ? "Girls" : "Boys"} ${base}` : base;
      const href = new URL(location.href);
      href.searchParams.set("sport", value);
      href.searchParams.delete("season");
      return `<a href="${escapeHtml(href.href)}"${selected === value ? ' aria-current="page"' : ""}>${escapeHtml(label)}</a>`;
    }).join("");
    seasonSelect.addEventListener("change", render);

    function seasons() {
      return data.filter(row => row.sport === selected).sort((a, b) => compareArchiveSeasons(a.season, b.season));
    }
    seasonSelect.replaceChildren(...seasons().map(row => new Option(displayArchiveSeason(row.season), row.season)));
    if (seasons().some(row => row.season === params.get("season"))) seasonSelect.value = params.get("season");
    seasonSelect.disabled = false;
    await render();

    async function render() {
      const record = seasons().find(row => row.season === seasonSelect.value);
      if (!record) return;
      const current = ++revision;
      const url = new URL(location.href);
      url.searchParams.set("sport", selected);
      url.searchParams.set("season", record.season);
      history.replaceState(null, "", url);
      const isPreview = record === ISD_PREVIEW?.record;
      status.textContent = isPreview ? "Fall 2026 · verified 8-Man football preview" : displayArchiveSeason(record.season);
      research.href = researchHref({ school: school.id, sport: archiveSportForRecord(record),
        tab: record.sport_variant || archiveTeamForRecord(record) });
      const ties = Number(record.public_ties || 0);
      recordHost.innerHTML = `<h3>${escapeHtml(record.public_wins)}–${escapeHtml(record.public_losses)}${ties ? `–${ties}` : ""}</h3>
        ${record.coach_name ? `<p>Coach ${escapeHtml(record.coach_name)}</p>` : ""}
        ${isPreview ? `<p>${ISD_PREVIEW.yards.Passing.toLocaleString()} passing yards · ${ISD_PREVIEW.yards.Rushing.toLocaleString()} rushing yards</p>` : ""}
        ${sourceLink(record.source_url, "Season source")}`;
      gamesHost.textContent = "Loading game results…";
      try {
        const games = await getSchoolSeasonGames(record);
        if (current !== revision) return;
        if (!games.length) { gamesHost.textContent = "No game results are available for this season."; return; }
        gamesHost.innerHTML = `<div class="archive-table-scroll"><table class="archive-table">
          <thead><tr><th scope="col">Date</th><th scope="col">Opponent</th><th scope="col">Location</th><th scope="col">Result</th></tr></thead>
          <tbody>${games.map(game => {
            const score = game.team_score != null && game.opponent_score != null
              ? `${game.result || ""} ${game.team_score}–${game.opponent_score}`.trim() : "Score unavailable";
            return `<tr><td>${escapeHtml(game.game_date)}</td><th scope="row">${escapeHtml(game.opponent)}</th>
              <td>${escapeHtml(game.location_type || "—")}</td><td>${sourceLink(game.source_url, score) || escapeHtml(score)}</td></tr>`;
          }).join("")}</tbody></table></div>`;
      } catch {
        if (current === revision) gamesHost.textContent = "Game results are temporarily unavailable.";
      }
    }
  }
}
