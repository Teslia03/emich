// Перетворює рядки складської таблиці (бренд, назва, розмір, кількість, ціна, позначка) на картки сайту:
// відокремлює колір від назви, визначає категорію й тип, групує розміри одного товару.
// Спільний для сайту, сервера і скрипта імпорту, тому без залежностей.

const COLORS = [
  "light provence blue/white", "champagne leopard print", "champagne tiger print", "dune crocodile print", "egret crocodile print",
  "deep royal and stone", "athletic heather grey", "light heather grey", "natural white/gum", "candlelight yellow", "candy heart pink",
  "carnation multi", "california blue", "paradise pink", "charcoal green", "heather grey", "heather gray", "white heather",
  "barely pink", "clover green", "winter frost", "black / ivory", "eclipse/black", "bloom | sakura", "black/white", "white/white",
  "candy pink", "anthracite", "sandstone", "tangerine", "espresso", "obsidian", "sunshine", "eclipse", "halite", "desert",
  "marble", "sienna", "cherry", "jasper", "gravel", "toffee", "cloude", "yvory", "ivory", "egret", "black", "white", "cocoa",
  "cloud", "mocha", "onyx", "clay", "sand", "bone", "soot", "navy", "tide", "fawn", "red",
];
const COLOR_FIX = { yvory: "Ivory", cloude: "Cloud", tofee: "Toffee", "red wood": "Redwood", "outmeal heather": "Oatmeal Heather", "bloom | sakura": "Bloom / Sakura", "black / ivory": "Black / Ivory" };
const MODEL_FIX = [
  [/Gleece/i, "Fleece"],
  [/LongSleeve/i, "Long Sleeve"],
  // Skims перейменувала «Cotton Fleece Classic …» на «Cotton Fleece …»: старі сторінки ведуть на нові з тим самим артикулом.
  [/^Cotton Fleece Classic (Jogger|Short|Straight Leg Pant|Zip Up Hoodie)$/i, "Cotton Fleece $1"],
  [/Suit UP Up/i, "Suit Up"],
  [/^1\/4 Zip Pullover$/i, "Accolade 1/4 Zip Pullover"],
  [/^Cotton Rib T-SHIRT Short Sleeve Top$/i, "Cotton Rib T-SHIRT Short Sleeve"],
  // Власник підтвердив 30 груд.: у постачальника той самий бюстгальтер під іншою назвою.
  [/^Ultimate Teardrop Push-Up Bra$/i, "Skims Ultimate Push Up Plunge/Teardrop Bra"],
];
// Колір, який постачальник пише інакше, ніж Emich і сайт бренду, для конкретної моделі (власник підтвердив 30 груд.).
const MODEL_COLOR_FIX = [
  [/(^|\s)Sunset Sneaker$/i, "black", "Black / Ivory"],
  [/^Airlift (High-Waist Suit Up Legging|Suit Up Bra)$/i, "black/white", "Black"],
  [/^(Alo )?Splendor Bra$/i, "black/white", "White/Black"],
];
const KEEP_CAPS = new Set(["NIKE&SKIMS", "DRI-FIT™", "SRHWC", "NY", "LA"]);

// Кирилична літера посеред латинського слова («Сotton» з кириличною «С») стає латинською, інакше назви не збігаються.
const LOOKALIKE = { А: "A", В: "B", С: "C", Е: "E", Н: "H", І: "I", К: "K", М: "M", О: "O", Р: "P", Т: "T", Х: "X", а: "a", с: "c", е: "e", і: "i", о: "o", р: "p", х: "x", у: "y" };
const latinWords = (s) => s.replace(/\S+/g, (w) => (/[A-Za-z]/.test(w) && /[а-яіїєґ]/i.test(w) ? w.replace(/[А-яІіЇїЄєҐґ]/g, (ch) => LOOKALIKE[ch] || ch) : w));
const tidy = (s) => latinWords(s).replace(/\s+/g, " ").replace(/\(\s+/g, "(").replace(/\s+\)/g, ")").trim();
const titleWord = (w) => w.split(/([-/])/).map((p) => (p.length > 1 ? p[0].toUpperCase() + p.slice(1).toLowerCase() : p)).join("");
function niceCase(s) {
  return s
    .split(" ")
    .map((w) => {
      const bare = w.replace(/[()]/g, "");
      if (KEEP_CAPS.has(bare)) return w;
      if (/[A-Z].*[A-Z]/.test(bare) && !/[a-z]/.test(bare)) return w.replace(bare, titleWord(bare));
      return w;
    })
    .join(" ");
}
const colorCase = (c) =>
  COLOR_FIX[c.toLowerCase()] ||
  (/[а-яіїєґ]/i.test(c) ? c[0].toUpperCase() + c.slice(1).toLowerCase() : null) ||
  c
    .split(" ")
    .map((w) => (w.toLowerCase() === "and" ? "and" : titleWord(w)))
    .join(" ");

