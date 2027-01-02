// Спільна логіка каталогу: читає таблицю товарів (CSV) і збирає з неї картки товарів.
// Використовується і на сайті, і на сервері (functions/), тому без залежностей, крім stock-import.js.
import { stockToCatalog, toCsv, matchKey } from "./stock-import.js";

// Категорії каталогу. Значення зі стовпця «Категорія» таблиці зіставляються з aliases.
export const CATEGORIES = [
  { id: "clothing", uk: "Одяг", ru: "Одежда", aliases: ["одяг", "одежда", "clothing"] },
  { id: "shoes", uk: "Взуття", ru: "Обувь", aliases: ["взуття", "обувь", "shoes"] },
  { id: "accessories", uk: "Аксесуари", ru: "Аксессуары", aliases: ["аксесуари", "аксессуары", "accessories"] },
];

// Назви стовпців таблиці. Можна писати українською, російською або англійською.
const COLUMN_ALIASES = {
  article: ["артикул", "article", "sku", "код"],
  name: ["назва", "название", "name", "товар"],
  model: ["модель", "model", "колекція", "коллекция"],
  name_ru: ["назва ru", "назва рус", "название ru", "name ru", "name_ru"],
  brand: ["бренд", "brand"],
  category: ["категорія", "категория", "category"],
  type: ["тип", "вид", "type"],
  color: ["колір", "цвет", "color"],
  color_ru: ["колір ru", "цвет ru", "color ru", "color_ru"],
  size: ["розмір", "размер", "size", "siza"],
  qty: ["кількість", "количество", "qty", "к-сть", "кол-во"],
  price: ["ціна", "цена", "price", "ціна грн", "цена грн"],
  old_price: ["стара ціна", "старая цена", "old price", "old_price", "ціна до знижки"],
  availability: ["наявність", "наличие", "availability", "статус"],
  lead_days: ["термін", "срок", "термін днів", "срок дней", "lead days", "lead_days", "днів"],
  images: ["фото", "photo", "images", "зображення", "картинки"],
  description: ["опис", "описание", "description"],
  description_ru: ["опис ru", "описание ru", "description ru", "description_ru"],
  is_new: ["новинка", "new", "is_new"],
  visible: ["показувати", "показывать", "visible", "на сайті", "на сайте"],
};

export function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  const s = String(text || "").replace(/^\uFEFF/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inQuotes) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += c;
    }
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((v) => String(v).trim() !== ""));
}

