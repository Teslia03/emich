import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildProducts, parseCSV, resolveImage, CATEGORIES, compareSizes, colorSiblings, colorSwatch } from "../public/assets/js/catalog-core.js";
import { sheetCsvUrl } from "../lib/products.js";
import { normalizePhone, newOrderId } from "../lib/util.js";
import { derToRaw, verifyWebhook } from "../lib/mono.js";

const demo = readFileSync(new URL("./fixtures/demo-products.csv", import.meta.url), "utf8");
const live = readFileSync(new URL("../public/data/products.csv", import.meta.url), "utf8");

test("store table: colours of one model are separate cards linked to each other", () => {
  const ps = buildProducts(live, CATEGORIES);
  assert.ok(ps.length > 200);
  const tee = ps.find((p) => p.article === "skims-fits-everybody-t-shirt-onyx");
  assert.deepEqual(tee.sizes, ["XS", "S", "M", "L"]);
  assert.equal(tee.variants.find((v) => v.size === "M").availability, "out");
  assert.equal(tee.price, 3100);
  const sibs = colorSiblings(ps, tee).map((p) => p.color.uk);
  assert.deepEqual(sibs, ["Onyx", "Cocoa"]);
  for (const p of ps) assert.ok(p.price > 0 && p.brand && p.category, p.article);
  assert.equal(colorSwatch("Black/White"), "linear-gradient(135deg,#141414 50%,#f4f1ea 50%)");
});

test("demo table builds products grouped by article", () => {
  const ps = buildProducts(demo, CATEGORIES);
  assert.equal(ps.length, 11);
  const leg = ps.find((p) => p.article === "ALO-001");
  assert.deepEqual(leg.sizes, ["XS", "S", "M"]);
  assert.equal(leg.price, 4200);
  assert.equal(leg.category, "clothing");
  assert.equal(leg.variants.find((v) => v.size === "M").availability, "preorder");
  assert.equal(leg.variants.find((v) => v.size === "M").leadDays, 10);
  assert.ok(leg.inStock && leg.isNew);
  const top = ps.find((p) => p.article === "ALO-002");
  assert.equal(top.oldPrice, 3100);
  assert.ok(top.sale);
  const suit = ps.find((p) => p.article === "SKIMS-002");
  assert.ok(suit.preorder && !suit.inStock);
  assert.equal(ps.find((p) => p.article === "CSB-002").category, "shoes");
});

test("header row may be below an empty row; hidden and priceless rows are skipped", () => {
  const csv = `,,\nАртикул,Назва,Бренд,Категорія,Розмір,Кількість,Ціна,Показувати\nA1,"Топ, білий",Alo,одяг,s,0,1000,\nA1,,,,m,2,,\nA2,Схований,Alo,одяг,s,1,900,ні\nA3,Без ціни,Alo,одяг,s,1,,\n`;
  const ps = buildProducts(csv, CATEGORIES);
  assert.equal(ps.length, 1);
  assert.equal(ps[0].name.uk, "Топ, білий");
  assert.equal(ps[0].variants.find((v) => v.size === "s").availability, "out");
  assert.equal(ps[0].variants.find((v) => v.size === "m").price, 1000);
});

test("csv parser handles quotes and newlines", () => {
  assert.deepEqual(parseCSV('a,"b ""q""",c\r\n1,"x\ny",3'), [["a", 'b "q"', "c"], ["1", "x\ny", "3"]]);
});

test("images: file names, urls and drive links", () => {
  assert.equal(resolveImage("a.jpg"), "/images/products/a.jpg");
  assert.equal(resolveImage("https://x.com/a.jpg"), "https://x.com/a.jpg");
  assert.equal(resolveImage("https://drive.google.com/file/d/1AbCdEfGhIjKlMn/view?usp=sharing"), "https://drive.google.com/thumbnail?id=1AbCdEfGhIjKlMn&sz=w1600");
});

test("sizes sort naturally", () => {
  assert.deepEqual(["M", "xs", "S", "XXS", "L"].sort(compareSizes), ["XXS", "xs", "S", "M", "L"]);
  assert.deepEqual(["39", "38", "40"].sort(compareSizes), ["38", "39", "40"]);
});

test("sheet links become csv links", () => {
  assert.equal(
    sheetCsvUrl("https://docs.google.com/spreadsheets/d/ABC123/edit#gid=42"),
    "https://docs.google.com/spreadsheets/d/ABC123/export?format=csv&gid=42",
  );
  const pub = "https://docs.google.com/spreadsheets/d/e/2PACX-x/pub?gid=0&single=true&output=csv";
  assert.equal(sheetCsvUrl(pub), pub);
});