function splitName(raw) {
  let name = tidy(raw);
  let note = "";
  // Пояснення кирилицею в дужках (наприклад «( чорний )») на сайт не виносимо.
  name = tidy(
    name.replace(/\(([^)]*[а-яіїєґё][^)]*)\)/gi, (_, n) => {
      note = tidy(n);
      return "";
    }),
  );
  if (raw.trim() === "Белая Health is Wealth") return { model: "Health Is Wealth Hat", color: "White" };
  let model = name;
  let color = "";
  if (name.includes(" - ")) {
    [model, color] = name.split(" - ").map(tidy);
  } else {
    const low = name.toLowerCase();
    for (const c of COLORS) {
      if (low.endsWith(" " + c)) {
        model = tidy(name.slice(0, name.length - c.length));
        color = name.slice(name.length - c.length);
        break;
      }
    }
  }
  if (!color && note && !/комбез|кофта/i.test(note)) color = note;
  for (const [re, rep] of MODEL_FIX) model = model.replace(re, rep);
  for (const [re, from, to] of MODEL_COLOR_FIX) if (re.test(model) && color.toLowerCase() === from) color = to;
  return { model: niceCase(model), color: color ? colorCase(color) : "" };
}

function brandOf(brand, model) {
  const b = brand.toLowerCase();
  if (b === "csb") return { brand: "CSB", model: model.replace(/^csb /i, "") };
  if (b === "alo" || b === "alo yoga") {
    if (/^on /i.test(model)) return { brand: "On", model: model.replace(/^on /i, "") };
    return { brand: "Alo", model: model.replace(/^alo /i, "") };
  }
  // Один бренд, як би його не написали в таблицях («SKIMS», «skims», «Skims»), = один бренд на сайті.
  const known = { skims: "Skims", "sporty & rich": "Sporty & Rich", "sporty and rich": "Sporty & Rich", adanola: "Adanola", on: "On" };
  if (known[b]) return { brand: known[b], model };
  return { brand: brand === brand.toUpperCase() && /[A-Z]/.test(brand) && brand.length > 3 ? niceCase(brand) : brand, model };
}

function classify(name) {
  const n = name.toLowerCase();
  const r = (re) => re.test(n);
  if (r(/sneaker|runner|cloudtilt|cloudmonster/)) return ["Взуття", "Кросівки"];
  if (r(/swim/)) return ["Одяг", "Купальники"];
  if (r(/headband/)) return ["Аксесуари", "Пов'язки"];
  if (r(/\bcap\b|\bhat\b|visor/)) return ["Аксесуари", "Кепки"];
  if (r(/sock/)) return ["Аксесуари", "Шкарпетки"];
  if (r(/tote|\bbag\b/)) return ["Аксесуари", "Сумки"];
  if (r(/slipper/)) return ["Взуття", "Капці"];
  if (r(/bodysuit|one piece/)) return ["Одяг", "Боді"];
  if (r(/onesie|romper|jumpsuit/)) return ["Одяг", "Комбінезони"];
  if (r(/dress/)) return ["Одяг", "Сукні"];
  if (r(/\bbra\b|bralette/)) return ["Одяг", "Бра"];
  if (r(/legging|capri|fold over/)) return ["Одяг", "Легінси"];
  if (r(/skirt/)) return ["Одяг", "Спідниці"];
  if (r(/robe/)) return ["Одяг", "Халати"];
  if (r(/boxer brief|\bbrief\b|thong|hipster/)) return ["Одяг", "Білизна"];
  if (r(/\bshorts?\b(?! sleeve)|boxer/)) return ["Одяг", "Шорти"];
  if (r(/pant|trouser|sweatpant|jogger/)) return ["Одяг", "Штани"];
  if (r(/jacket|puffer|shacket/)) return ["Одяг", "Куртки"];
  if (r(/hoodie|pullover|crewneck|sweat ?shirt|sweater|cardigan|turtleneck/)) return ["Одяг", "Кофти"];
  if (r(/long ?sleeve/)) return ["Одяг", "Лонгсліви"];
  if (r(/t-shirt|tank|short sleeve|\btop\b|crop/)) return ["Одяг", "Футболки й топи"];
  return ["Одяг", "Інше"];
}

