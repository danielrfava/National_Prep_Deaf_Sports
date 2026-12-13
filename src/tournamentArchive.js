import { mountTournamentTabs } from "./components/tournamentTabs.js";
import { springTournamentResults } from "./springTournamentResults.js";
import { escapeHtml } from "./archiveUi.js";
import { mountPublicTopNav } from "./components/publicTopNav.js";
import { TOURNAMENT_PAGES, tournamentHref } from "./tournamentPages.js";
import { tournamentArchive } from "./tournamentArchiveData.js";
import { bergStandings, gpsd2024Standings, wsbcBasketballGames, masonBasketballGames, bergMeetRecords, cssdMeetRecords } from "./tournamentEditionData.js";

const index = document.querySelector("#tournamentIndex");
const title = document.querySelector("#tournamentTitle");
const overview = document.querySelector("#tournamentOverview");
const eventSelect = document.querySelector("#tournamentEvent");
const editionSelect = document.querySelector("#tournamentEdition");
const results = document.querySelector("#tournamentResults");
const tabs = document.querySelector("#tournamentTabs");
const coaches = document.querySelector("#tournamentCoaches");
const schools = document.querySelector("#tournamentSchools");
const records = document.querySelector("#tournamentMeetRecords");
let refreshTabs;
const url = new URL(location.href);
const pathSeries = TOURNAMENT_PAGES.find(page =>
  page.href.startsWith("tournament/") && `/${page.href}` === url.pathname.replace(/\/$/, ""))?.id;
const series = tournamentArchive.find(item => item.id === (pathSeries || url.searchParams.get("series")))
  || tournamentArchive.find(item => item.id === "esdaa");

mountPublicTopNav({ active: "tournaments", basePath: "/", tournament: pathSeries || "all" });

if (pathSeries) {
  document.title = `${series.title} | National Prep Deaf Sports`;
  document.querySelector("#tournamentPageTitle").textContent = series.title;
  const archiveLink = document.querySelector("#tournamentPageLink");
  archiveLink.href = "/tournament-archive.html";
  archiveLink.textContent = "All tournaments";
}

const descriptions = {
  "berg-seeger": "A national Deaf prep track and field meet named for Thomas O. Berg and Ruth T. Seeger.",
  cssd: "The Central States Schools for the Deaf tournament began with basketball in 1925 at Indiana School for the Deaf. The eastern tournament kept the CSSD name when the western tournament became GPSD in 1989.",
  esdaa: "The Eastern Schools for the Deaf Athletic Association kept separate Division I and Division II records for some sports. The archive includes results from both divisions where published.",
  gpsd: "The Great Plains Schools for the Deaf conference formed in 1989. Its members compete in regional tournaments.",
  hoy: "The Hoy archive includes historical baseball champions and softball results. Hoy softball shared its April weekend with National Deaf Boys Volleyball in 2025 and 2026.",
  "boys-volleyball": "The National Deaf Boys Volleyball Tournament shared its April weekend with Hoy softball in 2025 and 2026.",
};

index.innerHTML = [...tournamentArchive].sort((a, b) => a.label.localeCompare(b.label)).map(item => {
  const href = `/${tournamentHref(item.id)}`;
  return `<a href="${href}"${item === series ? ' aria-current="page"' : ""}>${escapeHtml(item.label)}</a>`;
}).join("");
title.textContent = pathSeries ? "Results and records" : series.title;
overview.textContent = descriptions[series.id] || "";
overview.hidden = !overview.textContent;

eventSelect.replaceChildren(...series.events.map(event => new Option(event.label, event.id)));
if (series.events.some(event => event.id === url.searchParams.get("event"))) {
  eventSelect.value = url.searchParams.get("event");
}

chooseEvent(url.searchParams.get("year"));
refreshTabs = mountTournamentTabs(tabs, {
  scrollTarget: document.querySelector(".tournament-workspace"),
  onSelect: panel => {
    editionSelect.closest("label").hidden = panel.id !== "regionalResults" || !editionSelect.options.length;
  },
});
eventSelect.addEventListener("change", () => chooseEvent());
editionSelect.addEventListener("change", showResults);

