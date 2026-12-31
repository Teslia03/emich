// Вміст головної з вкладки «Головна» (gid 103) таблиці «Emich сайт»: слайди, сторіс, образи, фото Instagram.
// Якщо вкладку не опубліковано або вона порожня, головна показує запасні варіанти з фото товарів.
import { parseHome } from "../../public/assets/js/catalog-core.js";
import { sheetCsvUrl, sheetTabUrl, SITE_SHEET_CSV_URL } from "../../lib/products.js";
import { json } from "../../lib/util.js";

let memo = { at: 0, data: null };

export async function onRequestGet({ env, request }) {
  const now = Date.now();
  if (!memo.data || now - memo.at > 30_000) {
    let csv = "";
    const url = new URL("/data/home-demo.csv", request.url).href; const _u = sheetCsvUrl(env.HOME_CSV_URL || sheetTabUrl(sheetCsvUrl(env.PRODUCTS_CSV_URL || SITE_SHEET_CSV_URL), 103));
    if (url) {
      try {
        const res = await fetch(url, { cf: { cacheTtl: 60, cacheEverything: true }, redirect: "follow" });
        const type = res.headers.get("content-type") || "";
        if (res.ok) csv = await res.text();
      } catch (e) {
        console.log("home tab: fetch failed", String(e));
      }
    }
    memo = { at: now, data: parseHome(csv) };
  }
  return json(memo.data, 200, { "cache-control": "public, max-age=60" });
}
