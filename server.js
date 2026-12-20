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
  { n: '5 - الكابوس', h: 'متاهة ضخمة وضباب كثيف... بالتوفيق 😈', m: maze(22, 13, 2026), fog: 4 },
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
    code: r.code, lvl: L.n, lv: G.i, hint: G.win ? (G.end ? '🏆 أنهيتم كل المراحل! اضغطوا R للعب من جديد' : '🎉 أحسنتم! المرحلة التالية بعد لحظات...') : L.h,
    w: G.w, h: G.h, t: G.t.map(x => x.join('')), b: G.boxes, o: opens(r), k: G.keys, fog: L.fog || 0,
    el: Date.now() - G.t0, win: G.win,
    p: Object.entries(r.P).map(([id, p]) => ({ id, n: p.n, x: p.x, y: p.y, c: p.c })),
  });
}
function push(r) { const d = 'data: ' + snap(r) + '\n\n'; for (const s of r.C.values()) s.write(d); }
function leave(id) {
  const r = U[id]; if (!r) return;
  delete r.P[id]; delete U[id]; r.C.delete(id); push(r);
  if (!Object.keys(r.P).length) setTimeout(() => { if (!Object.keys(r.P).length) delete R[r.code]; }, 60000); // تنظيف الغرف الفارغة
}
setInterval(() => { for (const r of Object.values(R)) for (const s of r.C.values()) s.write(': ping\n\n'); }, 20000);

const json = (s, code, o) => { s.writeHead(code, { 'Content-Type': 'application/json' }); s.end(JSON.stringify(o)); };
http.createServer((q, s) => {
  const u = new URL(q.url, 'http://x'), id = u.searchParams.get('id'), nm = (u.searchParams.get('n') || 'لاعب').slice(0, 10);
  if (u.pathname === '/') { s.writeHead(200, { 'Content-Type': 'text/html;charset=utf-8' }); return s.end(fs.readFileSync(__dirname + '/index.html')); }
  if (u.pathname === '/health') return s.end('ok');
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
