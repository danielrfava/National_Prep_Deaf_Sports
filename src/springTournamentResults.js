// Games explicitly identified as tournament games in the published school schedules.
// Rows use date, round, team, score, opponent, and score. Scores are runs or sets.
const source = "MaxPreps school schedules";
export const springTournamentResults = {
  hoy: {
    softball: {
      2025: {
        dates: "April 25–26",
        source,
        rows: [
          ["Apr 25", "", "Fremont", 11, "Riverside", 0],
          ["Apr 25", "", "Texas", 13, "Fremont", 3],
          ["Apr 26", "", "Fremont", 13, "Indiana", 3],
          ["Apr 26", "", "Fremont", 25, "Texas", 0],
        ],
      },
      2026: {
        dates: "April 24–25",
        host: "California School for the Deaf, Fremont",
        source,
        rows: [
          ["Apr 24", "", "Texas", 21, "Maryland", 9],
          ["Apr 24", "Pool play", "Model", 9, "Indiana", 6],
          ["Apr 24", "", "Riverside", 16, "Maryland", 15],
          ["Apr 24", "Pool play", "Model", 6, "Fremont", 5],
          ["Apr 25", "", "Indiana", 20, "Texas", 6],
          ["Apr 25", "", "Maryland", 20, "Texas", 3],
          ["Apr 25", "", "Fremont", 12, "Riverside", 3],
          ["Apr 25", "Semifinals", "Indiana", 7, "Model", 6],
          ["Apr 25", "Third place", "Riverside", 11, "Model", 2],
        ],
      },
    },
  },
  "boys-volleyball": {
    volleyball: {
      2025: {
        dates: "April 26",
        host: "Model Secondary School for the Deaf",
        source,
        rows: [
          ["Apr 26", "", "Maryland", 2, "American", 0],
          ["Apr 26", "", "Maryland", 2, "Fremont", 0],
        ],
      },
      2026: {
        dates: "April 24–25",
        source,
        rows: [
          ["Apr 24", "Pool play", "Model", 2, "Riverside", 0],
          ["Apr 24", "Pool play", "Model", 2, "Fremont", 1],
          ["Apr 24", "Pool play", "Maryland", 2, "Model", 1],
          ["Apr 25", "Semifinals", "Model", 2, "Fremont", 1],
          ["Apr 25", "Championship", "Model", 2, "Maryland", 0],
        ],
      },
    },
  },
};
