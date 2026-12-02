'use strict';
// 쿤타스 마을: 방치형 마을 꾸미기 게임

const KEY = 'koontas-vill-v1';
const COLS = 6, ROWS = 9, START_ROWS = 4;
const OFFLINE_CAP = 8 * 3600;  // 꺼둔 동안 최대 8시간까지 벌어요
const MAX_LVL = 50;
const VCOLORS = ['#ffd1dc', '#ffe9a8', '#c8f0d8', '#cfe3ff', '#e8d7ff', '#ffd8b5', '#ffffff'];

// ---------- 저장 ----------
function newState() {
  return {
    v: 1, name: '쿤타스 마을', coins: 30, total: 0, level: 1, rows: START_ROWS,
    items: [{ uid: 1, id: 'house', c: 2, r: 1, lvl: 1 }], nextUid: 2,
    goal: 0, taps: 0, lastSeen: Date.now(),
    settings: { sound: true, vib: true },
  };
}
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.v === 1 && Array.isArray(s.items)) {
      const d = newState();
      return Object.assign(d, s, { settings: Object.assign(d.settings, s.settings || {}) });
    }
  } catch (e) {}
  return newState();
}
let S = load();
function save() {
  S.lastSeen = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
}

// ---------- 계산 ----------
const count = id => S.items.reduce((a, i) => a + (i.id === id ? 1 : 0), 0);
function buyCost(id) {
  const it = ITEM[id];
  return Math.ceil(it.cost * Math.pow(it.kind === 'b' ? 1.18 : 1.3, count(id)));
}
function baseIncome(i) {
  const it = ITEM[i.id];
  return it.kind === 'b' ? it.inc * i.lvl * Math.pow(2, Math.floor(i.lvl / 10)) : 0;
}
function upCost(i) { return Math.ceil(ITEM[i.id].cost * 0.6 * Math.pow(1.3, i.lvl - 1)); }
function sellValue(i) {
  const it = ITEM[i.id];
  return Math.floor(it.cost * 0.5);
}

const D = { ips: 0, charm: 0, res: 0, mult: 1 };
function recalc() {
  let base = 0, charm = 0, res = 0;
  for (const i of S.items) {
    const it = ITEM[i.id];
    base += baseIncome(i);
    if (it.charm) charm += it.charm;
    if (it.resident) res += it.resident;
  }
  D.charm = charm; D.res = res;
  D.mult = (1 + charm / 100) * (1 + res * 0.03);
  D.ips = base * D.mult;
  syncVillagers();
}
function needFor(lv) { // 레벨 lv가 되려면 필요한 누적 코인
  if (lv - 1 < LEVELS.length) return LEVELS[lv - 1];
  return LEVELS[LEVELS.length - 1] * Math.pow(8, lv - LEVELS.length);
}
function levelOf(total) { let lv = 1; while (total >= needFor(lv + 1)) lv++; return lv; }

const goalApi = {
  get taps() { return S.taps; },
  count, rows: () => S.rows,
  maxLevel: () => S.items.reduce((m, i) => Math.max(m, ITEM[i.id].kind === 'b' ? i.lvl : 0), 0),
  charm: () => D.charm, residents: () => D.res,
};

// ---------- 숫자 표시 ----------
function fmt(n) {
  if (!isFinite(n)) return '∞';
  if (n < 10 && n % 1 !== 0) return (Math.floor(n * 10) / 10).toString();
  if (n < 10000) return Math.floor(n).toLocaleString('ko-KR');
  const units = [[1e16, '경'], [1e12, '조'], [1e8, '억'], [1e4, '만']];
  for (const [u, name] of units) {
    if (n >= u) {
      const v = n / u;
      const str = v >= 1000 ? Math.floor(v).toLocaleString('ko-KR') : v >= 100 ? Math.floor(v).toString() : (Math.floor(v * 10) / 10).toString();
      return str + name;
    }
  }
  return Math.floor(n).toString();
}

// ---------- 소리 · 진동 ----------
let AC = null;
function ac() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
  if (AC.state === 'suspended') AC.resume();
  return AC;
}
function tone(f, dur, type, vol, delay) {
  if (!S.settings.sound) return;
  const a = ac(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type || 'sine'; o.frequency.value = f;
  const t0 = a.currentTime + (delay || 0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol || 0.06, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(a.destination);
  o.start(t0); o.stop(t0 + dur + 0.03);
}
const SFX = {
  tap() { tone(900 + Math.random() * 200, 0.09, 'triangle', 0.05); },
  coin() { tone(1046, 0.08, 'square', 0.025); tone(1568, 0.14, 'square', 0.025, 0.06); },
  build() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, 'triangle', 0.06, i * 0.07)); },
  up() { [659, 880, 1175].forEach((f, i) => tone(f, 0.12, 'triangle', 0.06, i * 0.06)); },
  level() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.22, 'triangle', 0.06, i * 0.09)); },
  no() { tone(240, 0.16, 'sine', 0.07); },
  pop() { tone(600, 0.06, 'sine', 0.05); tone(1200, 0.1, 'triangle', 0.04, 0.04); },
};
function buzz(ms) { if (S.settings.vib && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) {} }

