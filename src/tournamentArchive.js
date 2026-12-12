import { escapeHtml } from "./archiveUi.js";
import { mountPublicTopNav } from "./components/publicTopNav.js";
import { tournamentArchive } from "./tournamentArchiveData.js";

mountPublicTopNav({ active: "tournaments" });

const seriesSelect = document.querySelector("#tournamentSeries");
const eventSelect = document.querySelector("#tournamentEvent");
const results = document.querySelector("#tournamentResults");
const url = new URL(location.href);

seriesSelect.replaceChildren(...tournamentArchive.map(series => new Option(series.label, series.id)));
seriesSelect.value = tournamentArchive.find(series => series.id === url.searchParams.get("series"))?.id
  || tournamentArchive[0].id;
chooseSeries(url.searchParams.get("event"));
seriesSelect.addEventListener("change", () => chooseSeries());
eventSelect.addEventListener("change", showResults);

function chooseSeries(eventId) {
  const series = tournamentArchive.find(item => item.id === seriesSelect.value);
  eventSelect.replaceChildren(...series.events.map(event => new Option(event.label, event.id)));
  if (series.events.some(event => event.id === eventId)) eventSelect.value = eventId;
  showResults();
}

function showResults() {
  const series = tournamentArchive.find(item => item.id === seriesSelect.value);
  const event = series.events.find(item => item.id === eventSelect.value);
  url.searchParams.set("series", series.id);
  url.searchParams.set("event", event.id);
  history.replaceState(null, "", url);

  const columns = ["Year", "Champion", "Host", "Runner-up", "Third", "Championship coach"];
  const visible = columns.map((column, index) => ({ column, index }))
    .filter(({ index }) => event.rows.some(row => row[index]));
  results.innerHTML = `<h3>${escapeHtml(event.label)} · ${escapeHtml(series.title)}</h3>
    <div class="archive-table-scroll"><table class="archive-table">
      <thead><tr>${visible.map(({ column }) => `<th scope="col">${column}</th>`).join("")}</tr></thead>
      <tbody>${event.rows.map(row => `<tr><th scope="row">${row[0]}</th>${visible.slice(1)
        .map(({ index }) => `<td>${escapeHtml(row[index] || "—")}</td>`).join("")}</tr>`).join("")}</tbody>
    </table></div>
    <p class="archive-source-credit">Data source · ${escapeHtml(event.source)}</p>`;
}
