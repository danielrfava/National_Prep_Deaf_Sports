import assert from "node:assert/strict";
import { renderRecords, setStatCategory } from "../src/components/renderRecords.js";
import { completeFootballStatRow, normalizeFootballStatRow } from "../src/footballStats.js";

const source = (name, season, format, stats) => ({
  school: "Indiana School for the Deaf",
  season,
  sport: "Boys Football",
  sport_variant: format,
  stat_row: { "Athlete Name": name, ...stats },
});

const records = [
  source("Dual Threat", "26-27", "8-man", { GP: 4, C: 25, Att: 40, Yds: 462, "Y/G": "115.5" }),
  source("Dual Threat", "26-27", "8-man", { GP: 5, Car: 19, Yds: 173, "Y/G": "34.6" }),
  source("Dual Threat", "26-27", "8-man", { GP: 5, Rec: 10, Yds: 990, "Y/G": "198.0" }),
  source("Dual Threat", "26-27", "8-man", { GP: 5, Pass: 411, Rush: 151, Total: 562 }),
  source("Dual Threat", "25-26", "11-man", { Stats: { GP: 3, PASS_YDS: 310, RUSH_YDS: 67 } }),
  source("Dual Threat", "24-25", "8-man", { GP: 4, PASS_YDS: 102, RUSH_YDS: 71 }),
  source("Unclassified", "26-27", "unknown", { GP: 5, Yds: 9090 }),
  source("Returner", "26-27", "8-man", { GP: 5, "KO Rets": 3, Yds: 8080 }),
];

const container = {
  innerHTML: "",
  tabs: new Map(),
  querySelector() { return null; },
  querySelectorAll(selector) {
    if (selector !== ".stat-tab") return [];
    return Array.from(this.innerHTML.matchAll(/data-category="([^"]+)"/g), ([, category]) => ({
      dataset: { category },
      addEventListener: (_, click) => this.tabs.set(category, click),
    }));
  },
};

const filters = { sport: "football" };
setStatCategory("passing");
renderRecords(container, "season", filters, records);
assert.match(container.innerHTML, /Passing Stats/);
assert.match(container.innerHTML, /Passing Yards/);
assert.match(container.innerHTML, /<td[^>]*>462<\/td>/);
assert.doesNotMatch(container.innerHTML, /<td[^>]*>(?:173|411|990|9090|8080)<\/td>/);
container.tabs.get("rushing")();
assert.match(container.innerHTML, /Rushing Stats/);
assert.match(container.innerHTML, /Rushing Yards/);
assert.match(container.innerHTML, /<td[^>]*>173<\/td>/);
assert.doesNotMatch(container.innerHTML, /<td[^>]*>(?:462|151|990|9090|8080)<\/td>/);

for (const view of ["career-standard", "career-extended"]) {
  setStatCategory("passing");
  renderRecords(container, view, filters, records);
  assert.match(container.innerHTML, /Football \(8-Man\)/);
  assert.match(container.innerHTML, /Football \(11-Man\)/);
  assert.match(container.innerHTML, /<td[^>]*>564<\/td>/);
  assert.match(container.innerHTML, /<td[^>]*>70\.5<\/td>/);
  assert.match(container.innerHTML, /<td[^>]*>310<\/td>/);
  assert.doesNotMatch(container.innerHTML, /<td[^>]*>874<\/td>/);
  container.tabs.get("rushing")();
  assert.match(container.innerHTML, /<td[^>]*>244<\/td>/);
  assert.match(container.innerHTML, /<td[^>]*>27\.1<\/td>/);
  assert.match(container.innerHTML, /<td[^>]*>67<\/td>/);
  assert.doesNotMatch(container.innerHTML, /<td[^>]*>311<\/td>/);
}

const fallback = completeFootballStatRow(normalizeFootballStatRow({ Pass: 100, Rush: -5, Total: 95 }));
assert.equal(fallback.PASS_YDS, 100);
assert.equal(fallback.RUSH_YDS, -5);
const ambiguous = normalizeFootballStatRow({ GP: 2, Yds: 990 });
assert.equal(ambiguous.PASS_YDS, undefined);
assert.equal(ambiguous.RUSH_YDS, undefined);
const labeledRushing = normalizeFootballStatRow({ "Stat Section": "Rushing", GP: 3, Att: 4, Yds: 0 });
assert.equal(labeledRushing.RUSH_YDS, 0);
assert.equal(labeledRushing.PASS_YDS, undefined);
const percent = normalizeFootballStatRow({ "C%": "62.5%", C: 25, Att: 40 });
assert.equal(percent.PASS_PCT, 62.5);

console.log("Verified separate passing and rushing totals, rates, tabs, and football formats.");
