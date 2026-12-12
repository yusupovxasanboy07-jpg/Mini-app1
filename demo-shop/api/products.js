import { getProducts, getRate } from './_lib/store.js';
import { publicProduct } from './_lib/orders.js';

// GET /api/products — catalogue + current dollar rate
export default async function handler(req, res) {
  try {
    const [list, rate] = await Promise.all([getProducts(), getRate()]);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ ok: true, rate, products: list.filter((p) => !p.hidden).map(publicProduct) });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ ok: false, error: 'store' });
  }
}
