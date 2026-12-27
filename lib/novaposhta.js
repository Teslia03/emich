// Довідник Нової пошти: пошук міст і відділень для форми замовлення.
const API = "https://api.novaposhta.ua/v2.0/json/";

export function npConfigured(env) {
  return !!env.NP_API_KEY;
}

async function call(env, modelName, calledMethod, methodProperties) {
  const res = await fetch(API, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ apiKey: env.NP_API_KEY, modelName, calledMethod, methodProperties }),
  });
  const data = await res.json();
  if (!data.success) throw new Error("NP: " + (data.errors || []).join("; "));
  return data.data || [];
}

export async function searchCities(env, q) {
  const data = await call(env, "Address", "searchSettlements", { CityName: q, Limit: "12", Page: "1" });
  const list = (data[0] && data[0].Addresses) || [];
  return list
    .filter((a) => a.DeliveryCity && Number(a.Warehouses || 0) > 0)
    .map((a) => ({ ref: a.DeliveryCity, name: a.Present }));
}

export async function searchWarehouses(env, cityRef, q, lang) {
  const data = await call(env, "Address", "getWarehouses", { CityRef: cityRef, FindByString: q || "", Limit: "40", Page: "1" });
  return data.map((w) => ({ ref: w.Ref, name: lang === "ru" && w.DescriptionRu ? w.DescriptionRu : w.Description }));
}
