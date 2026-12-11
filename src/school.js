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
const contribution = document.querySelector("#schoolContribution");
// ISD athletics and the official Fremont and Riverside school sites.
const verifiedSchoolLogos = {
  "csd-fremont": "https://www.csdeagles.com/pics/eagle_logo.png",
  "csd-riverside": "https://www.csdr-cde.ca.gov/images/smallcsdrlogowsver1.png",
  isd: "https://static.eventlink.com/public/global/7c5f11a6-f40c-49ee-8053-0df22abd8f1a/logo.png",
};

const schoolAccents = new Map([
  ["orange and black", "#ffab70"],
  ["scarlet and grey", "#ff9a99"],
  ["red, white and dark blue", "#ffa4a0"],
  ["blue and white", "#9bc6ff"],
]);
const id = params.get("school") || "";
const name = params.get("name") || "";
const requestedSport = params.get("sport") || "";
const preview = ISD_PREVIEW && (id === ISD_PREVIEW.school.id || archiveNameKey(name) === archiveNameKey(ISD_PREVIEW.school.full_name));

seasonSelect.disabled = true;
status.textContent = "Loading the school archive…";

const schools = await getArchiveSchools().catch(() => preview ? [ISD_PREVIEW.school] : null);
const school = schools?.find(item => id ? item.id === id : archiveNameKey(item.full_name) === archiveNameKey(name));

if (!school) {
  title.textContent = schools ? "School not found" : "School archive";
  status.textContent = schools ? "Choose a school in the directory." : "The school directory is temporarily unavailable.";
} else {
  title.textContent = school.full_name;
  document.title = `${school.full_name} | National Prep Deaf Sports`;
  const division = archiveDivision(school.division);
  details.textContent = [
    school.mascot,
    [school.city, school.state].filter(Boolean).join(", "),
    division ? `Division ${division.slice(1)}` : "",
  ].filter(Boolean).join(" · ");
  renderSchoolIdentity(school);
  research.href = researchHref({ school: school.id });
  const data = await getSchoolSeasons(school).catch(() => preview ? [ISD_PREVIEW.record] : null);
  if (!data?.length) {
    if (data) {
      showMissingRecord("No verified team-season records are available yet.");
    } else {
      status.textContent = "Team-season records are temporarily unavailable.";
    }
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

    const records = new Map(data.filter(row => row.sport === selected).map(row => [row.season, row]));
    const seasonKeys = selectableSchoolSeasons(records);
    seasonSelect.replaceChildren(...seasonKeys.map(season => new Option(
      `${displayArchiveSeason(season)}${records.has(season) ? "" : " · records needed"}`, season
    )));
    if (seasonKeys.includes(params.get("season"))) seasonSelect.value = params.get("season");
    seasonSelect.disabled = false;
    await render();

    async function render() {
      const season = seasonSelect.value;
      const record = records.get(season);
      const current = ++revision;
      const url = new URL(location.href);
      url.searchParams.set("sport", selected);
      url.searchParams.set("season", season);
      history.replaceState(null, "", url);
      if (!record) {
        showMissingRecord(`Records for ${displayArchiveSeason(season)} are still needed.`);
        return;
      }
      contribution.hidden = true;
      status.classList.remove("archive-missing");
      const isPreview = record === ISD_PREVIEW?.record;
      status.textContent = isPreview ? "Fall 2026 · verified 8-Man football preview" : displayArchiveSeason(record.season);
      research.href = researchHref({ school: school.id, sport: archiveSportForRecord(record),
        tab: record.sport_variant || archiveTeamForRecord(record) });
      const ties = Number(record.public_ties || 0);
      recordHost.innerHTML = `<h3>${escapeHtml(record.public_wins)}–${escapeHtml(record.public_losses)}${ties ? `–${ties}` : ""}</h3>
        ${record.coach_name ? `<p>Coach ${escapeHtml(record.coach_name)}</p>` : ""}
        ${isPreview ? `<p>${ISD_PREVIEW.yards.Passing.toLocaleString()} passing yards · ${ISD_PREVIEW.yards.Rushing.toLocaleString()} rushing yards</p>` : ""}
        ${sourceLink(record.source_url, "Season source")}`;
      gamesHost.classList.remove("archive-missing");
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

function renderSchoolIdentity(school) {
  const mark = document.querySelector("#schoolMark");
  const initials = document.querySelector("#schoolInitials");
  const logo = document.querySelector("#schoolLogo");
  const colors = document.querySelector("#schoolColors");
  initials.textContent = String(school.short_name || school.id).replace(/[^a-z0-9]/gi, "").slice(0, 5).toUpperCase();
  mark.hidden = false;
  const colorName = String(school.colors || "").trim();
  const accent = schoolAccents.get(colorName.toLowerCase());
  if (colorName) {
    colors.textContent = colorName;
    colors.hidden = false;
  }
  if (accent) document.body.style.setProperty("--archive-accent", accent);

  const officialLogo = Object.hasOwn(verifiedSchoolLogos, school.id) ? verifiedSchoolLogos[school.id] : "";
  const localLogo = /^\/logos\/[a-z0-9_-]+\.(?:png|jpe?g|webp)$/i.test(school.logo_path || "") ? school.logo_path : "";
  const logoUrl = officialLogo || localLogo;
  if (!logoUrl) return;
  logo.addEventListener("load", () => {
    logo.hidden = false;
    initials.hidden = true;
  }, { once: true });
  logo.src = logoUrl;
}

function selectableSchoolSeasons(records) {
  const today = new Date();
  const currentYear = today.getFullYear() - (today.getMonth() < 6 ? 1 : 0);
  const seasonKey = year => `${String(year).slice(-2)}-${String(year + 1).slice(-2)}`;
  const existing = [...records.keys()];
  const years = existing.filter(value => /^\d{2}-\d{2}$/.test(value))
    .map(value => Number(displayArchiveSeason(value).slice(0, 4)));
  const first = Math.max(1951, Math.min(currentYear, ...years));
  const datedSeasons = Array.from({ length: currentYear - first + 1 }, (_, index) => seasonKey(currentYear - index));
  return [...new Set([...existing, ...datedSeasons])].sort(compareArchiveSeasons);
}

function showMissingRecord(message) {
  status.textContent = message;
  status.classList.add("archive-missing");
  contribution.hidden = false;
  recordHost.replaceChildren();
  gamesHost.classList.add("archive-missing");
  gamesHost.textContent = "No game results are on file.";
}
