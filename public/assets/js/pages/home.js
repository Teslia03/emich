import { CONFIG, t, tr, esc, $, loadProducts, cardHtml, brandsOf, categoryName, productUrl, ICONS, PLACEHOLDER } from "../app.js";

const hero = CONFIG.hero;
$("#hero").innerHTML = `<img src="${esc(hero.image)}" alt="" fetchpriority="high">
  <div class="hero__content"><h1>${esc(tr(hero.title))}</h1><p>${esc(tr(hero.subtitle))}</p>
  <a class="btn btn--light" href="${esc(hero.link)}">${esc(tr(hero.button))}</a></div>`;

const products = await loadProducts();

// Бігучий рядок брендів (дублюємо список, щоб рядок був безперервним)
const brands = brandsOf(products);
const brandLinks = brands.map((b) => `<a href="/catalog?brand=${esc(b.slug)}">${esc(b.name)}</a>`).join("");
$("#marquee").innerHTML = brands.length ? `<div class="marquee__track">${brandLinks}${brandLinks}${brandLinks}${brandLinks}</div>` : "";

// Категорії: фото беремо з першого товару категорії, якщо воно є
$("#categories").innerHTML = `<div class="section__head"><h2 class="section__title">${esc(t("home.categories"))}</h2></div>
  <div class="cat-grid">${CONFIG.categories
    .map((c) => {
      const withImg = products.find((p) => p.category === c.id && p.images[0]);
      const img = c.image || (withImg ? withImg.images[0] : PLACEHOLDER);
      return `<a class="cat-card" href="/catalog?category=${c.id}"><img src="${esc(img)}" alt="" loading="lazy" onerror="this.src='${PLACEHOLDER}'"><span>${esc(categoryName(c.id))}</span></a>`;
    })
    .join("")}</div>`;

// Нові надходження
const fresh = products.filter((p) => p.isNew && p.available);
const newList = (fresh.length ? fresh : products.filter((p) => p.available)).slice(0, 8);
$("#new-arrivals").innerHTML = `<div class="section__head"><h2 class="section__title">${esc(t("home.new"))}</h2><a class="link-under" href="${fresh.length ? "/catalog?new=1" : "/catalog"}">${esc(t("home.viewAll"))}</a></div>
  <div class="grid">${newList.map(cardHtml).join("")}</div>`;

// Образи
const looks = (CONFIG.looks || [])
  .map((look) => ({ ...look, items: look.articles.map((a) => products.find((p) => p.article === a)).filter(Boolean) }))
  .filter((l) => l.items.length);
if (looks.length) {
  $("#looks").innerHTML = `<div class="section__head"><h2 class="section__title">${esc(t("home.looks"))}</h2></div>
    <div class="looks">${looks
      .map(
        (l) => `<div class="look"><a class="look__media" href="${productUrl(l.items[0])}"><img src="${esc(l.image || l.items[0].images[0] || PLACEHOLDER)}" alt="" loading="lazy" onerror="this.src='${PLACEHOLDER}'"></a>
        <div class="look__title">${esc(tr(l.title))}</div>
        <div class="look__items">${l.items.map((p) => `<a href="${productUrl(p)}">${esc(p.brand)} · ${esc(tr(p.name))}</a>`).join("<br>")}</div></div>`,
      )
      .join("")}</div>`;
} else {
  $("#looks").remove();
}

// Бренди
$("#brands").innerHTML = `<div class="section__head"><h2 class="section__title">${esc(t("home.brands"))}</h2><a class="link-under" href="/brands">${esc(t("home.viewAll"))}</a></div>
  <div class="brands">${brands.map((b) => `<a href="/catalog?brand=${esc(b.slug)}">${esc(b.name)}</a>`).join("")}</div>`;

// Instagram: поки що посилання на профіль (стрічку з фото можна підключити пізніше)
const insta = CONFIG.contacts.instagram;
$("#instagram").innerHTML = `<div class="section__head"><h2 class="section__title">${esc(t("home.instagram"))}</h2><a class="link-under" href="https://www.instagram.com/${esc(insta)}" target="_blank" rel="noopener">@${esc(insta)}</a></div>
  <div class="insta">${Array.from({ length: 6 }, () => `<a href="https://www.instagram.com/${esc(insta)}" target="_blank" rel="noopener" aria-label="Instagram">${ICONS.insta}</a>`).join("")}</div>`;
