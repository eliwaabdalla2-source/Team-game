// مغامرة الفريق - سيرفر بدون أي مكتبات خارجية. التشغيل: node server.js
const http = require('http'), os = require('os'), fs = require('fs');
const PORT = process.env.PORT || 3000;

function maze(cw, ch, seed) {
  let s = seed;
  const r = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const W = 2 * cw + 1, H = 2 * ch + 1, g = [];
  for (let y = 0; y < H; y++) g.push(Array(W).fill('#'));
  const st = [[1, 1]]; g[1][1] = '.';
  while (st.length) {
    const [x, y] = st[st.length - 1];
    const n = [[2, 0], [-2, 0], [0, 2], [0, -2]].filter(([a, b]) => x + a > 0 && y + b > 0 && x + a < W - 1 && y + b < H - 1 && g[y + b][x + a] === '#');
    if (!n.length) { st.pop(); continue; }
    const [a, b] = n[Math.floor(r() * n.length)];
    g[y + b / 2][x + a / 2] = '.'; g[y + b][x + a] = '.'; st.push([x + a, y + b]);
  }
  g[1][1] = 'S'; g[H - 2][W - 2] = 'E';
  return g.map(r => r.join(''));
}


function rnd(seed) { let s = seed; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// مولّد مراحل مضمونة الحل: متاهة + nd أبواب (مفتاح لكل باب) + ng بوابات (لوحة جانبية ولوحة بعد البوابة = غرفة هواء للاعبين)
function gen(cw, ch, seed, nd, ng) {
  const m = maze(cw, ch, seed).map(x => x.split('')), r = rnd(seed + 99), H = m.length, W = m[0].length, K = (x, y) => y * W + x, D = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const par = { [K(1, 1)]: null }, q = [[1, 1]];
  while (q.length) { const [x, y] = q.shift(); for (const [a, b] of D) { const X = x + a, Y = y + b; if (m[Y][X] !== '#' && !(K(X, Y) in par)) { par[K(X, Y)] = [x, y]; q.push([X, Y]); } } }
  const path = []; for (let c = [W - 2, H - 2]; c; c = par[K(c[0], c[1])]) path.push(c); path.reverse();
  const n = nd + ng, L = path.length, span = (L - 9) / n, types = [...'D'.repeat(nd), ...'G'.repeat(ng)].sort(() => r() - .5);
  const idx = types.map((t, k) => 4 + Math.floor((k + .1 + .5 * r()) * span));
  for (let k = 1; k < n; k++) if (idx[k] < idx[k - 1] + 3) idx[k] = idx[k - 1] + 3;
  const onPath = new Set(path.map(([x, y]) => K(x, y)));
  const reach = i => { const bl = K(path[i][0], path[i][1]), dist = { [K(1, 1)]: 0 }, qq = [[1, 1]], out = [];
    while (qq.length) { const [x, y] = qq.shift(); out.push([x, y, dist[K(x, y)]]); for (const [a, b] of D) { const X = x + a, Y = y + b, k = K(X, Y); if (m[Y][X] === '#' || k === bl || k in dist) continue; dist[k] = dist[K(x, y)] + 1; qq.push([X, Y]); } }
    return out; };
  let g = 0;
  types.forEach((t0, k) => {
    let t = t0, i = idx[k]; const lim = k + 1 < n ? idx[k + 1] - 3 : L - 4;
    const find = (i2, gate) => reach(i2).filter(([a, b]) => m[b][a] === '.' && (!gate || !onPath.has(K(a, b)))).sort((p, q2) => q2[2] - p[2]);
    let cand = find(i, t === 'G');
    while (!cand.length && i < lim) cand = find(++i, t === 'G'); // ابحث عن مكان فيه فرع جانبي للوحة
    if (!cand.length && t === 'G') { t = 'D'; i = idx[k]; cand = find(i, false); }
    const [x, y] = path[i], c = cand[Math.floor(r() * Math.min(4, cand.length))];
    if (t === 'D') { m[y][x] = 'D'; m[c[1]][c[0]] = 'k'; }
    else { g++; m[y][x] = String.fromCharCode(96 + g); m[c[1]][c[0]] = String(g); const [bx, by] = path[i + 1]; m[by][bx] = String(g); }
  });
  return m.map(x => x.join(''));
}
const GL = (n, cw, ch, seed, nd, ng, fog) => ({
  n, m: gen(cw, ch, seed, nd, ng), fog,
  h: [nd ? '🔑 المفاتيح مخبّأة في الأطراف، والأبواب 🔒 تستهلك مفتاحًا' : '', ng ? '🚪 البوابات الملونة: واحد يقف على اللوحة ليمرّ الآخر ثم يبدّلان (لاعبان على الأقل)' : '', fog ? '🌫️ الرؤية محدودة' : ''].filter(Boolean).join(' · '),
});

// # جدار | S بداية | E مخرج | k مفتاح | D باب | B صندوق | 1-4 لوحات ضغط | a-d بوابات (a تفتح بلوحة 1 ...)
// لإضافة مراحل جديدة: أضيفوا عنصراً هنا فقط.
const LV = [
  { n: '1 - المفتاح والباب', h: 'خذوا المفتاح 🔑 لفتح الباب 🔒 ثم اجتمعوا كلكم عند العلم 🏁', m: [
    '##############',
    '#S...#.......#',
    '#S.#.#.#####.#',
    '#..#.k.#...#.#',
    '#..#####.#.#.#',
    '#........#...#',
    '######D#######',
    '#E...........#',
    '##############'] },
  { n: '2 - الصندوق واللوحة', h: 'ادفعوا الصندوق 📦 فوق اللوحة الملونة لفتح البوابة', m: [
    '##############',
    '#S...#.......#',
    '#S.B.#.......#',
    '#....a.......#',
    '#1...#.......#',
    '#....#......E#',
    '##############'] },
  { n: '3 - غرفة الهواء (لاعبان أو أكثر)', h: 'واحد يقف على اللوحة ليمرّ الآخر، ثم يبدّلان الأدوار! كلكم لازم توصلون للعلم', m: [
    '###################',
    '#S....#.....#.....#',
    '#S....#.....#.....#',
    '#.....a..1..b..E..#',
    '#1....#.....#.....#',
    '#.....#....2#2....#',
    '###################'] },
  { n: '4 - المتاهة المظلمة', h: 'الرؤية محدودة! وزّعوا أنفسكم واستكشفوا المتاهة', m: maze(14, 9, 7), fog: 5 },
  GL('5 - الأبواب الأولى', 11, 7, 11, 2, 0, 0),
  GL('6 - البوابة المزدوجة', 11, 7, 12, 0, 1, 0),
  GL('7 - مفاتيح في الظلام', 14, 9, 21, 3, 0, 6),
  GL('8 - بوابتان', 14, 9, 31, 1, 2, 0),
  GL('9 - الغموض', 16, 10, 42, 2, 2, 6),
  GL('10 - برج الأبواب', 18, 11, 51, 3, 1, 5),
  GL('11 - سباق التبديل', 20, 12, 61, 4, 2, 5),
  GL('12 - ثلاث بوابات', 22, 13, 71, 2, 3, 4),
  GL('13 - الكهف العميق', 24, 14, 81, 5, 2, 4),
  GL('14 - الاختبار الأخير', 26, 15, 91, 4, 4, 4),
  GL('15 - الكابوس 😈', 28, 16, 2026, 6, 4, 3),
];

const COL = ['#e74c3c', '#3498db', '#2ecc71', '#f1c40f', '#e67e22', '#9b59b6', '#1abc9c', '#fd79a8'];
const AL = 'ABCDEFGHJKMNPQRSTUVWXYZ';
const R = {}, U = {}; let N = 0; // R: الغرف بالكود | U: اللاعب -> غرفته

function mk() {
  let c; do { c = Array.from({ length: 4 }, () => AL[Math.random() * AL.length | 0]).join(''); } while (R[c]);
  const r = { code: c, P: {}, C: new Map(), G: null, n: 0 }; R[c] = r; load(r, 0); return r;
}
function add(r, name) {
  const id = String(++N), st = r.G.starts[0];
  r.P[id] = { n: name, c: COL[r.n++ % COL.length], last: 0, x: st[0], y: st[1] }; U[id] = r; return id;
}
function load(r, i) {
  const t = LV[i].m.map(x => x.split('')), boxes = [], starts = [];
  t.forEach((row, y) => row.forEach((c, x) => {
    if (c === 'B') { boxes.push({ x, y }); row[x] = '.'; }
    if (c === 'S') { starts.push([x, y]); row[x] = '.'; }
  }));
  r.G = { i, t, boxes, starts, w: t[0].length, h: t.length, keys: 0, win: 0, end: 0, t0: Date.now() };
  let k = 0;
  for (const p of Object.values(r.P)) { const s = starts[k++ % starts.length]; p.x = s[0]; p.y = s[1]; }
}
function opens(r) {
  const o = {};
  r.G.t.forEach((row, y) => row.forEach((c, x) => {
    if (c >= '1' && c <= '4' && (Object.values(r.P).some(p => p.x === x && p.y === y) || r.G.boxes.some(b => b.x === x && b.y === y)))
      o[String.fromCharCode(96 + +c)] = 1;
  }));
  return o;
}
function move(r, p, dx, dy) {
  const G = r.G; if (G.win) return;
  const now = Date.now(); if (now - p.last < 100) return; p.last = now;
  const nx = p.x + dx, ny = p.y + dy, o = opens(r), c = G.t[ny] && G.t[ny][nx];
  if (!c || c === '#') return;
  if (c >= 'a' && c <= 'd' && !o[c]) return;
  if (c === 'D') { if (G.keys > 0) { G.keys--; G.t[ny][nx] = '.'; } else return; }
  const b = G.boxes.find(b => b.x === nx && b.y === ny);
  if (b) {
    const bx = nx + dx, by = ny + dy, tt = G.t[by] && G.t[by][bx];
    if (!(tt && (tt === '.' || (tt >= '1' && tt <= '4'))) || G.boxes.some(q => q.x === bx && q.y === by)) return;
    b.x = bx; b.y = by;
  }
  p.x = nx; p.y = ny;
  if (G.t[ny][nx] === 'k') { G.keys++; G.t[ny][nx] = '.'; }
  const all = Object.values(r.P);
  if (all.length && all.every(q => G.t[q.y][q.x] === 'E')) {
    G.win = 1;
    if (G.i + 1 < LV.length) setTimeout(() => { if (R[r.code] && r.G === G) { load(r, G.i + 1); push(r); } }, 3500); else G.end = 1;
  }
}
function snap(r) {
  const G = r.G, L = LV[G.i];
  return JSON.stringify({
    code: r.code, lvl: L.n, lv: G.i, nl: LV.length, hint: G.win ? (G.end ? '🏆 أنهيتم كل المراحل! اضغطوا R للعب من جديد' : '🎉 أحسنتم! المرحلة التالية بعد لحظات...') : L.h,
    w: G.w, h: G.h, t: G.t.map(x => x.join('')), b: G.boxes, o: opens(r), k: G.keys, fog: L.fog || 0,
    el: Date.now() - G.t0, win: G.win,
    p: Object.entries(r.P).map(([id, p]) => ({ id, n: p.n, x: p.x, y: p.y, c: p.c, e: Date.now() - (p.et || 0) < 3000 ? p.e : -1 })),
  });
}
function push(r) { const d = 'data: ' + snap(r) + '\n\n'; for (const s of r.C.values()) s.write(d); }
function leave(id) {
  const r = U[id]; if (!r) return;
  delete r.P[id]; delete U[id]; r.C.delete(id); push(r);
  if (!Object.keys(r.P).length) setTimeout(() => { if (!Object.keys(r.P).length) delete R[r.code]; }, 60000); // تنظيف الغرف الفارغة
}
setInterval(() => { for (const r of Object.values(R)) for (const s of r.C.values()) s.write(': ping\n\n'); }, 20000);


// ---- PWA وصفحات ثابتة ----
const ICON = { '192': Buffer.from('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', 'base64'), '512': Buffer.from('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', 'base64') };
const MANIFEST = JSON.stringify({ name: 'مغامرة الفريق', short_name: 'مغامرة', start_url: '/', display: 'standalone', background_color: '#12141c', theme_color: '#12141c', lang: 'ar', dir: 'rtl',
  icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }] });