test("phones normalize to +380", () => {
  assert.equal(normalizePhone("067 123 45 67"), "+380671234567");
  assert.equal(normalizePhone("+38 (067) 123-45-67"), "+380671234567");
  assert.equal(normalizePhone("12345"), null);
  assert.match(newOrderId(), /^EM\d{6}-[0-9A-Z]{4}$/);
});

test("mono webhook signature (DER) verifies", async () => {
  const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const body = '{"invoiceId":"x","status":"success"}';
  const raw = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, kp.privateKey, new TextEncoder().encode(body)));
  // raw -> DER
  const int = (b) => {
    let v = Array.from(b);
    while (v.length > 1 && v[0] === 0) v.shift();
    if (v[0] & 0x80) v.unshift(0);
    return [0x02, v.length, ...v];
  };
  const seq = [...int(raw.slice(0, 32)), ...int(raw.slice(32))];
  const der = new Uint8Array([0x30, seq.length, ...seq]);
  assert.deepEqual(derToRaw(der), raw);
  const sign = btoa(String.fromCharCode(...der));
  assert.equal(await verifyWebhook({}, body, sign, kp.publicKey), true);
  assert.equal(await verifyWebhook({}, body + " ", sign, kp.publicKey), false);
});

test("stock sheet format gives the same cards as the prepared file", () => {
  const fromStock = buildProducts(readFileSync(new URL("./fixtures/stock-sample.csv", import.meta.url), "utf8"), CATEGORIES);
  const fromFile = buildProducts(readFileSync(new URL("../public/data/products.csv", import.meta.url), "utf8"), CATEGORIES);
  assert.equal(fromStock.length, fromFile.length);
  assert.deepEqual(fromStock.map((p) => p.id), fromFile.map((p) => p.id));
  assert.deepEqual(fromStock.find((p) => p.id === "skims-fits-everybody-t-shirt-onyx"), fromFile.find((p) => p.id === "skims-fits-everybody-t-shirt-onyx"));
});

test("stock sheet: rows without a price stay off the site, extra suppliers can be added as more brands", () => {
  const csv = "Бренд,Назва,Розмір,Кількість,Ціна,Позначка\nAdanola,Ultimate Tank Black,s,2,2500,\nAdanola,Ultimate Tank Black,m,,,\nAdanola,Ribbed Shorts White,s,1,,\n";
  const ps = buildProducts(csv, CATEGORIES);
  assert.equal(ps.length, 1);
  assert.equal(ps[0].brand, "Adanola");
  assert.equal(ps[0].color.uk, "Black");
  assert.deepEqual(ps[0].sizes, ["S", "M"]);
  assert.equal(ps[0].variants.find((v) => v.size === "M").qty, 0);
});

test("stock sheet: section heading rows are skipped quietly", async () => {
  const { stockToCatalog } = await import("../public/assets/js/stock-import.js");
  const r = stockToCatalog([
    { brand: "Alo", name: "ТОПИ МАЙКИ ФУТБОЛКИ" },
    { brand: "Alo", name: "Aspire Tank Navy", size: "xs", qty: "2", price: "3,800" },
  ]);
  assert.equal(r.report.products, 1);
  assert.deepEqual(r.report.noPrice, []);
  assert.equal(r.rows[0][9], 3800);
});

test("stock sheet: the same item from Emich and a supplier becomes one card with stock summed", () => {
  const csv = [
    "Бренд,Назва,Розмір,Кількість,Ціна,Позначка,Джерело",
    "Alo,Airlift High-Waist 7/8 Line Up Legging Black,xs,1,8600,,Emich",
    "Alo,Airlift High-Waist 7/8 Line Up Legging Black,m,1,8600,,Emich",
    "Alo,airlift  high-waist 7/8 line up legging - black,XS,2,8800,,Постачальник",
    "Alo,airlift  high-waist 7/8 line up legging - black,S,2,8800,,Постачальник",
    "Alo,airlift  high-waist 7/8 line up legging - black,M,1,8800,,Постачальник",
    "Adanola,Ultimate Tank - Oat,s,1,2500,,Постачальник",
    "SKIMS,FITS EVERYBODY T-SHIRT - Onyx,S,2,3100,,Інше",
    "Skims,Fits Everybody T-SHIRT Onyx,xs,1,3100,,Emich",
    "SKIMS,FITS EVERYBODY T-SHIRT - Onyx,XXS,1,3100,,Інше",
  ].join("\n");
  const out = {};
  const ps = buildProducts(csv, CATEGORIES, out);
  assert.equal(ps.length, 3);
  // «SKIMS» великими літерами — той самий бренд, що й «Skims».
  assert.equal(new Set(ps.map((p) => p.brand)).size, 3);
  assert.ok(ps.every((p) => p.brand !== "SKIMS"));
  assert.deepEqual(ps.find((p) => p.brand === "Skims").variants.map((v) => v.size), ["XXS", "XS", "S"]);
  const leg = ps.find((p) => p.brand === "Alo");
  const qty = Object.fromEntries(leg.variants.map((v) => [v.size, v.qty]));
  assert.deepEqual(qty, { XS: 3, S: 2, M: 2 });
  // Ціна з Emich має перевагу, і розмір, що є лише в постачальника, теж іде за ціною Emich.
  assert.equal(leg.variants.find((v) => v.size === "XS").price, 8600);
  assert.equal(leg.variants.find((v) => v.size === "M").price, 8600);
  assert.equal(leg.variants.find((v) => v.size === "S").price, 8600);
  assert.deepEqual(out.report.merged, ["Alo Airlift High-Waist 7/8 Line Up Legging Black", "Skims Fits Everybody T-Shirt Onyx"]);
  assert.equal(out.report.priceConflicts.length, 1);
  assert.deepEqual(out.report.supplierOnly, ["Adanola Ultimate Tank Oat"]);
});

