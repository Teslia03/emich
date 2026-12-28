import { getProducts } from "../../lib/products.js";
import { json } from "../../lib/util.js";

export async function onRequestGet(context) {
  const { products, source, mediaSource } = await getProducts(context);
  return json({ products, source, mediaSource }, 200, { "cache-control": "public, max-age=60" });
}