// ---------- 화면 요소 ----------
const $ = sel => document.querySelector(sel);
const canvas = $('#map'), ctx = canvas.getContext('2d');
const stage = $('#stage');
let W = 0, H = 0, T = 40, OX = 0, OY = 0, DPR = 1;

function layout() {
  const r = stage.getBoundingClientRect();
  W = r.width; H = r.height;
  DPR = Math.min(3, window.devicePixelRatio || 1);
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  const goalH = 54;
  T = Math.floor(Math.min((W - 20) / COLS, (H - 24 - goalH) / (ROWS + 0.6)));
  OX = Math.round((W - COLS * T) / 2);
  OY = Math.round(T * 0.6 + 8);
}

// ---------- 주민 ----------
let villagers = [];
function randPoint() {
  return {
    x: OX + (0.15 + Math.random() * (COLS - 0.3)) * T,
    y: OY + (0.3 + Math.random() * (S.rows - 0.4)) * T,
  };
}
function syncVillagers() {
  const want = Math.min(16, D.res);
  while (villagers.length < want) {
    const p = randPoint();
    villagers.push({ x: p.x, y: p.y, tx: p.x, ty: p.y, wait: Math.random() * 3, moving: false, dir: 1,
      col: VCOLORS[villagers.length % VCOLORS.length], ph: Math.random() * 6, blink: 0, nb: 2 + Math.random() * 3 });
  }
  villagers.length = want;
}
function updateVillagers(dt) {
  for (const v of villagers) {
    v.nb -= dt; if (v.nb < 0) { v.blink = 0.15; v.nb = 2 + Math.random() * 4; }
    if (v.blink > 0) v.blink -= dt;
    if (v.wait > 0) { v.wait -= dt; v.moving = false; if (v.wait <= 0) { const p = randPoint(); v.tx = p.x; v.ty = p.y; } continue; }
    const dx = v.tx - v.x, dy = v.ty - v.y, d = Math.hypot(dx, dy), sp = T * 0.6 * dt;
    if (d <= sp) { v.x = v.tx; v.y = v.ty; v.wait = 1 + Math.random() * 4; v.moving = false; }
    else { v.x += dx / d * sp; v.y += dy / d * sp; v.moving = true; if (Math.abs(dx) > 1) v.dir = dx > 0 ? 1 : -1; }
  }
}

// ---------- 효과 ----------
const floats = [], parts = [];
function floatText(x, y, text, coin) { floats.push({ x, y, text, coin, life: 1 }); }
function sparkle(x, y, n, cols) {
  cols = cols || ['#ffd34d', '#ff9fb2', '#9fd3ff', '#a8e6a0', '#ffffff'];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = (0.6 + Math.random()) * T * 1.6;
    parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - T, life: 0.7 + Math.random() * 0.4, col: cols[i % cols.length], r: T * (0.04 + Math.random() * 0.04) });
  }
}

// 선물 풍선
let balloon = null, balloonTimer = 25 + Math.random() * 20;
function updateBalloon(dt) {
  if (!balloon) {
    balloonTimer -= dt;
    if (balloonTimer <= 0) {
      const fromLeft = Math.random() < 0.5;
      balloon = { x: fromLeft ? -T : W + T, y: OY + T * (0.5 + Math.random() * Math.max(1, S.rows - 1.5)), vx: (fromLeft ? 1 : -1) * T * 0.55, t: 0 };
    }
    return;
  }
  balloon.t += dt; balloon.x += balloon.vx * dt;
  if (balloon.x < -T * 2 || balloon.x > W + T * 2) { balloon = null; balloonTimer = 45 + Math.random() * 45; }
}
function balloonPos() { return { x: balloon.x, y: balloon.y + Math.sin(balloon.t * 2) * T * 0.12 }; }

// ---------- 코인 ----------
function earn(n) {
  if (!(n > 0)) return;
  S.coins += n; S.total += n;
  const lv = levelOf(S.total);
  if (lv > S.level) levelUp(S.level, lv);
}
function spend(n) { if (S.coins + 1e-9 < n) return false; S.coins -= n; return true; }

function levelUp(from, to) {
  S.level = to;
  const news = Object.values(ITEM).filter(it => it.lv > from && it.lv <= to);
  SFX.level(); buzz([30, 40, 30]);
  sparkle(W / 2, H * 0.35, 40);
  showModal({
    title: `🎉 마을 Lv.${to}`,
    html: news.length
      ? `<p>마을이 더 커졌어요! 새로 지을 수 있어요</p><div class="newlist">${news.map(it => `<div><canvas data-icon="${it.id}"></canvas><span>${it.name}</span></div>`).join('')}</div>`
      : '<p>마을이 더 커졌어요!</p>',
    buttons: [{ label: '좋아요', cls: 'primary' }],
  });
  save();
}

// ---------- 그리기 ----------
function tileOf(x, y) { return { c: Math.floor((x - OX) / T), r: Math.floor((y - OY) / T) }; }
function ground(i) { return { x: OX + (i.c + 0.5) * T, y: OY + (i.r + 0.86) * T }; }
function itemAt(c, r) { return S.items.find(i => i.c === c && i.r === r); }

