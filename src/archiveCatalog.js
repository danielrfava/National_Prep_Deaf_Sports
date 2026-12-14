export const SPORTS = Object.freeze([
  { id: "baseball", label: "Baseball" },
  { id: "basketball", label: "Basketball", choices: [["boys", "Boys"], ["girls", "Girls"]] },
  { id: "football", label: "Football", choices: [["8-man", "8-Man"], ["6-man", "6-Man"], ["11-man", "11-Man Archive"], ["unknown", "Format unverified"]] },
  { id: "soccer", label: "Soccer" },
  { id: "softball", label: "Softball" },
  { id: "track-field", label: "Track & Field" },
  { id: "volleyball", label: "Volleyball", choices: [["girls", "Girls"], ["boys", "Boys"]] },
  { id: "wrestling", label: "Wrestling" },
]);

export function sportsHref(sport, tab = "") {
  const query = new URLSearchParams({ sport });
  if (tab) query.set("tab", tab);
  return `sport.html?${query}`;
}

export function schoolHref(id) {
  return `school.html?school=${encodeURIComponent(id)}`;
}

export function researchHref({ sport = "", tab = "", school = "", season = "" } = {}) {
  const query = new URLSearchParams();
  if (sport) query.set("sport", sport === "basketball" && tab ? `${tab}_basketball` : sport);
  if (sport === "football" && tab) query.set("football_format", tab);
  if (school) query.set("school", school);
  if (season) query.set("season", season);
  return `stats.html${query.size ? `?${query}` : ""}`;
}

function searchKey(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function findSportMatches(query) {
  const value = searchKey(query);
  if (value.length < 2) return [];
  return SPORTS.flatMap(sport => {
    if (searchKey(sport.label).includes(value)) {
      return [{ type: "sport", typeLabel: "Sport", title: sport.label, meta: "Sport archive", href: sportsHref(sport.id) }];
    }
    return (sport.choices || []).filter(([, label]) =>
      [searchKey(`${label} ${sport.label}`), searchKey(`${sport.label} ${label}`)].some(key => key.includes(value))
    ).map(([tab, label]) => ({
      type: "sport", typeLabel: "Sport", title: `${sport.label} · ${label}`,
      meta: "Sport archive", href: sportsHref(sport.id, tab),
    }));
  });
}
