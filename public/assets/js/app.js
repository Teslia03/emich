// Спільний код для всіх сторінок: мова, шапка, підвал, кошик, завантаження товарів.
import { buildProducts, findVariant, compareSizes, splitLength, CATEGORIES, isShapewear } from "./catalog-core.js";

export const CONFIG = window.EMICH_CONFIG;
CONFIG.categories = CATEGORIES;
const DICT = window.EMICH_I18N;

/* ---------- Мова ---------- */
function detectLang() {
  const allowed = CONFIG.languages;
  const fromUrl = new URLSearchParams(location.search).get("lang");
  if (fromUrl && allowed.includes(fromUrl)) {
    localStorage.setItem("emich_lang", fromUrl);
    return fromUrl;
  }
  const saved = localStorage.getItem("emich_lang");
  if (saved && allowed.includes(saved)) return saved;
  return CONFIG.defaultLanguage;
}
export const LANG = detectLang();
document.documentElement.lang = LANG;

export function t(key, vars) {
  let s = (DICT[LANG] && DICT[LANG][key]) || DICT.uk[key] || key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v);
  return s;
}
export function tr(obj) {
  if (!obj) return "";
  if (typeof obj === "string") return obj;
  return obj[LANG] || obj.uk || "";
}

/* ---------- Утиліти ---------- */
export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
export function money(n) {
  return new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 0 }).format(Math.round(n || 0)) + " " + CONFIG.currency;
}
export function $(sel, root = document) {
  return root.querySelector(sel);
}
export function $all(sel, root = document) {
  return Array.from(root.querySelectorAll(sel));
}
export function categoryName(id) {
  const c = CONFIG.categories.find((x) => x.id === id);
  return c ? tr(c) : id;
}
export const PLACEHOLDER = "/assets/img/placeholder.svg";
export function productUrl(p) {
  return "/product?id=" + encodeURIComponent(p.id);
}

let toastTimer;
export function toast(msg) {
  let el = $(".toast");
  if (!el) {
    el = document.createElement("div");
    el.className = "toast";
    el.setAttribute("role", "status");
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("is-visible"), 2400);
}

/* ---------- Товари ---------- */
let productsPromise;
export function loadProducts() {
  if (!productsPromise) {
    productsPromise = (async () => {
      try {
        const res = await fetch("/api/products", { headers: { accept: "application/json" } });
        if (res.ok && (res.headers.get("content-type") || "").includes("json")) {
          const data = await res.json();
          if (Array.isArray(data.products)) return data.products;
        }
      } catch (_) {
        /* сервер недоступний: беремо демо-таблицю */
      }
      const csv = await fetch("/data/products.csv").then((r) => r.text());
      return buildProducts(csv, CONFIG.categories);
    })();
  }
  return productsPromise;
}

export function brandsOf(products) {
  const map = new Map();
  for (const p of products) if (p.brand && !map.has(p.brandSlug)) map.set(p.brandSlug, p.brand);
  return Array.from(map, ([slug, name]) => ({ slug, name })).sort((a, b) => a.name.localeCompare(b.name));
}

export function typesOf(products, category) {
  const map = new Map();
  for (const p of products) {
    if (category && p.category !== category) continue;
    if (p.type && !map.has(p.typeSlug)) map.set(p.typeSlug, p.type);
    // «Утяжка» не окремий тип у таблиці, а добірка за назвою (Seamless Sculpt тощо)
    if (!map.has("shapewear") && isShapewear(p)) map.set("shapewear", t("cat.shapewear"));
  }
  return Array.from(map, ([slug, name]) => ({ slug, name })).sort((a, b) => a.name.localeCompare(b.name, "uk"));
}

export function sizesOf(products) {
  const set = new Set();
  for (const p of products) for (const v of p.variants) if (v.availability !== "out") set.add(splitLength(v.size).base);
  return Array.from(set).sort(compareSizes);
}

export function priceHtml(p, variant) {
  const price = variant ? variant.price : p.price;
  const old = variant ? variant.oldPrice : p.oldPrice;
  const from = !variant && p.priceMax > p.price ? t("common.from") + " " : "";
  return `<div class="price">${old ? `<span class="price__old">${money(old)}</span>` : ""}<span class="price__new ${old ? "is-sale" : ""}">${from}${money(price)}</span></div>`;
}

