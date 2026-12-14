import { prepareSchoolLeaderboard, schoolLeaderboardValue } from "./components/renderRecords.js";
import { normalizeFootballFormat } from "./footballFormat.js";
import { normalizeAthleteIdentity } from "./services/publicEntityService.js";
import { fetchSportsRecords } from "./services/sportsService.js";
import { resolveSportContext } from "./sportContext.js";

const metrics = {
  basketball: [["Points", "pts"], ["Rebounds", "reb"], ["Assists", "ast"], ["Steals", "stl"]],
  volleyball: [["Kills", "k"], ["Digs", "dig"], ["Assists", "ast"], ["Aces", "ace"], ["Blocks", "blk"]],
  football: [["Passing yards", "yds", "passing"], ["Rushing yards", "yds", "rushing"]],
  soccer: [["Goals", "g"], ["Assists", "a"]],
  baseball: [["Hits", "h", "batting"], ["Home runs", "hr", "batting"]],
  softball: [["Hits", "h", "batting"], ["Home runs", "hr", "batting"]],
};
const requestedRows = new Map();

export function archiveRankingMetrics(sport) {
  return metrics[sport] || [];
}

function fetchScope(sport, gender, format) {
  const key = JSON.stringify([sport, gender, format]);
  if (!requestedRows.has(key)) {
    const sportFilter = sport === "basketball" && gender ? `${gender}_basketball` : sport;
    const pending = fetchSportsRecords("", { sport: sportFilter, footballFormat: format || "" }).then(rows =>
      rows.filter(row => {
        const context = resolveSportContext(row.sport, row.gender);
        return context.sportKey === sport && context.genderKey === gender &&
          (!format || normalizeFootballFormat(row.sport_variant) === format);
      })
    ).catch(error => {
      requestedRows.delete(key);
      throw error;
    });
    requestedRows.set(key, pending);
  }
  return requestedRows.get(key);
}

export async function getAthleteArchiveRank({ sport, gender, format, schoolId, names }, metricIndex) {
  const [label, key, category] = metrics[sport][metricIndex];
  const rows = await fetchScope(sport, gender, format);
  const identity = new Set(names.map(normalizeAthleteIdentity).filter(Boolean));
  const entries = prepareSchoolLeaderboard(rows, "career-standard", category).map(record => ({
    schoolId: record.school_id,
    identity: normalizeAthleteIdentity(record.stat_row?.["Athlete Name"]),
    score: schoolLeaderboardValue(record, { sport, key, category }, "career-standard"),
  })).filter(entry => entry.score > 0);
  const matches = entries.filter(entry => entry.schoolId === schoolId && identity.has(entry.identity));
  if (!schoolId || matches.length !== 1) return null;
  const target = matches[0];
  const school = entries.filter(entry => entry.schoolId === schoolId);
  return {
    label, score: target.score,
    school: { position: school.filter(entry => entry.score > target.score).length + 1, count: school.length },
    archive: { position: entries.filter(entry => entry.score > target.score).length + 1, count: entries.length },
  };
}
