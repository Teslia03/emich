export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });
}

export function escHtml(s) {
  return String(s ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
}

export function normalizePhone(raw) {
  let d = String(raw || "").replace(/\D/g, "");
  if (d.startsWith("380")) d = d.slice(3);
  else if (d.startsWith("80")) d = d.slice(2);
  else if (d.startsWith("0")) d = d.slice(1);
  return d.length === 9 ? "+380" + d : null;
}

export function formatUah(n) {
  return new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 0 }).format(Math.round(n)) + " грн";
}

export function newOrderId(date = new Date()) {
  const kyiv = new Date(date.toLocaleString("en-US", { timeZone: "Europe/Kyiv" }));
  const y = String(kyiv.getFullYear()).slice(2);
  const m = String(kyiv.getMonth() + 1).padStart(2, "0");
  const d = String(kyiv.getDate()).padStart(2, "0");
  const rnd = crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase().padStart(4, "0").slice(-4);
  return `EM${y}${m}${d}-${rnd}`;
}

export function clip(s, n) {
  return String(s ?? "").trim().slice(0, n);
}
