import { tg, BOT_TOKEN } from './_lib/telegram.js';

// GET /api/photo?id=<telegram file_id> — serves photos the admin sent to the bot
// (the bot token stays on the server; the CDN caches the result).
export default async function handler(req, res) {
  const id = String(req.query?.id || new URL(req.url, 'http://x').searchParams.get('id') || '');
  if (!/^[\w-]{10,200}$/.test(id)) return res.status(400).send('bad id');
  try {
    const f = await tg('getFile', { file_id: id });
    if (process.env.TG_DRY_RUN) return res.redirect(302, '/assets/img/placeholder.jpg');
    const r = await fetch(`https://api.telegram.org/file/bot${BOT_TOKEN()}/${f.file_path}`);
    if (!r.ok) return res.status(404).send('not found');
    res.setHeader('Content-Type', r.headers.get('content-type') || 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=31536000, immutable');
    return res.status(200).send(Buffer.from(await r.arrayBuffer()));
  } catch (e) {
    console.error(e);
    return res.status(404).send('not found');
  }
}
