import { verifyInitData, body } from './_lib/telegram.js';
import { userOrders } from './_lib/store.js';
import { flowFor, imgUrl } from './_lib/orders.js';

// POST /api/orders — the signed-in customer's own orders
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'method' });
  const user = verifyInitData(body(req).initData);
  if (!user) return res.status(401).json({ ok: false, error: 'unauthorized' });
  const list = await userOrders(user.id);
  return res.status(200).json({
    ok: true,
    orders: list.map((o) => ({
      id: o.id, at: o.at, status: o.status, totals: o.totals,
      flow: flowFor(o).map((s) => s.id),
      items: o.items.map((i) => ({ name: i.name, size: i.size, qty: i.qty, type: i.type, days: i.days, img: i.img ? imgUrl(i.img) : '' })),
    })),
  });
}
