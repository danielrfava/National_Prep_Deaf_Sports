const {
  getUserFromAccessToken,
  getUserProfile,
  respond,
  supabaseRest,
} = require("./_supabase");

exports.handler = async event => {
  if (event.httpMethod !== "GET") return respond(405, { message: "Method not allowed." });
  const token = /^Bearer ([^\s]+)$/i.exec(event.headers?.authorization || "")?.[1];
  if (!token) return respond(401, { message: "Sign in to view school accounts." });

  try {
    const user = await getUserFromAccessToken(token);
    const profile = user?.id ? await getUserProfile(user.id) : null;
    if (profile?.role !== "admin" || profile.archived_at || ["archived", "rejected"].includes(profile.status)) {
      return respond(403, { message: "Admin access is required." });
    }

    const accounts = [];
    const pageSize = 500;
    for (let offset = 0; ; offset += pageSize) {
      const query = new URLSearchParams({
        select: "id,full_name,school_id,school_name,role,status,archived_at",
        order: "id.asc",
        limit: String(pageSize),
        offset: String(offset),
      });
      const page = await supabaseRest("/rest/v1/user_profiles", { query: `?${query}` });
      accounts.push(...page);
      if (page.length < pageSize) break;
    }
    return respond(200, { accounts });
  } catch (error) {
    if (error.statusCode === 401) return respond(401, { message: "Sign in again to continue." });
    return respond(503, { message: "Account profiles are temporarily unavailable." });
  }
};