test("photos, descriptions and size charts from their own tabs join cards by brand, name and colour", async () => {
  const { parseMedia, parseSizeCharts, applyMedia } = await import("../public/assets/js/catalog-core.js");
  const { sheetTabUrl } = await import("../lib/products.js");
  const ps = buildProducts(live, CATEGORIES);
  const media = parseMedia(
    [
      "Бренд,Назва,Колір,Фото 1,Фото 2,Фото 3,Фото 4,Фото 5,Фото 6,Опис,Розмірна сітка",
      'Skims,Fits Everybody T-Shirt,ONYX,https://a.example/1.jpg,https://a.example/2.jpg,,,,,"Перший абзац.\nДругий.",',
      "Skims,Fits Everybody T-Shirt,Cocoa,,,,,,,,Skims бюстгальтери",
    ].join("\n"),
  );
  const charts = parseSizeCharts(
    [
      "Назва сітки,Розмір,Груди см,Талія см",
      "Skims,Розмір,Груди см,Талія см",
      "Skims,XS,76-81,58-63",
      "Skims,S,84-89,66-71",
      'Skims,Примітка,"Якщо між розмірами, беріть більший."',
      "Skims бюстгальтери,Розмір,Обхват під грудьми",
      "Skims бюстгальтери,34B,74-76",
    ].join("\n"),
  );
  applyMedia(ps, media, charts);
  const onyx = ps.find((p) => p.article === "skims-fits-everybody-t-shirt-onyx");
  assert.deepEqual(onyx.images, ["https://a.example/1.jpg", "https://a.example/2.jpg"]);
  assert.equal(onyx.description.uk, "Перший абзац.\nДругий.");
  assert.deepEqual(onyx.sizeChart.head, ["Розмір", "Груди см", "Талія см"]);
  assert.equal(onyx.sizeChart.rows.length, 2);
  assert.equal(onyx.sizeChart.note, "Якщо між розмірами, беріть більший.");
  const cocoa = ps.find((p) => p.article === "skims-fits-everybody-t-shirt-cocoa");
  assert.equal(cocoa.sizeChart.name, "Skims бюстгальтери");
  assert.equal(ps.find((p) => p.brand === "Alo").sizeChart, undefined);
  assert.equal(
    sheetTabUrl("https://docs.google.com/spreadsheets/d/e/X/pub?gid=0&single=true&output=csv", 101),
    "https://docs.google.com/spreadsheets/d/e/X/pub?gid=101&single=true&output=csv",
  );
});

test("complete the look: kits from the sheet first, otherwise the same line and colour", async () => {
  const { parseMedia, applyMedia, completeLook, splitKits } = await import("../public/assets/js/catalog-core.js");
  assert.deepEqual(splitKits(" Образ 1, образ 1; Airlift чорний "), ["образ 1", "airlift чорний"]);
  const ps = buildProducts(live, CATEGORIES);
  const media = parseMedia(
    [
      "Бренд,Назва,Колір,Фото 1,Опис,Розмірна сітка,Комплект",
      "Alo,Airlift Line Up Bra,Black,,,,Чорний спорт",
      "Alo,Accolade Straight Leg Sweatpant,Black,,,,\"чорний спорт, худі\"",
    ].join("\n"),
  );
  applyMedia(ps, media, {});
  const bra = ps.find((p) => p.model === "Airlift Line Up Bra" && p.color.uk === "Black");
  const pants = ps.find((p) => p.model === "Accolade Straight Leg Sweatpant" && p.color.uk === "Black");
  const kit = completeLook(ps, bra);
  assert.equal(kit.byKit, true);
  assert.deepEqual(kit.items.map((x) => x.id), [pants.id]);
  // Без комплекту: та сама лінійка й колір, інший тип, верх до низу першим.
  const legging = ps.find((p) => p.model === "Airlift High-Waist 7/8 Line Up Legging" && p.color.uk === "Navy");
  const auto = completeLook(ps, legging);
  assert.equal(auto.byKit, false);
  assert.equal(auto.items[0].model, "Airlift Line Up Bra");
  assert.equal(auto.items[0].color.uk, "Navy");
  // Купальник: топ і плавки одного типу, але це пара.
  const swimTop = ps.find((p) => p.model === "Signature Swim Triangle Top" && p.color.uk === "Tangerine");
  assert.deepEqual(completeLook(ps, swimTop).items.map((x) => x.model), ["Signature Swim Ruched Thong Bikini Bottom"]);
  // Різні лінійки з того самого матеріалу не змішуються.
  const ribTank = ps.find((p) => p.model === "Cotton Rib Tank" && p.color.uk === "Bone");
  assert.ok(completeLook(ps, ribTank).items.every((x) => /Cotton Rib/.test(x.model)));
});