const PRIVACY = '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>سياسة الخصوصية</title><style>body{font-family:system-ui;max-width:640px;margin:auto;padding:20px;line-height:1.8;background:#12141c;color:#eee}</style></head><body><h1>سياسة الخصوصية - مغامرة الفريق</h1><p>لا نطلب منك تسجيل حساب ولا بريدًا إلكترونيًا ولا أي بيانات شخصية.</p><p>الاسم الذي تكتبه يُستخدم فقط ليراه اللاعبون في غرفتك أثناء اللعب، ويُحذف من الذاكرة عند خروجك أو إغلاق الغرفة. لا نخزّنه في قاعدة بيانات.</p><p>قد نستخدم لاحقًا خدمات إعلانات من أطراف ثالثة، وقد تستخدم هذه الخدمات ملفات تعريف الارتباط وفق سياساتها الخاصة. سنحدّث هذه الصفحة عند حدوث ذلك.</p><p>للتواصل: يمكنك مراسلة مطوّر اللعبة عبر وسيلة التواصل المنشورة مع اللعبة.</p></body></html>';

const json = (s, code, o) => { s.writeHead(code, { 'Content-Type': 'application/json' }); s.end(JSON.stringify(o)); };
http.createServer((q, s) => {
  const u = new URL(q.url, 'http://x'), id = u.searchParams.get('id'), nm = (u.searchParams.get('n') || 'لاعب').slice(0, 10);
  if (u.pathname === '/') { s.writeHead(200, { 'Content-Type': 'text/html;charset=utf-8' }); return s.end(fs.readFileSync(__dirname + '/index.html')); }
  if (u.pathname === '/health') return s.end('ok');
  if (u.pathname === '/manifest.json') { s.writeHead(200, { 'Content-Type': 'application/manifest+json' }); return s.end(MANIFEST); }
  if (u.pathname === '/icon-192.png' || u.pathname === '/icon-512.png') { s.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public,max-age=86400' }); return s.end(ICON[u.pathname.slice(6, 9)]); }
  if (u.pathname === '/sw.js') { s.writeHead(200, { 'Content-Type': 'text/javascript' }); return s.end("self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('fetch',()=>{});"); }
  if (u.pathname === '/privacy') { s.writeHead(200, { 'Content-Type': 'text/html;charset=utf-8' }); return s.end(PRIVACY); }
  if (u.pathname === '/create' || u.pathname === '/join') {
    let r;
    if (u.pathname === '/create') { if (Object.keys(R).length >= 200) return json(s, 503, {}); r = mk(); }
    else r = R[(u.searchParams.get('code') || '').toUpperCase()];
    if (!r) return json(s, 404, {});
    if (Object.keys(r.P).length >= 8) return json(s, 409, {});
    const pid = add(r, nm); json(s, 200, { id: pid, code: r.code }); return push(r);
  }
  const r = U[id];
  if (u.pathname === '/ev') {
    if (!r) { s.writeHead(404); return s.end(); }
    s.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    r.C.set(id, s); s.write('data: ' + snap(r) + '\n\n'); push(r);
    q.on('close', () => leave(id)); return;
  }
  if (u.pathname === '/act') {
    if (r) {
      const d = u.searchParams.get('d');
      if (d === 'R') load(r, r.G.end ? 0 : r.G.i);
      else if (d === 'E') { const e = parseInt(u.searchParams.get('e')), p = r.P[id]; if (p && e >= 0 && e < 5) { p.e = e; p.et = Date.now(); setTimeout(() => R[r.code] && push(r), 3100); } }
      else if (d === 'L') { const l = parseInt(u.searchParams.get('l')); if (l >= 0 && l < LV.length) load(r, l); }
      else { const v = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] }[d]; if (v) move(r, r.P[id], v[0], v[1]); }
      push(r);
    }
    s.writeHead(204); return s.end();
  }
  s.writeHead(404); s.end();
}).listen(PORT, '0.0.0.0', () => {
  console.log('\n🎮 اللعبة تعمل على المنفذ ' + PORT);
  try { for (const a of Object.values(os.networkInterfaces()).flat()) if (a.family === 'IPv4' && !a.internal) console.log('   http://' + a.address + ':' + PORT); } catch (e) { console.log('   (افتحوا عنوان الجهاز مع المنفذ ' + PORT + ')'); }
  console.log('   http://localhost:' + PORT + '\n');
});
