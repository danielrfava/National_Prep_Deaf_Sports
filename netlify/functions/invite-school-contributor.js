const { getUserFromAccessToken, getUserProfile, getSchoolAdminState, respond, supabaseRest } = require("./_supabase");
const { handler: approveAccess } = require("./approve-school-access-request");

const CONTRIBUTOR_ROLES = new Set(["assistant_ad", "coach", "stats_staff", "volunteer", "school_staff"]);

exports.handler = async event => {
  if (event.httpMethod !== "POST") return respond(405, { message: "Method not allowed." });
  const token = /^Bearer ([^\s]+)$/i.exec(event.headers?.authorization || "")?.[1];
  if (!token) return respond(401, { message: "Sign in to send invitations." });

  try {
    const user = await getUserFromAccessToken(token);
    const profile = await getUserProfile(user.id);
    if (profile?.role !== "athletic_director" || profile.status !== "approved" || profile.archived_at || !profile.school_id) {
      return respond(403, { message: "An approved Athletic Director account is required." });
    }

    let body;
    try { body = JSON.parse(event.body || "{}"); }
    catch { return respond(400, { message: "Enter a name, email, and contributor role." }); }
    const email = String(body?.email || "").trim().toLowerCase();
    const name = String(body?.name || "").trim();
    const role = String(body?.role || "");
    if (!name || name.length > 120 || email.length > 254 || !/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(email) || !CONTRIBUTOR_ROLES.has(role)) {
      return respond(400, { message: "Enter a valid name, email, and contributor role." });
    }

    // Keep invitations disabled until the school-review migration is available.
    try { await supabaseRest("/rest/v1/game_submissions", { query: "?select=school_review_required&limit=0" }); }
    catch { return respond(503, { message: "Contributor invitations are unavailable in this environment." }); }

    const schoolAdmin = await getSchoolAdminState(profile.school_id);
    if (!schoolAdmin.hasVerifiedSchoolAdmin || schoolAdmin.primarySchoolAdminUserId !== user.id) {
      return respond(403, { message: "Only the school's designated Athletic Director can send invitations." });
    }

    const query = new URLSearchParams({ select: "id", email: `eq.${email}`, limit: "1" });
    const [requests, profiles] = await Promise.all([
      supabaseRest("/rest/v1/school_access_requests", { query: `?${query}` }),
      supabaseRest("/rest/v1/user_profiles", { query: `?${query}` }),
    ]);
    if (requests.length || profiles.length) {
      return respond(409, { message: "This email already has an account or request. Check School Staff or Pending Access Requests." });
    }

    const [request] = await supabaseRest("/rest/v1/school_access_requests", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: {
        email, full_name: name, role, school_id: profile.school_id, school_name: profile.school_name,
        reference_ad_name: profile.full_name, reference_ad_email: profile.email, job_title: role.replaceAll("_", " "),
        status: "pending", approval_route: "school_admin", assigned_reviewer_user_id: user.id,
      },
    });
    const result = await approveAccess({ ...event, body: JSON.stringify({ requestId: request.id, approvedRole: role }) });
    const response = JSON.parse(result.body);
    if (result.statusCode !== 200) {
      return respond(result.statusCode, { message: response.error || "The request was saved. Check Pending Access Requests before retrying." });
    }
    return respond(200, { message: "Invitation sent. Their submissions will need school review." });
  } catch (error) {
    if (error.statusCode === 401) return respond(401, { message: "Sign in again to send an invitation." });
    if (error.statusCode === 409) return respond(409, { message: "This email already has an account or request." });
    return respond(503, { message: "The invitation could not be completed. Check Pending Access Requests before retrying." });
  }
};
