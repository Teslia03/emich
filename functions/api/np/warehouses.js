import { npConfigured, searchWarehouses } from "../../../lib/novaposhta.js";
import { json } from "../../../lib/util.js";

export async function onRequestGet({ env, request }) {
  if (!npConfigured(env)) return json({ error: "np_not_configured", items: [] }, 503);
  const p = new URL(request.url).searchParams;
  const city = p.get("city") || "";
  if (!/^[\w-]{20,40}$/.test(city)) return json({ items: [] });
  try {
    const items = await searchWarehouses(env, city, (p.get("q") || "").slice(0, 60), p.get("lang"));
    return json({ items }, 200, { "cache-control": "public, max-age=3600" });
  } catch (e) {
    console.log(String(e));
    return json({ error: "np_error", items: [] }, 502);
  }
}
