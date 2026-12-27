// Сповіщення про замовлення в Telegram (бот надсилає повідомлення вам у чат).
export function telegramConfigured(env) {
  return !!(env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID);
}

export async function sendTelegram(env, html) {
  if (!telegramConfigured(env)) {
    console.log("telegram not configured, message:\n" + html);
    return false;
  }
  const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text: html, parse_mode: "HTML", disable_web_page_preview: true }),
  });
  if (!res.ok) console.log("telegram error", res.status, await res.text());
  return res.ok;
}
