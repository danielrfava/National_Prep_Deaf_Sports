import { isdCoachHref } from "./isdCoachResumes.js";
import { mountPublicTopNav } from "./components/publicTopNav.js";
import { escapeHtml } from "./archiveUi.js";

mountPublicTopNav({ active: "tournaments", tournament: "clerc-classic" });

const get = id => document.getElementById(id);
const escape = escapeHtml;
const eventName = { boys: "Boys basketball", girls: "Girls basketball", cheer: "Cheer" };
const percentage = new Intl.NumberFormat("en-US", { style: "percent", minimumFractionDigits: 1 });
const points = new Intl.NumberFormat("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function table(label, headings, rows) {
  return `<div class="archive-table-scroll" role="region" aria-label="${escape(label)}" tabindex="0">
    <table class="archive-table">
      <thead><tr>${headings.map(heading => `<th scope="col">${escape(heading)}</th>`).join("")}</tr></thead>
      <tbody>${rows.join("")}</tbody>
    </table>
  </div>`;
}

// Cells containing links or disclosure controls are constructed by the caller.
function row(cells, className = "") {
  const [heading, ...details] = cells;
  return `<tr${className ? ` class="${className}"` : ""}><th scope="row">${heading}</th>${details.map(cell => `<td>${cell}</td>`).join("")}</tr>`;
}

function rankGames(games) {
  const teams = new Map();
  for (const { teams: matchup, scores, round } of games) {
    const winner = scores[0] > scores[1] ? 0 : 1;
    const firstPlace = round === "Championship" ? 1 : Number(/^(\d+)(?:rd|th) \/ \d+th Place$/.exec(round)?.[1]);
    matchup.forEach((school, index) => {
      const team = teams.get(school) ?? { school, wins: 0, losses: 0, points: 0 };
      if (index === winner) team.wins++;
      else team.losses++;
      team.points += scores[index];
      if (firstPlace) team.place = firstPlace + Number(index !== winner);
      teams.set(school, team);
    });
  }
  return [...teams.values()].sort((a, b) => (a.place ?? Infinity) - (b.place ?? Infinity));
}

