const ALLOWED_ORIGIN = "https://sinoesdawt.github.io";

function cors(origin) {
  const allowed = origin === ALLOWED_ORIGIN ? origin : ALLOWED_ORIGIN;
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors(origin), "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store" }
  });
}

export default {
  async fetch(request) {
    const origin = request.headers.get("Origin") || "";
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors(origin) });
    }

    if (origin && origin !== ALLOWED_ORIGIN) {
      return json({ error: "Origin not allowed." }, 403, origin);
    }

    if (request.method === "GET" && url.pathname === "/") {
      return json({ ok: true, service: "Roblox Username Scanner API" }, 200, origin);
    }

    if (request.method !== "POST" || url.pathname !== "/check") {
      return json({ error: "Use POST /check." }, 404, origin);
    }

    let body;
    try { body = await request.json(); }
    catch { return json({ error: "Request body must be valid JSON." }, 400, origin); }

    const usernames = body && body.usernames;
    if (!Array.isArray(usernames) || usernames.length < 1 || usernames.length > 50 ||
        !usernames.every(name => typeof name === "string" && /^[A-Za-z0-9_]{3,20}$/.test(name))) {
      return json({ error: "Send 1–50 Roblox-style usernames (3–20 letters, numbers, or underscores)." }, 400, origin);
    }

    try {
      const upstream = await fetch("https://users.roblox.com/v1/usernames/users", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ usernames, excludeBannedUsers: false })
      });

      const raw = await upstream.text();
      if (!upstream.ok) {
        return json({ error: "Roblox lookup returned HTTP " + upstream.status, upstreamStatus: upstream.status }, 502, origin);
      }

      let result;
      try { result = JSON.parse(raw); }
      catch { return json({ error: "Roblox returned invalid JSON." }, 502, origin); }

      if (!Array.isArray(result.data)) {
        return json({ error: "Roblox response did not contain a data list." }, 502, origin);
      }

      return json({ data: result.data }, 200, origin);
    } catch (error) {
      return json({ error: "Could not reach Roblox: " + String(error.message || error) }, 502, origin);
    }
  }
};
