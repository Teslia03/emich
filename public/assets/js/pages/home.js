// Головна сторінка: сторіс, слайдер, бренди, категорії, Bestsellers, Розпродаж, Як носять, Новинки, Instagram.
// Блоки без даних (немає бестселерів, речей на розпродажі) приховуються.
import { CONFIG, t, tr, esc, $, $all, loadProducts, brandsOf, money, productUrl, PLACEHOLDER } from "../app.js";
import { slugify, colorSwatch, colorSiblings } from "../catalog-core.js";

// Вміст із вкладки «Головна» таблиці (слайди, сторіс, образи, Instagram). Без неї — запасні варіанти.
const fetchHome = () =>
  fetch("/api/home", { headers: { accept: "application/json" } })
    .then((r) => (r.ok && (r.headers.get("content-type") || "").includes("json") ? r.json() : null))
    .catch(() => null);
const [products, homeData] = await Promise.all([loadProducts(), fetchHome()]);
const HOME = { slides: [], stories: [], looks: [], instagram: [], ...(homeData || {}) };
const insta = CONFIG.contacts.instagram;
const instaUrl = `https://www.instagram.com/${encodeURIComponent(insta)}`;
const withImg = products.filter((p) => p.images.length);
const live = withImg.filter((p) => p.available);
const img = (src, alt = "", extra = "") =>
  `<img src="${esc(src || PLACEHOLDER)}" alt="${esc(alt)}" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${PLACEHOLDER}'"${extra}>`;
