import { mountPublicTopNav } from "./components/publicTopNav.js";
import { displayArchiveSeason, escapeHtml, sourceLink } from "./archiveUi.js";
import { isdCoachHref, isdCoachResumes } from "./isdCoachResumes.js";

mountPublicTopNav({ active: "schools" });
const get = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const profile = isdCoachResumes.find(item => item.id === params.get("coach"));
const title = get("coachName");
const tabs = get("coachPrograms");
const titlesHost = get("coachTitles");
const events = { boys: "Boys basketball", girls: "Girls basketball", football: "Football · 8 on 8" };

get("coachDirectory").innerHTML = isdCoachResumes.map(coach =>
  `<li><a class="archive-text-link" href="${escapeHtml(isdCoachHref(coach.name, "isd"))}"${coach === profile ? ' aria-current="page"' : ""}>${escapeHtml(coach.name)}</a></li>`
).join("");

if (!profile) {
  if (params.has("coach")) get("coachStatus").textContent = "Choose an available coach below.";
} else {
  title.textContent = profile.name;
  document.title = `${profile.name} | National Prep Deaf Sports`;
  get("coachResume").hidden = false;
  tabs.hidden = profile.programs.length < 2;
  const controls = profile.programs.map(program => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = events[program.event];
    button.addEventListener("click", () => {
      render(program);
      const url = new URL(location.href);
      url.searchParams.set("event", program.event);
      history.replaceState(null, "", url);
    });
    return button;
  });
  tabs.replaceChildren(...controls);
  let activeProgram = profile.programs.find(program => program.event === params.get("event")) || profile.programs[0];
  let tournament;
  let tournamentUnavailable = false;
  render(activeProgram);

  try {
    const response = await fetch(new URL("./data/clerc-classic.json", import.meta.url));
    if (!response.ok) throw new Error("Clerc Classic records unavailable.");
    const directory = await response.json();
    tournament = directory.coaches.find(coach => coach.slug === `coach-${profile.id}`) || null;
    renderTitles(activeProgram.event);
  } catch {
    tournamentUnavailable = true;
    renderTitles(activeProgram.event);
  }

  function render(program) {
    activeProgram = program;
    controls.forEach((button, index) => button.setAttribute("aria-pressed", String(profile.programs[index] === program)));
    get("coachTitlesSection").hidden = program.event === "football";
    get("coachRecordTitle").textContent = `ISD ${events[program.event].toLowerCase()} seasons`;
    const completed = program.seasons;
    const wins = completed.reduce((count, season) => count + season[1], 0);
    const losses = completed.reduce((count, season) => count + season[2], 0);
    get("coachCareerRecord").innerHTML = `<div><dt>Completed seasons listed</dt><dd>${completed.length}</dd></div>
      <div><dt>Record in those seasons</dt><dd>${wins}–${losses}</dd></div>
      <div><dt>First listed season</dt><dd>${escapeHtml(displayArchiveSeason(completed.at(-1)[0]))}</dd></div>`;
    const row = (season, win, loss, note = "") =>
      `<tr><th scope="row">${escapeHtml(displayArchiveSeason(season))}</th><td>${win}</td><td>${loss}</td><td>${note || "—"}</td></tr>`;
    const current = program.current;
    const currentRow = current
      ? row(current.season, current.wins, current.losses, sourceLink(current.source, `In season · checked ${current.checked}`))
      : "";
    get("coachSeasonRows").innerHTML = `<div class="archive-table-scroll" role="region" aria-label="ISD coaching seasons" tabindex="0">
      <table class="archive-table">
        <thead><tr><th scope="col">Season</th><th scope="col">Wins</th><th scope="col">Losses</th><th scope="col">Notes</th></tr></thead>
        <tbody>${currentRow}${completed.map(season => row(...season)).join("")}</tbody>
      </table></div><p>${sourceLink(program.source, program.event === "football" ? "MaxPreps coaching history" : "John Harrell’s coaching record")}</p>`;
    renderTitles(program.event);
  }

  function renderTitles(event) {
    if (tournamentUnavailable) {
      titlesHost.textContent = "The Clerc Classic records could not be loaded.";
      return;
    }
    if (tournament === undefined) {
      // The first render happens before the championship archive returns.
      titlesHost.textContent = "Clerc Classic title records are loading…";
      return;
    }
    const titles = tournament?.titles.filter(item => item.school === "ISD" && item.event === event) || [];
    if (!titles.length) {
      titlesHost.textContent = "No ISD titles are listed for this coach in this event.";
      return;
    }
    titlesHost.innerHTML = `<p>${titles.length} ${titles.length === 1 ? "title" : "titles"} with ISD</p>
      <ul class="coach-titles">${titles.map(item => `<li><a class="archive-text-link" href="./tournaments.html?year=${item.year}&amp;event=${event}#editions">${item.year}</a></li>`).join("")}</ul>
      <p>${sourceLink(`https://www.clercclassic.com/coach/?c=${encodeURIComponent(tournament.slug)}`, "Official Clerc Classic coach profile")}</p>`;
  }
}
