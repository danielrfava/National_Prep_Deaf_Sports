const reportLink = document.querySelector("[data-record-correction]");
if (reportLink) {
  const contact = new URL(reportLink.href);
  contact.searchParams.set("topic", "correction");
  if (location.protocol === "https:") contact.searchParams.set("record", location.href);
  reportLink.href = contact.href;
}
