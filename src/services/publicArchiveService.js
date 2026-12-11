import { supabase } from "../supabaseClient.js";
import { ISD_PREVIEW } from "../archivePreviewData.js";

const seasonFields = "school_slug,school_name,sport,season,coach_name,public_wins,public_losses,public_ties,game_log_coverage_status,source_url";
const gameFields = "game_date,opponent,location_type,team_score,opponent_score,result,event_name,source_url";

async function getRows(request) {
  const { data, error } = await request;
  if (error) throw error;
  return data || [];
}

export function archiveNameKey(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function archiveDivision(value) {
  const key = archiveNameKey(value);
  if (["d1", "division1", "1"].includes(key)) return "d1";
  if (["d2", "division2", "2"].includes(key)) return "d2";
  return "";
}

export async function getArchiveSchools() {
  const schools = await getRows(supabase.from("schools").select("id,full_name,short_name,division,conference,city,state,mascot,colors,logo_path").order("full_name"));
  if (ISD_PREVIEW && !schools.some(school => school.id === ISD_PREVIEW.school.id)) return [...schools, ISD_PREVIEW.school];
  return schools;
}

export function archiveSportForRecord(record) {
  const words = String(record.sport || "").toLowerCase().replace(/[^a-z]+/g, " ");
  if (words.includes("track")) return "track-field";
  for (const sport of ["softball", "baseball", "basketball", "football", "soccer", "volleyball", "wrestling"]) {
    if (words.includes(sport)) return sport;
  }
  return "";
}

export function archiveTeamForRecord(record) {
  const words = String(record.sport || "").toLowerCase();
  if (words.includes("girls")) return "girls";
  if (words.includes("boys")) return "boys";
  return "";
}

export function winsPercentage({ public_wins, public_losses, public_ties }) {
  const wins = Number(public_wins);
  const losses = Number(public_losses);
  const ties = Number(public_ties || 0);
  const games = wins + losses + ties;
  return games > 0 ? (wins + ties / 2) / games : null;
}

export function compareArchiveSeasons(a, b) {
  function year(label) {
    const n = Number(String(label).split(/[-–/]/)[0]);
    return n < 100 ? (n > 50 ? 1900 + n : 2000 + n) : n;
  }
  return year(b) - year(a) || String(b).localeCompare(String(a));
}

export async function getSportSeasons(sport, tab) {
  if (sport === "football") {
    // Legacy season summaries do not identify game format. The verified
    // football pilot is the only source for format-specific standings here.
    return ISD_PREVIEW?.record.sport_variant === tab ? [ISD_PREVIEW.record] : [];
  }
  const term = sport === "track-field" ? "track" : sport;
  const rows = await getRows(supabase.from("vw_school_sport_seasons_website")
    .select(seasonFields).ilike("sport", `%${term}%`).eq("has_public_record", true).limit(1000));
  return rows.filter(row => archiveSportForRecord(row) === sport &&
    (!tab || archiveTeamForRecord(row) === tab));
}

export async function getSchoolSeasons(school) {
  const rows = await getRows(supabase.from("vw_school_sport_seasons_website")
    .select(seasonFields).eq("school_name", school.full_name).eq("has_public_record", true).limit(1000));
  if (!ISD_PREVIEW || school.id !== ISD_PREVIEW.school.id) return rows;
  return [ISD_PREVIEW.record, ...rows.filter(row => row.sport !== "football" || row.season !== "26-27")];
}

export async function getSchoolSeasonGames(record) {
  if (record === ISD_PREVIEW?.record) return ISD_PREVIEW.games;
  return getRows(supabase.from("vw_team_games_public_safe").select(gameFields)
    .eq("school_slug", record.school_slug).eq("sport", record.sport).eq("season", record.season).order("game_date"));
}
