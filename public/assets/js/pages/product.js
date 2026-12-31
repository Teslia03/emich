import { colorSiblings, colorSwatch, completeLook, splitLength, LENGTHS } from "../catalog-core.js";
import { CONFIG, t, tr, esc, $, $all, loadProducts, cardHtml, priceHtml, categoryName, addToCart, openCart, getCart, maxQty, PLACEHOLDER } from "../app.js";

const id = new URLSearchParams(location.search).get("id");
const products = await loadProducts();
const p = products.find((x) => x.id === id);

if (!p) {
  $("#product").innerHTML = `<div class="text-page" style="padding:48px 0"><h1 style="font-weight:400">${esc(t("product.notFound"))}</h1><p><a class="link-under" href="/catalog">${esc(t("nav.catalog"))}</a></p></div>`;
} else {
  render();
}

function stockNote(v) {
  if (!v) return { cls: "", text: "" };
  if (v.availability === "in_stock") return { cls: "is-ok", text: t("product.inStock") };
  if (v.availability === "preorder") return { cls: "is-pre", text: v.leadDays ? t("product.preorderDays", { d: v.leadDays }) : t("product.preorder") };
  return { cls: "is-out", text: t("product.outOfStock") };
}

function colorsHtml() {
  const color = tr(p.color);
  const siblings = colorSiblings(products, p);
  if (!color && siblings.length < 2) return "";
  const label = `<div class="product__label"><span>${esc(t("product.color"))}: ${esc(color)}</span></div>`;
  if (siblings.length < 2) return label;
  return `${label}<div class="swatches">${siblings
    .map((s) => {
      const c = tr(s.color) || s.article;
      const cls = `swatch${s.id === p.id ? " is-active" : ""}${s.available ? "" : " is-out"}`;
      return `<a class="${cls}" href="/product?id=${encodeURIComponent(s.id)}" title="${esc(c)}" aria-label="${esc(c)}" style="background:${esc(colorSwatch(c))}"></a>`;
    })
    .join("")}</div>`;
}

function sizeChartHtml() {
  const c = p.sizeChart;
  if (!c || !c.rows?.length) return "";
  // Речі одного розміру (кепки, сумки, шкарпетки One size) без сітки.
  if (p.variants.length && p.variants.every((v) => /^(one ?size|os|o\/s|uni)$/i.test(String(v.size).trim()))) return "";
  const head = `<tr>${c.head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr>`;
  const rows = c.rows.map((r) => `<tr>${c.head.map((_, i) => `<td>${esc(r[i] || "")}</td>`).join("")}</tr>`).join("");
  return `<details><summary>${esc(t("product.sizeChart"))}</summary><div class="size-chart"><table>${head}${rows}</table></div>${c.note ? `<p>${esc(c.note)}</p>` : ""}</details>`;
}

