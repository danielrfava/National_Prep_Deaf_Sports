import { cleanValue, normalizeRole, roleLabel } from "./schoolAccessShared.js";
import { FALLBACK_SCHOOL_OPTIONS } from "./schoolDirectory.js";

export async function showAccountIdentity(target, profile, client) {
  if (!target) return;
  const role = normalizeRole(profile.role);
  const title = {
    admin: "ADM",
    athletic_director: "AD",
    assistant_ad: "Assistant AD",
  }[role] || roleLabel(role);
  const name = cleanValue(profile.full_name);
  let school = "";

  if (role !== "admin" && profile.school_id) {
    school = FALLBACK_SCHOOL_OPTIONS.find(({ id }) => id === profile.school_id)?.short_name;
    if (!school) {
      const { data, error } = await client.from("schools").select("short_name")
        .eq("id", profile.school_id).maybeSingle();
      school = (error ? "" : cleanValue(data?.short_name)) || cleanValue(profile.school_name);
    }
  }

  const accountRole = [school, title].filter(Boolean).join(" ");
  target.textContent = [name, accountRole].filter(Boolean).join(", ");
  target.hidden = false;
}
