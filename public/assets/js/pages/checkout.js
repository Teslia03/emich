import { CONFIG, LANG, t, esc, $, $all, money, cartLines, lineHtml, clearCart } from "../app.js";

$("#checkout-title").textContent = t("checkout.title");
const root = $("#checkout");

let lines = await cartLines();
if (!lines.length) {
  root.innerHTML = `<p class="empty">${esc(t("cart.empty"))}</p><a class="btn" href="/catalog">${esc(t("cart.continue"))}</a>`;
} else {
  render();
}

export function normalizePhone(raw) {
  let d = String(raw || "").replace(/\D/g, "");
  if (d.startsWith("380")) d = d.slice(3);
  else if (d.startsWith("80")) d = d.slice(2);
  else if (d.startsWith("0")) d = d.slice(1);
  return d.length === 9 ? "+380" + d : null;
}

function field(name, label, attrs = "", cls = "") {
  return `<div class="field ${cls}"><label for="${name}">${esc(label)}</label><input id="${name}" name="${name}" ${attrs}><div class="error">${esc(t("checkout.required"))}</div></div>`;
}

function render() {
  const prepay = CONFIG.prepaymentUah;
  const hasPreorder = lines.some((l) => l.variant.availability === "preorder");
  root.innerHTML = `<form class="checkout" id="form" novalidate>
    <div>
      <div class="alert" id="alert"></div>
      <fieldset class="fieldset"><legend>${esc(t("checkout.contacts"))}</legend>
        <div class="fields">
          ${field("firstName", t("checkout.firstName"), 'autocomplete="given-name" required')}
          ${field("lastName", t("checkout.lastName"), 'autocomplete="family-name" required')}
          ${field("phone", t("checkout.phone"), 'type="tel" autocomplete="tel" inputmode="tel" placeholder="+380" required')}
          ${field("email", t("checkout.email"), 'type="email" autocomplete="email"')}
        </div>
      </fieldset>

      <fieldset class="fieldset"><legend>${esc(t("checkout.delivery"))}</legend>
        <label class="choice"><input type="radio" name="deliveryType" value="warehouse" checked><span>${esc(t("checkout.deliveryWarehouse"))}</span></label>
        <label class="choice"><input type="radio" name="deliveryType" value="courier"><span>${esc(t("checkout.deliveryCourier"))}</span></label>
        <div class="fields" style="margin-top:14px">
          <div class="field full"><label for="city">${esc(t("checkout.city"))}</label>
            <input id="city" name="city" autocomplete="off" placeholder="${esc(t("checkout.cityPlaceholder"))}" required>
            <div class="suggest" id="city-suggest"></div><div class="error">${esc(t("checkout.required"))}</div></div>
          <div class="field full" id="warehouse-field"><label for="warehouse">${esc(t("checkout.warehouse"))}</label>
            <input id="warehouse" name="warehouse" autocomplete="off" placeholder="${esc(t("checkout.warehousePlaceholder"))}" required>
            <div class="suggest" id="warehouse-suggest"></div><div class="error">${esc(t("checkout.required"))}</div></div>
          <div class="field full" id="address-field" hidden><label for="address">${esc(t("checkout.address"))}</label>
            <input id="address" name="address" autocomplete="street-address"><div class="error">${esc(t("checkout.required"))}</div></div>
        </div>
      </fieldset>

      <fieldset class="fieldset"><legend>${esc(t("checkout.payment"))}</legend>
        <label class="choice"><input type="radio" name="payment" value="card" checked><span>${esc(t("checkout.payCard"))}<small>${esc(t("checkout.payCardHint"))}</small></span></label>
        <label class="choice"><input type="radio" name="payment" value="cod"><span>${esc(t("checkout.payCod"))}<small>${esc(t("checkout.payCodHint", { sum: money(prepay) }))}</small></span></label>
      </fieldset>

      <fieldset class="fieldset"><legend>${esc(t("checkout.comment"))}</legend>
        <div class="field"><textarea id="comment" name="comment" rows="3"></textarea></div>
      </fieldset>
    </div>

    <aside class="summary">
      <h2>${esc(t("checkout.summary"))}</h2>
      <div id="summary-lines">${lines.map((l) => lineHtml(l, false)).join("")}</div>
      ${hasPreorder ? `<p class="note">${esc(t("checkout.preorderNote"))}</p>` : ""}
      <div class="total-row"><span>${esc(t("checkout.subtotal"))}</span><span id="subtotal"></span></div>
      <div class="total-row"><span>${esc(t("checkout.shipping"))}</span><span class="note">${esc(t("checkout.shippingByCarrier"))}</span></div>
      <div class="total-row grand"><span>${esc(t("checkout.toPayNow"))}</span><strong id="pay-now"></strong></div>
      <button class="btn btn--block" type="submit" id="submit" style="margin-top:20px">${esc(t("checkout.submit"))}</button>
      <p class="note" style="margin-top:10px">${esc(t("checkout.agree"))} (<a class="link-under" href="/oferta" target="_blank">${esc(t("footer.oferta"))}</a>)</p>
    </aside>
  </form>`;

  const form = $("#form");
  const totals = () => {
    const subtotal = lines.reduce((s, l) => s + l.sum, 0);
    const pay = form.payment.value === "cod" ? Math.min(prepay, subtotal) : subtotal;
    $("#subtotal").textContent = money(subtotal);
    $("#pay-now").textContent = money(pay);
  };
  totals();

  form.addEventListener("change", (e) => {
    if (e.target.name === "payment") totals();
    if (e.target.name === "deliveryType") {
      const courier = form.deliveryType.value === "courier";
      $("#warehouse-field").hidden = courier;
      $("#address-field").hidden = !courier;
    }
  });
  form.addEventListener("input", (e) => e.target.closest(".field")?.classList.remove("has-error"));

  setupNovaPoshta(form);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    submit(form);
  });
}

