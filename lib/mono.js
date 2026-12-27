// Інтернет-еквайринг monobank (plata by mono): створення рахунку на оплату і перевірка підпису вебхука.
// Документація: https://api.monobank.ua/docs/acquiring.html
const API = "https://api.monobank.ua";

export function monoConfigured(env) {
  return !!env.MONO_TOKEN;
}

export async function createInvoice(env, { amountUah, orderId, destination, basket, redirectUrl, webHookUrl }) {
  const body = {
    amount: Math.round(amountUah * 100),
    ccy: 980,
    merchantPaymInfo: {
      reference: orderId,
      destination,
      basketOrder: basket.map((b) => ({ name: b.name.slice(0, 128), qty: b.qty, sum: Math.round(b.price * 100), code: b.code, unit: "шт." })),
    },
    redirectUrl,
    webHookUrl,
    validity: 24 * 3600,
    paymentType: "debit",
  };
  const res = await fetch(`${API}/api/merchant/invoice/create`, {
    method: "POST",
    headers: { "X-Token": env.MONO_TOKEN, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.pageUrl) throw new Error(`mono invoice failed: ${res.status} ${JSON.stringify(data)}`);
  return data; // { invoiceId, pageUrl }
}

let cachedKey = null;

async function getPublicKey(env) {
  if (cachedKey) return cachedKey;
  let b64 = env.MONO_PUBKEY;
  if (!b64) {
    const res = await fetch(`${API}/api/merchant/pubkey`, { headers: { "X-Token": env.MONO_TOKEN } });
    const data = await res.json();
    b64 = data.key;
  }
  const pem = atob(b64);
  const der = Uint8Array.from(atob(pem.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "")), (c) => c.charCodeAt(0));
  cachedKey = await crypto.subtle.importKey("spki", der, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
  return cachedKey;
}

// monobank підписує вебхук у форматі DER, а WebCrypto чекає r||s по 32 байти.
export function derToRaw(der) {
  let i = 0;
  if (der[i++] !== 0x30) throw new Error("bad signature");
  let len = der[i++];
  if (len & 0x80) i += len & 0x7f;
  const readInt = () => {
    if (der[i++] !== 0x02) throw new Error("bad signature");
    const l = der[i++];
    let v = der.slice(i, i + l);
    i += l;
    while (v.length > 32 && v[0] === 0) v = v.slice(1);
    const out = new Uint8Array(32);
    out.set(v, 32 - v.length);
    return out;
  };
  const r = readInt();
  const s = readInt();
  const raw = new Uint8Array(64);
  raw.set(r, 0);
  raw.set(s, 32);
  return raw;
}

export async function verifyWebhook(env, bodyText, xSign, keyOverride) {
  if (!xSign) return false;
  const key = keyOverride || (await getPublicKey(env));
  const sig = derToRaw(Uint8Array.from(atob(xSign), (c) => c.charCodeAt(0)));
  return crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, sig, new TextEncoder().encode(bodyText));
}