test("bestseller mark and sale price from «Фото і описи»", async () => {
  const { parseMedia, applyMedia } = await import("../public/assets/js/catalog-core.js");
  const ps = buildProducts(live, CATEGORIES);
  const onyx0 = ps.find((p) => p.article === "skims-fits-everybody-t-shirt-onyx");
  const base = onyx0.price;
  const media = parseMedia(
    [
      "Бренд,Назва,Колір,Фото 1,Опис,Розмірна сітка,Комплект,Посадка,Бестселер,Розпродаж",
      `Skims,Fits Everybody T-Shirt,Onyx,,,,,,так,"${base - 500}"`,
      `Skims,Fits Everybody T-Shirt,Cocoa,,,,,,,${base + 1000}`,
    ].join("\n"),
  );
  applyMedia(ps, media, {});
  const onyx = ps.find((p) => p.article === "skims-fits-everybody-t-shirt-onyx");
  assert.equal(onyx.bestseller, true);
  assert.equal(onyx.price, base - 500);
  assert.equal(onyx.oldPrice, base);
  assert.equal(onyx.sale, true);
  assert.ok(onyx.variants.every((v) => v.oldPrice === base && v.price === base - 500));
  const cocoa = ps.find((p) => p.article === "skims-fits-everybody-t-shirt-cocoa");
  assert.equal(cocoa.sale, false); // «знижка» більша за ціну не діє
  assert.equal(cocoa.bestseller, undefined);
});

test("home tab: slides, stories, looks and instagram from «Головна»", async () => {
  const { parseHome, productIdFrom } = await import("../public/assets/js/catalog-core.js");
  const csv = [
    "Блок,Фото,Заголовок,Підпис,Кнопка,Посилання,Товари",
    "Слайд,https://x.test/a.jpg,Нова колекція,Підпис,Дивитися,https://emich.pages.dev/catalog?brand=alo,",
    "Сторіс,https://x.test/1.jpg https://x.test/2.jpg,Відгуки,,,,",
    "Образ,https://x.test/look.jpg,,,,,\"https://emich.pages.dev/product?id=alo-aspire-tank-navy, skims-bra\"",
    "Instagram,https://x.test/i1.jpg,,,,,",
    "Слайд,,Без фото,,,,",
    "Щось,https://x.test/z.jpg,,,,,",
    "Сторіс,https://x.test/3.jpg,Погано,,,javascript:alert(1),",
  ].join("\n");
  const h = parseHome(csv);
  assert.equal(h.slides.length, 1);
  assert.equal(h.slides[0].link, "/catalog?brand=alo");
  assert.deepEqual(h.stories[0].photos, ["https://x.test/1.jpg", "https://x.test/2.jpg"]);
  assert.equal(h.stories[1].link, "");
  assert.deepEqual(h.looks[0].products, ["alo-aspire-tank-navy", "skims-bra"]);
  assert.equal(h.instagram.length, 1);
  assert.equal(productIdFrom("/product?id=a-b"), "a-b");
});

test("shapewear: Seamless Sculpt, Unlined Plunge Thong and the Above the Knee short only", async () => {
  const { isShapewear } = await import("../public/assets/js/catalog-core.js");
  const mk = (n) => ({ name: { uk: n, ru: n }, model: n });
  assert.ok(isShapewear(mk("Seamless Sculpt Brief Bodysuit")));
  assert.ok(isShapewear(mk("SEAMLESS SCULPT BRIEF BODYSUIT")));
  assert.ok(isShapewear(mk("Skims Body Unlined Plunge Thong Bodysuit")));
  assert.ok(isShapewear(mk("High-Waisted Above the Knee Short")));
  assert.ok(!isShapewear(mk("Fits Everybody Square Neck Bodysuit")));
  assert.ok(!isShapewear(mk("Softsculpt Legging")));
  assert.ok(!isShapewear(mk("Freedom Sculpt Bra")));
});