function drawMap(t) {
  const c = ctx;
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  c.clearRect(0, 0, W, H);

  // 물결
  c.save(); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2; c.lineCap = 'round';
  for (let k = 0; k < 7; k++) {
    const wy = (k * 97 + 40) % H, wx = ((k * 151 + t * 12) % (W + 80)) - 40;
    c.beginPath(); c.arc(wx, wy, 10, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
    c.beginPath(); c.arc(wx + 18, wy, 10, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
  }
  c.restore();

  // 섬
  const iw = COLS * T, ih = S.rows * T, pad = T * 0.12;
  setInk(c, T);
  rr(c, OX - pad, OY - pad + T * 0.22, iw + pad * 2, ih + pad * 2, T * 0.4); fs(c, '#d9a877');
  rr(c, OX - pad, OY - pad, iw + pad * 2, ih + pad * 2, T * 0.4); fs(c, '#a6db84');
  c.save();
  for (let r = 0; r < S.rows; r++) for (let col = 0; col < COLS; col++) {
    c.fillStyle = (r + col) % 2 ? '#b2e391' : '#a2d880';
    rr(c, OX + col * T + 2, OY + r * T + 2, T - 4, T - 4, T * 0.22); c.fill();
  }
  c.restore();

  // 놓을 곳 표시
  if (mode.type === 'place' || mode.type === 'move') {
    const a = 0.35 + Math.sin(t * 5) * 0.15;
    c.save();
    for (let r = 0; r < S.rows; r++) for (let col = 0; col < COLS; col++) {
      if (itemAt(col, r)) continue;
      c.fillStyle = `rgba(255,255,255,${a})`;
      rr(c, OX + col * T + 5, OY + r * T + 5, T - 10, T - 10, T * 0.2); c.fill();
    }
    if (mode.type === 'move') {
      const it = S.items.find(i => i.uid === mode.uid);
      if (it) {
        c.strokeStyle = '#ff8fb1'; c.lineWidth = 3; c.setLineDash([6, 5]);
        rr(c, OX + it.c * T + 3, OY + it.r * T + 3, T - 6, T - 6, T * 0.2); c.stroke();
      }
    }
    c.restore();
  }

  // 구름 (잠긴 땅)
  for (let r = S.rows; r < ROWS; r++) {
    const y = OY + (r + 0.5) * T;
    c.save();
    c.globalAlpha = r === S.rows ? 0.95 : 0.7;
    for (let k = 0; k < 3; k++) {
      const cx = OX + (k + 0.5) * iw / 3 + (r % 2 ? T * 0.5 : -T * 0.3) + Math.sin(t * 0.5 + r * 1.3 + k) * T * 0.12;
      const cy = y + Math.sin(k * 2.1 + r) * T * 0.1;
      const puffs = [[0, -0.12, 0.4], [-0.42, 0.06, 0.28], [0.42, 0.06, 0.3], [-0.18, 0.12, 0.3], [0.2, 0.14, 0.28]];
      c.fillStyle = '#e3f1f7';
      for (const [dx, dy, rad] of puffs) { circ(c, cx + dx * T, cy + dy * T + T * 0.06, rad * T); c.fill(); }
      c.fillStyle = '#ffffff';
      for (const [dx, dy, rad] of puffs) { circ(c, cx + dx * T, cy + dy * T, rad * T); c.fill(); }
    }
    c.restore();
  }
  if (S.rows < ROWS) {
    const y = OY + (S.rows + 0.5) * T, cost = EXPAND_COST[S.rows - START_ROWS];
    const pw = Math.min(iw * 0.8, T * 4.2), ph = T * 0.62;
    c.save();
    c.shadowColor = 'rgba(0,0,0,.12)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    rr(c, W / 2 - pw / 2, y - ph / 2, pw, ph, ph / 2);
    c.fillStyle = S.coins >= cost ? '#fff3c4' : '#ffffff'; c.fill();
    c.restore();
    c.save();
    c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `800 ${Math.round(T * 0.28)}px ${FONT}`;
    const label = '땅 넓히기  ', cs = fmt(cost);
    const lw = c.measureText(label).width, cw = c.measureText(cs).width, cr = T * 0.11;
    const total = lw + cr * 2 + 4 + cw, sx = W / 2 - total / 2;
    c.textAlign = 'left';
    c.fillText(label, sx, y + 1);
    drawCoin(c, sx + lw + cr, y, cr);
    c.fillText(cs, sx + lw + cr * 2 + 4, y + 1);
    c.restore();
  }

  // 물체 (앞뒤 순서대로)
  const list = [];
  for (const i of S.items) { const g = ground(i); list.push({ y: g.y, f: () => drawItem(c, i, g, t) }); }
  for (const v of villagers) list.push({ y: v.y, f: () => drawVillager(c, v, T, t) });
  list.sort((a, b) => a.y - b.y);
  setInk(c, T);
  for (const d of list) d.f();

  // 선물 풍선
  if (balloon) {
    const p = balloonPos(), r = T * 0.26;
    setInk(c, T);
    c.beginPath(); c.moveTo(p.x, p.y + r); c.quadraticCurveTo(p.x - T * 0.08, p.y + r * 1.8, p.x, p.y + r * 2.4); c.stroke();
    rr(c, p.x - T * 0.13, p.y + r * 2.4, T * 0.26, T * 0.22, T * 0.05); fs(c, '#9fd3ff');
    c.save(); c.fillStyle = '#ff8fb1';
    c.fillRect(p.x - T * 0.025, p.y + r * 2.4, T * 0.05, T * 0.22); c.restore();
    c.beginPath(); c.ellipse(p.x, p.y, r, r * 1.15, 0, 0, Math.PI * 2); fs(c, '#ff9fb2');
    c.save(); c.fillStyle = 'rgba(255,255,255,.7)'; ell(c, p.x - r * 0.35, p.y - r * 0.4, r * 0.18, r * 0.28); c.fill(); c.restore();
  }

  // 반짝이 · 떠오르는 글자
  c.save();
  for (const p of parts) {
    c.globalAlpha = Math.max(0, Math.min(1, p.life * 1.5));
    c.fillStyle = p.col; circ(c, p.x, p.y, p.r); c.fill();
  }
  c.restore();
  c.save();
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `800 ${Math.round(T * 0.26)}px ${FONT}`;
  c.lineJoin = 'round';
  for (const f of floats) {
    c.globalAlpha = Math.max(0, Math.min(1, f.life * 2));
    if (f.text) {
      c.lineWidth = 4; c.strokeStyle = '#ffffff'; c.strokeText(f.text, f.x, f.y);
      c.fillStyle = '#b8741a'; c.fillText(f.text, f.x, f.y);
    } else drawCoin(c, f.x, f.y, T * 0.1);
  }
  c.restore();
}

function drawItem(c, i, g, t) {
  c.save();
  if (i._b > 0) {
    const k = Math.sin(i._b * Math.PI * 3) * i._b * 0.12;
    c.translate(g.x, g.y); c.scale(1 + k, 1 - k); c.translate(-g.x, -g.y);
  }
  if (mode.type === 'move' && mode.uid === i.uid) c.globalAlpha = 0.5;
  DRAW[i.id](c, g.x, g.y, T, t);
  c.restore();
  if (ITEM[i.id].kind === 'b' && i.lvl > 1) {
    const bx = g.x + T * 0.36, by = g.y - T * 0.12, r = T * 0.14;
    circ(c, bx, by, r); fs(c, '#ffffff');
    c.save(); c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `800 ${Math.round(r * (i.lvl >= 10 ? 1.05 : 1.3))}px ${FONT}`;
    c.fillText(i.lvl, bx, by + 1); c.restore();
  }
}

// ---------- 모드 · 터치 ----------
let mode = { type: 'normal' };
const banner = $('#banner');
function setMode(m) {
  mode = m;
  if (m.type === 'place') {
    const it = ITEM[m.id];
    banner.innerHTML = `<span><b>${it.name}</b> 놓을 빈 땅을 눌러요 · <i class="coin"></i>${fmt(buyCost(m.id))}</span><button>완료</button>`;
    banner.hidden = false;
  } else if (m.type === 'move') {
    banner.innerHTML = `<span><b>${ITEM[S.items.find(i => i.uid === m.uid).id].name}</b> 옮길 빈 땅을 눌러요</span><button>취소</button>`;
    banner.hidden = false;
  } else banner.hidden = true;
  $('#goal').classList.toggle('hide', m.type !== 'normal');
}
banner.addEventListener('click', e => { if (e.target.tagName === 'BUTTON') { SFX.tap(); setMode({ type: 'normal' }); } });

let down = null;
canvas.addEventListener('pointerdown', e => { down = { x: e.offsetX, y: e.offsetY }; ac(); });
canvas.addEventListener('pointerup', e => {
  if (!down) return;
  const dx = e.offsetX - down.x, dy = e.offsetY - down.y; down = null;
  if (dx * dx + dy * dy > 300) return;
  onTap(e.offsetX, e.offsetY);
});
canvas.addEventListener('pointercancel', () => { down = null; });

function hitItem(x, y) {
  const sorted = S.items.slice().sort((a, b) => b.r - a.r);
  for (const i of sorted) {
    const g = ground(i), hh = ITEM[i.id].hh;
    if (x > g.x - T * 0.45 && x < g.x + T * 0.45 && y < g.y + T * 0.12 && y > g.y - T * hh) return i;
  }
  return null;
}

function onTap(x, y) {
  if (balloon) {
    const p = balloonPos();
    if (Math.hypot(x - p.x, y - p.y - T * 0.2) < T * 0.6) {
      const gift = Math.max(50, Math.round(D.ips * 45));
      earn(gift); SFX.level(); buzz(30);
      sparkle(p.x, p.y, 24); floatText(p.x, p.y - T * 0.3, '+' + fmt(gift));
      toast(`🎁 선물 풍선! 코인 ${fmt(gift)}개`);
      balloon = null; balloonTimer = 50 + Math.random() * 50;
      return;
    }
  }
  const { c: col, r } = tileOf(x, y);
  const inGrid = col >= 0 && col < COLS && r >= 0 && r < ROWS;

  if (mode.type === 'normal') {
    const hit = hitItem(x, y);
    if (hit) { hit._b = 1; SFX.pop(); openInfo(hit.uid); return; }
  }
  if (!inGrid) return;
  if (r >= S.rows) { if (r === S.rows) askExpand(); return; }

  const occ = itemAt(col, r);
  if (mode.type === 'place') {
    if (occ) { SFX.no(); toast('빈 땅을 골라 주세요'); return; }
    const id = mode.id, cost = buyCost(id);
    if (!spend(cost)) { SFX.no(); toast('코인이 부족해요'); setMode({ type: 'normal' }); return; }
    const it = { uid: S.nextUid++, id, c: col, r, lvl: 1, _b: 1 };
    S.items.push(it); recalc();
    const g = ground(it); sparkle(g.x, g.y - T * 0.3, 18); SFX.build(); buzz(20);
    save();
    if (S.coins >= buyCost(id)) setMode(mode); else { setMode({ type: 'normal' }); toast(`${ITEM[id].name} 완성!`); }
    return;
  }
  if (mode.type === 'move') {
    const it = S.items.find(i => i.uid === mode.uid);
    if (occ) { if (occ === it) setMode({ type: 'normal' }); else { SFX.no(); toast('빈 땅을 골라 주세요'); } return; }
    it.c = col; it.r = r; it._b = 1;
    const g = ground(it); sparkle(g.x, g.y - T * 0.3, 10); SFX.pop(); save();
    setMode({ type: 'normal' });
    return;
  }
  if (!occ) {
    const v = Math.max(1, Math.round(D.ips * 0.15));
    earn(v); S.taps++;
    const px = OX + (col + 0.5) * T, py = OY + (r + 0.5) * T;
    floatText(px, py, '+' + fmt(v)); sparkle(px, py, 5, ['#ffd34d', '#ffffff']);
    SFX.tap(); buzz(8);
  }
}

function askExpand() {
  if (S.rows >= ROWS) return;
  const cost = EXPAND_COST[S.rows - START_ROWS];
  showModal({
    title: '☁️ 땅 넓히기',
    html: `<p>구름을 걷어내고 땅을 한 줄(${COLS}칸) 넓힐까요?</p><p class="price"><i class="coin"></i>${fmt(cost)}</p>`,
    buttons: [
      { label: '나중에' },
      { label: '넓히기', cls: 'primary', disabled: S.coins < cost, fn: () => {
        if (!spend(cost)) { SFX.no(); toast('코인이 부족해요'); return; }
        S.rows++; SFX.build(); buzz(30);
        sparkle(W / 2, OY + (S.rows - 0.5) * T, 30); save();
      } },
    ],
  });
}

// ---------- 시트 (아래에서 올라오는 창) ----------
const sheet = $('#sheet'), sheetBody = $('#sheetBody'), backdrop = $('#backdrop');
let sheetRefresh = null;
function openSheet(html, onRefresh) {
  sheetBody.innerHTML = html;
  sheetBody.querySelectorAll('canvas[data-icon]').forEach(cv => drawIcon(cv, cv.dataset.icon, +(cv.dataset.size || 56)));
  sheetRefresh = onRefresh || null;
  if (sheetRefresh) sheetRefresh();
  sheet.classList.add('open'); backdrop.classList.add('show');
}
function closeSheet() { sheet.classList.remove('open'); backdrop.classList.remove('show'); sheetRefresh = null; }
backdrop.addEventListener('click', closeSheet);

function openShop(kind) {
  const list = (kind === 'b' ? BUILDINGS : DECOS);
  const html = `
    <div class="sheet-head">
      <div class="tabs">
        <button class="tab ${kind === 'b' ? 'on' : ''}" data-tab="b">🏡 건물</button>
        <button class="tab ${kind === 'd' ? 'on' : ''}" data-tab="d">🌷 장식</button>
      </div>
      <button class="x" data-close>✕</button>
    </div>
    <p class="hint">${kind === 'b' ? '건물은 코인을 벌어요. 눌러서 레벨을 올릴 수 있어요.' : '장식은 매력을 올려 모든 수입이 늘어나요.'}</p>
    <div class="list">${list.map(it => {
      const locked = it.lv > S.level;
      const stat = it.kind === 'b' ? `초당 +${fmt(it.inc * D.mult)}` : `매력 +${it.charm}`;
      return `<div class="card ${locked ? 'locked' : ''}">
        <canvas data-icon="${it.id}"></canvas>
        <div class="info"><b>${it.name}</b><small>${it.desc}</small><span class="stat">${locked ? `🔒 마을 Lv.${it.lv}에 열려요` : stat}${!locked && count(it.id) ? ` · ${count(it.id)}개 있음` : ''}</span></div>
        ${locked ? '' : `<button class="buy" data-buy="${it.id}"><i class="coin"></i><span></span></button>`}
      </div>`;
    }).join('')}</div>`;
  openSheet(html, () => {
    sheetBody.querySelectorAll('[data-buy]').forEach(b => {
      const cost = buyCost(b.dataset.buy);
      b.querySelector('span').textContent = fmt(cost);
      b.classList.toggle('poor', S.coins < cost);
    });
  });
}
sheetBody.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.close !== undefined) { SFX.tap(); closeSheet(); return; }
  if (t.dataset.tab) { SFX.tap(); openShop(t.dataset.tab); return; }
  if (t.dataset.buy) {
    const id = t.dataset.buy;
    if (S.coins < buyCost(id)) { SFX.no(); toast('코인이 부족해요'); return; }
    if (S.items.length >= S.rows * COLS) { SFX.no(); toast('빈 땅이 없어요. 땅을 넓혀 주세요'); return; }
    SFX.tap(); closeSheet(); setMode({ type: 'place', id });
    return;
  }
  if (t.dataset.act) itemAction(t.dataset.act, +t.dataset.uid);
});