function normHeader(h) {
  return String(h || "")
    .toLowerCase()
    .replace(/[₴$()*:]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function mapHeaders(headerRow) {
  const map = {};
  headerRow.forEach((h, idx) => {
    const n = normHeader(h);
    for (const [key, aliases] of Object.entries(COLUMN_ALIASES)) {
      if (map[key] !== undefined) continue;
      if (aliases.includes(n)) map[key] = idx;
    }
  });
  return map;
}

export function parseNumber(v) {
  if (v === undefined || v === null) return null;
  const s = String(v).replace(/\s/g, "").replace(/[^\d.,-]/g, "").replace(",", ".");
  if (s === "" || s === "-") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function isYes(v) {
  return /^(так|да|yes|y|1|\+|true|✓|✔)$/i.test(String(v || "").trim());
}

function isNo(v) {
  return /^(ні|нет|no|n|0|-|false)$/i.test(String(v || "").trim());
}

export function slugify(s) {
  const map = {
    а: "a", б: "b", в: "v", г: "h", ґ: "g", д: "d", е: "e", є: "ye", ж: "zh", з: "z", и: "y", і: "i", ї: "yi", й: "y",
    к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch",
    ш: "sh", щ: "shch", ь: "", ю: "yu", я: "ya", ы: "y", э: "e", ё: "yo", ъ: "",
  };
  return String(s || "")
    .toLowerCase()
    .split("")
    .map((c) => (map[c] !== undefined ? map[c] : c))
    .join("")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// Посилання на фото: повна адреса, шлях на сайті або назва файлу з папки images/products.
// Посилання Google Drive на файл, відкритий для всіх, перетворюються на пряме зображення.
export function resolveImage(v) {
  const s = String(v || "").trim();
  if (!s) return null;
  const drive = s.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{10,})/);
  if (drive) return `https://drive.google.com/thumbnail?id=${drive[1]}&sz=w1600`;
  if (/^https?:\/\//i.test(s) || s.startsWith("/")) return s;
  return "/images/products/" + s.replace(/^\.?\/*/, "");
}

function splitImages(v) {
  return String(v || "")
    .split(/[\s,;]+/)
    .map(resolveImage)
    .filter(Boolean);
}

export function matchCategory(value, categories) {
  const v = String(value || "").trim().toLowerCase();
  if (!v) return null;
  for (const c of categories || []) {
    if (c.id === v || (c.aliases || []).includes(v) || String(c.uk || "").toLowerCase() === v || String(c.ru || "").toLowerCase() === v) {
      return c.id;
    }
  }
  return slugify(v);
}

function variantAvailability(qty, availabilityText) {
  const a = String(availabilityText || "").toLowerCase();
  if (/нема|нет в|продан|sold/.test(a)) return "out";
  if (qty !== null && qty > 0) return "in_stock";
  if (/замов|заказ|preorder|order/.test(a)) return "preorder";
  if (qty === null && /наявн|налич|stock|є|есть/.test(a)) return "in_stock";
  if (qty === null && a === "") return "in_stock";
  return "out";
}

const SIZE_ORDER = ["xxxs", "xxs", "xs", "xs/s", "s", "s/m", "m", "m/l", "l", "l/xl", "xl", "xxl", "2xl", "xxxl", "3xl", "one size", "os"];

export function sizeSortKey(size) {
  const s = String(size || "").toLowerCase().trim();
  const idx = SIZE_ORDER.indexOf(s);
  if (idx >= 0) return [0, idx, s];
  const n = parseFloat(s);
  if (Number.isFinite(n)) return [1, n, s];
  return [2, 0, s];
}

// Довжина штанів у розмірі: «XS / Regular». Розмір і довжина показуються на сайті окремо.
export const LENGTHS = ["Short", "Regular", "Long"];
export function splitLength(size) {
  const m = String(size || "").match(/^(.*\S)\s*\/\s*(short|regular|long)$/i);
  if (!m) return { base: String(size || ""), length: "" };
  const length = LENGTHS.find((l) => l.toLowerCase() === m[2].toLowerCase());
  return { base: m[1], length };
}

export function compareSizes(a, b) {
  const la = splitLength(a);
  const lb = splitLength(b);
  if (la.length !== lb.length) return LENGTHS.indexOf(la.length) - LENGTHS.indexOf(lb.length);
  const ka = sizeSortKey(la.base);
  const kb = sizeSortKey(lb.base);
  for (let i = 0; i < 3; i++) {
    if (ka[i] < kb[i]) return -1;
    if (ka[i] > kb[i]) return 1;
  }
  return 0;
}

// Збирає товари з рядків таблиці. Один рядок = один розмір; рядки з однаковим артикулом стають одним товаром.
export function buildProducts(csvText, categories, out) {
  const rows = parseCSV(csvText);
  if (!rows.length) return [];
  // Шукаємо рядок із заголовками серед перших 10 (у таблиці над ним може бути порожній рядок або примітка).
  let headerIdx = 0;
  let map = {};
  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const m = mapHeaders(rows[i]);
    if (m.article !== undefined || m.name !== undefined) {
      headerIdx = i;
      map = m;
      break;
    }
  }
  const get = (r, key) => (map[key] === undefined ? "" : String(r[map[key]] ?? "").trim());

  // Складська вибірка (Бренд, Назва, Розмір, Кількість, Ціна) без артикулів і категорій:
  // спершу збираємо з неї картки, як це робить скрипт імпорту.
  if (map.article === undefined && map.model === undefined && map.category === undefined && map.brand !== undefined && map.size !== undefined) {
    const markIdx = rows[headerIdx].findIndex((h) => normHeader(h) === "позначка");
    const srcIdx = rows[headerIdx].findIndex((h) => normHeader(h) === "джерело");
    const items = rows.slice(headerIdx + 1).map((r) => ({
      brand: get(r, "brand"), name: get(r, "name"), size: get(r, "size"), qty: get(r, "qty"), price: get(r, "price"),
      mark: markIdx < 0 ? "" : String(r[markIdx] ?? "").trim(),
      source: srcIdx < 0 ? "" : String(r[srcIdx] ?? "").trim(),
    }));
    const { header, rows: catalogRows, report } = stockToCatalog(items);
    if (out) out.report = report;
    return buildProducts(toCsv(header, catalogRows), categories);
  }

  const byArticle = new Map();
  let order = 0;
  for (const r of rows.slice(headerIdx + 1)) {
    const name = get(r, "name");
    const article = get(r, "article") || name;
    if (!article || !name && !byArticle.has(article)) continue;
    const visible = get(r, "visible");
    let p = byArticle.get(article);
    if (!p) {
      p = {
        id: slugify(article),
        article,
        name: { uk: name, ru: get(r, "name_ru") || name },
        model: get(r, "model") || name,
        brand: get(r, "brand"),
        brandSlug: slugify(get(r, "brand")),
        category: matchCategory(get(r, "category"), categories),
        type: get(r, "type"),
        typeSlug: slugify(get(r, "type")),
        color: { uk: get(r, "color"), ru: get(r, "color_ru") || get(r, "color") },
        images: [],
        description: { uk: get(r, "description"), ru: get(r, "description_ru") || get(r, "description") },
        isNew: false,
        hidden: false,
        order: order++,
        variants: [],
      };
      byArticle.set(article, p);
    }
    if (visible && isNo(visible)) p.hidden = true;
    if (isYes(get(r, "is_new"))) p.isNew = true;
    for (const img of splitImages(get(r, "images"))) if (!p.images.includes(img)) p.images.push(img);
    if (!p.description.uk && get(r, "description")) p.description = { uk: get(r, "description"), ru: get(r, "description_ru") || get(r, "description") };

    const price = parseNumber(get(r, "price"));
    const oldPrice = parseNumber(get(r, "old_price"));
    const qtyRaw = get(r, "qty");
    const qty = qtyRaw === "" ? null : parseNumber(qtyRaw);
    const leadDays = parseNumber(get(r, "lead_days"));
    const size = get(r, "size") || "One size";
    const existing = p.variants.find((v) => v.size.toLowerCase() === size.toLowerCase());
    if (existing) {
      // Повторний рядок з тим самим розміром: додаємо кількість (наприклад, той самий товар від постачальника).
      if (qty !== null) existing.qty = (existing.qty || 0) + qty;
      if (existing.price === null) existing.price = price;
      existing.availability = variantAvailability(existing.qty, get(r, "availability"));
      if (existing.availability !== "in_stock" && leadDays !== null) existing.leadDays = leadDays;
      continue;
    }
    p.variants.push({
      size,
      qty,
      price,
      oldPrice: oldPrice && price && oldPrice > price ? oldPrice : null,
      availability: variantAvailability(qty, get(r, "availability")),
      leadDays,
    });
  }

  const products = [];
  for (const p of byArticle.values()) {
    if (p.hidden) continue;
    // Ціна товару: якщо в рядку розміру ціни немає, беремо першу відому.
    const basePrice = p.variants.map((v) => v.price).find((x) => x !== null && x > 0) ?? null;
    if (basePrice === null) continue; // без ціни товар не показуємо
    const baseOld = p.variants.map((v) => v.oldPrice).find((x) => x) ?? null;
    for (const v of p.variants) {
      if (v.price === null || v.price <= 0) v.price = basePrice;
      if (!v.oldPrice && baseOld && baseOld > v.price) v.oldPrice = baseOld;
    }
    p.variants.sort((a, b) => compareSizes(a.size, b.size));
    const prices = p.variants.map((v) => v.price);
    p.price = Math.min(...prices);
    p.priceMax = Math.max(...prices);
    const cheapest = p.variants.find((v) => v.price === p.price);
    p.oldPrice = cheapest && cheapest.oldPrice ? cheapest.oldPrice : null;
    p.sale = !!p.oldPrice;
    p.inStock = p.variants.some((v) => v.availability === "in_stock");
    p.preorder = !p.inStock && p.variants.some((v) => v.availability === "preorder");
    p.available = p.inStock || p.preorder;
    p.sizes = p.variants.map((v) => v.size);
    delete p.hidden;
    products.push(p);
  }
  return products;
}

export function findVariant(product, size) {
  return product.variants.find((v) => v.size.toLowerCase() === String(size || "").toLowerCase()) || null;
}

// Інші кольори тієї самої моделі (той самий бренд і та сама «Модель» у таблиці).
export function colorSiblings(products, product) {
  const key = (p) => `${p.brandSlug}|${String(p.model || p.name.uk).trim().toLowerCase()}`;
  const k = key(product);
  return products.filter((p) => key(p) === k);
}

// Колір кружечка за назвою кольору. Двоколірні («Black/White») малюються навпіл.
const SWATCHES = [
  [/leopard|tiger|crocodile|multi|print|stripe/, "repeating-linear-gradient(45deg,#c9a77c 0 4px,#6b4f33 4px 7px)"],
  [/onyx|soot|obsidian|eclipse|black/, "#141414"],
  [/dark navy|navy|deep royal/, "#1f2a44"],
  [/california blue|provence|blue|periwinkle|tide/, "#7d97c4"],
  [/anthracite|charcoal/, "#4a4a4a"],
  [/heather|grey|gray|gravel|halite|marble|cloud/, "#bdbab4"],
  [/espresso|cocoa|mocha|toffee/, "#5b3f30"],
  [/sienna|jasper|desert|sandstone|clay|fawn|sand/, "#c49a7c"],
  [/candy|pink|sakura|cherry/, "#e8a6b8"],
  [/red|tangerine/, "#c8432f"],
  [/yellow|sunshine/, "#efd36b"],
  [/green|forest/, "#4d6b4a"],
  [/white|bone|ivory|egret|ecru|natural|winter frost|softee/, "#f4f1ea"],
];
function swatchOne(name) {
  const n = String(name || "").toLowerCase();
  for (const [re, c] of SWATCHES) if (re.test(n)) return c;
  return "#d9d6d0";
}
export function colorSwatch(name) {
  const parts = String(name || "").split(/\s*\/\s*|\s+and\s+|,\s*/).filter(Boolean);
  if (parts.length >= 2 && !/print|multi|stripe/i.test(name)) {
    const a = swatchOne(parts[0]);
    const b = swatchOne(parts[1]);
    if (!a.includes("gradient") && !b.includes("gradient")) return `linear-gradient(135deg,${a} 50%,${b} 50%)`;
  }
  return swatchOne(name);
}

// ---- Вкладка «Фото і описи»: один рядок = модель + колір (Бренд, Назва, Колір, Фото 1-6, Опис, Розмірна сітка).
// Рядок з'єднується з карткою так само, як Emich і «Постачальники»: бренд, назва й колір без регістру та пробілів.
export function parseMedia(csvText) {
  const rows = parseCSV(csvText);
  const media = new Map();
  if (!rows.length) return media;
  const head = rows[0].map(normHeader);
  const col = (names) => head.findIndex((h) => names.includes(h));
  const iBrand = col(["бренд", "brand"]);
  const iName = col(["назва", "название", "name", "модель"]);
  const iColor = col(["колір", "цвет", "color"]);
  const iDesc = col(["опис", "описание", "description"]);
  const iChart = col(["розмірна сітка", "размерная сетка", "сітка", "size chart"]);
  const iKit = col(["комплект", "комплекти", "комплекты", "образ", "kit", "set"]);
  const iFit = col(["посадка", "fit"]);
  const iBest = col(["бестселер", "bestseller", "хіт"]);
  const iSale = col(["розпродаж", "ціна розпродажу", "sale", "sale price"]);
  const iPhotos = head.map((h, i) => (/^(фото|photo)\s*\d*$/.test(h) ? i : -1)).filter((i) => i >= 0);
  if (iBrand < 0 || iName < 0) return media;
  const cell = (r, i) => (i < 0 ? "" : String(r[i] ?? "").trim());
  for (const r of rows.slice(1)) {
    const brand = cell(r, iBrand);
    const name = cell(r, iName);
    if (!brand || !name) continue;
    const images = [];
    for (const i of iPhotos) for (const img of splitImages(cell(r, i))) if (!images.includes(img)) images.push(img);
    media.set(matchKey(brand, name, cell(r, iColor)), { images, description: cell(r, iDesc), chart: cell(r, iChart), kits: splitKits(cell(r, iKit)), fit: cell(r, iFit),
      bestseller: isYes(cell(r, iBest)), salePrice: parseNumber(cell(r, iSale)) });
  }
  return media;
}

// ---- Вкладка «Розмірні сітки»: стовпець A — назва сітки. Перший рядок кожної сітки — заголовки
// (Розмір, Груди, Талія…), наступні рядки з тією ж назвою — значення. Рядок «Примітка» додає текст під таблицею.
export function parseSizeCharts(csvText) {
  const charts = {};
  for (const r of parseCSV(csvText)) {
    const name = String(r[0] ?? "").trim();
    if (!name || /^назва сітки$/i.test(name)) continue;
    const cells = r.slice(1).map((c) => String(c ?? "").trim());
    while (cells.length && !cells[cells.length - 1]) cells.pop();
    if (!cells.length) continue;
    const key = name.toLowerCase();
    if (/^примітка$/i.test(cells[0])) {
      if (charts[key]) charts[key].note = [charts[key].note, cells.slice(1).filter(Boolean).join(" ")].filter(Boolean).join("\n");
      continue;
    }
    if (!charts[key]) charts[key] = { name, head: cells, rows: [], note: "" };
    else charts[key].rows.push(cells);
  }
  for (const k of Object.keys(charts)) if (!charts[k].rows.length) delete charts[k];
  return charts;
}

// Додає до карток фото, опис і розмірну сітку. Порожні клітинки нічого не змінюють.
// Сітка: назва з рядка товару, а якщо її немає, сітка з назвою бренду.
export function applyMedia(products, media, charts) {
  for (const p of products) {
    const m = media && media.get(matchKey(p.brand, p.model, p.color?.uk || ""));
    if (m) {
      if (m.images.length) p.images = m.images.slice();
      if (m.description) p.description = { uk: m.description, ru: m.description };
      if (m.kits && m.kits.length) p.kits = m.kits.slice();
      if (m.fit) p.fit = { uk: m.fit, ru: m.fit };
      if (m.bestseller) p.bestseller = true;
      if (m.salePrice) applySalePrice(p, m.salePrice);
    }
    const chartName = String((m && m.chart) || p.brand || "").toLowerCase();
    const chart = charts && (charts[chartName] || charts[String(p.brand || "").toLowerCase()]);
    if (chart) p.sizeChart = chart;
  }
  return products;
}

// Стовпець «Розпродаж»: ціна зі знижкою. Ціна з таблиці Emich стає старою (закресленою) ціною.
// Знижка діє лише там, де нова ціна менша за звичайну.
export function applySalePrice(p, salePrice) {
  let changed = false;
  for (const v of p.variants) {
    if (salePrice > 0 && salePrice < v.price) {
      v.oldPrice = v.price;
      v.price = salePrice;
      changed = true;
    }
  }
  if (!changed) return p;
  const prices = p.variants.map((v) => v.price);
  p.price = Math.min(...prices);
  p.priceMax = Math.max(...prices);
  const cheapest = p.variants.find((v) => v.price === p.price);
  p.oldPrice = cheapest && cheapest.oldPrice ? cheapest.oldPrice : null;
  p.sale = !!p.oldPrice;
  return p;
}

// ---- «Доповни образ». Стовпець «Комплект» у вкладці «Фото і описи»: однакове слово в рядках = один образ.
// Одна річ може бути в кількох образах через кому або крапку з комою.
export function splitKits(text) {
  const out = [];
  for (const k of String(text || "").split(/[,;\n]/)) {
    const v = k.trim().replace(/\s+/g, " ").toLowerCase();
    if (v && !out.includes(v)) out.push(v);
  }
  return out;
}

// Загальні слова, які не кажуть, з якої лінійки річ (крій, тип, довжина).
const LOOK_STOP = new Set(
  ("high waist high-waist mid rise mid-rise low full long short shorts sleeve sleeves longsleeve crop cropped top tank bra bralette " +
    "legging leggings pant pants trouser trousers sweatpant sweatpants skirt dress hoodie jacket pullover crewneck crew neck zip up half " +
    "t-shirt tee shirt bodysuit thong brief boxer sock socks hat cap the and with one piece regular straight leg wide logo scoop square " +
    "plunge push strapless halter triangle ruched cheeky tanga bottom bikini onesie jogger tube racerback boatneck shortie mini sports " +
    "pack lace cami slip oversized shrunken double waistband tennis front back sweater knit cardigan turtleneck capri biker unisex " +
    // матеріали, що трапляються в різних лінійках («Cotton Rib» і «Cotton Jersey» — різні)
    "cotton soft seamless ribbed rib-knit woven light weight body active")
    .split(" "),
);
function lookTokens(p) {
  const brand = new Set(String(p.brand || "").toLowerCase().split(/[^a-z0-9]+/));
  const words = String(p.model || p.name?.uk || "").toLowerCase().replace(/&/g, " ").split(/[^a-z0-9а-яіїєґ'-]+/);
  return new Set(words.filter((w) => w.length > 1 && !/^\d/.test(w) && !LOOK_STOP.has(w) && !brand.has(w) && !/pack$/.test(w)));
}
// Верх, низ чи цільна річ: купальник-топ і плавки одного типу «Купальники», але разом це образ.
function lookRole(p) {
  const n = String(p.model || p.name?.uk || "").toLowerCase();
  if (/bodysuit|dress|one piece|onesie|romper|jumpsuit/.test(n)) return "full";
  if (/bottom|thong|tanga|brief|hipster|legging|capri|pant|trouser|jogger|sweatpant|skirt|boxer|\bshorts?\b(?! sleeve)|fold over/.test(n)) return "bottom";
  if (/\btop\b|bra\b|bralette|tank|t-shirt|tee\b|sleeve|hoodie|pullover|crewneck|sweater|cardigan|turtleneck|jacket|shacket|puffer|crop/.test(n)) return "top";
  return "";
}
const lookColor = (p) => String(p.color?.uk || "").toLowerCase().replace(/\s+/g, "");

// Речі для блоку «Доповни образ»: спершу ті, що в тому ж комплекті (задає власник у таблиці).
// Якщо комплект не вказано (або всі речі з нього розпродано) — речі тієї ж лінійки, бренду й кольору, але іншого типу.
export function completeLook(products, product, limit = 4) {
  const modelKey = (p) => `${p.brandSlug}|${String(p.model || p.name?.uk || "").trim().toLowerCase()}`;
  const others = products.filter((x) => x.id !== product.id && x.available);
  if (product.kits && product.kits.length) {
    const mine = new Set(product.kits);
    const inKit = others.filter((x) => x.kits && x.kits.some((k) => mine.has(k)));
    if (inKit.length) return { items: inKit.slice(0, Math.max(limit, 8)), byKit: true };
  }
  const color = lookColor(product);
  const mine = lookTokens(product);
  if (!color || !mine.size) return { items: [], byKit: false };
  const scored = [];
  for (const x of others) {
    if (x.brandSlug !== product.brandSlug || lookColor(x) !== color) continue;
    if (modelKey(x) === modelKey(product)) continue;
    if (product.typeSlug && x.typeSlug === product.typeSlug && lookRole(x) === lookRole(product)) continue;
    const theirs = lookTokens(x);
    let score = 0;
    for (const w of theirs) if (mine.has(w)) score++;
    if (!score) continue;
    // Верх до низу й навпаки — найкраща пара; аксесуари — в кінці.
    const a = lookRole(product), b = lookRole(x);
    const fit = !b ? 0 : (a === "top" && b === "bottom") || (a === "bottom" && b === "top") ? 3 : a === b ? 1 : 2;
    scored.push({ x, score, fit });
  }
  scored.sort((a, b) => b.fit - a.fit || b.score - a.score || a.x.order - b.x.order);
  // Спершу по одній речі кожного типу, щоб у блоці не було трьох боді поспіль.
  const picked = [];
  const types = new Set();
  for (const { x } of scored) if (picked.length < limit && !types.has(x.typeSlug)) { picked.push(x); types.add(x.typeSlug); }
  for (const { x } of scored) if (picked.length < limit && !picked.includes(x)) picked.push(x);
  return { items: picked, byKit: false };
}

// ---- Вкладка «Головна»: власник сам керує слайдами, сторіс, образами «Як носять» і фото Instagram.
// Стовпці: Блок (Слайд / Сторіс / Образ / Instagram), Фото, Заголовок, Підпис, Кнопка, Посилання, Товари.
// Порядок на сайті — порядок рядків. Порожній рядок або рядок без фото пропускається.
const HOME_BLOCKS = [
  ["slides", /^(слайд|слайди|слайдер|банер|slide)/],
  ["stories", /^(сторіс|сторис|хайлайт|highlight|stor)/],
  ["looks", /^(образ|як носять|look)/],
  ["instagram", /^(instagram|інстаграм|инстаграм|інста|инста)/],
];
// Посилання на товар з сайту (…/product?id=…) або сам id.
export function productIdFrom(v) {
  const s = String(v || "").trim();
  if (!s) return "";
  const m = s.match(/[?&]id=([^&#\s]+)/);
  return decodeURIComponent(m ? m[1] : s).trim();
}
// Посилання на сайт залишаємо відносним, щоб не прив'язуватися до домену; зовнішні — як є (тільки http/https).
function homeLink(v) {
  const s = String(v || "").trim();
  if (!s) return "";
  if (s.startsWith("/")) return s;
  const m = s.match(/^https?:\/\/(?:www\.)?(?:emich\.pages\.dev|emichstore\.com\.ua|[\w-]+\.emich\.pages\.dev)(\/[^\s]*)?$/i);
  if (m) return m[1] || "/";
  return /^https?:\/\//i.test(s) ? s : "";
}
export function parseHome(csvText) {
  const out = { slides: [], stories: [], looks: [], instagram: [] };
  const rows = parseCSV(csvText);
  if (!rows.length) return out;
  const head = rows[0].map(normHeader);
  const col = (names) => head.findIndex((h) => names.includes(h));
  const iBlock = col(["блок", "block", "розділ"]);
  const iPhoto = col(["фото", "photo", "фото (посилання)"]);
  const iTitle = col(["заголовок", "назва", "title"]);
  const iCap = col(["підпис", "подпись", "caption"]);
  const iBtn = col(["кнопка", "button"]);
  const iLink = col(["посилання", "ссылка", "link"]);
  const iItems = col(["товари", "товары", "products"]);
  if (iBlock < 0 || iPhoto < 0) return out;
  const cell = (r, i) => (i < 0 ? "" : String(r[i] ?? "").trim());
  for (const r of rows.slice(1)) {
    const kind = (HOME_BLOCKS.find(([, re]) => re.test(cell(r, iBlock).toLowerCase())) || [])[0];
    const photos = splitImages(cell(r, iPhoto));
    if (!kind || !photos.length) continue;
    const item = { photos, title: cell(r, iTitle), caption: cell(r, iCap), button: cell(r, iBtn), link: homeLink(cell(r, iLink)) };
    if (kind === "looks") item.products = cell(r, iItems).split(/[\s,;]+/).map(productIdFrom).filter(Boolean);
    out[kind].push(item);
  }
  return out;
}

// Розділ «Утяжка» (за його списком, 2 січня): уся колекція Skims Seamless Sculpt
// (разом із High-Waisted Above the Knee Short) і боді Skims Body Unlined Plunge Thong.
export const SHAPEWEAR = /seamless sculpt|unlined plunge thong|high[- ]waisted above the knee short/i;
export const isShapewear = (p) => SHAPEWEAR.test(`${p.name?.uk || ""} ${p.name?.ru || ""} ${p.model || ""}`);