const slug = (s) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const normSize = (s) => {
  const t = (s || "").trim();
  if (!t || t === "-" || /^os$/i.test(t)) return "One size";
  return t.toUpperCase();
};

export const CATALOG_HEADER = ["Артикул", "Назва", "Модель", "Бренд", "Категорія", "Тип", "Колір", "Розмір", "Кількість", "Ціна", "Стара ціна", "Наявність", "Термін", "Фото", "Опис", "Новинка", "Показувати"];

// «3600», «3 600», «3,600» і «3600,00» дають 3600.
const num = (v) => {
  let s = String(v ?? "").replace(/[\s\u00a0\u202f₴]/g, "").replace(/грн\.?/i, "");
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, "");
  s = s.replace(",", ".").replace(/[^\d.]/g, "");
  return s === "" || Number.isNaN(Number(s)) ? null : Number(s);
};

// Однакова річ з різних таблиць (Emich і «Постачальники») стає однією карткою: порівнюємо бренд,
// назву й колір без регістру, пробілів і розділових знаків.
// Порядок слів у назві моделі не важливий: «Airbrush 7/8 High-Waist …» і «Airbrush High-Waist 7/8 …» = одна річ.
const words = (s) => String(s).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
export const matchKey = (brand, model, color) =>
  `${words(brand).join("")}|${words(tidy(String(model))).sort().join("")}|${words(color).join("")}`;
// Усе, що не позначено як «Emich» (наприклад «Інше» або «Постачальник»), вважається товаром постачальника; порожнє джерело = Emich.
const isSupplier = (src) => { const s = String(src || "").trim(); return s !== "" && !/^emich$/i.test(s); };

// items: [{ brand, name, size, qty, price, mark, source }]. source: «Emich» або «Постачальник».
// Кількість одного розміру з обох таблиць складається; ціна береться з Emich, а якщо там її немає, від постачальника.
// Повертає рядки таблиці сайту і звіт: пропущене, об'єднане, розбіжності цін.
const SIZE_ORDER = ["XXS", "XS", "S", "M", "L", "XL", "XXL"];
const sizeRank = (s) => {
  const i = SIZE_ORDER.indexOf(String(s).toUpperCase());
  if (i >= 0) return i;
  const n = parseFloat(String(s).replace(",", "."));
  return Number.isFinite(n) ? 100 + n : 1000;
};

const lengthRank = (s) => ["short", "regular", "long"].indexOf((String(s).match(/\/\s*(\w+)$/) || [])[1]?.toLowerCase());

