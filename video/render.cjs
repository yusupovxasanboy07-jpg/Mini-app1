// Renders a video page (with window.render(t) and window.DURATION) to an MP4.
// Usage: node video/render.cjs video/promo1 out.mp4 [fps] [data-slug]
//        e.g. node video/render.cjs video/tips out.mp4 30 01-gips-vs-sement
//        node video/render.cjs video/promo1 --preview   (only 5 still frames)
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path'), http = require('http');

const dir = path.resolve(process.argv[2]);
const outArg = process.argv[3];
const fps = Number(process.argv[4] || 30);
const preview = outArg === '--preview';
const slug = process.argv[5] || process.env.SLUG || '';
const frames = path.join(dir, '.frames');

const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.css': 'text/css', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => {
  const f = path.join(dir, decodeURIComponent(q.url.split('?')[0]) === '/' ? 'index.html' : decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(dir) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
  r.setHeader('Content-Type', types[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r);
}).listen(0);

(async () => {
  const url = `http://localhost:${server.address().port}/` + (slug ? `?d=${encodeURIComponent(slug)}` : '');
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await page.goto(url); await page.waitForLoadState('networkidle');
  await page.waitForFunction(() => window.DURATION > 0);
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))));
  const dur = await page.evaluate(() => window.DURATION);
  fs.rmSync(frames, { recursive: true, force: true }); fs.mkdirSync(frames);
  const times = preview ? await page.evaluate(() => window.PREVIEW || [1.5, 5.5, 10.5, 15, 19]) : Array.from({ length: Math.round(dur * fps) }, (_, i) => i / fps);
  for (let i = 0; i < times.length; i++) {
    await page.evaluate((t) => window.render(t), times[i]);
    await page.screenshot({ path: path.join(frames, `f${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 });
  }
  await b.close(); server.close();
  if (preview) return console.log('preview frames in', frames);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(frames, 'f%05d.jpg'),
    '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-shortest',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-movflags', '+faststart',
    '-c:a', 'aac', '-b:a', '128k', path.resolve(outArg)]);
  fs.rmSync(frames, { recursive: true, force: true });
  console.log('saved', path.resolve(outArg));
})();