function mountDirectory(data) {
  const schoolName = code => data.schools[code] ?? code;
  const edition = get("clercEdition");
  const event = get("clercEvent");
  const coachEvent = get("clercCoachEvent");
  const standingsEvent = get("clercStandingsEvent");
  const recordsEvent = get("clercRecordsEvent");
  const recordType = get("clercRecordType");

  function renderEdition() {
    const year = Number(edition.value);
    const selected = data.editions.find(item => item.year === year);
    const label = eventName[event.value];
    const results = get("clercEditionResults");
    const host = `<div class="clerc-edition-heading">
      <div><p class="clerc-note">Edition ${escape(selected.edition)} · ${year}</p><h3>${escape(label)}</h3></div>
      <p><strong>Host</strong><br />${escape(schoolName(selected.host))} · ${escape(selected.city)}</p>
    </div>`;
    if (!selected.podiums) {
      results.innerHTML = host + '<p>Upcoming edition. Results will be available after the tournament.</p>';
      return;
    }
    const games = (data.results[year] ?? []).filter(game => game.event === event.value);
    const podium = selected.podiums[event.value];
    const podiumPanel = `<ol class="clerc-podium" aria-label="${escape(label)} podium">
      ${podium.map((school, index) => `<li><span>${["Champion", "Runner-up", "Third place"][index]}</span><strong>${escape(school ?? "Unavailable")}</strong></li>`).join("")}
    </ol>`;
    if (!games.length) {
      results.innerHTML = host + podiumPanel +
        (event.value === "cheer" ? "" : '<p class="clerc-note">Game scores and full placings are available for 2024–2026.</p>');
      return;
    }

    const teams = rankGames(games);
    const places = teams.map(team => row([
      team.place ?? "—", escape(team.school), team.wins, team.losses, points.format(team.points / (team.wins + team.losses)),
    ], team.place === 4 ? "clerc-after-podium" : ""));
    const scores = games.map(game => row([
      escape(game.round), escape(game.teams[0]), game.scores.join("–"), escape(game.teams[1]),
    ]));
    results.innerHTML = host + podiumPanel + table(`${year} ${label} placements`, ["Place", "School", "W", "L", "PPG"], places) +
      `<details class="clerc-game-results"><summary>All ${games.length} game scores</summary>
        ${table(`${year} ${label} scores`, ["Round", "Team", "Score", "Opponent"], scores)}
      </details>` + (year === 2024 && event.value === "girls"
        ? '<p class="clerc-note">Maryland took third in 2024 based on its 54–44 win over Model in the placement game.</p>' : "");
  }

  function renderCoaches() {
    const selected = coachEvent.value;
    const coaches = data.coaches
      .map(coach => ({ ...coach, titles: coach.titles.filter(title => !selected || title.event === selected) }))
      .filter(coach => coach.titles.length)
      .sort((a, b) => b.titles.length - a.titles.length || a.name.localeCompare(b.name));
    const rows = coaches.map(coach => {
      const years = [...coach.titles].sort((a, b) => b.year - a.year);
      const titles = years.map(title => `<li>${title.year} · ${escape(eventName[title.event])} · ${escape(schoolName(title.school))}</li>`);
      const isdTitle = years.find(title => title.school === "ISD" && ["boys", "girls"].includes(title.event));
      const resume = isdTitle ? isdCoachHref(coach.name, "isd", isdTitle.event) : "";
      const details = `<details><summary>${escape(coach.name)}</summary><ul class="clerc-coach-titles">${titles.join("")}</ul>
        ${resume ? `<p><a class="archive-text-link" href="${escape(resume)}">NPDS coach résumé</a></p>` : ""}</details>`;
      const events = [...new Set(years.map(title => eventName[title.event]))].join(", ");
      return row([details, years.length, escape(events), [...new Set(years.map(title => title.year))].join(", ")]);
    });
    get("clercCoaches").innerHTML = table("Coach championships", ["Coach", "Titles", "Events", "Years"], rows);
  }

  function renderStandings() {
    const entries = [...data.basketball[standingsEvent.value].standings]
      .sort((a, b) => b.percentage - a.percentage || b.wins - a.wins || a.school.localeCompare(b.school));
    const rows = entries.map(entry => row([
      escape(entry.school) + (entry.wins + entry.losses !== entry.games ? "*" : ""),
      entry.appearances, entry.games, entry.wins, entry.losses, percentage.format(entry.percentage),
    ]));
    get("clercStandings").innerHTML = table("Tournament school standings", ["School", "Editions", "Games", "W", "L", "Win %"], rows);
    get("clercStandingsNote").textContent = "* The record book lists one more game than the win and loss totals account for. The published values are shown.";
  }

  function renderRecords() {
    const isPlayer = recordType.value === "individual";
    const entries = data.basketball[recordsEvent.value][recordType.value];
    const rows = entries.map(entry => row([
      escape(entry.category), escape(entry.scope), entry.value,
      ...(isPlayer ? [escape(entry.holder)] : []), escape(entry.school), entry.year,
    ]));
    get("clercRecords").innerHTML = table("Basketball records", [
      "Stat", "Span", "Record", ...(isPlayer ? ["Player"] : []), "School", "Year",
    ], rows);
  }

  for (const item of data.editions) {
    edition.add(new Option(`${item.year} · ${item.edition}${item.podiums ? "" : " (upcoming)"}`, item.year));
  }
  const params = new URLSearchParams(location.search);
  const requestedYear = Number(params.get("year"));
  edition.value = data.editions.some(item => item.year === requestedYear)
    ? requestedYear : data.editions.find(item => item.podiums).year;
  const requestedEvent = params.get("event");
  if (Object.hasOwn(eventName, requestedEvent)) event.value = requestedEvent;
  [[edition, renderEdition], [event, renderEdition], [coachEvent, renderCoaches], [standingsEvent, renderStandings],
    [recordsEvent, renderRecords], [recordType, renderRecords]].forEach(([control, render]) => control.addEventListener("change", render));
  renderEdition();
  renderCoaches();
  renderStandings();
  renderRecords();
  get("clercContent").hidden = false;
  const views = [...document.querySelectorAll(".clerc-navigation a")];
  function selectSection() {
    const active = views.find(link => link.hash === location.hash) || views[0];
    for (const link of views) {
      const selected = link === active;
      get(link.hash.slice(1)).hidden = !selected;
      if (selected) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
    if (location.hash === active.hash) get(active.hash.slice(1)).scrollIntoView({ block: "start" });
  }
  window.addEventListener("hashchange", selectSection);
  selectSection();
  get("clercStatus").hidden = true;
}

try {
  const response = await fetch(new URL("./data/clerc-classic.json", import.meta.url));
  if (!response.ok) throw new Error("Tournament data could not be loaded.");
  mountDirectory(await response.json());
} catch {
  get("clercStatus").textContent = "Tournament records are temporarily unavailable. The Clerc Classic source links are below.";
}
