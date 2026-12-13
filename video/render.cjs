// Renders a video page (with window.render(t) and window.DURATION) to an MP4.
// Usage: node video/render.cjs video/promo1 out.mp4 [fps] [--audio song.mp3 [--audio-start 6]]
//        node video/render.cjs video/promo1 --preview [--at 1,5.5,9]   (still frames only)
// Without --audio a silent track is added (music is added later in Instagram/YouTube).
// --query "fmt=short" opens index.html?fmt=short; --no-fade keeps a finished mix untouched.
// The page may set window.SIZE = [w, h] (default 1080x1920).
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path'), http = require('http');

const dir = path.resolve(process.argv[2]);
const outArg = process.argv[3];
const fps = Number(/^\d+$/.test(process.argv[4] || '') ? process.argv[4] : 30);
const opt = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined; };
const audio = opt('--audio'), audioStart = Number(opt('--audio-start') || 0);
const preview = outArg === '--preview';
const query = opt('--query') ? '?' + opt('--query') : '', noFade = process.argv.includes('--no-fade');
const frames = path.join(dir, '.frames');

const types = { '.html': 'text/html', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.js': 'text/javascript', '.json': 'application/json', '.wav': 'audio/wav' };
const server = http.createServer((q, r) => {
  const f = path.join(dir, decodeURIComponent(q.url.split('?')[0]) === '/' ? 'index.html' : decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(dir) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
  r.setHeader('Content-Type', types[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r);
}).listen(0);

(async () => {
  const url = `http://localhost:${server.address().port}/`;
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await page.goto(url + query); await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  const size = await page.evaluate(() => window.SIZE);
  if (size) await page.setViewportSize({ width: size[0], height: size[1] });
  if (await page.evaluate(() => typeof window.ready === 'function')) await page.evaluate(() => window.ready());
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))));
  const dur = await page.evaluate(() => window.DURATION);
  fs.rmSync(frames, { recursive: true, force: true }); fs.mkdirSync(frames);
  const at = opt('--at');
  const times = at ? at.split(',').map(Number) : preview ? Array.from({ length: 8 }, (_, i) => (dur * (i + .6)) / 8.2) : Array.from({ length: Math.round(dur * fps) }, (_, i) => i / fps);
  for (let i = 0; i < times.length; i++) {
    await page.evaluate((t) => window.render(t), times[i]);
    await page.screenshot({ path: path.join(frames, `f${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 });
  }
  await b.close(); server.close();
  if (preview) return console.log('preview frames in', frames);
  const sound = audio
    ? ['-ss', String(audioStart), '-i', path.resolve(audio), '-t', String(dur),
       ...(noFade ? [] : ['-af', `afade=t=in:d=1,afade=t=out:st=${Math.max(0, dur - 3)}:d=3`])]
    : ['-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo'];
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(frames, 'f%05d.jpg'),
    ...sound, '-shortest',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-movflags', '+faststart',
    '-c:a', 'aac', '-b:a', '128k', path.resolve(outArg)]);
  fs.rmSync(frames, { recursive: true, force: true });
  console.log('saved', path.resolve(outArg));
})();
