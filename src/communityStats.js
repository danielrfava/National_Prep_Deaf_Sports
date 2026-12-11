const footballYards = [
  [/^(?:pass|passing) (?:y|yds?|yards?)$/i, "Passing yards"],
  [/^(?:rush|rushing) (?:y|yds?|yards?)$/i, "Rushing yards"],
  [/^(?:rec|receiving) (?:y|yds?|yards?)$/i, "Receiving yards"],
];

export function inspectCommunityStats(text, sport) {
  const lines = String(text || "").split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const recognized = [];
  const ambiguous = [];
  const normalized = lines.map(line => {
    const entry = /^(.+?)\s*[:=]?\s+(-?\d[\d,]*(?:\.\d+)?)$/.exec(line) ||
      /^(.+?)\s*[:=]\s*(-?\d[\d,]*(?:\.\d+)?)$/.exec(line);
    if (sport !== "football" || !entry) return line.toLowerCase().replace(/\s+/g, " ");
    const label = entry[1].trim().replace(/[:=]$/, "").replace(/\s+/g, " ");
    const value = entry[2].replaceAll(",", "");
    const match = footballYards.find(([pattern]) => pattern.test(label));
    if (match) {
      recognized.push(`${match[1]} · ${value}`);
      return `${match[1].toLowerCase()} ${value}`;
    }
    if (/^(?:y|yds?|yards?)$/i.test(label)) ambiguous.push(line);
    return line.toLowerCase().replace(/\s+/g, " ");
  });
  return { recognized, ambiguous, signature: [...normalized].sort().join("\n") };
}