function openInfo(uid) {
  const i = S.items.find(x => x.uid === uid); if (!i) return;
  const it = ITEM[i.id];
  const html = it.kind === 'b' ? `
    <div class="sheet-head"><div class="title">${it.name} <span class="lv">Lv.<span data-f="lvl"></span></span></div><button class="x" data-close>✕</button></div>
    <div class="detail">
      <canvas data-icon="${i.id}" data-size="96"></canvas>
      <div>
        <p class="big">초당 <i class="coin"></i><b data-f="inc"></b></p>
        <p class="muted" data-f="next"></p>
        <p class="muted">${it.desc}</p>
      </div>
    </div>
    <button class="wide primary" data-act="up" data-uid="${uid}">레벨 업 · <i class="coin"></i><span data-f="cost"></span></button>
    <div class="row2">
      <button class="wide" data-act="move" data-uid="${uid}">↔ 옮기기</button>
      <button class="wide" data-act="sell" data-uid="${uid}">팔기 · <i class="coin"></i>${fmt(sellValue(i))}</button>
    </div>` : `
    <div class="sheet-head"><div class="title">${it.name}</div><button class="x" data-close>✕</button></div>
    <div class="detail">
      <canvas data-icon="${i.id}" data-size="96"></canvas>
      <div><p class="big">매력 +${it.charm}</p><p class="muted">모든 수입 +${it.charm}%</p><p class="muted">${it.desc}</p></div>
    </div>
    <div class="row2">
      <button class="wide" data-act="move" data-uid="${uid}">↔ 옮기기</button>
      <button class="wide" data-act="sell" data-uid="${uid}">팔기 · <i class="coin"></i>${fmt(sellValue(i))}</button>
    </div>`;
  openSheet(html, () => {
    if (it.kind !== 'b') return;
    const q = f => sheetBody.querySelector(`[data-f="${f}"]`);
    if (!q('lvl')) return;
    q('lvl').textContent = i.lvl;
    q('inc').textContent = fmt(baseIncome(i) * D.mult);
    const btn = sheetBody.querySelector('[data-act="up"]');
    if (i.lvl >= MAX_LVL) { btn.textContent = '최고 레벨이에요!'; btn.disabled = true; q('next').textContent = ''; return; }
    const nextInc = it.inc * (i.lvl + 1) * Math.pow(2, Math.floor((i.lvl + 1) / 10));
    const cur = baseIncome(i);
    q('next').textContent = `다음 레벨: 초당 +${fmt((nextInc - cur) * D.mult)}` + ((i.lvl + 1) % 10 === 0 ? ' (보너스 ×2!)' : '');
    q('cost').textContent = fmt(upCost(i));
    btn.classList.toggle('poor', S.coins < upCost(i));
  });
}