export function cardHtml(p) {
  const img = p.images[0] || PLACEHOLDER;
  const alt = p.images[1];
  const badges = [];
  if (p.sale) badges.push(`<span class="badge badge--sale">−${Math.round((1 - p.price / p.oldPrice) * 100)}%</span>`);
  if (p.isNew) badges.push(`<span class="badge">${esc(t("product.new"))}</span>`);
  if (p.preorder) badges.push(`<span class="badge badge--pre">${esc(t("product.preorder"))}</span>`);
  const sizes = [...new Set(p.variants.filter((v) => v.availability !== "out").map((v) => splitLength(v.size).base))].sort(compareSizes);
  return `<a class="card" href="${productUrl(p)}">
    <div class="card__media">
      <div class="badges">${badges.join("")}</div>
      <img src="${esc(img)}" alt="${esc(tr(p.name))}" loading="lazy" onerror="this.src='${PLACEHOLDER}'">
      ${alt ? `<img class="card__alt" src="${esc(alt)}" alt="" loading="lazy" onerror="this.remove()">` : ""}
    </div>
    <div class="card__brand">${esc(p.brand)}</div>
    <div class="card__name">${esc(tr(p.name))}</div>
    ${tr(p.color) ? `<div class="card__color">${esc(tr(p.color))}</div>` : ""}
    ${priceHtml(p)}
    ${sizes.length > 1 || (sizes.length === 1 && !/one size/i.test(sizes[0])) ? `<div class="card__sizes">${sizes.map(esc).join(" · ")}</div>` : ""}
  </a>`;
}

/* ---------- Кошик ---------- */
const CART_KEY = "emich_cart";
export function getCart() {
  try {
    const c = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
    return Array.isArray(c) ? c.filter((l) => l && l.id && l.size && l.qty > 0) : [];
  } catch (_) {
    return [];
  }
}
function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  document.dispatchEvent(new CustomEvent("cart:change"));
}
export function clearCart() {
  saveCart([]);
}
export function maxQty(variant) {
  if (!variant) return 0;
  if (variant.availability === "in_stock" && variant.qty) return variant.qty;
  if (variant.availability === "out") return 0;
  return 10;
}
export function addToCart(id, size, qty = 1) {
  const cart = getCart();
  const line = cart.find((l) => l.id === id && l.size === size);
  if (line) line.qty += qty;
  else cart.push({ id, size, qty });
  saveCart(cart);
}
export function setQty(id, size, qty) {
  let cart = getCart();
  const line = cart.find((l) => l.id === id && l.size === size);
  if (!line) return;
  line.qty = qty;
  cart = cart.filter((l) => l.qty > 0);
  saveCart(cart);
}

// Рядки кошика разом із даними товарів. Товари, яких уже немає, прибираються.
export async function cartLines() {
  const products = await loadProducts();
  const lines = [];
  for (const l of getCart()) {
    const p = products.find((x) => x.id === l.id);
    const v = p && findVariant(p, l.size);
    if (!p || !v || v.availability === "out") continue;
    const qty = Math.min(l.qty, maxQty(v));
    lines.push({ product: p, variant: v, qty, sum: v.price * qty });
  }
  return lines;
}

function lineHtml(l, editable = true) {
  const p = l.product;
  return `<div class="line" data-id="${esc(p.id)}" data-size="${esc(l.variant.size)}">
    <a href="${productUrl(p)}"><img src="${esc(p.images[0] || PLACEHOLDER)}" alt="" onerror="this.src='${PLACEHOLDER}'"></a>
    <div>
      <div class="line__brand">${esc(p.brand)}</div>
      <div class="line__name">${esc(tr(p.name))}</div>
      <div class="line__meta">${tr(p.color) ? esc(tr(p.color)) + " · " : ""}${esc(t("cart.size"))}: ${esc(l.variant.size)}${l.variant.availability === "preorder" ? " · " + esc(t("product.preorder")) : ""}${editable ? "" : " · × " + l.qty}</div>
      <div class="line__row">
        ${
          editable
            ? `<div class="qty"><button type="button" data-act="dec" aria-label="−">−</button><span>${l.qty}</span><button type="button" data-act="inc" aria-label="+" ${l.qty >= maxQty(l.variant) ? "disabled" : ""}>+</button></div>`
            : ""
        }
        <span>${money(l.sum)}</span>
      </div>
      ${editable ? `<button type="button" class="line__remove" data-act="remove">${esc(t("cart.remove"))}</button>` : ""}
    </div>
  </div>`;
}
export { lineHtml };

