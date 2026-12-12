// ISD varsity coaching records from the linked season and coach sources.
export const isdCoachResumes = [
  { id: "amanda-huser", name: "Amanda Huser", programs: [
    { event: "girls", source: "https://indianagirlsbasketball.homestead.com/coaches/AmandaHuser.htm", current: { season: "26-27", wins: 7, losses: 1, checked: "Dec. 12, 2026", source: "https://scoreboard.homestead.com/girls/logsIndianaDeaf.htm" }, seasons: [
      ["25-26", 7, 13],
      ["24-25", 13, 11],
      ["23-24", 14, 8],
      ["22-23", 11, 9],
      ["21-22", 9, 14],
      ["20-21", 7, 15],
      ["19-20", 18, 6],
      ["18-19", 15, 9],
      ["17-18", 12, 12],
      ["16-17", 19, 5],
      ["15-16", 15, 8],
      ["14-15", 17, 9],
      ["11-12", 17, 5],
      ["10-11", 9, 10],
      ["09-10", 8, 14],
    ] },
  ] },
  { id: "keith-westhoelter", name: "Keith Westhoelter", programs: [
    { event: "boys", source: "https://indianahsbasketball.homestead.com/coaches/KeithWesthoelter.htm", seasons: [
      ["18-19", 8, 16],
      ["17-18", 8, 16],
      ["16-17", 11, 13],
      ["15-16", 10, 14],
      ["14-15", 16, 8],
      ["13-14", 10, 12],
      ["12-13", 5, 17],
      ["09-10", 8, 14],
      ["04-05", 15, 7],
      ["03-04", 12, 10],
      ["02-03", 15, 7],
      ["01-02", 10, 14],
      ["00-01", 12, 9],
    ] },
    { event: "girls", source: "https://indianagirlsbasketball.homestead.com/coaches/KeithWesthoelter.htm", seasons: [
      ["08-09", 11, 11],
    ] },
  ] },
  { id: "preston-kelly", name: "Preston Kelly", programs: [
    { event: "boys", source: "https://indianahsbasketball.homestead.com/coaches/PrestonKelly.htm", current: { season: "26-27", wins: 1, losses: 2, checked: "Dec. 12, 2026", source: "https://scoreboard.homestead.com/boys/logsIndianaDeaf.htm" }, seasons: [
      ["25-26", 7, 18],
    ] },
    { event: "football", source: "https://www.maxpreps.com/in/indianapolis/indiana-school-for-the-deaf-deaf-hoosiers/football/history/", seasons: [
      ["26-27", 5, 3],
    ] },
  ] },
  { id: "rusty-crace", name: "Rusty Crace", programs: [
    { event: "boys", source: "https://indianahsbasketball.homestead.com/coaches/RustyCrace.htm", seasons: [
      ["24-25", 1, 22],
      ["23-24", 11, 7],
      ["08-09", 13, 9],
      ["07-08", 15, 6],
      ["06-07", 10, 12],
      ["05-06", 10, 13],
      ["99-00", 14, 8],
      ["98-99", 11, 8],
      ["97-98", 12, 10],
      ["96-97", 7, 15],
      ["95-96", 1, 19],
      ["94-95", 4, 15],
      ["93-94", 9, 10],
    ] },
  ] },
];

export function isdCoachHref(name, schoolId, event = "") {
  if (schoolId !== "isd") return "";
  const coach = isdCoachResumes.find(item => item.name === name);
  if (!coach) return "";
  const params = new URLSearchParams({ coach: coach.id });
  if (coach.programs.some(program => program.event === event)) params.set("event", event);
  return `coach.html?${params}`;
}
