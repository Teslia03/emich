// Завантаження товарів на сервері: з Google-таблиці (якщо вказано адресу) або з демо-файлу на сайті.
import { buildProducts, CATEGORIES } from "../public/assets/js/catalog-core.js";

// Приймає посилання «Опублікувати в інтернеті» (CSV) або звичайне посилання на таблицю.
export function sheetCsvUrl(url) {
  const s = String(url || "").trim();
  if (!s) return "";
  if (/\/pub\b|output=csv|format=csv/.test(s)) return s;
  const m = s.match(/docs\.google\.com\/spreadsheets\/d\/([\w-]+)/);
  if (m) {
    const gid = (s.match(/[#&?]gid=(\d+)/) || [])[1] || "0";
    return `https://docs.google.com/spreadsheets/d/${m[1]}/export?format=csv&gid=${gid}`;
  }
  return s;
}

// Опублікована (CSV) вкладка «Товари» таблиці для сайту. Змінна PRODUCTS_CSV_URL у Cloudflare має перевагу.
// У ній лише те, що бачить покупець: бренд, назва, розмір, кількість, роздрібна ціна.
export const SITE_SHEET_CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vSz2aAJBVixtmoZ075viLerlewqZ1M0XYq29aHX-2wOt7loTnOepAZOkz1wVQY2PLYh6GWwYQjtXKDh/pub?gid=0&single=true&output=csv";

let memo = { at: 0, data: null };

export async function getProducts({ env, request }) {
  const now = Date.now();
  if (memo.data && now - memo.at < 30_000) return memo.data;
  let csv = "";
  let source = "file";
  const url = sheetCsvUrl(env.PRODUCTS_CSV_URL || SITE_SHEET_CSV_URL);
  if (url) {
    try {
      const res = await fetch(url, { cf: { cacheTtl: 60, cacheEverything: true }, redirect: "follow" });
      const type = res.headers.get("content-type") || "";
      if (res.ok && !type.includes("text/html")) {
        csv = await res.text();
        source = "sheet";
      } else {
        console.log("products sheet: unexpected response", res.status, type);
      }
    } catch (e) {
      console.log("products sheet: fetch failed", String(e));
    }
  }
  if (!csv) {
    const res = await env.ASSETS.fetch(new URL("/data/products.csv", request.url));
    csv = await res.text();
  }
  let products = buildProducts(csv, CATEGORIES);
  if (source === "sheet" && products.length === 0) {
    // Таблиця відповіла, але товарів у ній не знайшлося (наприклад, формула ще не має доступу): показуємо файл.
    console.log("products sheet: no products, using the file");
    const res = await env.ASSETS.fetch(new URL("/data/products.csv", request.url));
    products = buildProducts(await res.text(), CATEGORIES);
    source = "file";
  }
  const data = { products, source };
  memo = { at: now, data };
  return data;
}