function chooseEvent(requestedYear) {
  const event = series.events.find(item => item.id === eventSelect.value);
  const springYears = Object.keys(springTournamentResults[series.id]?.[event.id] || {});
  const years = [...new Set([...event.rows.map(([year]) => String(year)), ...springYears])]
    .sort((a, b) => Number(b) - Number(a));
  editionSelect.replaceChildren(...years.map(year => new Option(year, year)));
  if (years.length) editionSelect.append(new Option("All editions", "all"));
  editionSelect.closest("label").hidden = !years.length;
  if (requestedYear === "all" || years.includes(requestedYear)) editionSelect.value = requestedYear;
  showResults();
}

function showResults() {
  const event = series.events.find(item => item.id === eventSelect.value);
  const year = editionSelect.value;
  if (pathSeries) url.searchParams.delete("series");
  else url.searchParams.set("series", series.id);
  url.searchParams.set("event", event.id);
  if (year) url.searchParams.set("year", year);
  else url.searchParams.delete("year");
  url.hash = location.hash;
  history.replaceState(null, "", url);
  const group = event.id.split("-")[0];
  const meetRecords = series.id === "cssd" ? cssdMeetRecords[group] : series.id === "berg-seeger" ? bergMeetRecords[group] : null;
  renderArchiveViews(event, meetRecords);

  if (event.id === "basketball-history") {
    results.innerHTML = tournamentTable("CSSD basketball timeline", ["Year", "Milestone"], [
      [1925, "First tournament hosted by Indiana School for the Deaf."],
      [1941, "Tournament suspended during World War II."],
      [1971, "Illinois School for the Deaf coach Mike Moore revived the tournament."],
      [1980, "Girls teams joined the tournament at Missouri School for the Deaf."],
      [1989, "The eastern tournament kept the CSSD name. The western tournament became GPSD."],
    ]) + sourceCredit(event.source);
    return;
  }

  const rows = year === "all" ? event.rows : event.rows.filter(row => String(row[0]) === year);
  const columns = ["Year", "Champion", "Host", "Runner-up", "Third", "Championship coach"];
  const visible = columns.map((_, i) => i).filter(i => rows.some(row => row[i]));
  const [edition] = rows;
  const showEdition = edition && year !== "all";
  const details = showEdition ? edition.slice(2).map((value, i) => value
    ? `<div><dt>${columns[i + 2]}</dt><dd>${escapeHtml(value)}</dd></div>` : "").join("") : "";
  const feature = showEdition ? `<div class="tournament-feature">
    <div><p class="tournament-feature-label">${escapeHtml(year)} · ${escapeHtml(event.label)} champion</p>
      <p class="tournament-feature-title">${escapeHtml(edition[1])}</p></div>
    ${details ? `<dl>${details}</dl>` : ""}
  </div>` : "";
  const seasonTable = year === "all" && rows.length ? tournamentTable(event.label + " champions",
    visible.map(i => columns[i]), rows.map(row => visible.map(i => row[i]))) : "";
  const games = gameResults(series.id, event.id, year);
  const standings = series.id === "berg-seeger" ? bergStandings[event.id]?.[year]
    : series.id === "gpsd" && year === "2024" ? gpsd2024Standings[event.id] : null;
  const springEditions = springTournamentResults[series.id]?.[event.id] || {};
  const springResults = Object.entries(springEditions)
    .filter(([editionYear]) => year === "all" || year === editionYear)
    .sort(([a], [b]) => Number(b) - Number(a))
    .map(([editionYear, game]) => {
      const meta = [game.dates, game.host].filter(Boolean).join(" · ");
      const note = event.rows.some(([titleYear]) => String(titleYear) === editionYear)
        ? "Published tournament scores shown below."
        : "Published tournament scores shown below. The champion is unconfirmed.";
      return tournamentTable(`${editionYear} game results`,
        ["Date", "Round", "Team", "Score", "Opponent", "Score"], game.rows, [3, 5], false,
        `<p>${escapeHtml(meta)}. ${escapeHtml(note)}</p>`) + sourceCredit(game.source);
    }).join("");
  results.innerHTML = feature + seasonTable + springResults + (rows.length ? sourceCredit(event.source) : "")
    + (games ? tournamentTable("Game results", ["Round", "Team", "Score", "Opponent", "Score"], games.rows, [2, 4]) + sourceCredit(games.source) : "")
    + (standings ? tournamentTable("Team standings", ["Place", "School", "Points"], standings, [2], true) + sourceCredit("USA Deaf Track & Field") : "");
}

