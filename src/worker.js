// Головний файл сайту для Cloudflare Workers: запити /api/* йдуть до функцій,
// усе інше (сторінки, стилі, картинки) віддається з папки public.
import { onRequestGet as products } from "../functions/api/products.js";
import { onRequestPost as order } from "../functions/api/order.js";
import { onRequestPost as monoWebhook } from "../functions/api/mono-webhook.js";
import { onRequestGet as npCities } from "../functions/api/np/cities.js";
import { onRequestGet as npWarehouses } from "../functions/api/np/warehouses.js";

const ROUTES = {
  "/api/products": { GET: products },
  "/api/order": { POST: order },
  "/api/mono-webhook": { POST: monoWebhook },
  "/api/np/cities": { GET: npCities },
  "/api/np/warehouses": { GET: npWarehouses },
};

function jsonError(status, error, extra = {}) {
  return new Response(JSON.stringify({ ok: false, error }), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...extra },
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    if (path === "/api" || path.startsWith("/api/")) {
      const route = ROUTES[path];
      if (!route) return jsonError(404, "not_found");
      const method = request.method === "HEAD" ? "GET" : request.method;
      const handler = route[method];
      if (!handler) return jsonError(405, "method_not_allowed", { allow: Object.keys(route).join(", ") });
      try {
        return await handler({ request, env, ctx, waitUntil: (p) => ctx.waitUntil(p) });
      } catch (err) {
        console.error("API error", path, err && err.stack ? err.stack : err);
        return jsonError(500, "server_error");
      }
    }

    return env.ASSETS.fetch(request);
  },
};