async function renderDrawer() {
  const body = $("#cart-body");
  const foot = $("#cart-foot");
  if (!body) return;
  const lines = await cartLines();
  const count = lines.reduce((s, l) => s + l.qty, 0);
  $all(".cart-count").forEach((el) => {
    el.textContent = count;
    el.hidden = count === 0;
  });
  if (!lines.length) {
    body.innerHTML = `<p class="empty">${esc(t("cart.empty"))}</p>`;
    foot.innerHTML = `<a class="btn btn--block" href="/catalog">${esc(t("cart.continue"))}</a>`;
    return;
  }
  body.innerHTML = lines.map((l) => lineHtml(l)).join("");
  const total = lines.reduce((s, l) => s + l.sum, 0);
  foot.innerHTML = `<div class="total-row"><span>${esc(t("cart.total"))}</span><strong>${money(total)}</strong></div>
    <a class="btn btn--block" href="/checkout">${esc(t("cart.checkout"))}</a>`;
}

export function bindLineActions(root) {
  root.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-act]");
    if (!btn) return;
    const line = btn.closest(".line");
    const id = line.dataset.id;
    const size = line.dataset.size;
    const current = getCart().find((l) => l.id === id && l.size === size);
    if (!current) return;
    if (btn.dataset.act === "inc") setQty(id, size, current.qty + 1);
    if (btn.dataset.act === "dec") setQty(id, size, current.qty - 1);
    if (btn.dataset.act === "remove") setQty(id, size, 0);
  });
}

export function openCart() {
  $("#cart-drawer")?.classList.add("is-open");
  document.body.style.overflow = "hidden";
}
function closeCart() {
  $("#cart-drawer")?.classList.remove("is-open");
  document.body.style.overflow = "";
}

/* ---------- Шапка і підвал ---------- */
const ICONS = {
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
  bag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M5 8h14l-1 13H6L5 8z"/><path d="M9 8V6a3 3 0 016 0v2"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 7h18M3 12h18M3 17h18"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="22" height="22"><path d="M5 5l14 14M19 5L5 19"/></svg>',
  insta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>',
};
export { ICONS };

function langSwitchHtml() {
  if (CONFIG.languages.length < 2) return "";
  return `<div class="lang-switch">${CONFIG.languages
    .map((l) => `<button type="button" data-lang="${l}" class="${l === LANG ? "is-active" : ""}">${l === "uk" ? "UA" : l.toUpperCase()}</button>`)
    .join("")}</div>`;
}

// Підменю категорії: типи товарів цієї категорії (Одяг → Легінси, Бра…)
function megaTypesHtml(products, catId) {
  const types = typesOf(products, catId);
  if (!types.length) return "";
  const perCol = Math.max(5, Math.ceil(types.length / 3));
  const cols = [];
  for (let i = 0; i < types.length; i += perCol) cols.push(types.slice(i, i + perCol));
  return `<div class="mega"><div class="container mega__inner">${cols
    .map((col, i) => `<div><h4>${i === 0 ? esc(categoryName(catId)) : "&nbsp;"}</h4><ul>${col.map((tp) => `<li><a href="/catalog?category=${catId}&type=${esc(tp.slug)}">${esc(tp.name)}</a></li>`).join("")}${i === cols.length - 1 ? `<li><a href="/catalog?category=${catId}">${esc(t("nav.all"))}</a></li>` : ""}</ul></div>`)
    .join("")}
    <div><h4>${esc(t("nav.catalog"))}</h4><ul><li><a href="/catalog?new=1">${esc(t("nav.new"))}</a></li><li><a href="/catalog?sale=1">${esc(t("nav.sale"))}</a></li><li><a href="/catalog">${esc(t("nav.allProducts"))}</a></li></ul></div>
  </div></div>`;
}

