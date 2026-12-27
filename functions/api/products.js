import { getProducts } from "../../lib/products.js";
import { json } from "../../lib/util.js";

export async function onRequestGet(context) {
  const { products, source } = await getProducts(context);
  return json({ products, source }, 200, { "cache-control": "public, max-age=60" });
}