const name = (p) => tr(p.name).replace(new RegExp("^" + p.brand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s+", "i"), "");

// Одна картка на модель: інші кольори показуються кружечками.
function uniqueModels(list) {
  const seen = new Set();
  return list.filter((p) => {
    const k = `${p.brandSlug}|${String(p.model || p.name.uk).toLowerCase()}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function swatchesHtml(p) {
  const sib = colorSiblings(products, p).filter((x) => x.available);
  if (sib.length < 2) return "";
  return `<div class="hcard__sw">${sib
    .slice(0, 5)
    .map((x) => `<span style="background:${esc(colorSwatch(x.color.uk))}" title="${esc(tr(x.color))}"></span>`)
    .join("")}${sib.length > 5 ? `<em>+${sib.length - 5}</em>` : ""}</div>`;
}

function cardHtml(p, tag) {
  const pct = p.sale ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;
  return `<a class="hcard" href="${productUrl(p)}">
    <div class="hcard__media">${img(p.images[0], tr(p.name))}${p.images[1] ? img(p.images[1], "", ' class="hcard__alt"') : ""}${tag ? `<span class="htag">${esc(tag)}</span>` : ""}</div>
    ${swatchesHtml(p)}
    <div class="hcard__name">${esc(p.brand)} ${esc(name(p))}</div>
    <div class="hcard__price">${p.sale ? `<b>${money(p.price)}</b> <s>${money(p.oldPrice)}</s>` : money(p.price)}${pct ? ` <span class="hcard__pct">−${pct}%</span>` : ""}</div>
  </a>`;
}

const arrows = (id) =>
  `<span class="harrows"><button type="button" data-scroll="${id}" data-dir="-1" aria-label="${esc(t("home.prev"))}">‹</button><button type="button" data-scroll="${id}" data-dir="1" aria-label="${esc(t("home.next"))}">›</button></span>`;
const head = (title, link, linkText, id, sub = "", ext = false) =>
  `<div class="hhead container"><div><h2 class="hh2">${esc(title)}</h2>${sub ? `<div class="hsub">${esc(sub)}</div>` : ""}</div>
   <div class="hhead__right">${link ? `<a class="hmore" href="${esc(link)}"${ext ? ' target="_blank" rel="noopener"' : ""}>${esc(linkText)}</a>` : ""}${id ? arrows(id) : ""}</div></div>`;

/* ---------- Сторіс ---------- */
const brands = brandsOf(products);
const brandImg = (slug) => (live.find((p) => p.brandSlug === slug) || withImg.find((p) => p.brandSlug === slug) || {}).images?.[0];
const freshList = products.filter((p) => p.isNew && p.available);
const newest = freshList.length ? freshList : live.slice().reverse();
const ownStories = HOME.stories.map((s, i) => ({ label: s.title, src: s.photos[0], photos: s.photos, href: s.link || "#", ext: /^https?:/.test(s.link), main: true, own: i }));
const stories = ownStories.length ? [...ownStories, ...brands.map((b) => ({ label: b.name, href: `/catalog?brand=${b.slug}`, src: brandImg(b.slug) }))] : [
  { label: t("nav.new"), href: freshList.length ? "/catalog?new=1" : "#new-arrivals", src: newest[0]?.images[0], main: true },
  { label: t("home.reviews"), href: instaUrl, src: live[7]?.images[1] || live[7]?.images[0], main: true, ext: true },
  { label: t("home.howWorn"), href: "#looks", src: live[3]?.images[1] || live[3]?.images[0], main: true },
  ...brands.map((b) => ({ label: b.name, href: `/catalog?brand=${b.slug}`, src: brandImg(b.slug) })),
];
$("#stories").innerHTML = `<div class="stories__row">${stories
  .map(
    (s) => `<a class="story${s.main ? " story--main" : ""}" href="${esc(s.href)}"${s.ext ? ' target="_blank" rel="noopener"' : ""}${s.own != null && (s.photos.length > 1 || s.href === "#") ? ` data-story="${s.own}"` : ""}>
      <span class="story__ring">${img(s.src)}</span><span class="story__label">${esc(s.label)}</span></a>`,
  )
  .join("")}</div>`;

/* ---------- Слайдер ---------- */
// Для банера беремо одяг на моделі: білизну й утяжку ставимо в кінець, бо їх фото часто без моделі.
const HERO_LAST = /\b(bra|бра|bralette|thong|brief|panty|sculpt|shapewear)\b/i;
const heroPicks = (list) => {
  const u = uniqueModels(list);
  return [...u.filter((p) => !HERO_LAST.test(`${p.name.uk} ${p.typeSlug || ""}`)), ...u.filter((p) => HERO_LAST.test(`${p.name.uk} ${p.typeSlug || ""}`))];
};
const slides = (HOME.slides.length
  ? HOME.slides.map((s) => ({ image: s.photos.slice(0, 3), title: s.title, caption: s.caption, button: s.button, link: s.link || "/catalog" }))
  : CONFIG.heroSlides || [])
  .map((s) => {
    const pics = s.image
      ? [].concat(s.image)
      : heroPicks(live.filter((p) => p.brand.toLowerCase() === String(s.brand || "").toLowerCase() && p.images.length > 1))
          .slice(0, 3)
          .map((p) => p.images[1]);
    return { ...s, pics };
  })
  .filter((s) => s.pics.length);
if (slides.length) {
  $("#hero").innerHTML = `<div class="hero2__track" id="hero-track">${slides
    .map(
      (s, i) => `<div class="hero2__slide" role="group" aria-label="${esc(t("home.slide", { n: i + 1 }))}">
        <div class="hero2__text"><div class="hero2__title">${esc(tr(s.title))}</div><div class="hero2__cap">${esc(tr(s.caption))}</div></div>
        <a class="hero2__media hero2__media--${s.pics.length}" href="${esc(s.link)}" tabindex="-1" aria-hidden="true">${s.pics
          .map((src, k) => img(src, "", k === 0 && i === 0 ? ' fetchpriority="high"' : ""))
          .join("")}</a>
        ${tr(s.button) ? `<a class="hero2__btn" href="${esc(s.link)}">${esc(tr(s.button))}</a>` : ""}
      </div>`,
    )
    .join("")}</div>
    ${slides.length > 1 ? `<div class="hero2__dots">${slides.map((_, i) => `<button type="button" data-i="${i}" aria-label="${esc(t("home.slide", { n: i + 1 }))}"${i ? "" : ' aria-current="true"'}></button>`).join("")}</div>` : ""}`;
  const track = $("#hero-track");
  const dots = $all(".hero2__dots button");
  let cur = 0;
  const go = (i) => track.scrollTo({ left: track.clientWidth * i, behavior: "smooth" });
  track.addEventListener(
    "scroll",
    () => {
      const i = Math.round(track.scrollLeft / track.clientWidth);
      if (i === cur) return;
      cur = i;
      dots.forEach((d, k) => (k === i ? d.setAttribute("aria-current", "true") : d.removeAttribute("aria-current")));
    },
    { passive: true },
  );
  dots.forEach((d) => d.addEventListener("click", () => go(Number(d.dataset.i))));
  if (slides.length > 1 && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    let paused = false;
    $("#hero").addEventListener("pointerenter", (e) => e.pointerType === "mouse" && (paused = true));
    $("#hero").addEventListener("pointerleave", () => (paused = false));
    track.addEventListener("touchstart", () => (paused = true), { passive: true });
    setInterval(() => !paused && !document.hidden && go((cur + 1) % slides.length), 6000);
  }
} else {
  $("#hero").remove();
}

/* ---------- Бренди ---------- */
$("#brand-strip").innerHTML = `<div class="brand-strip__row">${brands.map((b) => `<a href="/catalog?brand=${esc(b.slug)}">${esc(b.name)}</a>`).join("")}</div>`;

/* ---------- Категорії (9 плиток) ---------- */
const SHAPEWEAR = /seamless sculpt|skims body/i;
const CAT_TILES = [
  { key: "cat.jackets", types: ["Куртки"] },
  { key: "cat.hoodies", types: ["Кофти"] },
  { key: "cat.pants", types: ["Штани"] },
  { key: "cat.leggings", types: ["Легінси"] },
  { key: "cat.tops", types: ["Футболки й топи", "Бра"] },
  { key: "cat.bodysuits", types: ["Боді"], not: SHAPEWEAR },
  { key: "cat.shapewear", q: "seamless sculpt", match: SHAPEWEAR },
  { key: "cat.shoes", category: "shoes" },
  { key: "cat.accessories", category: "accessories" },
];
const tileProducts = (c) =>
  live.filter((p) => {
    const n = `${p.name.uk} ${p.model || ""}`;
    if (c.category) return p.category === c.category;
    if (c.match) return c.match.test(n);
    if (c.not && c.not.test(n)) return false;
    return c.types.map(slugify).includes(p.typeSlug);
  });
const tileHref = (c) =>
  c.category ? `/catalog?category=${c.category}` : c.q ? `/catalog?q=${encodeURIComponent(c.q)}` : `/catalog?category=clothing&type=${c.types.map(slugify).join(",")}`;
const usedModels = new Set();
const tileImg = (c) => {
  const list = tileProducts(c);
  const pick = list.find((p) => !usedModels.has(p.model)) || list[0];
  if (!pick) return "";
  usedModels.add(pick.model);
  return pick.images[0];
};
$("#categories").innerHTML = `<div class="hhead hhead--flat"><h2 class="hh2">${esc(t("home.categories"))}</h2><a class="hmore" href="/catalog">${esc(t("home.all"))}</a></div>
  <div class="hcats">${CAT_TILES.map((c) => `<a class="hcat" href="${esc(tileHref(c))}"><span class="hcat__img">${img(tileImg(c))}</span><span class="hcat__name">${esc(t(c.key))}</span></a>`).join("")}</div>`;

/* ---------- Горизонтальні ряди ---------- */
function rowSection(el, { title, link, linkText, list, tag, id }) {
  el.innerHTML = `${head(title, link, linkText, id)}<div class="hrow" id="${id}">${list.map((p) => cardHtml(p, tag)).join("")}</div>`;
  el.hidden = false;
}

// Bestsellers: речі з позначкою «так» у стовпці «Бестселер» вкладки «Фото і описи».
const best = uniqueModels(products.filter((p) => p.bestseller && p.available && p.images.length));
if (best.length) rowSection($("#bestsellers"), { title: t("home.bestsellers"), link: "/catalog?bestseller=1", linkText: t("home.all"), list: best.slice(0, 12), tag: "BESTSELLER", id: "row-best" });
else $("#bestsellers").remove();

/* ---------- Розпродаж ---------- */
const sale = products.filter((p) => p.sale && p.available && p.images.length).sort((a, b) => b.oldPrice / b.price - a.oldPrice / a.price);
if (sale.length) {
  const maxPct = Math.round((1 - sale[0].price / sale[0].oldPrice) * 100);
  $("#sale").innerHTML = `<div class="hsale">
    <div class="hsale__intro"><div class="hsale__label">${esc(t("home.saleLabel"))}</div>
      <div class="hsale__big">${esc(t("home.saleUpTo", { n: maxPct }))}</div>
      <div class="hsale__sub">${esc(t("home.saleSub"))}</div>
      <a class="hsale__btn" href="/catalog?sale=1">${esc(t("home.saleAll"))} →</a></div>
    <div class="hsale__cards">${sale
      .slice(0, 8)
      .map(
        (p) => `<a class="hsale__card" href="${productUrl(p)}"><span class="hsale__media">${img(p.images[0], tr(p.name))}<span class="hsale__pct">−${Math.round((1 - p.price / p.oldPrice) * 100)}%</span></span>
        <span class="hsale__brand">${esc(p.brand)}</span><span class="hsale__name">${esc(name(p))}</span>
        <span class="hsale__price"><b>${money(p.price)}</b> <s>${money(p.oldPrice)}</s></span></a>`,
      )
      .join("")}</div></div>`;
  $("#sale").hidden = false;
} else {
  $("#sale").remove();
}

/* ---------- Як носять ---------- */
// Із налаштувань (CONFIG.looks: фото образу і id речей). Поки образів немає, показуємо фото товарів на моделі.
const byId = (id) => products.find((p) => p.id === id);
const looks = HOME.looks.length
  ? HOME.looks.map((l) => ({ image: l.photos[0], link: l.link, items: l.products.map(byId).filter(Boolean) }))
  : (CONFIG.looks || [])
      .map((l) => ({ image: l.image, x: l.x, y: l.y, items: (l.products || []).map(byId).filter(Boolean) }))
      .filter((l) => l.image && l.items.length);
if (!looks.length) {
  const perBrand = new Map();
  for (const p of uniqueModels(live.filter((x) => x.images.length > 2))) {
    const n = perBrand.get(p.brandSlug) || 0;
    if (n >= 2) continue;
    perBrand.set(p.brandSlug, n + 1);
    looks.push({ image: p.images[2], items: [p] });
    if (looks.length >= 6) break;
  }
}
if (looks.length) {
  const DOTS = [[45, 62], [40, 42], [50, 52], [48, 58], [44, 60], [52, 46]];
  $("#looks").innerHTML = `${head(t("home.howWorn"), instaUrl, t("home.looksAll"), "row-looks", t("home.looksSub", { insta }), true)}
    <div class="hrow hrow--looks" id="row-looks">${looks
      .map((l, i) => {
        const p = l.items[0];
        const [x, y] = [l.x ?? DOTS[i % DOTS.length][0], l.y ?? DOTS[i % DOTS.length][1]];
        const n = l.items.length;
        const href = p ? productUrl(p) : l.link || instaUrl;
        return `<div class="hlook"><a class="hlook__media" href="${esc(href)}"${!p && /^https?:/.test(href) ? ' target="_blank" rel="noopener"' : ""}>${img(l.image, "")}
          ${p ? `<span class="hlook__dot" style="left:${x}%;top:${y}%"></span>
          <span class="hlook__count">${esc(n === 1 ? t("home.lookCount1") : t("home.lookCountN", { n }))}</span>` : ""}</a>
          ${l.items
            .map((q) => `<a class="hlook__item" href="${productUrl(q)}">${img(q.images[0], "")}<span>${esc(q.brand.toUpperCase())} · ${esc(name(q))}<br><b>${money(q.price)}</b></span></a>`)
            .join("")}</div>`;
      })
      .join("")}</div>`;
  $("#looks").hidden = false;
} else {
  $("#looks").remove();
}

/* ---------- Новинки ---------- */
// Позначка «Новинка» в таблиці, а поки її немає — останні додані речі.
const newList = uniqueModels(newest).slice(0, 12);
if (newList.length) rowSection($("#new-arrivals"), { title: t("home.newTitle"), link: freshList.length ? "/catalog?new=1" : "/catalog", linkText: t("home.all"), list: newList, tag: freshList.length ? "NEW" : "", id: "row-new" });
else $("#new-arrivals").remove();

/* ---------- Instagram ---------- */
const instaPics = (HOME.instagram.length ? HOME.instagram.flatMap((r) => r.photos) : CONFIG.instagramPhotos || []).filter(Boolean).slice(0, 6);
const instaFill = instaPics.length
  ? instaPics
  : uniqueModels(live.slice(20))
      .filter((p) => p.images[1])
      .filter((_, i) => i % 5 === 0)
      .slice(0, 6)
      .map((p) => p.images[1]);
$("#instagram").innerHTML = `<div class="hhead container"><div class="hhead__inline"><h2 class="hh2">Instagram</h2><a class="hsub" href="${esc(instaUrl)}" target="_blank" rel="noopener">@${esc(insta)}</a></div>
  <div class="hhead__right"><a class="hmore" href="${esc(instaUrl)}" target="_blank" rel="noopener">${esc(t("home.subscribe"))} →</a></div></div>
  <div class="hinsta">${instaFill.map((src) => `<a href="${esc(instaUrl)}" target="_blank" rel="noopener" aria-label="Instagram @${esc(insta)}">${img(src)}</a>`).join("")}</div>`;

/* ---------- Переваги ---------- */
$("#benefits").innerHTML = ["home.benefit1", "home.benefit2", "home.benefit3"].map((k) => `<div>${esc(t(k))}</div>`).join("");

/* ---------- Стрілки рядів ---------- */
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-scroll]");
  if (!b) return;
  const row = document.getElementById(b.dataset.scroll);
  if (row) row.scrollBy({ left: Number(b.dataset.dir) * row.clientWidth * 0.8, behavior: "smooth" });
});

/* ---------- Перегляд сторіс ---------- */
// Сторіс із таблиці з кількома фото відкриваються на весь екран, як в Instagram: тап праворуч — далі, ліворуч — назад.
let sv = null;
function closeStory() {
  if (!sv) return;
  clearTimeout(sv.timer);
  sv.el.remove();
  document.removeEventListener("keydown", sv.onKey);
  document.body.style.overflow = "";
  sv = null;
}
function showFrame(k) {
  const st = HOME.stories[sv.i];
  if (k < 0) k = 0;
  if (k >= st.photos.length) return closeStory();
  sv.k = k;
  clearTimeout(sv.timer);
  sv.el.querySelector(".sv__img").src = st.photos[k];
  sv.el.querySelectorAll(".sv__bar i").forEach((b, j) => {
    b.style.transition = "none";
    b.style.width = j < k ? "100%" : "0";
    if (j === k) requestAnimationFrame(() => requestAnimationFrame(() => { b.style.transition = "width 5s linear"; b.style.width = "100%"; }));
  });
  sv.timer = setTimeout(() => showFrame(k + 1), 5000);
}
function openStory(i) {
  closeStory();
  const st = HOME.stories[i];
  const el = document.createElement("div");
  el.className = "sv";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", st.title || "Сторіс");
  el.innerHTML = `<div class="sv__box">
    <div class="sv__bars">${st.photos.map(() => '<span class="sv__bar"><i></i></span>').join("")}</div>
    <div class="sv__top"><span class="sv__title">${esc(st.title)}</span><button type="button" class="sv__close" aria-label="${esc(t("common.close") || "Закрити")}">×</button></div>
    <img class="sv__img" alt="">
    <button type="button" class="sv__prev" aria-label="${esc(t("home.prev"))}"></button><button type="button" class="sv__next" aria-label="${esc(t("home.next"))}"></button>
    ${st.link ? `<a class="sv__cta" href="${esc(st.link)}"${/^https?:/.test(st.link) ? ' target="_blank" rel="noopener"' : ""}>${esc(st.button || t("home.storyMore"))}</a>` : ""}
  </div>`;
  document.body.append(el);
  document.body.style.overflow = "hidden";
  const onKey = (e) => {
    if (e.key === "Escape") closeStory();
    else if (e.key === "ArrowRight") showFrame(sv.k + 1);
    else if (e.key === "ArrowLeft") showFrame(sv.k - 1);
  };
  sv = { el, i, k: 0, timer: 0, onKey };
  document.addEventListener("keydown", onKey);
  el.addEventListener("click", (e) => {
    if (e.target === el || e.target.closest(".sv__close")) closeStory();
    else if (e.target.closest(".sv__next")) showFrame(sv.k + 1);
    else if (e.target.closest(".sv__prev")) showFrame(sv.k - 1);
  });
  showFrame(0);
}
document.addEventListener("click", (e) => {
  const a = e.target.closest("[data-story]");
  if (!a) return;
  e.preventDefault();
  openStory(Number(a.dataset.story));
});
