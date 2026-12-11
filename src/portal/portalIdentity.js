import { roleLabel } from "./schoolAccessShared.js";

export function showPortalIdentity(profile) {
  const identity = document.querySelector("[data-portal-identity]");
  if (!identity || !profile?.full_name) return;
  const name = document.createElement("strong");
  const assignment = document.createElement("small");
  name.textContent = profile.full_name;
  assignment.textContent = [roleLabel(profile.role), profile.school_name || profile.school_id].filter(Boolean).join(" · ");
  identity.replaceChildren(name, assignment);
  identity.hidden = false;
}
