// Сюди monobank надсилає статус оплати. Підпис перевіряється, потім приходить сповіщення в Telegram.
import { monoConfigured, verifyWebhook } from "../../lib/mono.js";
import { sendTelegram } from "../../lib/telegram.js";
import { escHtml, formatUah } from "../../lib/util.js";

const STATUS_TEXT = {
  success: "✅ Оплачено",
  failure: "❌ Оплата не пройшла",
  reversed: "↩️ Оплату повернено",
  expired: "⌛ Рахунок прострочено",
};

export async function onRequestPost({ env, request }) {
  if (!monoConfigured(env)) return new Response("not configured", { status: 503 });
  const body = await request.text();
  let ok = false;
  try {
    ok = await verifyWebhook(env, body, request.headers.get("X-Sign"));
  } catch (e) {
    console.log("mono verify error", String(e));
  }
  if (!ok) return new Response("bad signature", { status: 400 });

  const data = JSON.parse(body);
  const text = STATUS_TEXT[data.status];
  if (text) {
    const amount = (data.finalAmount ?? data.amount ?? 0) / 100;
    await sendTelegram(
      env,
      `${text}\nЗамовлення <b>${escHtml(data.reference || "")}</b>\nСума: ${formatUah(amount)}${data.failureReason ? "\nПричина: " + escHtml(data.failureReason) : ""}\nРахунок: <code>${escHtml(data.invoiceId)}</code>`,
    );
  }
  return new Response("ok");
}
