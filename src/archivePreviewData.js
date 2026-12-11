// Team-only ISD season reviewed against the eight source box scores.
// This verified team summary is published alongside the school archive.
const hasArchive = /^(localhost|127\.0\.0\.1|(?:www\.)?nationalprepdeafsports\.com|deploy-preview-\d+--[a-z0-9-]+\.netlify\.app)$/.test(location.hostname);
export const ISD_PREVIEW = hasArchive ? {
  "school": {
    "id": "isd",
    "full_name": "Indiana School for the Deaf",
    "short_name": "ISD",
    "division": "d1",
    "mascot": "Orioles",
    "colors": "Orange and Black"
  },
  "record": {
    "school_name": "Indiana School for the Deaf",
    "school_slug": "indiana-school-for-the-deaf",
    "sport": "football",
    "season": "26-27",
    "public_wins": 5,
    "public_losses": 3,
    "public_ties": 0,
    "source_url": "https://www.maxpreps.com/in/indianapolis/indiana-school-for-the-deaf-orioles/football/schedule/",
    "coach_name": "Preston Kelly",
    "sport_variant": "8-man",
    "scored": 208,
    "allowed": 190,
    "gameCount": 8
  },
  "games": [
    {
      "result": "W",
      "opponent": "Model Secondary School for the Deaf",
      "game_date": "2026-08-29",
      "event_name": "Regular season",
      "source_url": "https://www.maxpreps.com/inter-state/football/game/indiana-school-for-the-deaf-indianapolis-in-vs-model-secondary-school-for-the-deaf-washington-dc/8-29-2026/?c=e7739b2e-57ac-4057-801a-898908fd1873",
      "team_score": 57,
      "location_type": "home",
      "opponent_score": 20
    },
    {
      "result": "W",
      "opponent": "South Newton",
      "game_date": "2026-09-04",
      "event_name": "Regular season",
      "source_url": "https://www.maxpreps.com/in/football/game/indiana-school-for-the-deaf-indianapolis-vs-south-newton-kentland/9-4-2026/?c=13c0ec44-6d99-47a2-836d-8a84401bdf2b",
      "team_score": 46,
      "location_type": "home",
      "opponent_score": 40
    },
    {
      "result": "L",
      "opponent": "California School for the Deaf-Riverside",
      "game_date": "2026-09-12",
      "event_name": "Regular season",
      "source_url": "https://www.maxpreps.com/inter-state/football/game/california-school-for-the-deaf-riverside-ca-vs-indiana-school-for-the-deaf-indianapolis-in/9-12-2026/?c=c84a8b82-71cb-4fac-8712-664f335ba124",
      "team_score": 6,
      "location_type": "home",
      "opponent_score": 8
    },
    {
      "result": "W",
      "opponent": "Morristown",
      "game_date": "2026-09-18",
      "event_name": "Regular season",
      "source_url": "https://www.maxpreps.com/in/football/game/indiana-school-for-the-deaf-indianapolis-vs-morristown/9-18-2026/?c=e38305a1-b5da-487a-8236-f228ccdcef3f",
      "team_score": 32,
      "location_type": "away",
      "opponent_score": 20
    },
    {
      "result": "L",
      "opponent": "Dugger Union",
      "game_date": "2026-09-25",
      "event_name": "Regular season",
      "source_url": "https://www.maxpreps.com/in/football/game/dugger-union-vs-indiana-school-for-the-deaf-indianapolis/9-25-2026/?c=42121f2a-7b85-43ae-9bd1-9bc32036dd45",
      "team_score": 0,
      "location_type": "home",
      "opponent_score": 32
    },
    {
      "result": "W",
      "opponent": "Florida School for the Deaf & Blind",
      "game_date": "2026-10-03",
      "event_name": "Regular season",
      "source_url": "https://www.maxpreps.com/inter-state/football/game/florida-school-for-the-deaf-and-blind-st-augustine-fl-vs-indiana-school-for-the-deaf-indianapolis-in/10-3-2026/?c=a6f13be1-1786-443c-aab1-cbf428077401",
      "team_score": 27,
      "location_type": "away",
      "opponent_score": 24
    },
    {
      "result": "W",
      "opponent": "Waldron",
      "game_date": "2026-10-17",
      "event_name": "Regular season",
      "source_url": "https://www.maxpreps.com/in/football/game/indiana-school-for-the-deaf-indianapolis-vs-waldron/10-17-2026/?c=6374f0e0-23b2-462b-ba22-92979af74e1e",
      "team_score": 40,
      "location_type": "away",
      "opponent_score": 0
    },
    {
      "result": "L",
      "opponent": "Tri-State Crusaders",
      "game_date": "2026-10-31",
      "event_name": "Playoff",
      "source_url": "https://www.maxpreps.com/in/football/game/indiana-school-for-the-deaf-indianapolis-vs-tri-state-crusaders-harlan/10-31-2026/?c=79870cb0-2dbe-4b9a-96c8-0f0ef5f60c8f",
      "team_score": 0,
      "location_type": "away",
      "opponent_score": 46
    }
  ],
  "yards": {
    "Passing": 964,
    "Rushing": 1276
  }
} : null;
