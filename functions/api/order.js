// Приймає замовлення з сайту: перевіряє товари й ціни, створює оплату і надсилає замовлення в Telegram.
import { getProducts } from "../../lib/products.js";
import { findVariant } from "../../public/assets/js/catalog-core.js";
import { json, escHtml, normalizePhone, formatUah, newOrderId, clip } from "../../lib/util.js";
import { sendTelegram, telegramConfigured } from "../../lib/telegram.js";
import { monoConfigured, createInvoice } from "../../lib/mono.js";

const MSG = {
  bad: "Перевірте дані замовлення.",
  phone: "Перевірте номер телефону.",
  empty: "Кошик порожній.",
  gone: (name, size) => `Товару «${name}» розміру ${size} вже немає в наявності. Оновіть кошик.`,
  few: (name, size, n) => `Товару «${name}» розміру ${size} залишилось ${n} шт. Змініть кількість у кошику.`,
  pay: "Не вдалося створити оплату. Спробуйте ще раз або оберіть інший спосіб оплати.",
};

export async function onRequestPost(context) {
  const { env, request } = context;
  let body;
  try {
    const text = await request.text();
    if (text.length > 20_000) return json({ ok: false, error: MSG.bad }, 413);
    body = JSON.parse(text);
  } catch (_) {
    return json({ ok: false, error: MSG.bad }, 400);
  }

  const c = body.customer || {};
  const d = body.delivery || {};
  const customer = {
    firstName: clip(c.firstName, 60),
    lastName: clip(c.lastName, 60),
    phone: normalizePhone(c.phone),
    email: clip(c.email, 120),
  };
  const delivery = {
    type: d.type === "courier" ? "courier" : "warehouse",
    city: clip(d.city, 120),
    warehouse: clip(d.warehouse, 200),
    address: clip(d.address, 200),
  };
  const payment = body.payment === "cod" ? "cod" : "card";
  const comment = clip(body.comment, 1000);

  if (!customer.firstName || !customer.lastName || !delivery.city) return json({ ok: false, error: MSG.bad }, 400);
  if (!customer.phone) return json({ ok: false, error: MSG.phone }, 400);
  if (delivery.type === "warehouse" ? !delivery.warehouse : !delivery.address) return json({ ok: false, error: MSG.bad }, 400);

  // Ціни і наявність беремо з таблиці на сервері, а не з браузера покупця
  const { products } = await getProducts(context);
  const items = Array.isArray(body.items) ? body.items.slice(0, 50) : [];
  const lines = [];
  for (const it of items) {
    const qty = Math.floor(Number(it.qty));
    if (!(qty > 0 && qty <= 20)) return json({ ok: false, error: MSG.bad }, 400);
    const p = products.find((x) => x.id === it.id);
    const v = p && findVariant(p, it.size);
    if (!p || !v || v.availability === "out") {
      return json({ ok: false, error: MSG.gone(p ? p.name.uk : clip(it.id, 60), clip(it.size, 20)) }, 409);
    }
    if (v.availability === "in_stock" && v.qty && qty > v.qty) {
      return json({ ok: false, error: MSG.few(p.name.uk, v.size, v.qty) }, 409);
    }
    lines.push({ p, v, qty, sum: v.price * qty });
  }
  if (!lines.length) return json({ ok: false, error: MSG.empty }, 400);

  const total = lines.reduce((s, l) => s + l.sum, 0);
  const prepay = Number(env.PREPAYMENT_UAH || 200);
  const toPay = payment === "cod" ? Math.min(prepay, total) : total;
  const orderId = newOrderId();
  const origin = new URL(request.url).origin;

  let paymentUrl = null;
  let invoiceId = null;
  if (monoConfigured(env)) {
    try {
      const basket =
        payment === "cod"
          ? [{ name: `Передоплата за замовлення ${orderId}`, qty: 1, price: toPay, code: orderId }]
          : lines.map((l) => ({ name: `${l.p.brand} ${l.p.name.uk}${l.p.color.uk ? " " + l.p.color.uk : ""}, ${l.v.size}`, qty: l.qty, price: l.v.price, code: `${l.p.article}-${l.v.size}` }));
      const inv = await createInvoice(env, {
        amountUah: toPay,
        orderId,
        destination: payment === "cod" ? `Передоплата за замовлення ${orderId}` : `Оплата замовлення ${orderId}`,
        basket,
        redirectUrl: `${origin}/thanks?order=${encodeURIComponent(orderId)}`,
        webHookUrl: `${origin}/api/mono-webhook`,
      });
      paymentUrl = inv.pageUrl;
      invoiceId = inv.invoiceId;
    } catch (e) {
      console.log(String(e));
      return json({ ok: false, error: MSG.pay }, 502);
    }
  }

  const deliveryText =
    delivery.type === "courier" ? `Кур'єр: ${delivery.city}, ${delivery.address}` : `Відділення: ${delivery.city}, ${delivery.warehouse}`;
  const payText =
    payment === "cod"
      ? `Накладений платіж. Передоплата ${formatUah(toPay)}, при отриманні ${formatUah(total - toPay)}`
      : `Картка онлайн: ${formatUah(toPay)}`;
  const message = [
    `🛍 <b>Нове замовлення ${orderId}</b>`,
    "",
    ...lines.map(
      (l) =>
        `• ${escHtml(l.p.brand)} ${escHtml(l.p.name.uk)}${l.p.color.uk ? ", " + escHtml(l.p.color.uk) : ""} (${escHtml(l.p.article)}), розмір ${escHtml(l.v.size)} × ${l.qty} = ${formatUah(l.sum)}${l.v.availability === "preorder" ? " <i>під замовлення</i>" : ""}`,
    ),
    "",
    `Разом: <b>${formatUah(total)}</b>`,
    payText,
    paymentUrl ? "Статус оплати: очікує оплати (прийде окреме повідомлення)" : "Онлайн-оплата не налаштована: зв'яжіться з покупцем",
    "",
    `👤 ${escHtml(customer.firstName)} ${escHtml(customer.lastName)}`,
    `📞 ${escHtml(customer.phone)}`,
    customer.email ? `✉️ ${escHtml(customer.email)}` : null,
    `📦 ${escHtml(deliveryText)}`,
    comment ? `💬 ${escHtml(comment)}` : null,
    invoiceId ? `Рахунок mono: <code>${escHtml(invoiceId)}</code>` : null,
  ]
    .filter((x) => x !== null)
    .join("\n");

  const notified = await sendTelegram(env, message);
  const demo = !telegramConfigured(env) && !monoConfigured(env);
  if (!notified && !demo && !paymentUrl) {
    // Замовлення нікуди не дійшло: краще сказати покупцю, ніж загубити його
    return json({ ok: false, error: "Не вдалося надіслати замовлення. Напишіть нам в Instagram, будь ласка." }, 502);
  }
  return json({ ok: true, orderId, paymentUrl, demo });
}