function itemAction(act, uid) {
  const i = S.items.find(x => x.uid === uid); if (!i) return;
  if (act === 'up') {
    if (i.lvl >= MAX_LVL) return;
    if (!spend(upCost(i))) { SFX.no(); toast('코인이 부족해요'); return; }
    i.lvl++; i._b = 1; recalc();
    const g = ground(i); sparkle(g.x, g.y - T * 0.4, 12); SFX.up(); buzz(12);
    floatText(g.x, g.y - T * 0.9, `Lv.${i.lvl}`);
    save(); sheetRefresh && sheetRefresh();
  } else if (act === 'move') {
    SFX.tap(); closeSheet(); setMode({ type: 'move', uid });
  } else if (act === 'sell') {
    const it = ITEM[i.id];
    if (i.id === 'house' && count('house') <= 1) { SFX.no(); toast('마지막 오두막은 팔 수 없어요'); return; }
    showModal({
      title: `${it.name} 팔기`,
      html: `<p>코인 ${fmt(sellValue(i))}개를 돌려받아요.${it.kind === 'b' && i.lvl > 1 ? '<br>올린 레벨은 사라져요.' : ''}</p>`,
      buttons: [{ label: '취소' }, { label: '팔기', cls: 'danger', fn: () => {
        S.items = S.items.filter(x => x.uid !== uid);
        earnRefund(sellValue(i)); recalc(); SFX.coin(); save(); closeSheet();
      } }],
    });
  }
}
function earnRefund(n) { S.coins += n; } // 판 돈은 레벨 경험치에 넣지 않아요

