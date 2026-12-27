import { t, esc, $, loadProducts, brandsOf } from "../app.js";

const products = await loadProducts();
$("#brands-title").textContent = t("nav.brands");
$("#brands-list").innerHTML = brandsOf(products)
  .map((b) => `<a href="/catalog?brand=${esc(b.slug)}">${esc(b.name)}</a>`)
  .join("");