function megaBrandsHtml(products) {
  const brands = brandsOf(products);
  const perCol = Math.max(4, Math.ceil(brands.length / 4));
  const cols = [];
  for (let i = 0; i < brands.length; i += perCol) cols.push(brands.slice(i, i + perCol));
  return `<div class="mega"><div class="container mega__inner">${cols
    .map((col, i) => `<div>${i === 0 ? `<h4>${esc(t("nav.brands"))}</h4>` : "<h4>&nbsp;</h4>"}<ul>${col.map((b) => `<li><a href="/catalog?brand=${esc(b.slug)}">${esc(b.name)}</a></li>`).join("")}</ul></div>`)
    .join("")}</div></div>`;
}

function renderHeader() {
  const header = document.createElement("div");
  const cats = CONFIG.categories;
  header.innerHTML = `
  ${tr(CONFIG.announcement) ? `<div class="announce">${esc(tr(CONFIG.announcement))}</div>` : ""}
  <header class="header">
    <div class="container header__inner">
      <div class="header__left">
        <button class="icon-btn burger" type="button" id="burger" aria-label="${esc(t("header.menu"))}">${ICONS.menu}</button>
        <nav class="header__nav" id="main-nav" aria-label="${esc(t("nav.catalog"))}">
          ${cats.map((c) => `<div class="nav-item"><a href="/catalog?category=${c.id}">${esc(tr(c))}</a><div data-mega="${c.id}"></div></div>`).join("")}
          <div class="nav-item"><a href="/brands">${esc(t("nav.brands"))}</a><div id="mega-brands"></div></div>
          <div class="nav-item"><a href="/catalog?sale=1">${esc(t("nav.sale"))}</a></div>
          <div class="nav-item"><a href="/contacts">${esc(t("nav.about"))}</a></div>
        </nav>
      </div>
      <a class="header__logo" href="/" aria-label="${esc(CONFIG.storeName)}"><img src="/assets/img/logo-black.png" alt="${esc(CONFIG.storeName)}" width="1400" height="248"></a>
      <div class="header__actions">
        ${langSwitchHtml()}
        <button class="icon-btn" type="button" id="search-btn" aria-label="${esc(t("header.search"))}">${ICONS.search}<span class="label">${esc(t("header.search"))}</span></button>
        <button class="icon-btn" type="button" id="cart-btn" aria-label="${esc(t("header.cart"))}">${ICONS.bag}<span class="cart-count" hidden>0</span></button>
      </div>
    </div>
    <div class="search-panel" id="search-panel"><div class="container">
      <form action="/catalog" role="search"><input type="search" name="q" placeholder="${esc(t("header.searchPlaceholder"))}" aria-label="${esc(t("header.search"))}"><button class="btn" type="submit">${esc(t("header.search"))}</button></form>
    </div></div>
  </header>
  <div class="mobile-menu" id="mobile-menu"><div class="overlay" data-close></div>
    <div class="mobile-menu__panel">
      <button type="button" data-close aria-label="${esc(t("common.close"))}">${ICONS.close}</button>
      <div id="mobile-menu-links"></div>
      ${langSwitchHtml()}
    </div>
  </div>
  <div class="drawer" id="cart-drawer" aria-hidden="true"><div class="overlay" data-close></div>
    <aside class="drawer__panel" aria-label="${esc(t("cart.title"))}">
      <div class="drawer__head"><span>${esc(t("cart.title"))}</span><button type="button" data-close aria-label="${esc(t("common.close"))}">${ICONS.close}</button></div>
      <div class="drawer__body" id="cart-body"></div>
      <div class="drawer__foot" id="cart-foot"></div>
    </aside>
  </div>`;
  document.body.prepend(...header.children);

  $("#cart-btn").addEventListener("click", openCart);
  $all("#cart-drawer [data-close]").forEach((el) => el.addEventListener("click", closeCart));
  $("#burger").addEventListener("click", () => $("#mobile-menu").classList.add("is-open"));
  $all("#mobile-menu [data-close]").forEach((el) => el.addEventListener("click", () => $("#mobile-menu").classList.remove("is-open")));
  $("#search-btn").addEventListener("click", () => {
    $("#search-panel").classList.toggle("is-open");
    $("#search-panel input").focus();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeCart();
      $("#mobile-menu").classList.remove("is-open");
    }
  });
  $all("[data-lang]").forEach((b) =>
    b.addEventListener("click", () => {
      localStorage.setItem("emich_lang", b.dataset.lang);
      const u = new URL(location.href);
      u.searchParams.delete("lang");
      location.href = u.toString();
    }),
  );
  bindLineActions($("#cart-body"));
  document.addEventListener("cart:change", renderDrawer);
  window.addEventListener("storage", (e) => e.key === CART_KEY && renderDrawer());

  loadProducts().then((products) => {
    $all("[data-mega]").forEach((el) => (el.innerHTML = megaTypesHtml(products, el.dataset.mega)));
    $("#mega-brands").innerHTML = megaBrandsHtml(products);
    $("#mobile-menu-links").innerHTML = `
      <h4>${esc(t("nav.catalog"))}</h4>
      ${CONFIG.categories.map((c) => `<a href="/catalog?category=${c.id}">${esc(tr(c))}</a>`).join("")}
      <a href="/catalog?new=1">${esc(t("nav.new"))}</a>
      <a href="/catalog?sale=1">${esc(t("nav.sale"))}</a>
      <a href="/contacts">${esc(t("nav.about"))}</a>
      <h4>${esc(t("nav.brands"))}</h4>
      ${brandsOf(products).map((b) => `<a href="/catalog?brand=${esc(b.slug)}">${esc(b.name)}</a>`).join("")}`;
    renderDrawer();
  });
}

