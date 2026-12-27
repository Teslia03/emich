import { t, esc, $, clearCart } from "../app.js";

const q = new URLSearchParams(location.search);
const id = q.get("order") || "";
const demo = q.get("demo") === "1";
// Замовлення оформлене: кошик більше не потрібен
clearCart();
$("#thanks").innerHTML = `<h1 style="font-weight:400;text-transform:uppercase;letter-spacing:.08em">${esc(t("thanks.title"))}</h1>
  ${id ? `<p>${esc(t("thanks.text", { id }))}</p>` : ""}
  ${demo ? `<p class="alert is-visible">${esc(t("thanks.demo"))}</p>` : ""}
  <p style="margin-top:32px"><a class="btn" href="/catalog">${esc(t("thanks.back"))}</a></p>`;
