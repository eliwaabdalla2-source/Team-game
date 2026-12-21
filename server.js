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
// ساحة الفرعون (S = أماكن بداية اللاعبين)
const ARENA = [
  '###########################',
  '#.........................#',
  '#.........................#',
  '#.....##.........##.......#',
  '#.....##.........##.......#',
  '#.........................#',
  '#S........................#',
  '#S........................#',
  '#S........................#',
  '#.........................#',
  '#.....##.........##.......#',
  '#.....##.........##.......#',
  '#.........................#',
  '#.........................#',
  '###########################'];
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
  GL('16 - سرداب البوابات', 18, 12, 101, 2, 3, 4),
  GL('17 - الممر الملعون', 22, 13, 111, 5, 3, 3),
  GL('18 - مقبرة الملوك', 26, 15, 121, 3, 4, 3),
  GL('19 - المتاهة الأخيرة', 30, 16, 131, 6, 4, 3),
  GL('20 - بوابة الفرعون', 32, 18, 141, 8, 4, 2),
  { n: '21 - الفرعون الملعون 👑', boss: 1, m: ARENA, h: 'اختاروا أسلحتكم 🔫 وتعاونوا! الفرعون يتحصّن بالدرع 🛡️: دمّروا الأبراج 🗿 لكسره، وانتبهوا من المومياوات 🧟' },
  { n: '22 - وضع البقاء 🧟', surv: 1, m: ARENA, h: 'موجات مومياوات لا تنتهي! كل موجة أقوى. تُشفى صحتكم بين الموجات. كم موجة تصمدون؟ 💚 المسعف يُنعش من سقط' },
  { n: '23 - سباق المتاهات 🏁', race: 1, m: ARENA, h: '🏁 سباق! متاهة جديدة كل جولة، وأول من يصل إلى 🏁 يكسب نقطة. الفائز بالمباراة أول من يجمع 5 نقاط' },
  { n: '24 - قتال اللاعبين 🔫', pvp: 1, m: ARENA, h: '🔫 كل لاعب ضد الجميع! اختر سلاحك، واحتمِ بالأعمدة. أول من يصل إلى 10 قتلات يفوز 🏆' },
  { n: '25 - فريق ضد فريق ⚔️', team: 1, m: ARENA, h: '⚔️ الأحمر 🔴 ضد الأزرق 🔵! النيران الصديقة معطّلة، والمسعف 💚 يعالج زملاءه وينعش من سقط. أول فريق يصل إلى 15 قتلة يفوز 🏆' },
  { n: '26 - بقاء الفريقين 🧟⚔️', surv: 1, tsv: 1, m: ARENA, h: '🧟 الأحمر 🔴 والأزرق 🔵 يواجهان المومياوات في ساحة واحدة. من يسقط يبقى ساقطًا حتى تنتهي الموجة (والمسعف 💚 ينعش زملاءه). كل مومياء تقتلونها نقطة لفريقكم. الفريق الذي يسقط كله أولًا يخسر!' },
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
  const k0 = r.n++; r.P[id] = { id, n: name, c: COL[k0 % COL.length], c0: COL[k0 % COL.length], last: 0, x: st[0], y: st[1], hp: 100, rt: 0, w: k0 % 4, fx: 1, fy: 0 }; if (r.G.boss && !r.G.win) { r.G.boss.max += 1500; r.G.boss.hp += 1500; } if (r.G.team || r.G.tsv) teamJoin(r, r.P[id]); U[id] = r; return id;
}
function load(r, i) {
  if (LV[i].race) { if (r.keepRS) r.rn = (r.rn || 0) + 1; else { r.rsc = {}; r.rn = 1; } r.keepRS = 0; }
  const t = (LV[i].race ? maze(13, 9, (Math.random() * 1e9) | 0) : LV[i].m).map(x => x.split('')), boxes = [], starts = [];
  t.forEach((row, y) => row.forEach((c, x) => {
    if (c === 'B') { boxes.push({ x, y }); row[x] = '.'; }
    if (c === 'S') { starts.push([x, y]); row[x] = '.'; }
  }));
  r.G = { i, t, boxes, starts, w: t[0].length, h: t.length, keys: 0, win: 0, end: 0, t0: Date.now() };
  if (LV[i].boss || LV[i].surv) { const mx = 3000 + 1500 * (Math.max(1, Object.keys(r.P).length) - 1); r.G.boss = { x: 22, y: 7, hp: mx, max: mx, st: 0, sh: 0, tm: 0, tc: 0, to: 0, tr: 0, ts: 0 }; if (LV[i].surv) Object.assign(r.G.boss, { off: 1, x: -10, y: -10, hp: 1, max: 1, st: 2, sh: 1, wave: 0, cl: 0 }); r.G.bl = []; r.G.mn = []; r.G.tt = []; }
  let k = 0;
  for (const p of Object.values(r.P)) { const s = starts[k++ % starts.length]; p.x = s[0]; p.y = s[1]; p.hp = 100; p.rt = 0; }
  if (LV[i].race) r.G.race = 1;
  if (LV[i].team) {
    r.G.pvp = 1; r.G.team = 1; r.G.bl = []; r.G.ts = [0, 0];
    Object.values(r.P).forEach((p, j) => { p.tm = j % 2; p.c = TC[p.tm]; const sp = TS[p.tm][Math.floor(j / 2) % 5]; p.x = sp[0]; p.y = sp[1]; p.kills = 0; p.inv = Date.now() + 2000; });
  } else Object.values(r.P).forEach(p => { if (p.c0) p.c = p.c0; });
  if (LV[i].tsv) {
    r.G.tsv = 1; r.G.ts = [0, 0];
    Object.values(r.P).forEach((p, j) => { p.tm = j % 2; p.c = TC[p.tm]; const sp = TS[p.tm][Math.floor(j / 2) % 5]; p.x = sp[0]; p.y = sp[1]; });
  }
  if (LV[i].pvp) { r.G.pvp = 1; r.G.bl = []; Object.values(r.P).forEach((p, j) => { const s = SP[j % SP.length]; p.x = s[0]; p.y = s[1]; p.kills = 0; p.inv = Date.now() + 2000; }); }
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
  const G = r.G; if (G.win || p.hp <= 0) return;
  p.fx = dx; p.fy = dy;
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
  if (G.race) {
    if (G.t[ny][nx] === 'E') {
      G.win = 1; G.rw = p.n; r.rsc[p.id] = (r.rsc[p.id] || 0) + 1;
      if (r.rsc[p.id] >= 5) G.end = 1; else setTimeout(() => { if (R[r.code] && r.G === G) { r.keepRS = 1; load(r, G.i); push(r); } }, 4000);
    }
    return;
  }
  const all = Object.values(r.P);
  if (all.length && all.every(q => G.t[q.y][q.x] === 'E')) {
    G.win = 1;
    if (G.i + 1 < LV.length) setTimeout(() => { if (R[r.code] && r.G === G) { load(r, G.i + 1); push(r); } }, 3500); else G.end = 1;
  }
}
function snap(r) {
  const G = r.G, L = LV[G.i];
  return JSON.stringify({
    code: r.code, lvl: L.n, lv: G.i, nl: LV.length, hint: G.lose ? '💀 سقط الفريق! ' + (G.boss && G.boss.off ? 'وصلتم للموجة ' + G.boss.wave + ' 🏆 ' : '') + 'تُعاد المعركة...' : G.msg ? G.msg + ' · جولة جديدة بعد لحظات...' : G.win && (G.race || G.pvp) ? ('🏆 فاز ' + G.rw + (G.end ? ' بالمباراة! اضغطوا R لمباراة جديدة' : ' بالجولة! جولة جديدة بعد لحظات...')) : G.win ? (G.boss ? '👑 هزمتم الفرعون! أنتم أبطال اللعبة! اضغطوا R للعب من جديد' : G.end ? '🏆 أنهيتم كل المراحل! اضغطوا R للعب من جديد' : '🎉 أحسنتم! المرحلة التالية بعد لحظات...') : L.h,
    w: G.w, h: G.h, t: G.t.map(x => x.join('')), b: G.boxes, o: opens(r), k: G.keys, fog: L.fog || 0,
    el: Date.now() - G.t0, win: G.win,
    ...(G.boss ? { bs: 1, ts: G.ts || 0, bo: { x: G.boss.x, y: G.boss.y, hp: G.boss.hp, max: G.boss.max, sh: G.boss.sh, en: G.boss.st >= 3 ? 1 : 0, off: G.boss.off ? 1 : 0, wave: G.boss.wave || 0 },
      bl: G.bl.map(b => [+b.x.toFixed(1), +b.y.toFixed(1), b.o ? (b.aoe ? 2 : b.heal ? 3 : b.fl ? 4 : 0) : 1]), mn: G.mn.map(m => [m.x, m.y]), tt: G.tt.map(t => [t.x, t.y, t.hp]) } : {}),
    ...(G.race ? { rc: r.rn } : {}),
    ...(G.pvp ? { bs: 1, pv: 1, ts: G.ts || 0, kf: G.kf || '', bo: { x: -10, y: -10, hp: 1, max: 1, sh: 0, en: 0, off: 1, wave: 0 }, bl: G.bl.map(b => [+b.x.toFixed(1), +b.y.toFixed(1), b.aoe ? 2 : b.fl ? 4 : 0]), mn: [], tt: [] } : {}),
    p: Object.entries(r.P).map(([id, p]) => ({ id, n: p.n, x: p.x, y: p.y, c: p.c, e: Date.now() - (p.et || 0) < 3000 ? p.e : -1, hp: p.hp, w: p.w, f: [p.fx || 0, p.fy || 0], tm: p.tm, sc: G.race ? ((r.rsc && r.rsc[id]) || 0) : (p.kills || 0) })),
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
const MANIFEST = JSON.stringify({ id: '/', name: 'مغامرة الفريق', short_name: 'مغامرة', description: 'لعبة ألغاز ومتاهات وقتال تعاونية مع الأصدقاء', start_url: '/?src=app', scope: '/', display: 'standalone', orientation: 'any',
  background_color: '#12141c', theme_color: '#12141c', lang: 'ar', dir: 'rtl', categories: ['games', 'entertainment'], prefer_related_applications: false,
  icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' }, { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] });
const PRIVACY = () => '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>سياسة الخصوصية - مغامرة الفريق</title><style>body{font-family:system-ui;max-width:680px;margin:auto;padding:20px;line-height:1.9;background:#12141c;color:#eee}a{color:#8ab4f8}</style></head><body><h1>سياسة الخصوصية - مغامرة الفريق</h1><p>آخر تحديث: ديسمبر 2026</p><h3>ما الذي نجمعه؟</h3><p>لا تحتاج اللعبة إلى حساب، ولا نطلب بريدك الإلكتروني ولا رقم هاتفك ولا موقعك.</p><p>الاسم المستعار الذي تكتبه يُرسل إلى خادم اللعبة ليراه اللاعبون في غرفتك، ويُحفظ في ذاكرة الخادم المؤقتة فقط أثناء اللعب، ويُحذف عند خروجك أو عند إغلاق الغرفة. لا نخزّنه في قاعدة بيانات ولا نشاركه مع أحد.</p><p>يحفظ متصفحك على جهازك اسمك الأخير وإعداد كتم الصوت لتسهيل اللعب في المرة القادمة، ويمكنك مسحهما من إعدادات المتصفح.</p><h3>الإعلانات والأطراف الثالثة</h3><p>لا تحتوي اللعبة حاليًا على إعلانات ولا على أدوات تتبع أو تحليلات. وإن أضفنا ذلك مستقبلًا فسنحدّث هذه الصفحة قبل تفعيله.</p><h3>الأطفال</h3><p>اللعبة غير موجّهة للأطفال دون 13 عامًا.</p><h3>التواصل</h3><p>' + (process.env.CONTACT_EMAIL ? 'للاستفسار: <a href="mailto:' + process.env.CONTACT_EMAIL + '">' + process.env.CONTACT_EMAIL + '</a>' : 'للاستفسار تواصل مع مطوّر اللعبة.') + '</p></body></html>';


// ================= معركة الفرعون =================
const WP = [
  { cd: 140, d: 7, v: 18, life: 1.3, pel: 1, sp: .05 },                 // AK-47
  { cd: 800, d: 8, v: 15, life: .5, pel: 6, sp: .22 },                  // شوتجن
  { cd: 1200, d: 60, v: 34, life: 1, pel: 1, sp: 0, pi: 1 },            // قنّاصة (تخترق)
  { cd: 1900, d: 40, v: 10, life: 2.2, pel: 1, sp: 0, aoe: 2.3 },       // RPG (انفجار)
  { cd: 70, d: 3.5, v: 11, life: .35, pel: 1, sp: .2, pi: 1, fl: 1 },   // قاذف لهب (قصير ويخترق)
  { cd: 400, d: 3, v: 16, life: 1.2, pel: 1, sp: 0, heal: 1 },          // مسعف (يعالج وينعش الزملاء)
];
const TP = [[12, 2], [12, 12], [13, 7], [5, 7], [20, 3], [20, 11]];
const near = (ps, x, y) => ps.reduce((a, p) => !a || Math.hypot(p.x - x, p.y - y) < Math.hypot(a.x - x, a.y - y) ? p : a, null);
function hurt(p, d) { if (p.hp <= 0) return; p.hp -= d; if (p.hp <= 0) { p.hp = 0; p.rt = Date.now() + 6000; } }
function bfree(G, x, y) { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const c = G.t[y + b] && G.t[y + b][x + a]; if (!c || c === '#') return false; } return true; }
function hitB(G, d) { const B = G.boss; if (B.sh || B.off) return; B.hp -= d; if (B.hp <= 0) { B.hp = 0; G.win = 1; G.end = 1; G.bl = []; } }
function boom(G, x, y, R, d, own) {
  const B = G.boss; if (Math.abs(x - B.x) <= 1.5 + R && Math.abs(y - B.y) <= 1.5 + R) hitB(G, d);
  for (const m of G.mn) if (Math.hypot(m.x - x, m.y - y) <= R) { m.hp -= d; m.lh = own; }
  for (const t of G.tt) if (Math.hypot(t.x - x, t.y - y) <= R) t.hp -= d;
}
function fire(r, p) {
  const G = r.G; if ((!G.boss && !G.pvp) || G.win || p.hp <= 0) return;
  const now = Date.now(), W = WP[p.w || 0]; if (now < (p.nf || 0)) return; p.nf = now + W.cd;
  const base = Math.atan2(p.fy || 0, p.fx === undefined ? 1 : p.fx);
  for (let i = 0; i < W.pel; i++) { const a = base + (Math.random() - .5) * 2 * W.sp; G.bl.push({ x: p.x, y: p.y, vx: Math.cos(a) * W.v, vy: Math.sin(a) * W.v, d: W.d, life: W.life, pi: W.pi, aoe: W.aoe, heal: W.heal, fl: W.fl, own: p, o: 1, hit: new Set() }); }
}
function orb(G, x, y, a, v) { G.bl.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, d: 12, life: 4, o: 0 }); }
function survTick(G, B, al, now) {
  if (G.mn.length) { B.cl = 0; return; }
  if (!B.cl) B.cl = now + 4000;
  if (now < B.cl) return;
  B.cl = 0; B.wave++;
  for (const p of Object.values(G.rp)) { p.hp = 100; if (p.rt) p.rt = 0; const s = G.starts[0]; if (p.dead0) { p.x = s[0]; p.y = s[1]; p.dead0 = 0; } }
  const n = Math.min((G.tsv ? 6 : 4) + B.wave * 2, G.tsv ? 30 : 24), hp = 40 + B.wave * 8;
  for (let i = 0; i < n; i++) for (let k = 0; k < 30; k++) {
    const x = G.tsv ? 9 + Math.floor(Math.random() * 9) : 12 + Math.floor(Math.random() * 13), y = 1 + Math.floor(Math.random() * 13), c = G.t[y] && G.t[y][x];
    if (c === '.' && !G.mn.some(m => m.x === x && m.y === y)) { G.mn.push({ x, y, hp, mv: 0, tc: 0 }); break; }
  }
}
function bossTick(r) {
  const G = r.G, B = G.boss; if (!B || G.win) return;
  const now = Date.now(), ps = Object.values(r.P); G.rp = r.P;
  for (const p of ps) if (p.hp <= 0 && now >= p.rt && !G.tsv) { p.hp = 100; const s = G.starts[0]; p.x = s[0]; p.y = s[1]; }
  const al = ps.filter(p => p.hp > 0);
  if (G.tsv) {
    const tot = [0, 1].map(t => ps.filter(p => p.tm === t).length), alive = [0, 1].map(t => ps.filter(p => p.tm === t && p.hp > 0).length);
    if (tot[0] && tot[1] && (!alive[0] || !alive[1])) {
      const out = [!alive[0], !alive[1]];
      G.win = 1;
      G.rw = out[0] && out[1] ? (G.ts[0] === G.ts[1] ? 'تعادل 🤝' : G.ts[0] > G.ts[1] ? 'الفريق الأحمر 🔴' : 'الفريق الأزرق 🔵') : (out[0] ? 'الفريق الأزرق 🔵' : 'الفريق الأحمر 🔴');
      G.msg = (G.rw === 'تعادل 🤝' ? '🤝 تعادل!' : '🏆 فاز ' + G.rw) + ' · وصلتم للموجة ' + B.wave + ' · المومياوات: 🔴 ' + G.ts[0] + ' : ' + G.ts[1] + ' 🔵';
      setTimeout(() => { if (R[r.code] && r.G === G) { load(r, G.i); push(r); } }, 7000);
      return;
    }
  }
  if (ps.length && !al.length && !G.lose) G.lose = now;
  if (G.lose && now - G.lose > 2500) { load(r, G.i); return; }
  if (B.off) survTick(G, B, al, now); else {
  const spawn = n => { G.tt = TP.slice(0, n).map(([x, y]) => ({ x, y, hp: 250 })); };
  if (B.st === 0 && B.hp <= B.max * .66) { B.st = 1; B.sh = 1; B.hp = Math.ceil(B.max * .66); spawn(3); }
  if (B.st === 2 && B.hp <= B.max * .33) { B.st = 3; B.sh = 1; B.hp = Math.ceil(B.max * .33); spawn(4); }
  if (B.sh && !G.tt.length) { B.sh = 0; B.st++; }
  const en = B.st >= 3;
  if (B.sh && now >= B.ts && G.mn.length < 5) {
    B.ts = now + 4500;
    for (const [a, b] of [[-3, 0], [0, -3], [0, 3], [-3, 3], [-3, -3]].sort(() => Math.random() - .5)) {
      const x = B.x + a, y = B.y + b, c = G.t[y] && G.t[y][x]; if (c && c !== '#') { G.mn.push({ x, y, hp: 40, mv: 0, tc: 0 }); break; }
    }
  }
  const tg = near(al, B.x, B.y);
  if (tg && now >= B.tm) {
    B.tm = now + (en ? 260 : 380);
    const dx = Math.sign(tg.x - B.x), dy = Math.sign(tg.y - B.y), ax = Math.abs(tg.x - B.x) >= Math.abs(tg.y - B.y);
    for (const [mx, my] of ax ? [[dx, 0], [0, dy]] : [[0, dy], [dx, 0]]) if ((mx || my) && bfree(G, B.x + mx, B.y + my)) { B.x += mx; B.y += my; break; }
  }
  if (now >= B.tc) { const hit = al.filter(p => Math.abs(p.x - B.x) <= 2 && Math.abs(p.y - B.y) <= 2); if (hit.length) { B.tc = now + 800; hit.forEach(p => hurt(p, 30)); } }
  if (tg && now >= B.to) { B.to = now + (en ? 1600 : 2200); const a = Math.atan2(tg.y - B.y, tg.x - B.x); [-.3, 0, .3].forEach(o => orb(G, B.x, B.y, a + o, 6.5)); }
  if (en && now >= B.tr) { B.tr = now + 3500; for (let i = 0; i < 12; i++) orb(G, B.x, B.y, i * Math.PI / 6, 5); }
  }
  for (const m of G.mn) {
    const t2 = near(al, m.x, m.y); if (!t2) continue;
    if (now >= m.mv) { m.mv = now + (B.wave ? Math.max(220, 450 - B.wave * 15) : 450); const dx = Math.sign(t2.x - m.x), dy = Math.sign(t2.y - m.y), ax = Math.abs(t2.x - m.x) >= Math.abs(t2.y - m.y);
      for (const [mx, my] of ax ? [[dx, 0], [0, dy]] : [[0, dy], [dx, 0]]) { const c = G.t[m.y + my] && G.t[m.y + my][m.x + mx]; if ((mx || my) && c && c !== '#') { m.x += mx; m.y += my; break; } } }
    if (now >= m.tc && Math.abs(t2.x - m.x) <= 1 && Math.abs(t2.y - m.y) <= 1) { m.tc = now + 700; hurt(t2, 10); }
  }
  const nb = [];
  for (const b of G.bl) {
    let dead = false;
    for (let s = 0; s < 3 && !dead; s++) {
      b.x += b.vx * .1 / 3; b.y += b.vy * .1 / 3;
      const c = G.t[Math.round(b.y)] && G.t[Math.round(b.y)][Math.round(b.x)];
      if (!c || c === '#') { dead = true; if (b.aoe) boom(G, b.x, b.y, b.aoe, b.d, b.own); break; }
      if (b.o) {
        let hit = false;
        if (b.heal) { for (const q of ps) if (q !== b.own && (!G.tsv || q.tm === b.own.tm) && Math.hypot(q.x - b.x, q.y - b.y) < .75) { if (q.hp <= 0) { q.hp = 50; q.rt = 0; } else q.hp = Math.min(100, q.hp + 25); dead = true; break; } if (dead) break; }
        if (Math.abs(b.x - B.x) <= 1.5 && Math.abs(b.y - B.y) <= 1.5 && !b.hit.has('B')) { b.hit.add('B'); hitB(G, b.d); hit = true; }
        for (const m of G.mn) if (!hit && Math.hypot(m.x - b.x, m.y - b.y) < .75 && !b.hit.has(m)) { b.hit.add(m); m.hp -= b.d; m.lh = b.own; hit = true; }
        for (const t of G.tt) if (!hit && Math.hypot(t.x - b.x, t.y - b.y) < .75 && !b.hit.has(t)) { b.hit.add(t); t.hp -= b.d; hit = true; }
        if (hit) { if (b.aoe) { boom(G, b.x, b.y, b.aoe, b.d, b.own); dead = true; } else if (!b.pi) dead = true; }
      } else for (const p of al) if (p.hp > 0 && Math.hypot(p.x - b.x, p.y - b.y) < .65) { hurt(p, b.d); dead = true; break; }
    }
    b.life -= .1;
    if (!dead && b.life <= 0) { dead = true; if (b.aoe && b.o) boom(G, b.x, b.y, b.aoe, b.d, b.own); }
    if (!dead) nb.push(b);
  }
  G.bl = nb; if (G.tsv) for (const m of G.mn) if (m.hp <= 0 && m.lh && m.lh.tm !== undefined) G.ts[m.lh.tm]++;
  G.mn = G.mn.filter(m => m.hp > 0); G.tt = G.tt.filter(t => t.hp > 0);
}

// ================= قتال اللاعبين =================
const TC = ['#e74c3c', '#3498db'];
const TS = [[[1, 3], [1, 7], [1, 11], [3, 5], [3, 9]], [[25, 3], [25, 7], [25, 11], [23, 5], [23, 9]]];
function teamJoin(r, p) {
  const ps = Object.values(r.P).filter(q => q !== p), n0 = ps.filter(q => q.tm === 0).length, n1 = ps.filter(q => q.tm === 1).length;
  p.tm = n0 <= n1 ? 0 : 1; p.c = TC[p.tm]; const sp = TS[p.tm][Math.floor(Math.random() * 5)]; p.x = sp[0]; p.y = sp[1]; p.inv = Date.now() + 2000;
}
const SP = [[1, 1], [25, 1], [1, 13], [25, 13], [13, 7], [1, 7], [25, 7], [13, 1], [13, 13]];
function pvpHit(r, p, d, owner) {
  const G = r.G, now = Date.now(); if (G.win || p.hp <= 0 || now < (p.inv || 0)) return;
  if (G.team && owner && owner !== p && owner.tm === p.tm) return;
  p.hp -= d;
  if (p.hp <= 0) {
    p.hp = 0; p.rt = now + 3000;
    if (owner && owner !== p) {
      owner.kills = (owner.kills || 0) + 1; G.kf = owner.n + ' 🔫 ' + p.n;
      if (G.team ? ++G.ts[owner.tm] >= 15 : owner.kills >= 10) { G.win = 1; G.rw = G.team ? (owner.tm ? 'الفريق الأزرق 🔵' : 'الفريق الأحمر 🔴') : owner.n; setTimeout(() => { if (R[r.code] && r.G === G) { load(r, G.i); push(r); } }, 5000); }
    } else G.kf = p.n + ' 💥';
  }
}
function pvpBoom(r, b) { for (const q of Object.values(r.P)) if (q !== b.own && q.hp > 0 && !(r.G.team && q.tm === b.own.tm) && Math.hypot(q.x - b.x, q.y - b.y) <= b.aoe) pvpHit(r, q, b.d, b.own); }
function pvpTick(r) {
  const G = r.G, now = Date.now(), ps = Object.values(r.P); if (G.win) return;
  for (const p of ps) if (p.hp <= 0 && now >= p.rt) {
    const alive = ps.filter(q => q.hp > 0 && q !== p);
    const s = (G.team ? TS[p.tm] : SP).reduce((a, c) => { const m = alive.length ? Math.min(...alive.map(q => Math.hypot(q.x - c[0], q.y - c[1]))) : Math.random(); return !a || m > a.m ? { c, m } : a; }, null).c;
    p.x = s[0]; p.y = s[1]; p.hp = 100; p.inv = now + 2000;
  }
  const nb = [];
  for (const b of G.bl) {
    let dead = false;
    for (let k = 0; k < 3 && !dead; k++) {
      b.x += b.vx * .1 / 3; b.y += b.vy * .1 / 3;
      const c = G.t[Math.round(b.y)] && G.t[Math.round(b.y)][Math.round(b.x)];
      if (!c || c === '#') { dead = true; if (b.aoe) pvpBoom(r, b); break; }
      if (b.heal && G.team) { for (const q of ps) if (q !== b.own && q.tm === b.own.tm && Math.hypot(q.x - b.x, q.y - b.y) < .75) { if (q.hp <= 0) { q.hp = 50; q.rt = 0; q.inv = now + 1500; } else q.hp = Math.min(100, q.hp + 25); dead = true; break; } if (dead) break; }
      for (const p of ps) {
        if (p === b.own || p.hp <= 0 || (G.team && p.tm === b.own.tm) || b.hit.has(p) || Math.hypot(p.x - b.x, p.y - b.y) >= .7) continue;
        b.hit.add(p);
        if (b.aoe) { pvpBoom(r, b); dead = true; } else { pvpHit(r, p, b.d, b.own); if (!b.pi) dead = true; }
        if (dead) break;
      }
    }
    b.life -= .1;
    if (!dead && b.life <= 0) { dead = true; if (b.aoe) pvpBoom(r, b); }
    if (!dead) nb.push(b);
  }
  G.bl = nb;
}
setInterval(() => { for (const r of Object.values(R)) if ((r.G.boss || r.G.pvp) && Object.keys(r.P).length) { (r.G.boss ? bossTick : pvpTick)(r); push(r); } }, 100);

const SW = "const OFF='<html dir=rtl lang=ar><meta charset=utf-8><meta name=viewport content=\"width=device-width,initial-scale=1\"><body style=\"background:#12141c;color:#fff;font-family:sans-serif;text-align:center;padding:40px\"><h2>🔌 لا يوجد اتصال</h2><p>اللعبة تحتاج الإنترنت. تأكد من اتصالك ثم أعد المحاولة.</p><button onclick=location.reload() style=\"font-size:20px;padding:10px 20px\">إعادة المحاولة</button></body></html>';self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));self.addEventListener('fetch',e=>{if(e.request.mode==='navigate')e.respondWith(fetch(e.request).catch(()=>new Response(OFF,{headers:{'Content-Type':'text/html;charset=utf-8'}})))});";

const json = (s, code, o) => { s.writeHead(code, { 'Content-Type': 'application/json' }); s.end(JSON.stringify(o)); };
http.createServer((q, s) => {
  const u = new URL(q.url, 'http://x'), id = u.searchParams.get('id'), nm = (u.searchParams.get('n') || 'لاعب').slice(0, 10);
  if (u.pathname === '/') { s.writeHead(200, { 'Content-Type': 'text/html;charset=utf-8' }); return s.end(fs.readFileSync(__dirname + '/index.html')); }
  if (u.pathname === '/health') return s.end('ok');
  if (u.pathname === '/stats') return json(s, 200, { p: Object.keys(U).length, r: Object.keys(R).length });
  if (u.pathname === '/levels') return json(s, 200, LV.map(l => l.n));
  if (u.pathname === '/manifest.json') { s.writeHead(200, { 'Content-Type': 'application/manifest+json' }); return s.end(MANIFEST); }
  if (u.pathname === '/icon-192.png' || u.pathname === '/icon-512.png') { s.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public,max-age=86400' }); return s.end(ICON[u.pathname.slice(6, 9)]); }
  if (u.pathname === '/sw.js') { s.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-cache' }); return s.end(SW); }
  if (u.pathname === '/.well-known/assetlinks.json') {
    const fp = (process.env.ANDROID_SHA256 || '').split(',').map(x => x.trim()).filter(Boolean), pk = process.env.ANDROID_PACKAGE || '';
    return json(s, 200, fp.length && pk ? [{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: pk, sha256_cert_fingerprints: fp } }] : []);
  }
  if (u.pathname === '/privacy') { s.writeHead(200, { 'Content-Type': 'text/html;charset=utf-8' }); return s.end(PRIVACY()); }
  if (u.pathname === '/create' || u.pathname === '/join') {
    let r;
    if (u.pathname === '/create') { if (Object.keys(R).length >= 200) return json(s, 503, {}); r = mk(); const lv = parseInt(u.searchParams.get('l')); if (lv > 0 && lv < LV.length) load(r, lv); }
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
      else if (d === 'F') { const p = r.P[id]; if (p) fire(r, p); }
      else if (d === 'W') { const p = r.P[id], w = parseInt(u.searchParams.get('w')); if (p && w >= 0 && w < WP.length) p.w = w; }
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