function renderArchiveViews(event, meetRecords) {
  const coachRows = event.rows.filter(row => row[5]).map(([year, champion, , , , coach]) => [coach, champion, year]);
  const counts = new Map();
  for (const [, champion, , runnerUp, third] of event.rows) {
    [champion, runnerUp, third].forEach((school, place) => {
      if (!school) return;
      if (!counts.has(school)) counts.set(school, [0, 0, 0]);
      counts.get(school)[place]++;
    });
  }
  const schoolRows = [...counts].sort(([a, aCounts], [b, bCounts]) =>
    bCounts[0] - aCounts[0] || bCounts[1] - aCounts[1] || a.localeCompare(b))
    .map(([school, finishes]) => [school, ...finishes]);

  const views = [
    [coaches, coachRows.length, () => tournamentTable("Championship coaches by year",
      ["Coach", "School", "Year"], coachRows) + sourceCredit(event.source)],
    [schools, schoolRows.length, () => tournamentTable("School finishes across editions",
      ["School", "Titles", "Runner-up", "Third"], schoolRows, [1, 2, 3],
      "<p>Totals cover the finishes recorded in the archive for this event.</p>") + sourceCredit(event.source)],
    [records, meetRecords?.length, () => tournamentTable("Meet record book",
      ["Event", "Mark", "Athlete or relay", "Date", "Location"], meetRecords, [1]) + sourceCredit("USA Deaf Track & Field")],
  ];

  for (const [panel, available, render] of views) {
    tabs.querySelector(`[href="#${panel.id}"]`).hidden = !available;
    panel.innerHTML = available ? render() : "";
  }
  refreshTabs?.();
}

function gameResults(seriesId, eventId, year) {
  const group = eventId.split("-")[0];
  if (seriesId === "western-states" && year === "2024") {
    return { rows: wsbcBasketballGames[group], source: "2024 Western States Basketball Classic host results" };
  }
  if (seriesId === "mason-dixon" && year === "2025" && eventId.endsWith("-basketball")) {
    return { rows: masonBasketballGames[group], source: "2025 Mason-Dixon host results" };
  }
  return null;
}

function tournamentTable(label, columns, rows, numbers = [], showPodium = false, intro = "") {
  return `<h3>${escapeHtml(label)}</h3>${intro}
    <div class="archive-table-scroll" role="region" tabindex="0" aria-label="${escapeHtml(label)}">
      <table class="archive-table">
        <thead><tr>${columns.map(column => `<th scope="col">${escapeHtml(column)}</th>`).join("")}</tr></thead>
        <tbody>${rows.map(([first, ...values], i) => `<tr${showPodium && first > 3 && rows[i - 1]?.[0] <= 3 ? ' class="tournament-after-podium"' : ""}>
          <th scope="row">${escapeHtml(first)}</th>${values.map((value, column) =>
            `<td${numbers.includes(column + 1) ? ' class="tournament-score"' : ""}>${escapeHtml(value || (value === 0 ? "0" : "—"))}</td>`).join("")}</tr>`).join("")}
        </tbody>
      </table>
    </div>`;
}

function sourceCredit(source) {
  return `<p class="archive-source-credit">Data source · ${escapeHtml(source)}</p>`;
}