function render() {
  const name = tr(p.name);
  document.title = `${p.brand} ${name} | ${CONFIG.storeName}`;
  $('meta[name="description"]')?.setAttribute("content", `${p.brand} ${name}. ${tr(p.description) || ""}`.trim().slice(0, 160));
  $("#crumbs").innerHTML = `<a href="/">Emich</a> / <a href="/catalog?category=${esc(p.category)}">${esc(categoryName(p.category))}</a> / <a href="/catalog?brand=${esc(p.brandSlug)}">${esc(p.brand)}</a>`;

  const images = p.images.length ? p.images : [PLACEHOLDER];
  // Штани з довжиною (Short, Regular, Long): спершу обирають довжину, під нею розміри цієї довжини.
  const lengths = LENGTHS.filter((l) => p.variants.some((v) => splitLength(v.size).length === l));
  const lengthAvailable = (l) => p.variants.some((v) => splitLength(v.size).length === l && v.availability !== "out");
  let length = lengths.length ? (lengths.find((l) => l === "Regular" && lengthAvailable(l)) || lengths.find(lengthAvailable) || lengths[0]) : "";
  const shown = () => p.variants.filter((v) => !length || splitLength(v.size).length === length);
  const single = shown().length === 1;
  let selected = single && shown()[0].availability !== "out" ? shown()[0] : null;

  $("#product").innerHTML = `<div class="product">
    <div class="gallery">${images.map((src, i) => `<img src="${esc(src)}" alt="${esc(name)} ${i + 1}" ${i > 1 ? 'loading="lazy"' : ""}>`).join("")}</div>
    <div class="product__info">
      <div class="product__brand"><a href="/catalog?brand=${esc(p.brandSlug)}">${esc(p.brand)}</a></div>
      <h1 class="product__name">${esc(name)}</h1>
      <div id="price">${priceHtml(p, selected)}</div>
      ${colorsHtml()}
      ${lengths.length ? `<div class="product__label"><span>${esc(t("product.length"))}</span></div>
      <div class="sizes" role="radiogroup" aria-label="${esc(t("product.length"))}">
        ${lengths.map((l) => `<button type="button" role="radio" aria-checked="${l === length}" class="size-btn length-btn ${l === length ? "is-active" : ""} ${lengthAvailable(l) ? "" : "is-out"}" data-length="${esc(l)}">${esc(l)}</button>`).join("")}
      </div>` : ""}
      <div class="product__label"><span>${esc(t("product.size"))}</span></div>
      <div class="sizes" id="sizes" role="radiogroup" aria-label="${esc(t("product.size"))}"></div>
      ${tr(p.fit) ? `<p class="fit-note"><b>${esc(t("product.fit"))}:</b> ${esc(tr(p.fit))}</p>` : ""}
      <div class="stock-note" id="stock-note"></div>
      <button class="btn btn--block" type="button" id="add" ${p.available ? "" : "disabled"}>${esc(p.available ? t("product.addToCart") : t("product.outOfStock"))}</button>
      ${p.available ? `<button class="btn btn--light btn--block btn--buy-now" type="button" id="buy-now">${esc(t("product.buyNow"))}</button>` : ""}
      <div class="details">
        ${tr(p.description) ? `<details open><summary>${esc(t("product.description"))}</summary><p>${esc(tr(p.description))}</p></details>` : ""}
        ${sizeChartHtml()}
        <details><summary>${esc(t("product.delivery"))}</summary><p>${esc(t("product.deliveryText"))} <a class="link-under" href="/delivery">${esc(t("footer.delivery"))}</a></p></details>
      </div>
    </div>
  </div>`;

  // Фото, що не відкрилося, прибираємо з галереї; якщо не відкрилося жодне, показуємо заглушку.
  $all(".gallery img").forEach((img) =>
    img.addEventListener("error", () => {
      const gallery = img.parentElement;
      img.remove();
      if (gallery && !gallery.querySelector("img")) gallery.innerHTML = `<img src="${PLACEHOLDER}" alt="">`;
    }),
  );

  const note = $("#stock-note");
  const showNote = () => {
    const n = stockNote(selected);
    note.className = "stock-note " + n.cls;
    note.textContent = n.text;
    $("#price").innerHTML = priceHtml(p, selected);
  };
  showNote();

  const renderSizes = () => {
    $("#sizes").innerHTML = shown()
      .map(
        (v) => `<button type="button" role="radio" aria-checked="${selected === v}" class="size-btn ${v.availability === "out" ? "is-out" : ""} ${v.availability === "preorder" ? "is-pre" : ""} ${selected === v ? "is-active" : ""}"
          data-size="${esc(v.size)}" ${v.availability === "out" ? "disabled" : ""} title="${esc(stockNote(v).text)}">${esc(splitLength(v.size).base)}</button>`,
      )
      .join("");
    $all("#sizes .size-btn").forEach((b) =>
      b.addEventListener("click", () => {
        selected = p.variants.find((v) => v.size === b.dataset.size);
        $all("#sizes .size-btn").forEach((x) => {
          x.classList.toggle("is-active", x === b);
          x.setAttribute("aria-checked", x === b);
        });
        showNote();
      }),
    );
  };
  renderSizes();
  $all(".length-btn").forEach((b) =>
    b.addEventListener("click", () => {
      length = b.dataset.length;
      $all(".length-btn").forEach((x) => {
        x.classList.toggle("is-active", x === b);
        x.setAttribute("aria-checked", x === b);
      });
      const list = shown();
      selected = list.length === 1 && list[0].availability !== "out" ? list[0] : null;
      renderSizes();
      showNote();
    }),
  );

  const askSize = () => {
    note.className = "stock-note is-out";
    note.textContent = t("product.chooseSize");
  };

  $("#add").addEventListener("click", () => {
    if (!selected) return askSize();
    const inCart = getCart().find((l) => l.id === p.id && l.size === selected.size);
    if (inCart && inCart.qty >= maxQty(selected)) {
      openCart();
      return;
    }
    addToCart(p.id, selected.size, 1);
    openCart();
  });

  // Купити в один клік: кладемо обраний розмір у кошик (якщо його там ще немає) і одразу відкриваємо оформлення.
  // Інші речі в кошику лишаються, тож на оформленні буде весь кошик.
  $("#buy-now")?.addEventListener("click", () => {
    if (!selected) return askSize();
    if (!getCart().some((l) => l.id === p.id && l.size === selected.size)) addToCart(p.id, selected.size, 1);
    location.href = "/checkout";
  });

  // Доповни образ: речі з того ж комплекту (стовпець «Комплект» у таблиці) або тієї ж лінійки й кольору
  const look = completeLook(products, p).items;
  if (look.length) {
    $("#look").innerHTML = `<div class="section__head"><h2 class="section__title">${esc(t("product.completeLook"))}</h2></div><div class="grid">${look.map(cardHtml).join("")}</div>`;
  }
  const inLook = new Set(look.map((x) => x.id));

  // Схожі товари: та сама категорія, спочатку того ж типу і бренду
  const related = products
    .filter((x) => x.id !== p.id && !inLook.has(x.id) && x.category === p.category && x.available)
    .sort((a, b) => (b.typeSlug === p.typeSlug) - (a.typeSlug === p.typeSlug) || (b.brandSlug === p.brandSlug) - (a.brandSlug === p.brandSlug))
    .slice(0, 4);
  if (related.length) {
    $("#related").innerHTML = `<div class="section__head"><h2 class="section__title">${esc(t("product.related"))}</h2></div><div class="grid">${related.map(cardHtml).join("")}</div>`;
  }
}
