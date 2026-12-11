const isdBasketball = [
  {
    coach: "Amanda Huser",
    sport: "Girls basketball",
    wins: 199,
    losses: 149,
    seasonRecord: "7–1",
    nextGame: "Dec. 11 vs. Mooresville Christian, 7 p.m. ET",
    lastGame: "Dec. 9 at GEO Next Generation, W 56–25",
    source: "https://scoreboard.homestead.com/girls/logsIndianaDeaf.htm",
  },
  {
    coach: "Preston Kelly",
    sport: "Boys basketball",
    wins: 8,
    losses: 20,
    seasonRecord: "1–2",
    nextGame: "Dec. 12 vs. Cambridge City Lincoln, 2:30 p.m. ET",
    lastGame: "Dec. 7 vs. Columbus HomeSchool, L 56–62 (OT)",
    source: "https://scoreboard.homestead.com/boys/logsIndianaDeaf.htm",
  },
];

export function getCoachSourceRecords(schoolId, schoolYear) {
  return schoolId === "isd" && schoolYear === "2026-2027"
    ? isdBasketball.map(row => ({ ...row, checked: "Dec. 11, 2026", sourceName: "John Harrell" }))
    : [];
}