function renderFooter() {
  const c = CONFIG.contacts;
  const year = new Date().getFullYear();
  const footer = document.createElement("footer");
  footer.className = "footer";
  const col = (title, items) => `<details class="footer__col"><summary>${esc(title)}</summary><ul>${items.map((i) => `<li>${i}</li>`).join("")}</ul></details>`;
  const social = [
    `<a href="https://www.instagram.com/${esc(c.instagram)}" target="_blank" rel="noopener">Instagram</a>`,
    c.telegram ? `<a href="https://t.me/${esc(c.telegram)}" target="_blank" rel="noopener">Telegram</a>` : "",
    c.tiktok ? `<a href="https://www.tiktok.com/@${esc(c.tiktok)}" target="_blank" rel="noopener">TikTok</a>` : "",
  ].filter(Boolean);
  footer.innerHTML = `<div class="container">
    <div class="footer__grid">
      <div class="footer__brand"><a href="/" aria-label="${esc(CONFIG.storeName)}"><img src="/assets/img/logo-white.png" alt="${esc(CONFIG.storeName)}" width="1400" height="248"></a>
        <p class="note">${esc(t("footer.tagline"))}</p>
      </div>
      ${col(t("footer.buyers"), [
        `<a href="/delivery">${esc(t("footer.delivery"))}</a>`,
        `<a href="/returns">${esc(t("footer.returns"))}</a>`,
        `<a href="/oferta">${esc(t("footer.oferta"))}</a>`,
        `<a href="/privacy">${esc(t("footer.privacy"))}</a>`,
      ])}
      ${col(t("footer.shop"), [
        ...CONFIG.categories.map((cat) => `<a href="/catalog?category=${cat.id}">${esc(tr(cat))}</a>`),
        `<a href="/brands">${esc(t("nav.brands"))}</a>`,
        `<a href="/catalog?sale=1">${esc(t("nav.sale"))}</a>`,
      ])}
      ${col(t("footer.contacts"), [
        `<a href="tel:${esc(c.phone.replace(/[^+\d]/g, ""))}">${esc(c.phone)}</a>`,
        `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>`,
        `<a href="/contacts">${esc(t("nav.about"))}</a>`,
      ])}
    </div>
    <div class="footer__social">${social.join('<span aria-hidden="true">·</span>')}</div>
    <div class="footer__bottom"><span>© ${year} ${esc(CONFIG.storeName)}. ${esc(t("footer.rights"))}</span></div>
  </div>`;
  document.body.appendChild(footer);
  // На комп'ютері колонки завжди відкриті, на телефоні відкриваються натисканням
  const wide = window.matchMedia("(min-width: 861px)");
  const sync = () => footer.querySelectorAll("details").forEach((d) => (d.open = wide.matches));
  sync();
  wide.addEventListener?.("change", sync);
}

renderHeader();
renderFooter();
