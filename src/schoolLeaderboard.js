import { prepareSchoolLeaderboard, schoolLeaderboardValue } from "./components/renderRecords.js";
import { buildAthleteProfileHref, extractAthleteNameCandidates } from "./services/publicEntityService.js";
import { displayArchiveSeason, escapeHtml } from "./archiveUi.js";

const battingAndPitching = [
  ["Hits", "h", "batting"], ["Home runs", "hr", "batting"], ["RBIs", "rbi", "batting"],
  ["Stolen bases", "sb", "batting"], ["Pitching wins", "w", "pitching"], ["Pitching strikeouts", "sop", "pitching"],
];
const metrics = {
  basketball: [["Points", "pts"], ["Rebounds", "reb"], ["Assists", "ast"], ["Steals", "stl"], ["Blocks", "blk"]],
  volleyball: [["Kills", "k"], ["Assists", "ast"], ["Digs", "dig"], ["Aces", "ace"], ["Blocks", "blk"]],
  football: [
    ["Passing yards", "yds", "passing"], ["Rushing yards", "yds", "rushing"], ["Receiving yards", "recyds", "receiving"],
    ["Tackles", "tackles", "defense"], ["Sacks", "sacks", "defense"], ["Interceptions", "int", "defense"],
  ],
  soccer: [["Goals", "g"], ["Assists", "a"], ["Shots on goal", "sog"]],
  baseball: battingAndPitching,
  softball: battingAndPitching,
};

export function mountSchoolLeaderboard(school) {
  const tabs = document.querySelector("#schoolMetricTabs");
  const status = document.querySelector("#schoolLeadersStatus");
  const host = document.querySelector("#schoolLeaders");
  const view = document.querySelector("#schoolStatsView");
  const more = document.querySelector("#schoolMoreLeaders");
  const search = document.querySelector("#schoolAthleteSearch");
  const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
  let state;
  let prepared;
  let selected = 0;
  let limit = 25;

  view.addEventListener("change", () => { prepare(); render(); });
  search.addEventListener("input", () => { limit = 25; render(); });
  more.addEventListener("click", () => { limit += 25; render(); });
  tabs.addEventListener("click", event => {
    const button = event.target.closest("[data-stat-index]");
    if (!button) return;
    selected = Number(button.dataset.statIndex);
    limit = 25;
    for (const tab of tabs.children) tab.setAttribute("aria-pressed", String(tab === button));
    render();
  });

  function prepare() {
    limit = 25;
    const scoped = view.value === "season" ? state.rows.filter(row => row.season === state.season) : state.rows;
    prepared = prepareSchoolLeaderboard(scoped, view.value);
  }

  function render() {
    const metric = metrics[state.sport]?.[selected];
    more.hidden = true;
    host.replaceChildren();
    if (!metric || !prepared.length) {
      status.textContent = state.unavailable ? "Player stats are temporarily unavailable." :
        "No player stats are on file for this selection.";
      return;
    }

    const [label, key, category] = metric;
    const query = search.value.trim().toLocaleLowerCase();
    const records = prepared.map(record => ({
      record,
      athlete: extractAthleteNameCandidates(record.stat_row).find(name => /^\p{L}{2}/u.test(name))
        || record.stat_row?.["Athlete Name"] || "",
      value: schoolLeaderboardValue(record, { sport: state.sport, key, category }, view.value),
    })).filter(row => row.athlete && row.value > 0)
      .sort((a, b) => b.value - a.value || a.athlete.localeCompare(b.athlete, "en"));
    let rank = 0;
    const leaders = records.map((row, index) => {
      if (row.value !== records[index - 1]?.value) rank = index + 1;
      return { ...row, rank };
    }).filter(row => !query || row.athlete.toLocaleLowerCase().includes(query));
    status.textContent = leaders.length ? "" : query ?
      "No matching athletes have this stat on file." : `No ${label.toLowerCase()} are on file for this selection.`;
    if (!leaders.length) return;

    host.innerHTML = `<div class="archive-table-scroll school-leader-scroll" role="region" aria-label="${escapeHtml(label)} leaderboard" tabindex="0">
      <table class="archive-table">
        <thead><tr><th scope="col">Rank</th><th scope="col">Athlete</th><th scope="col">${view.value === "season" ? "Season" : "Years"}</th><th scope="col">${escapeHtml(label)}</th></tr></thead>
        <tbody>${leaders.slice(0, limit).map(({ record, athlete, value, rank }) => {
          const href = buildAthleteProfileHref({ displayName: athlete.replace(/\*$/, ""), school: school.full_name, schoolId: school.id });
          return `<tr><td>${rank}</td><th scope="row"><a href="${escapeHtml(href)}">${escapeHtml(athlete)}</a></th>
            <td>${escapeHtml(displayArchiveSeason(record.season))}</td><td>${number.format(value)}</td></tr>`;
        }).join("")}</tbody>
      </table></div>`;
    more.hidden = leaders.length <= limit;
  }

  return selection => {
    const changedSport = state?.sport !== selection.sport;
    state = selection;
    const choices = metrics[state.sport] || [];
    if (changedSport) {
      selected = 0;
      tabs.replaceChildren(...choices.map(([label], index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = label;
        button.dataset.statIndex = index;
        button.setAttribute("aria-pressed", String(index === selected));
        return button;
      }));
      tabs.hidden = choices.length === 0;
    }
    prepare();
    render();
  };
}
