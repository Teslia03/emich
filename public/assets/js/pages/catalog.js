import { splitLength, isShapewear } from "../catalog-core.js";
import { CONFIG, t, tr, esc, $, $all, loadProducts, cardHtml, brandsOf, typesOf, sizesOf, categoryName } from "../app.js";

const PAGE_SIZE = 24;
const products = await loadProducts();
let shown = PAGE_SIZE;

function readState() {
  const q = new URLSearchParams(location.search);
  const list = (k) => (q.get(k) || "").split(",").filter(Boolean);
  return {
    category: q.get("category") || "",
    set: q.get("set") || "",
    brand: list("brand"),
    type: list("type"),
    size: list("size"),
    q: (q.get("q") || "").trim(),
    isNew: q.get("new") === "1",
    sale: q.get("sale") === "1",
    bestseller: q.get("bestseller") === "1",
    inStock: q.get("instock") === "1",
    sort: q.get("sort") || "new",
  };
}

function writeState(s) {
  const q = new URLSearchParams();
  if (s.category) q.set("category", s.category);
  if (s.set) q.set("set", s.set);
  if (s.brand.length) q.set("brand", s.brand.join(","));
  if (s.type.length) q.set("type", s.type.join(","));
  if (s.size.length) q.set("size", s.size.join(","));
  if (s.q) q.set("q", s.q);
  if (s.isNew) q.set("new", "1");
  if (s.sale) q.set("sale", "1");
  if (s.bestseller) q.set("bestseller", "1");
  if (s.inStock) q.set("instock", "1");
  if (s.sort !== "new") q.set("sort", s.sort);
  const qs = q.toString();
  history.replaceState(null, "", "/catalog" + (qs ? "?" + qs : ""));
}

function filterProducts(s) {
  const words = s.q.toLowerCase().split(/\s+/).filter(Boolean);
  let list = products.filter((p) => {
    if (s.category && p.category !== s.category) return false;
    if (s.set === "shapewear" && !isShapewear(p)) return false;
    if (s.brand.length && !s.brand.includes(p.brandSlug)) return false;
    if (s.type.length && !s.type.includes(p.typeSlug) && !(s.type.includes("shapewear") && isShapewear(p))) return false;
    if (s.size.length && !p.variants.some((v) => v.availability !== "out" && s.size.includes(splitLength(v.size).base))) return false;
    if (s.isNew && !p.isNew) return false;
    if (s.sale && !p.sale) return false;
    if (s.bestseller && !p.bestseller) return false;
    if (s.inStock && !p.inStock) return false;
    if (words.length) {
      const hay = [p.brand, p.name.uk, p.name.ru, p.type, p.color.uk, p.article].join(" ").toLowerCase();
      if (!words.every((w) => hay.includes(w))) return false;
    }
    return true;
  });
  // Товари, яких немає зовсім, ставимо в кінець
  const avail = (p) => (p.inStock ? 0 : p.preorder ? 1 : 2);
  list = list.slice().sort((a, b) => {
    if (avail(a) !== avail(b)) return avail(a) - avail(b);
    if (s.sort === "price-asc") return a.price - b.price;
    if (s.sort === "price-desc") return b.price - a.price;
    if (a.isNew !== b.isNew) return a.isNew ? -1 : 1;
    return b.order - a.order;
  });
  return list;
}

function checkboxList(name, items, selected) {
  return items
    .map((it) => `<label><input type="checkbox" name="${name}" value="${esc(it.slug)}" ${selected.includes(it.slug) ? "checked" : ""}> ${esc(it.name)}</label>`)
    .join("");
}

function renderFilters(s) {
  const base = products.filter((p) => (!s.category || p.category === s.category) && (s.set !== "shapewear" || isShapewear(p)));
  const brands = brandsOf(base);
  const types = typesOf(base).filter((x) => !(s.set === "shapewear" && x.slug === "shapewear"));
  const sizes = sizesOf(base);
  $("#filters").innerHTML = `
    <div class="filters__head" style="display:flex;justify-content:space-between;align-items:center">
      <strong class="upper" style="font-size:13px">${esc(t("catalog.filters"))}</strong>
      <button type="button" class="link-under" id="reset">${esc(t("catalog.reset"))}</button>
    </div>
    <div class="filter"><h3>${esc(t("catalog.category"))}</h3>
      <label><input type="radio" name="category" value="" ${!s.category ? "checked" : ""}> ${esc(t("nav.all"))}</label>
      ${CONFIG.categories.map((c) => `<label><input type="radio" name="category" value="${c.id}" ${s.category === c.id ? "checked" : ""}> ${esc(tr(c))}</label>`).join("")}
    </div>
    ${types.length ? `<div class="filter"><h3>${esc(t("catalog.type"))}</h3>${checkboxList("type", types, s.type)}</div>` : ""}
    ${brands.length ? `<div class="filter"><h3>${esc(t("catalog.brand"))}</h3>${checkboxList("brand", brands, s.brand)}</div>` : ""}
    ${sizes.length ? `<div class="filter"><h3>${esc(t("catalog.size"))}</h3><div class="size-chips">${sizes.map((z) => `<label><input type="checkbox" name="size" value="${esc(z)}" ${s.size.includes(z) ? "checked" : ""}>${esc(z)}</label>`).join("")}</div></div>` : ""}
    <div class="filter">
      <label><input type="checkbox" name="instock" ${s.inStock ? "checked" : ""}> ${esc(t("catalog.inStockOnly"))}</label>
      <label><input type="checkbox" name="sale" ${s.sale ? "checked" : ""}> ${esc(t("catalog.saleOnly"))}</label>
      <label><input type="checkbox" name="new" ${s.isNew ? "checked" : ""}> ${esc(t("nav.new"))}</label>
    </div>
    <div class="filters__actions"><button type="button" class="btn btn--block" id="apply">${esc(t("catalog.apply"))}</button></div>`;
}

