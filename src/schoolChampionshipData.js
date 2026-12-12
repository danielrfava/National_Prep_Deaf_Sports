import { tournamentFinishesForSchool } from "./tournamentArchiveData.js";
import { tournamentHref } from "./tournamentPages.js";
import { nationalPrepTitles } from "./nationalPrepTitles.js";

const clercSchoolIds = {
  AIDB: "alabama-sd", ASD: "asd", ASDB: "arizona-sdb", CSDF: "csd-fremont",
  CSDR: "csd-riverside", FSDB: "fsdb", ISD: "isd", ISDIL: "illinois-sd",
  KSD: "kssd", LEX: "lexington", MSAD: "msad", MSD: "msd", MPSD: "msd-ms",
  MSSD: "mssd", NMSD: "nmsd", PHX: "phoenix-day", SCSDB: "scsd", TSD: "tsd",
};
const clercEvents = { boys: "Boys basketball", girls: "Girls basketball", cheer: "Cheer" };
const nationalSchoolIds = {
  Alabama: "alabama-sd", American: "asd", Florida: "fsdb", Fremont: "csd-fremont",
  Georgia: "gsd-ga", Illinois: "illinois-sd", Indiana: "isd", Kansas: "kssd",
  Kentucky: "ksd-ky", Louisiana: "lsd-la", Maryland: "msd", Michigan: "michigan-sd",
  Minnesota: "msad", Mississippi: "msd-ms", Model: "mssd", "North Carolina": "ncsd",
  Oklahoma: "oklahoma-sd", Riverside: "csd-riverside", Tennessee: "tsd-tn",
  Texas: "tsd", Virginia: "vsdb", Washington: "wsd-wa", Wisconsin: "wisconsin-sd",
};

export function championshipsForSchool(schoolId, clercCoaches) {
  const titles = tournamentFinishesForSchool(schoolId).filter(finish => finish.place === 1)
    .map(({ series, event, year }) => ({
      year, event: event.label, championship: series.title, kind: "tournament", source: event.source,
      division: event.id.startsWith("d1-") ? "d1" : event.id.startsWith("d2-") ? "d2" : "",
      href: `./${tournamentHref(series.id)}?${new URLSearchParams({ event: event.id, year })}`,
    }));

  const clercEntries = new Set();
  for (const coach of clercCoaches) {
    for (const { school, event, year } of coach.titles) {
      if (clercSchoolIds[school] !== schoolId || !clercEvents[event]) continue;
      const key = `${event}:${year}`;
      if (clercEntries.has(key)) continue;
      clercEntries.add(key);
      titles.push({
        year, event: clercEvents[event], championship: "Clerc Classic", kind: "tournament",
        division: "", source: "Clerc Classic tournament archive",
        href: `./tournaments.html?${new URLSearchParams({ event, year })}#editions`,
      });
    }
  }

  for (const { event, source, rows } of nationalPrepTitles) {
    for (const [year, school, shared] of rows) {
      if (nationalSchoolIds[school] !== schoolId) continue;
      titles.push({
        year, event, championship: shared ? "National prep co-champion" : "National prep champion",
        kind: "national", division: "", source,
      });
    }
  }
  return titles.sort((a, b) => b.year - a.year || a.championship.localeCompare(b.championship)
    || a.event.localeCompare(b.event));
}

export function countChampionships(titles) {
  const counts = { national: { d1: 0, d2: 0, unlisted: 0 }, tournament: { d1: 0, d2: 0, unlisted: 0 } };
  for (const { kind, division } of titles) counts[kind][division || "unlisted"]++;
  return counts;
}
