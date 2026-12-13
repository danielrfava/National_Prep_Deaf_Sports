export const TOURNAMENT_PAGES = [
  { id: "all", label: "All tournaments", href: "tournament-archive.html" },
  { id: "berg-seeger", label: "Berg/Seeger Track & Field", href: "tournament/berg-seeger" },
  { id: "clerc-classic", label: "Clerc Classic", href: "tournaments.html" },
  { id: "cssd", label: "CSSD", href: "tournament/cssd" },
  { id: "esdaa", label: "ESDAA", href: "tournament/esdaa" },
  { id: "gpsd", label: "GPSD", href: "tournament/gpsd" },
  { id: "hoy", label: "Hoy", href: "tournament/hoy" },
  { id: "mason-dixon", label: "Mason-Dixon", href: "tournament/mason-dixon" },
  { id: "boys-volleyball", label: "National Deaf Boys Volleyball", href: "tournament/boys-volleyball" },
  { id: "western-states", label: "Western States Basketball Classic", href: "tournament/western-states" },
  { id: "willigan", label: "Willigan Wrestling", href: "tournament/willigan" },
];

export function tournamentHref(id) {
  return TOURNAMENT_PAGES.find(page => page.id === id)?.href || TOURNAMENT_PAGES[0].href;
}