export function stockToCatalog(items) {
  const groups = new Map();
  const report = { noPrice: [], qtyNoPrice: [], marks: [], unknownType: [], merged: [], priceConflicts: [], supplierOnly: [] };
  for (const it of items) {
    const rawName = String(it.name || "").trim();
    const brandIn = String(it.brand || "").trim();
    if (!rawName || !brandIn) continue;
    // Рядок-заголовок розділу («ТОПИ МАЙКИ ФУТБОЛКИ»): немає ні розміру, ні кількості, ні ціни.
    if (![it.size, it.qty, it.price].some((v) => String(v ?? "").trim() !== "")) continue;
    const { model: m0, color } = splitName(rawName);
    const { brand, model: m1 } = brandOf(brandIn, m0);
    // «Suit Up Trouser (Regular)» і «(Long)» одного кольору = одна картка, довжина йде разом із розміром: «XS / Regular».
    const lm = m1.match(/^(.*\S)\s*\((short|regular|long)\)$/i);
    const model = lm ? lm[1] : m1;
    const length = lm ? lm[2][0].toUpperCase() + lm[2].slice(1).toLowerCase() : "";
    const supplier = isSupplier(it.source);
    const key = matchKey(brand, model, color);
    let g = groups.get(key);
    if (!g) {
      const [category, type] = classify(rawName + " " + model);
      g = { brand, model, color, category, type, raw: tidy(rawName), sizes: new Map(), own: false, sup: false, ownPrices: new Set(), supPrices: new Set() };
      groups.set(key, g);
    }
    if (supplier) g.sup = true;
    else g.own = true;
    const q = String(it.qty ?? "").trim();
    const qty = !q || q === "-" ? 0 : num(q) || 0;
    const price = num(it.price) || null;
    if (price) (supplier ? g.supPrices : g.ownPrices).add(price);
    const size = length ? `${normSize(it.size)} / ${length}` : normSize(it.size);
    if (length) g.lengths = true;
    const s = g.sizes.get(size);
    if (!s) g.sizes.set(size, { size, qty, price, own: !supplier && !!price });
    else {
      s.qty += qty;
      // Ціна з Emich має перевагу над ціною постачальника.
      if (price && (!s.price || (!supplier && !s.own))) {
        s.price = price;
        s.own = !supplier;
      }
    }
    const mark = String(it.mark || "").trim();
    if (mark && !report.marks.includes(`${g.raw} (${mark})`)) report.marks.push(`${g.raw} (${mark})`);
  }
  const rows = [];
  const used = new Set();
  let products = 0;
  let inStock = 0;
  for (const g of groups.values()) {
    const list = [...g.sizes.values()];
    // У спільній картці розміри з двох таблиць ідуть по порядку: XXS, XS, S, M, L…
    if (g.lengths) list.sort((a, b) => lengthRank(a.size) - lengthRank(b.size) || sizeRank(a.size.replace(/\s+\/\s+\w+$/, "")) - sizeRank(b.size.replace(/\s+\/\s+\w+$/, "")));
    else if (g.own && g.sup) list.sort((a, b) => sizeRank(a.size) - sizeRank(b.size));
    const priced = list.filter((r) => r.price);
    if (!priced.length) {
      report.noPrice.push(g.raw + (list.some((r) => r.qty > 0) ? " (є кількість)" : ""));
      continue;
    }
    const base = (priced.find((r) => r.own) || priced[0]).price;
    let article = slug(`${g.brand} ${g.model} ${g.color}`);
    while (used.has(article)) article += "-2";
    used.add(article);
    if (g.type === "Інше") report.unknownType.push(g.raw);
    const label = `${g.brand} ${g.model}${g.color ? " " + g.color : ""}`;
    if (g.own && g.sup) {
      report.merged.push(label);
      const own = [...g.ownPrices];
      const sup = [...g.supPrices].filter((p) => !g.ownPrices.has(p));
      if (own.length && sup.length) report.priceConflicts.push(`${label}: Emich ${own.join("/")}, постачальник ${sup.join("/")}`);
    } else if (g.sup) report.supplierOnly.push(label);
    for (const r of list) {
      if (!r.price && r.qty > 0) {
        report.qtyNoPrice.push(`${g.raw} ${r.size}`);
        continue;
      }
      // У спільній картці розмір, що є лише в постачальника, теж продається за ціною з Emich.
      const price = g.own && g.ownPrices.size && !r.own ? base : r.price || base;
      rows.push([article, g.model, g.model, g.brand, g.category, g.type, g.color, r.size, r.qty, price, "", "", "", "", "", "", "так"]);
    }
    products++;
    if (list.some((r) => r.qty > 0 && r.price)) inStock++;
  }
  return { header: CATALOG_HEADER, rows, report: { products, inStock, rows: rows.length, ...report } };
}

export function toCsv(header, rows) {
  const cell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  return [header, ...rows].map((r) => r.map(cell).join(",")).join("\n") + "\n";
}