// ---------- 모달 ----------
const modal = $('#modal'), modalQ = [];
function showModal(m) { modalQ.push(m); if (modalQ.length === 1) renderModal(); }
function renderModal() {
  const m = modalQ[0];
  if (!m) { modal.classList.remove('show'); return; }
  modal.innerHTML = `<div class="box"><h2>${m.title}</h2>${m.html || ''}<div class="btns">${m.buttons.map((b, k) =>
    `<button class="${b.cls || ''}" data-k="${k}" ${b.disabled ? 'disabled' : ''}>${b.label}</button>`).join('')}</div></div>`;
  modal.querySelectorAll('canvas[data-icon]').forEach(cv => drawIcon(cv, cv.dataset.icon, 56));
  modal.classList.add('show');
}
modal.addEventListener('click', e => {
  const b = e.target.closest('button[data-k]'); if (!b) return;
  const m = modalQ.shift();
  const btn = m.buttons[+b.dataset.k];
  if (!btn.fn) SFX.tap();
  if (btn.fn) btn.fn();
  renderModal();
});

// ---------- 토스트 ----------
let toastTimer = 0;
function toast(msg) {
  const el = $('#toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
}

// ---------- 목표 ----------
const goalEl = $('#goal');
let goalState = '';
function updateGoal() {
  const g = GOALS[S.goal];
  if (!g) { goalEl.hidden = true; return; }
  const done = g.done(goalApi);
  const key = S.goal + ':' + done;
  if (key === goalState) return;
  goalState = key;
  goalEl.hidden = false;
  goalEl.classList.toggle('done', done);
  goalEl.innerHTML = done
    ? `<span>🎁 목표 달성! 눌러서 보상 받기</span><b><i class="coin"></i>${fmt(g.reward)}</b>`
    : `<span>🎯 ${g.text}</span><b><i class="coin"></i>${fmt(g.reward)}</b>`;
}
goalEl.addEventListener('click', () => {
  const g = GOALS[S.goal];
  if (!g) return;
  if (!g.done(goalApi)) { SFX.tap(); toast(g.text); return; }
  earn(g.reward); S.goal++; SFX.coin(); buzz(20);
  const r = goalEl.getBoundingClientRect(), sr = stage.getBoundingClientRect();
  sparkle(r.left - sr.left + r.width / 2, r.top - sr.top, 20);
  save(); updateGoal();
});

// ---------- 상단 정보 ----------
function updateHud() {
  $('#coins').textContent = fmt(S.coins);
  $('#ips').textContent = `초당 +${fmt(D.ips)}`;
  $('#lvl').textContent = `Lv.${S.level}`;
  const a = needFor(S.level), b = needFor(S.level + 1);
  $('#xpbar').style.width = Math.max(0, Math.min(100, (S.total - a) / (b - a) * 100)) + '%';
  $('#charm').textContent = `매력 ${D.charm} (+${D.charm}%)`;
  $('#res').textContent = `주민 ${D.res}명 (+${D.res * 3}%)`;
  $('#vname').textContent = S.name;
  $('#btnBuild').classList.toggle('dot', canAffordSomething('b'));
  $('#btnDeco').classList.toggle('dot', canAffordSomething('d'));
}
function canAffordSomething(kind) {
  return (kind === 'b' ? BUILDINGS : DECOS).some(it => it.lv <= S.level && S.coins >= buyCost(it.id));
}

// ---------- 꺼둔 동안 번 코인 ----------
let pendingOffline = 0;
function offline(sec) {
  sec = Math.min(sec, OFFLINE_CAP);
  const gain = D.ips * sec;
  if (gain < 1) return;
  const first = pendingOffline === 0;
  pendingOffline += gain;
  if (!first) return;
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60);
  showModal({
    title: '🌙 다녀오셨어요?',
    html: `<p>${h ? h + '시간 ' : ''}${m}분 동안 주민들이 열심히 일했어요</p><p class="price"><i class="coin"></i>${fmt(gain)}</p>${sec >= OFFLINE_CAP ? '<p class="muted">최대 8시간까지만 모여요</p>' : ''}`,
    buttons: [{ label: '받기', cls: 'primary', fn: () => { earn(pendingOffline); pendingOffline = 0; SFX.coin(); save(); } }],
  });
}

