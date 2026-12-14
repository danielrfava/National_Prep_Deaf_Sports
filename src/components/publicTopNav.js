import { SPORTS, sportsHref } from "../archiveCatalog.js";
import { TOURNAMENT_PAGES } from "../tournamentPages.js";

const FOOTER_ITEMS = [
  { key: "about", label: "About", href: "about.html" },
  { key: "privacy", label: "Privacy Policy", href: "privacy.html" },
  { key: "terms", label: "Terms of Use", href: "terms.html" },
  { key: "disclaimer", label: "Data Accuracy Disclaimer", href: "disclaimer.html" },
  { key: "ownership", label: "Ownership & Use", href: "ownership.html" },
  { key: "contact", label: "Contact", href: "contact.html" },
];

async function updateAccountLink(link, basePath) {
  link.textContent = "Log In";
  link.href = `${basePath}portal/login.html`;
  link.classList.remove("is-signed-in");

  try {
    // Supabase uses sb-<project-ref>-auth-token as its default session storage key.
    // Avoid initializing Auth on static pages for visitors without a stored session.
    if (!Object.keys(window.localStorage).some(key => /^sb-[a-z0-9]+-auth-token$/.test(key))) return;
    if (!window.ENV) await import("../env.js");

    const [{ fetchCurrentSessionProfile, isAdminProfile, isApprovedSchoolProfile },
      { showAccountIdentity }, { supabase }] = await Promise.all([
      import("../portal/schoolAccess.js"),
      import("../portal/accountIdentity.js"),
      import("../supabaseClient.js"),
    ]);
    const { session, profile, profileError } = await fetchCurrentSessionProfile();
    if (!session || profileError || !profile) return;
    const admin = isAdminProfile(profile);
    if (!admin && !isApprovedSchoolProfile(profile)) return;
    await showAccountIdentity(link, profile, supabase);
    link.href = basePath + (admin ? "admin/admin-dashboard.html" : "portal/dashboard.html");
    link.classList.add("is-signed-in");
  } catch (error) {
    console.warn("Could not show the signed-in account in the navigation.", error.message);
  }
}

export function mountPublicTopNav({ active = "search", footerActive = active, landing = false, basePath = "", tournament = "all" } = {}) {
  const host = document.querySelector("[data-public-nav]");
  const footer = document.querySelector("[data-public-footer]");
  if (footer) mountPublicFooter(footer, footerActive, basePath);
  if (!host) return;

  const stylesheet = document.createElement("link");
  stylesheet.rel = "stylesheet";
  stylesheet.href = new URL("../archive-navigation.css", import.meta.url);
  document.head.append(stylesheet);
  host.className = `topbar public-topbar archive-topbar${landing ? " landing-topbar" : ""}`;
  const sportLinks = SPORTS.map(sport => sport.choices
    ? `<li><details class="archive-sport-group"><summary>${sport.label}</summary><ul>
        ${sport.choices.map(([id, label]) => `<li><a href="${basePath}${sportsHref(sport.id, id)}">${label}</a></li>`).join("")}
      </ul></details></li>`
    : `<li><a href="${basePath}${sportsHref(sport.id)}">${sport.label}</a></li>`
  ).join("");

  host.innerHTML = `
    <div class="topbar-container archive-nav-bar">
      <button type="button" class="archive-menu-toggle" aria-label="Open navigation"
              aria-controls="archiveNav" aria-expanded="false" aria-haspopup="dialog">
        <span aria-hidden="true"></span><span aria-hidden="true"></span><span aria-hidden="true"></span>
      </button>
      <a class="brand" href="${basePath}index.html" aria-label="National Prep Deaf Sports home">
        <div class="logo">NP</div><div class="brand-text">
          <div class="brand-title">National Prep Deaf Sports</div>
          <div class="brand-tag">Deaf High School Athletics</div>
        </div>
      </a>
      <a class="nav-link archive-login" href="${basePath}portal/login.html">Log In</a>
    </div>
    <dialog id="archiveNav" class="archive-menu" aria-labelledby="archiveMenuTitle">
      <div class="archive-menu-header">
        <h2 id="archiveMenuTitle">Browse NPDS</h2>
        <form method="dialog"><button type="submit" aria-label="Close navigation" autofocus>×</button></form>
      </div>
      <nav aria-label="Primary">
        <details class="archive-sports" ${active === "sports" ? "open" : ""}>
          <summary>Sports</summary><ul>${sportLinks}</ul>
        </details>
        <a href="${basePath}schools.html"${active === "schools" ? ' aria-current="page"' : ""}>Schools</a>
        <details${active === "tournaments" ? " open" : ""}>
          <summary>Tournaments</summary>
          <ul>${TOURNAMENT_PAGES.map(page => `<li><a href="${basePath}${page.href}"${active === "tournaments" && page.id === tournament
            ? ' aria-current="page"' : ""}>${page.label}</a></li>`).join("")}</ul>
        </details>
        <a href="${basePath}stats.html"${active === "research" ? ' aria-current="page"' : ""}>Research</a>
      </nav>
    </dialog>`;

  const accountLink = host.querySelector(".archive-login");
  void updateAccountLink(accountLink, basePath);
  window.addEventListener("pageshow", event => {
    if (event.persisted) void updateAccountLink(accountLink, basePath);
  });

  const toggle = host.querySelector(".archive-menu-toggle");
  const dialog = host.querySelector("dialog");
  toggle.addEventListener("click", () => {
    dialog.showModal();
    toggle.setAttribute("aria-expanded", "true");
  });
  dialog.addEventListener("close", () => {
    toggle.setAttribute("aria-expanded", "false");
    toggle.focus();
  });
  dialog.addEventListener("click", event => {
    if (event.target.closest("a")) {
      dialog.close();
    } else if (event.target === dialog) {
      const bounds = dialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
    }
  });
}

function mountPublicFooter(host, active = "", basePath = "") {
  host.className = "public-footer";
  host.innerHTML = `
    <div class="public-footer-shell">
      <div class="public-footer-brand">
        <p class="public-footer-title">&copy; National Prep Deaf Sports</p>
        <p class="public-footer-copy">Independent preservation and publishing platform for Deaf high school athletics.</p>
      </div>

      <nav class="public-footer-links" aria-label="Trust and legal">
        ${FOOTER_ITEMS.map((item) => {
          const isActive = item.key === active;
          return `<a class="public-footer-link${isActive ? " is-active" : ""}" href="${basePath}${item.href}"${isActive ? ' aria-current="page"' : ""}>${item.label}</a>`;
        }).join("")}
      </nav>
    </div>
  `;
}
