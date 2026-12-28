// Перетворює вибірку зі складської таблиці на public/data/products.csv (запасний файл сайту).
// Вхід: CSV з колонками Бренд, Назва, Розмір, Кількість, Ціна, Позначка, Джерело (як вкладка «Товари» таблиці для сайту).
// У звіті: об'єднані товари (Emich + постачальник), розбіжності цін, товари лише від постачальників.
// Запуск: node scripts/import-stock.mjs stock.csv public/data/products.csv
import { readFileSync, writeFileSync } from "node:fs";
import { parseCSV } from "../public/assets/js/catalog-core.js";
import { stockToCatalog, toCsv } from "../public/assets/js/stock-import.js";

const [, , src, out = "public/data/products.csv"] = process.argv;
const [head, ...body] = parseCSV(readFileSync(src, "utf8"));
const idx = (re) => head.findIndex((h) => re.test(String(h).trim().toLowerCase()));
const c = { brand: idx(/^бренд/), name: idx(/^назва/), size: idx(/^розмір/), qty: idx(/^кількість/), price: idx(/^ціна/), mark: idx(/^позначка/), source: idx(/^джерело/) };
const items = body.map((r) => Object.fromEntries(Object.entries(c).map(([k, i]) => [k, i < 0 ? "" : r[i]])));
const { header, rows, report } = stockToCatalog(items);
writeFileSync(out, toCsv(header, rows));
console.log(JSON.stringify(report, null, 2));
