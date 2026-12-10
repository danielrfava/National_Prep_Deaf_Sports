// MaxPreps uses the same abbreviations in separate tables. Resolve them
// while the source row still identifies its table, before merging a season.
const passing = {
  PASS_GP: ["GP", "Games Played"],
  PASS_COMP: ["C", "Comp", "Completions"],
  PASS_ATT: ["Att", "Attempts", "Passing Att"],
  PASS_PCT: ["C%", "Completion Percentage", "Pct"],
  PASS_YDS: ["Yds", "Yards"],
  PASS_YPG: ["Y/G", "YPG"],
  PASS_TD: ["TD"],
  PASS_INT: ["Int", "Interceptions"],
  PASS_QBR: ["QBR"],
  PASS_RATING: ["QB Rate", "Rating"],
};

const rushing = {
  RUSH_GP: ["GP", "Games Played"],
  RUSH_ATT: ["Car", "Carries", "Att", "Attempts"],
  RUSH_YDS: ["Yds", "Yards"],
  RUSH_AVG: ["Avg", "Yards Per Carry"],
  RUSH_YPG: ["Y/G", "YPG"],
  RUSH_TD: ["TD"],
  RUSH_LONG: ["Lng", "Long"],
};

const explicitFields = {
  PASS_GP: ["Passing Games Played"],
  PASS_COMP: ["Passing Completions"],
  PASS_ATT: ["Passing Attempts", "Passing Att"],
  PASS_PCT: ["Passing Completion Percentage", "Pass Comp Pct"],
  PASS_YDS: ["Passing Yards", "Pass Yards"],
  PASS_YPG: ["Passing Yards Per Game", "Pass Yards Per Game", "Pass Yds/G"],
  PASS_TD: ["Passing TDs", "Passing Touchdowns"],
  PASS_INT: ["Passing Int", "Passing Interceptions"],
  PASS_QBR: ["Quarterback Rating QBR"],
  PASS_RATING: ["Quarterback Rating", "Passing Rating", "Pass QB Rate"],
  RUSH_GP: ["Rushing Games Played"],
  RUSH_ATT: ["Rushing Attempts", "Rushing Carries"],
  RUSH_YDS: ["Rushing Yards", "Rush Yards"],
  RUSH_AVG: ["Rushing Average", "Yards Per Carry"],
  RUSH_YPG: ["Rushing Yards Per Game", "Rush Yards Per Game", "Rush Yds/G"],
  RUSH_TD: ["Rushing TDs", "Rushing Touchdowns", "TD Rush"],
  RUSH_LONG: ["Rushing Long", "Longest Rush"],
};

function normalizeKey(value) {
  return String(value || "").toUpperCase().replace(/%/g, "PCT").replace(/[^A-Z0-9]/g, "");
}

function statNumber(value) {
  if (typeof value !== "number" && typeof value !== "string") return null;
  const text = String(value).trim().replace(/,/g, "").replace(/%$/, "");
  if (!text) return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

function firstNumber(stats, keys) {
  for (const key of keys) {
    const number = statNumber(stats.get(normalizeKey(key)));
    if (number !== null) return number;
  }
  return null;
}

export function normalizeFootballStatRow(row = {}) {
  const submitted = row.Stats;
  const stats = new Map(Object.entries({
    ...row,
    ...(submitted && typeof submitted === "object" && !Array.isArray(submitted) ? submitted : {}),
  }).map(([key, value]) => [normalizeKey(key), value]));
  const normalized = { ...row };

  const section = normalizeKey(row["Stat Section"] || row.team_stat_section_label || row.section);
  const receivingOrReturns = ["REC", "RECEPTIONS", "KORETS", "PRETS", "RETS", "KRYDS"].some(key => stats.has(key));
  const hasPassingColumns = ["C", "COMP", "COMPLETIONS", "CPCT", "QBRATE", "QBR"].some(key => stats.has(key));
  const hasRushingColumns = stats.has("CAR") || stats.has("CARRIES");
  let category = {};
  if (section === "PASSING" || (!section && !receivingOrReturns && hasPassingColumns && !hasRushingColumns)) {
    category = passing;
  } else if (section === "RUSHING" || (!section && !receivingOrReturns && hasRushingColumns && !hasPassingColumns)) {
    category = rushing;
  }

  for (const [field, aliases] of Object.entries(explicitFields)) {
    const explicit = firstNumber(stats, [field, ...aliases]);
    const legacy = firstNumber(stats, category[field] || []);
    if (explicit !== null) {
      normalized[field] = explicit;
    } else if (legacy !== null) {
      // MaxPreps prints its completion percentage as a fraction, e.g. .625.
      const fraction = field === "PASS_PCT" && stats.has("CPCT") &&
        legacy >= 0 && legacy <= 1 && !String(stats.get("CPCT")).trim().endsWith("%");
      normalized[field] = fraction ? legacy * 100 : legacy;
    } else {
      delete normalized[field];
    }
  }

  // Some uploads use one GP column beside fully qualified offensive fields.
  const games = firstNumber(stats, ["GP", "Games Played"]);
  if (games !== null) {
    if (normalized.PASS_YDS != null) normalized.PASS_GP ??= games;
    if (normalized.RUSH_YDS != null) normalized.RUSH_GP ??= games;
  }

  // Total-yards tables contain separate Pass and Rush columns. Use these only
  // when the matching dedicated table did not supply a yardage figure.
  if (stats.has("TOTAL")) {
    for (const [field, key] of [["PASS_YDS_TOTAL_ROW", "Pass"], ["RUSH_YDS_TOTAL_ROW", "Rush"]]) {
      const value = firstNumber(stats, [key]);
      if (value !== null) normalized[field] = value;
    }
  }

  return normalized;
}

export function completeFootballStatRow(stats) {
  for (const field of ["PASS_YDS", "RUSH_YDS"]) {
    const fallback = field + "_TOTAL_ROW";
    if (stats[field] == null && stats[fallback] != null) stats[field] = stats[fallback];
    delete stats[fallback];
  }
  return stats;
}

function sumStat(rows, field) {
  const known = rows.map(row => statNumber(row[field])).filter(value => value !== null);
  return known.length ? known.reduce((sum, value) => sum + value, 0) : null;
}

function careerRate(rows, numerator, denominator, multiplier = 1) {
  const eligible = rows.filter(row => statNumber(row[numerator]) !== null && statNumber(row[denominator]) > 0);
  const base = sumStat(eligible, denominator);
  return base ? ((sumStat(eligible, numerator) * multiplier) / base).toFixed(1) : "";
}

export function footballCareerStat(rows, field) {
  switch (field) {
    case "PASS_YPG": return careerRate(rows, "PASS_YDS", "PASS_GP");
    case "RUSH_YPG": return careerRate(rows, "RUSH_YDS", "RUSH_GP");
    case "PASS_PCT": return careerRate(rows, "PASS_COMP", "PASS_ATT", 100);
    case "RUSH_AVG": return careerRate(rows, "RUSH_YDS", "RUSH_ATT");
    case "PASS_QBR":
    case "PASS_RATING": return "";
    case "RUSH_LONG": {
      const values = rows.map(row => statNumber(row[field])).filter(value => value !== null);
      return values.length ? Math.max(...values) : "";
    }
    default: return sumStat(rows, field) ?? "";
  }
}