function stateFromForm(prev) {
  const f = $("#filters");
  const checked = (name) => $all(`input[name="${name}"]:checked`, f).map((i) => i.value);
  const category = ($(`input[name="category"]:checked`, f) || {}).value || "";
  return {
    ...prev,
    category,
    // Якщо змінилась категорія, тип скидаємо (типи в різних категоріях різні)
    type: category === prev.category ? checked("type") : [],
    brand: checked("brand"),
    size: checked("size"),
    inStock: !!$(`input[name="instock"]`, f)?.checked,
    sale: !!$(`input[name="sale"]`, f)?.checked,
    isNew: !!$(`input[name="new"]`, f)?.checked,
  };
}

function title(s) {
  if (s.q) return `«${s.q}»`;
  if (s.brand.length === 1) {
    const b = products.find((p) => p.brandSlug === s.brand[0]);
    if (b) return b.brand;
  }
  if (s.set === "shapewear" || (s.type.length === 1 && s.type[0] === "shapewear")) return t("cat.shapewear");
  if (s.category) return categoryName(s.category);
  if (s.sale) return t("nav.sale");
  if (s.isNew) return t("nav.new");
  return t("catalog.title");
}

function render(resetPaging = true) {
  const s = readState();
  if (resetPaging) shown = PAGE_SIZE;
  const list = filterProducts(s);
  const heading = title(s);
  $("#catalog-title").textContent = heading;
  $("#crumb").textContent = heading;
  document.title = `${heading} | ${CONFIG.storeName}`;
  $("#toolbar").innerHTML = `
    <button type="button" class="btn btn--light filters-toggle" id="open-filters" style="height:40px;padding:0 16px">${esc(t("catalog.filters"))}</button>
    <span>${esc(t("catalog.count", { n: list.length }))}</span>
    <label>${esc(t("catalog.sort"))}:
      <select id="sort">
        <option value="new" ${s.sort === "new" ? "selected" : ""}>${esc(t("catalog.sort.new"))}</option>
        <option value="price-asc" ${s.sort === "price-asc" ? "selected" : ""}>${esc(t("catalog.sort.priceAsc"))}</option>
        <option value="price-desc" ${s.sort === "price-desc" ? "selected" : ""}>${esc(t("catalog.sort.priceDesc"))}</option>
      </select></label>`;
  $("#grid").innerHTML = list.length ? list.slice(0, shown).map(cardHtml).join("") : `<p class="empty" style="grid-column:1/-1">${esc(t("catalog.empty"))}</p>`;
  $("#more").innerHTML = list.length > shown ? `<button type="button" class="btn btn--light" id="more-btn">${esc(t("catalog.more"))}</button>` : "";
  $("#sort").addEventListener("change", (e) => {
    writeState({ ...readState(), sort: e.target.value });
    render();
  });
  $("#open-filters").addEventListener("click", () => $("#filters").classList.add("is-open"));
  $("#more-btn")?.addEventListener("click", () => {
    shown += PAGE_SIZE;
    render(false);
  });
}

function bindFilters() {
  const f = $("#filters");
  const isMobile = () => matchMedia("(max-width: 860px)").matches;
  f.addEventListener("change", () => {
    if (isMobile()) return; // на телефоні застосовуємо кнопкою «Показати»
    const prev = readState();
    const next = stateFromForm(prev);
    writeState(next);
    if (next.category !== prev.category) {
      renderFilters(next);
    }
    render();
  });
  f.addEventListener("click", (e) => {
    if (e.target.id === "reset") {
      const s = readState();
      writeState({ category: "", set: s.set, brand: [], type: [], size: [], q: s.q, isNew: false, sale: false, inStock: false, sort: s.sort });
      renderFilters(readState());
      render();
    }
    if (e.target.id === "apply") {
      const next = stateFromForm(readState());
      writeState(next);
      renderFilters(next);
      f.classList.remove("is-open");
      render();
    }
  });
}

renderFilters(readState());
bindFilters();
render();
