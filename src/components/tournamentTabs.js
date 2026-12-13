export function mountTournamentTabs(nav, { onSelect, scrollTarget } = {}) {
  const tabs = [...nav.querySelectorAll('a[href^="#"]')].map(link => ({
    link,
    panel: document.getElementById(link.hash.slice(1)),
  })).filter(({ panel }) => panel);

  function select(hash, scroll = false) {
    const available = tabs.filter(({ link }) => !link.hidden);
    const next = available.find(({ link }) => link.hash === hash) || available[0];
    if (!next) return;
    for (const { link, panel } of tabs) {
      panel.hidden = link !== next.link;
      if (link === next.link) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
    onSelect?.(next.panel);
    if (scroll) (scrollTarget || next.panel).scrollIntoView({ block: "start" });
  }

  nav.addEventListener("click", event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const tab = tabs.find(({ link }) => link === event.target.closest("a") && !link.hidden);
    if (!tab) return;
    event.preventDefault();
    if (tab.link.hash !== location.hash) history.pushState(null, "", tab.link.hash);
    select(tab.link.hash, nav.getBoundingClientRect().top <= 1);
  });

  window.addEventListener("hashchange", () => {
    const matches = tabs.some(({ link }) => link.hash === location.hash && !link.hidden);
    select(location.hash, matches);
  });

  select(location.hash, tabs.some(({ link }) => link.hash === location.hash && !link.hidden));
  return () => select(location.hash);
}