// ---------- 설정 ----------
function openSettings() {
  const html = `
    <div class="sheet-head"><div class="title">⚙️ 설정</div><button class="x" data-close>✕</button></div>
    <label class="field">마을 이름<input id="nameInput" maxlength="12" value="${S.name.replace(/"/g, '&quot;')}"></label>
    <div class="toggles">
      <label><input type="checkbox" id="optSound" ${S.settings.sound ? 'checked' : ''}> 소리</label>
      <label><input type="checkbox" id="optVib" ${S.settings.vib ? 'checked' : ''}> 진동 <small>(안드로이드만)</small></label>
    </div>
    <div class="stats">
      <div>지금까지 모은 코인<b>${fmt(S.total)}</b></div>
      <div>건물 · 장식<b>${S.items.length}개</b></div>
    </div>
    <details class="howto"><summary>📱 홈 화면에 앱처럼 추가하기</summary>
      <p><b>아이폰</b>: Safari로 열고 아래 공유 버튼 → <b>홈 화면에 추가</b></p>
      <p><b>안드로이드</b>: Chrome 메뉴(⋮) → <b>홈 화면에 추가</b> 또는 <b>앱 설치</b></p>
      <p class="muted">게임 기록은 이 기기의 브라우저 안에 저장돼요. 기기를 바꾸거나 기록이 지워질 때를 대비해 가끔 백업해 두세요.</p>
    </details>
    <div class="row2">
      <button class="wide" id="btnExport">💾 백업 저장</button>
      <button class="wide" id="btnImport">📂 백업 불러오기</button>
    </div>
    <input type="file" id="fileImport" accept=".json,application/json" hidden>
    <button class="wide danger" id="btnReset">처음부터 다시 하기</button>`;
  openSheet(html);
  $('#nameInput').addEventListener('change', e => { S.name = e.target.value.trim() || '쿤타스 마을'; save(); updateHud(); });
  $('#optSound').addEventListener('change', e => { S.settings.sound = e.target.checked; save(); });
  $('#optVib').addEventListener('change', e => { S.settings.vib = e.target.checked; save(); });
  $('#btnExport').addEventListener('click', () => {
    save();
    const blob = new Blob([JSON.stringify(S)], { type: 'application/json' });
    const a = document.createElement('a');
    const d = new Date();
    a.href = URL.createObjectURL(blob);
    a.download = `koontas-vill-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('백업 파일을 저장했어요');
  });
  $('#btnImport').addEventListener('click', () => $('#fileImport').click());
  $('#fileImport').addEventListener('change', e => {
    const f = e.target.files[0]; if (!f) return;
    f.text().then(txt => {
      const s = JSON.parse(txt);
      if (!s || s.v !== 1 || !Array.isArray(s.items)) throw new Error('bad');
      showModal({ title: '백업 불러오기', html: '<p>지금 마을을 백업 파일의 마을로 바꿀까요?</p>', buttons: [{ label: '취소' }, { label: '불러오기', cls: 'primary', fn: () => {
        localStorage.setItem(KEY, JSON.stringify(Object.assign(s, { lastSeen: Date.now() })));
        location.reload();
      } }] });
    }).catch(() => toast('백업 파일을 읽을 수 없어요'));
  });
  $('#btnReset').addEventListener('click', () => {
    showModal({ title: '처음부터 다시?', html: '<p>마을이 모두 사라지고 처음으로 돌아가요. 되돌릴 수 없어요.</p>', buttons: [{ label: '취소' }, { label: '다시 하기', cls: 'danger', fn: () => {
      resetting = true; localStorage.removeItem(KEY); location.reload();
    } }] });
  });
}
let resetting = false;

$('#btnBuild').addEventListener('click', () => { ac(); SFX.tap(); setMode({ type: 'normal' }); openShop('b'); });
$('#btnDeco').addEventListener('click', () => { ac(); SFX.tap(); setMode({ type: 'normal' }); openShop('d'); });
$('#btnMenu').addEventListener('click', () => { ac(); SFX.tap(); openSettings(); });

// ---------- 메인 루프 ----------
let lastWall = S.lastSeen || Date.now(), lastFrame = 0, lastHud = 0, popTimer = 1.5, saveTimer = 5, prevT = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const wall = Date.now();
  const gap = (wall - lastWall) / 1000; lastWall = wall;
  if (gap > 30) offline(gap);
  else if (gap > 0) earn(D.ips * gap);

  const dt = Math.min(0.1, (now - prevT) / 1000); prevT = now;
  const t = now / 1000;
  updateVillagers(dt); updateBalloon(dt);
  for (const i of S.items) if (i._b > 0) i._b = Math.max(0, i._b - dt * 2);
  for (let k = floats.length - 1; k >= 0; k--) { const f = floats[k]; f.life -= dt * 0.9; f.y -= T * 0.9 * dt; if (f.life <= 0) floats.splice(k, 1); }
  for (let k = parts.length - 1; k >= 0; k--) { const p = parts[k]; p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += T * 5 * dt; if (p.life <= 0) parts.splice(k, 1); }

  popTimer -= dt;
  if (popTimer <= 0) {
    popTimer = 1.2 + Math.random();
    const bs = S.items.filter(i => ITEM[i.id].kind === 'b');
    if (bs.length) { const b = bs[Math.floor(Math.random() * bs.length)], g = ground(b); floatText(g.x + (Math.random() - 0.5) * T * 0.3, g.y - T * ITEM[b.id].hh, null, true); }
  }
  saveTimer -= dt; if (saveTimer <= 0) { saveTimer = 5; save(); }

  if (now - lastFrame >= 30) { lastFrame = now; drawMap(t); }
  if (now - lastHud >= 200) { lastHud = now; updateHud(); updateGoal(); if (sheetRefresh) sheetRefresh(); }
}

document.addEventListener('visibilitychange', () => { if (document.hidden && !resetting) save(); });
window.addEventListener('pagehide', () => { if (!resetting) save(); });
window.addEventListener('resize', () => { layout(); villagers = []; syncVillagers(); });

// 처음 시작
const FONT = '"Apple SD Gothic Neo","Noto Sans KR",system-ui,-apple-system,sans-serif';
layout();
recalc();
updateHud();
requestAnimationFrame(frame);

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
