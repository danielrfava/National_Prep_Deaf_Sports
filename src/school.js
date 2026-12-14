import { isdCoachHref } from "./isdCoachResumes.js";
import { getISDBasketballCoaches } from "./isdCoachHistory.js";
import { mountSchoolLeaderboard } from "./schoolLeaderboard.js";
import { fetchSportsRecords } from "./services/sportsService.js";
import { normalizeFootballFormat } from "./footballFormat.js";
import { resolveSportContext } from "./sportContext.js";
import { mountPublicTopNav } from "./components/publicTopNav.js";
import { SPORTS, researchHref } from "./archiveCatalog.js";
import { displayArchiveSeason, escapeHtml, sourceLink } from "./archiveUi.js";
import { getArchiveSchools, getSchoolSeasons, getSchoolSeasonGames, archiveNameKey, archiveDivision, archiveSportForRecord, archiveTeamForRecord, compareArchiveSeasons } from "./services/publicArchiveService.js";
import { tournamentHref } from "./tournamentPages.js";
import { tournamentFinishesForSchool } from "./tournamentArchiveData.js";
import { ISD_PREVIEW } from "./archivePreviewData.js";

mountPublicTopNav({ active: "schools" });

const params = new URLSearchParams(location.search);
const title = document.querySelector("#schoolTitle");
const details = document.querySelector("#schoolDetails");
const sportNav = document.querySelector("#schoolSports");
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
  const trophyRoom = document.querySelector("#schoolTrophyRoom");
  trophyRoom.href = `./school-championships.html?${new URLSearchParams({ school: school.id })}`;
  trophyRoom.hidden = false;
  renderTournamentFinishes(school.id);
  research.href = researchHref({ school: school.id });
  const [teams, players] = await Promise.allSettled([
    getSchoolSeasons(school),
    fetchSportsRecords("", { schoolId: school.id }),
  ]);
  const teamRows = teams.status === "fulfilled" ? teams.value : preview ? [ISD_PREVIEW.record] : [];
  const playerRows = players.status === "fulfilled" ? players.value : [];
  const competitions = new Map();

  function group(row) {
    const context = resolveSportContext(row.sport, row.gender);
    const sport = archiveSportForRecord(row) || context.sportKey;
    if (!sport || row.competition_level === "junior_varsity" || row.competition_level === "sub_varsity" || !context.isVarsity) return null;
    const gender = sport === "football" ? "" : context.genderKey || archiveTeamForRecord(row);
    const format = sport === "football" ? normalizeFootballFormat(row.sport_variant) : "";
    const key = [sport, gender, format].filter(Boolean).join(":");
    if (!competitions.has(key)) {
      const sportLabel = SPORTS.find(entry => entry.id === sport)?.label || context.sportLabel || sport;
      const formats = { "8-man": "8 on 8", "6-man": "6 on 6", "11-man": "11 on 11 (archive)", unknown: "format unverified" };
      const label = sport === "football" ? `Football · ${formats[format]}` :
        `${gender ? (gender === "girls" ? "Girls " : "Boys ") : ""}${sportLabel}`;
      competitions.set(key, { sport, gender, format, label, teams: new Map(), players: [], aliases: new Set(), coaches: getISDBasketballCoaches(school.id, sport, gender) });
    }
    const competition = competitions.get(key);
    competition.aliases.add(row.sport);
    return competition;
  }

  for (const row of teamRows) group(row)?.teams.set(seasonKey(row.season), row);
  for (const row of playerRows) group(row)?.players.push({ ...row, season: seasonKey(row.season) });

  if (school.id === "isd") {
    group({ sport: "boys-basketball" });
    group({ sport: "girls-basketball" });
  }

  if (!competitions.size) {
    showMissingRecord(teams.status === "rejected" && players.status === "rejected"
      ? "School records are temporarily unavailable." : "No team or player records are on file yet.");
  } else {
    const updateLeaders = mountSchoolLeaderboard(school);
    const ordered = [...competitions].sort(([, a], [, b]) => a.label.localeCompare(b.label, "en", { numeric: true }));
    const requestedFormat = params.get("football_format");
    const requested = ordered.find(([key, item]) =>
      key === requestedSport ||
      ((item.aliases.has(requestedSport) || archiveNameKey(key) === archiveNameKey(requestedSport)) &&
        (!requestedFormat || item.format === requestedFormat)));
    const preferredFootball = requestedSport === "football" && !requestedFormat &&
      ordered.find(([, item]) => item.format === "8-man");
    let activeSport = (preferredFootball || requested || ordered[0])[0];
    let revision = 0;
    const sportLinks = new Map(ordered.map(([key, item]) => {
      const link = document.createElement("a");
      const url = new URL(location.href);
      url.searchParams.set("sport", key);
      url.searchParams.delete("season");
      if (item.format) url.searchParams.set("football_format", item.format);
      else url.searchParams.delete("football_format");
      url.hash = "";
      link.href = url;
      link.textContent = item.label;
      link.addEventListener("click", event => {
        if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (key === activeSport) return;
        history.pushState(null, "", link.href);
        activeSport = key;
        chooseSeason();
      });
      return [key, link];
    }));
    sportNav.replaceChildren(...sportLinks.values());
    document.querySelector("#schoolSportIndex").hidden = false;
    document.querySelector("#schoolSportLayout").classList.add("has-sports");
    document.querySelector("#schoolLeaderboard").hidden = false;
    seasonSelect.addEventListener("change", render);
    window.addEventListener("popstate", () => {
      const restored = new URLSearchParams(location.search);
      if (!competitions.has(restored.get("sport"))) return;
      activeSport = restored.get("sport");
      chooseSeason(seasonKey(restored.get("season")));
    });
    chooseSeason(seasonKey(params.get("season")));

    function chooseSeason(initialSeason = "") {
      const selection = competitions.get(activeSport);
      const selectedLink = sportLinks.get(activeSport);
      for (const link of sportLinks.values()) {
        if (link === selectedLink) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
      }
      if (sportNav.scrollWidth > sportNav.clientWidth) {
        const strip = sportNav.getBoundingClientRect();
        const selected = selectedLink.getBoundingClientRect();
        if (selected.left < strip.left) sportNav.scrollLeft += selected.left - strip.left;
        else if (selected.right > strip.right) sportNav.scrollLeft += selected.right - strip.right;
      }
      document.querySelector("#schoolSeasonTitle").textContent = `${selection.label} season record`;
      const seasonsWithData = new Set([...selection.teams.keys(), ...selection.players.map(row => row.season)].filter(Boolean));
      const seasonsWithRecords = new Set([...seasonsWithData, ...Object.keys(selection.coaches)]);
      const seasons = selectableSchoolSeasons(seasonsWithRecords);
      seasonSelect.replaceChildren(...seasons.map(season => new Option(
        `${displayArchiveSeason(season)}${seasonsWithData.has(season) ? "" : " · records needed"}`, season
      )));
      const latest = seasons.find(season => seasonsWithRecords.has(season));
      seasonSelect.value = seasons.includes(initialSeason) ? initialSeason : latest || seasons[0];
      seasonSelect.disabled = false;
      renderTeamHistory(selection);
      render();
    }

    function renderTeamHistory(selection) {
      const host = document.querySelector("#schoolTeamHistory");
      const seasons = [...new Set([...selection.teams.keys(), ...Object.keys(selection.coaches)])]
        .filter(Boolean).sort(compareArchiveSeasons);
      host.hidden = !seasons.length;
      const program = selection.sport === "basketball" ? selection.gender : selection.sport;
      host.querySelector("#schoolHistoryRows").innerHTML = `<div class="archive-table-scroll"><table class="archive-table">
        <thead><tr><th scope="col">Season</th><th scope="col">Team record</th><th scope="col">Head coach</th></tr></thead>
        <tbody>${seasons.map(season => {
          const row = selection.teams.get(season);
          const coach = selection.coaches[season]?.name || row?.coach_name;
          const resume = coach && isdCoachHref(coach, school.id, program);
          const coachCell = resume
            ? `<a class="archive-text-link" href="${escapeHtml(resume)}">${escapeHtml(coach)}</a>`
            : escapeHtml(coach || "—");
          const record = row?.public_wins != null && row?.public_losses != null
            ? `${row.public_wins}–${row.public_losses}${Number(row.public_ties) ? `–${row.public_ties}` : ""}` : "—";
          const href = new URL(location.href);
          href.searchParams.set("sport", activeSport);
          href.searchParams.set("season", season);
          if (selection.format) href.searchParams.set("football_format", selection.format);
          else href.searchParams.delete("football_format");
          return `<tr><th scope="row"><a class="archive-text-link" data-season="${escapeHtml(season)}" href="${escapeHtml(href.search)}">${escapeHtml(displayArchiveSeason(season))}</a></th>
            <td>${escapeHtml(record)}</td><td>${coachCell}</td></tr>`;
        }).join("")}</tbody></table></div>`;
      host.querySelectorAll("[data-season]").forEach(link => link.addEventListener("click", event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        seasonSelect.value = link.dataset.season;
        render();
        document.querySelector("#schoolSeasonTitle").scrollIntoView({ block: "center" });
      }));
    }

    async function render() {
      const selection = competitions.get(activeSport);
      const season = seasonSelect.value;
      const record = selection.teams.get(season);
      const current = ++revision;
      const coach = selection.coaches[season] || (record?.coach_name ? { name: record.coach_name } : null);
      const coachHost = document.querySelector("#schoolCoach");
      coachHost.hidden = !coach;
      const program = selection.sport === "basketball" ? selection.gender : selection.sport;
      const resumeHref = coach && ["boys", "girls", "football"].includes(program) && isdCoachHref(coach.name, school.id, program);
      const coachName = resumeHref ? `<a class="archive-text-link" href="${escapeHtml(resumeHref)}">${escapeHtml(coach.name)}</a>` : escapeHtml(coach?.name);
      coachHost.innerHTML = coach ? `Coach ${coachName}${coach.source ? ` · ${sourceLink(coach.source, "John Harrell")}` : ""}` : "";
      const url = new URL(location.href);
      url.searchParams.set("sport", activeSport);
      url.searchParams.set("season", season);
      if (selection.format) url.searchParams.set("football_format", selection.format);
      else url.searchParams.delete("football_format");
      history.replaceState(null, "", url);
      updateLeaders({ sport: selection.sport, season, rows: selection.players, unavailable: players.status === "rejected" });

      const sport = selection.gender && selection.sport !== "football" ? `${selection.gender}-${selection.sport}` : selection.sport;
      research.href = researchHref({ school: school.id, sport, tab: selection.format, season });
      if (!record) {
        showMissingRecord(`No verified team record for ${displayArchiveSeason(season)}.`);
        return;
      }
      contribution.hidden = true;
      status.classList.remove("archive-missing");
      const isPreview = record === ISD_PREVIEW?.record;
      status.textContent = isPreview ? "Fall 2026 · verified 8-on-8 football results" : displayArchiveSeason(season);
      const ties = Number(record.public_ties || 0);
      recordHost.innerHTML = `<h3>${escapeHtml(record.public_wins)}–${escapeHtml(record.public_losses)}${ties ? `–${ties}` : ""}</h3>
        ${isPreview ? `<p>${ISD_PREVIEW.yards.Passing.toLocaleString()} passing yards · ${ISD_PREVIEW.yards.Rushing.toLocaleString()} rushing yards</p>` : ""}
        ${sourceLink(record.source_url, "Season source")}
        ${record.game_log_is_partial ? "<p>The NPDS game log for this season is incomplete.</p>" : ""}`;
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

function renderTournamentFinishes(schoolId) {
  const finishes = tournamentFinishesForSchool(schoolId);
  if (!finishes.length) return;
  document.querySelector("#schoolTournamentHistory").hidden = false;
  const columns = ["Year", "Tournament", "Event", "Finish", "Championship coach"];
  document.querySelector("#schoolTournamentRows").innerHTML = `<div class="archive-table-scroll"><table class="archive-table">
    <thead><tr>${columns.map(column => `<th scope="col">${column}</th>`).join("")}</tr></thead>
    <tbody>${finishes.map(({ series, event, year, place, coach }) => {
      const query = new URLSearchParams({ event: event.id, year });
      return `<tr><td>${year}</td>
        <th scope="row"><a class="archive-text-link" href="./${tournamentHref(series.id)}?${escapeHtml(query)}#regionalResults">${escapeHtml(series.label)}</a></th>
        <td>${escapeHtml(event.label)}</td><td>${["Champion", "Runner-up", "Third"][place - 1]}</td>
        <td>${escapeHtml(coach || "—")}</td></tr>`;
    }).join("")}</tbody></table></div>`;
}

function seasonKey(value) {
  const season = String(value || "").trim();
  const range = /^(\d{2}|\d{4})\s*[-–/]\s*(\d{2}|\d{4})$/.exec(season);
  return range ? `${range[1].slice(-2)}-${range[2].slice(-2)}` : season;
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
  if (accent) document.body.style.setProperty("--school-accent", accent);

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
  const existing = [...records];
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
