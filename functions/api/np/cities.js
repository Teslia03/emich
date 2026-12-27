import { npConfigured, searchCities } from "../../../lib/novaposhta.js";
import { json } from "../../../lib/util.js";

export async function onRequestGet({ env, request }) {
  if (!npConfigured(env)) return json({ error: "np_not_configured", items: [] }, 503);
  const q = new URL(request.url).searchParams.get("q") || "";
  if (q.trim().length < 2) return json({ items: [] });
  try {
    return json({ items: await searchCities(env, q.trim().slice(0, 60)) }, 200, { "cache-control": "public, max-age=3600" });
  } catch (e) {
    console.log(String(e));
    return json({ error: "np_error", items: [] }, 502);
  }
}
