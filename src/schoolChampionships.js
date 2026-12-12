import { schoolHref } from "./archiveCatalog.js";
import { escapeHtml } from "./archiveUi.js";
import { mountPublicTopNav } from "./components/publicTopNav.js";
import { championshipsForSchool, countChampionships } from "./schoolChampionshipData.js";
import { archiveDivision, getArchiveSchools } from "./services/publicArchiveService.js";

mountPublicTopNav({ active: "schools" });

const divisions = [["d1", "Division I"], ["d2", "Division II"]];
const status = document.querySelector("#trophyStatus");
const content = document.querySelector("#trophyContent");
const schoolId = new URLSearchParams(location.search).get("school");
const [schools, clerc] = await Promise.all([
  getArchiveSchools(),
  fetch(new URL("./data/clerc-classic.json", import.meta.url)).then(response => {
    if (!response.ok) throw new Error("Clerc Classic data unavailable");
    return response.json();
  }),
]).catch(() => []);

if (!schools || !clerc) {
  status.textContent = "Championship history is temporarily unavailable.";
} else if (schoolId) {
  const school = schools.find(entry => entry.id === schoolId);
  if (school) showSchool(school, championshipsForSchool(school.id, clerc.coaches));
  else status.textContent = "School not found. Choose a school from the directory.";
} else {
  showLeaders(schools, clerc.coaches);
}

function showLeaders(schools, coaches) {
  const ranked = schools.map(school => {
    const titles = championshipsForSchool(school.id, coaches);
    const national = titles.filter(title => title.kind === "national").length;
    return { school, national, tournaments: titles.length - national, total: titles.length };
  }).filter(entry => entry.total > 0)
    .sort((a, b) => b.total - a.total || a.school.full_name.localeCompare(b.school.full_name));
  const columns = ["Rank", "School", "National prep", "Deaf tournaments", "Total"];
  function leaderboard(entries, label) {
    if (!entries.length) return "<p>No documented titles for schools in this group yet.</p>";
    let rank = 1;
    return table(label, columns, entries.map(({ school, national, tournaments, total }, i) => {
      if (i > 0 && entries[i - 1].total !== total) rank = i + 1;
      const href = `./school-championships.html?${new URLSearchParams({ school: school.id })}`;
      return `<tr><td class="trophy-number">${rank}</td><th scope="row">${link(href, school.full_name)}</th>
        ${numbers([national, tournaments, total])}</tr>`;
    }));
  }

  const unlisted = ranked.filter(({ school }) => !archiveDivision(school.division));
  content.innerHTML = `<section aria-labelledby="leaderTitle">
    <h2 id="leaderTitle">Championship leaders</h2>
    <p>Ranked by documented trophies. Columns group schools by their current directory division.</p>
    <div class="trophy-columns">${divisions.map(([key, label]) => `<div class="trophy-division"><h3>${label}</h3>
      ${leaderboard(ranked.filter(({ school }) => archiveDivision(school.division) === key), label)}</div>`).join("")}</div>
    ${unlisted.length ? `<div class="trophy-unlisted"><h3>School division unlisted</h3>${leaderboard(unlisted, "School division unlisted")}</div>` : ""}
  </section>
  <p>Totals reflect the available archive, which includes national prep football and published Deaf tournament champions.</p>`;
  announceReady();
}

function showSchool(school, titles) {
  const name = school.full_name;
  const counts = countChampionships(titles);
  document.title = `${name} Trophy Room | National Prep Deaf Sports`;
  document.querySelector("#trophyTitle").textContent = name;
  const years = titles.length ? [titles.at(-1).year, titles[0].year] : [];
  const range = years[0] === years[1] ? years[0] : years.join("–");
  document.querySelector("#trophySubtitle").textContent = titles.length
    ? `${titles.length} documented ${titles.length === 1 ? "championship" : "championships"} · ${range}`
    : "Championship history";
  const back = document.querySelector("#trophyBack");
  back.href = schoolHref(school.id);
  back.textContent = "School profile";

  const countList = key => `<dl class="trophy-count-list">
    <dt>National prep championships</dt><dd>${counts.national[key]}</dd>
    <dt>Deaf tournament titles</dt><dd>${counts.tournament[key]}</dd>
  </dl>`;
  const rows = titles.map(title => {
    const championship = title.href ? link(title.href, title.championship) : escapeHtml(title.championship);
    const division = divisions.find(([key]) => key === title.division)?.[1] || "—";
    return `<tr><th scope="row">${title.year}</th><td>${escapeHtml(title.event)}</td>
      <td>${championship}</td><td>${division}</td><td>${escapeHtml(title.source)}</td></tr>`;
  });
  content.innerHTML = `<section aria-labelledby="totalsTitle">
    <h2 id="totalsTitle">Trophy room</h2>
    <div class="trophy-columns">${divisions.map(([key, label]) =>
      `<div class="trophy-division"><h3>${label}</h3>${countList(key)}</div>`).join("")}</div>
    <div class="trophy-unlisted"><h3>Titles without a recorded division</h3>${countList("unlisted")}</div>
    <p>Division counts use the bracket recorded for that event and year. Totals cover the records currently on file.</p>
  </section>
  <section aria-labelledby="ledgerTitle"><h2 id="ledgerTitle">Championship history</h2>
    ${titles.length ? table("Championship history", ["Year", "Event", "Championship", "Division", "Source"], rows)
      : "<p>No documented championships are on file for this school yet.</p>"}
  </section>
  <p>${link("./school-championships.html", "See championship leaders")}</p>`;
  announceReady();
}

function table(label, columns, rows) {
  return `<div class="archive-table-scroll" role="region" tabindex="0" aria-label="${escapeHtml(label)}">
    <table class="archive-table trophy-table"><thead><tr>${columns.map(column =>
      `<th scope="col">${escapeHtml(column)}</th>`).join("")}</tr></thead>
    <tbody>${rows.join("")}</tbody></table></div>`;
}

function link(href, label) {
  return `<a class="archive-text-link" href="${escapeHtml(href)}">${escapeHtml(label)}</a>`;
}

function numbers(values) {
  return values.map(value => `<td class="trophy-number">${value}</td>`).join("");
}

function announceReady() {
  status.hidden = true;
  content.hidden = false;
}