/* ---------- Нова пошта: підказки міст і відділень ---------- */
const np = { cityRef: "", warehouseRef: "", enabled: true };

function debounce(fn, ms) {
  let tm;
  return (...a) => {
    clearTimeout(tm);
    tm = setTimeout(() => fn(...a), ms);
  };
}

async function npFetch(path) {
  if (!np.enabled) return [];
  try {
    const res = await fetch(path);
    if (res.status === 503 || res.status === 404) {
      np.enabled = false; // ключ Нової пошти не налаштований: працюємо без підказок
      return [];
    }
    const data = await res.json();
    return Array.isArray(data.items) ? data.items : [];
  } catch (_) {
    return [];
  }
}

function showSuggest(box, items, onPick) {
  if (!items.length) {
    box.classList.remove("is-open");
    box.innerHTML = "";
    return;
  }
  box.innerHTML = items.map((it, i) => `<button type="button" data-i="${i}">${esc(it.name)}</button>`).join("");
  box.classList.add("is-open");
  box.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    onPick(items[Number(b.dataset.i)]);
    box.classList.remove("is-open");
  };
}

function setupNovaPoshta(form) {
  const city = form.city;
  const wh = form.warehouse;
  const citySug = $("#city-suggest");
  const whSug = $("#warehouse-suggest");

  city.addEventListener(
    "input",
    debounce(async () => {
      np.cityRef = "";
      np.warehouseRef = "";
      if (city.value.trim().length < 2) return showSuggest(citySug, [], () => {});
      const items = await npFetch(`/api/np/cities?q=${encodeURIComponent(city.value.trim())}`);
      showSuggest(citySug, items, (it) => {
        city.value = it.name;
        np.cityRef = it.ref;
        wh.value = "";
        np.warehouseRef = "";
        wh.focus();
        loadWarehouses("");
      });
    }, 250),
  );

  const loadWarehouses = async (q) => {
    if (!np.cityRef) return;
    const items = await npFetch(`/api/np/warehouses?city=${encodeURIComponent(np.cityRef)}&q=${encodeURIComponent(q)}`);
    showSuggest(whSug, items, (it) => {
      wh.value = it.name;
      np.warehouseRef = it.ref;
    });
  };
  wh.addEventListener("focus", () => loadWarehouses(wh.value.trim()));
  wh.addEventListener(
    "input",
    debounce(() => {
      np.warehouseRef = "";
      loadWarehouses(wh.value.trim());
    }, 250),
  );
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#city-suggest, #city")) citySug.classList.remove("is-open");
    if (!e.target.closest("#warehouse-suggest, #warehouse")) whSug.classList.remove("is-open");
  });
}

/* ---------- Відправка замовлення ---------- */
function validate(form) {
  let ok = true;
  const mark = (name, bad, msg) => {
    const f = form[name].closest(".field");
    f.classList.toggle("has-error", bad);
    if (msg) f.querySelector(".error").textContent = msg;
    if (bad) ok = false;
  };
  const courier = form.deliveryType.value === "courier";
  mark("firstName", !form.firstName.value.trim());
  mark("lastName", !form.lastName.value.trim());
  const phone = normalizePhone(form.phone.value);
  mark("phone", !phone, form.phone.value.trim() ? t("checkout.phoneInvalid") : t("checkout.required"));
  mark("city", !form.city.value.trim());
  if (courier) mark("address", !form.address.value.trim());
  else mark("warehouse", !form.warehouse.value.trim());
  return ok ? phone : null;
}

async function submit(form) {
  const alertBox = $("#alert");
  alertBox.classList.remove("is-visible");
  const phone = validate(form);
  if (!phone) {
    $(".has-error input")?.focus();
    return;
  }
  const btn = $("#submit");
  btn.disabled = true;
  btn.textContent = t("checkout.sending");
  const courier = form.deliveryType.value === "courier";
  const body = {
    lang: LANG,
    customer: { firstName: form.firstName.value.trim(), lastName: form.lastName.value.trim(), phone, email: form.email.value.trim() },
    delivery: {
      type: courier ? "courier" : "warehouse",
      city: form.city.value.trim(),
      cityRef: np.cityRef,
      warehouse: courier ? "" : form.warehouse.value.trim(),
      warehouseRef: courier ? "" : np.warehouseRef,
      address: courier ? form.address.value.trim() : "",
    },
    payment: form.payment.value,
    comment: form.comment.value.trim(),
    items: lines.map((l) => ({ id: l.product.id, size: l.variant.size, qty: l.qty })),
  };
  try {
    const res = await fetch("/api/order", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) throw new Error(data.error || "order_failed");
    clearCart();
    if (data.paymentUrl) {
      location.href = data.paymentUrl;
    } else {
      location.href = `/thanks?order=${encodeURIComponent(data.orderId)}${data.demo ? "&demo=1" : ""}`;
    }
  } catch (err) {
    alertBox.textContent = err.message && err.message.length > 20 ? err.message : t("checkout.error");
    alertBox.classList.add("is-visible");
    alertBox.scrollIntoView({ behavior: "smooth", block: "center" });
    btn.disabled = false;
    btn.textContent = t("checkout.submit");
  }
}
