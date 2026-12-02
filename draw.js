'use strict';
// 둥글둥글한 그림을 캔버스에 직접 그리는 함수들.
// 모든 그림은 (x, y) = 땅에 닿는 가운데 지점, s = 칸 크기 기준으로 그려요.

const INK = '#6b4f3a';

function rr(c, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
function fs(c, col) { c.fillStyle = col; c.fill(); c.stroke(); }
function circ(c, x, y, r) { c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2); }
function ell(c, x, y, rx, ry) { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2); }
function setInk(c, s) {
  c.strokeStyle = INK; c.lineWidth = Math.max(1, s * 0.035);
  c.lineJoin = 'round'; c.lineCap = 'round';
}
function shadow(c, x, y, w) {
  c.save(); c.fillStyle = 'rgba(60,100,40,.18)';
  ell(c, x, y, w / 2, w * 0.15); c.fill(); c.restore();
}

// 둥근 지붕
function dome(c, x, y, w, h, col, pointy) {
  c.beginPath();
  c.moveTo(x - w / 2, y);
  if (pointy) {
    c.bezierCurveTo(x - w / 2, y - h * 0.45, x - w * 0.06, y - h * 0.65, x, y - h);
    c.bezierCurveTo(x + w * 0.06, y - h * 0.65, x + w / 2, y - h * 0.45, x + w / 2, y);
  } else {
    c.bezierCurveTo(x - w / 2, y - h * 0.75, x - w * 0.22, y - h, x, y - h);
    c.bezierCurveTo(x + w * 0.22, y - h, x + w / 2, y - h * 0.75, x + w / 2, y);
  }
  c.quadraticCurveTo(x, y + h * 0.16, x - w / 2, y);
  c.closePath();
  fs(c, col);
  // 반짝이
  c.save();
  c.strokeStyle = 'rgba(255,255,255,.55)';
  c.beginPath();
  c.moveTo(x - w * 0.3, y - h * 0.35);
  c.quadraticCurveTo(x - w * 0.24, y - h * 0.72, x - w * 0.06, y - h * 0.82);
  c.stroke();
  c.restore();
}

function door(c, x, y, w, h, col) {
  c.beginPath();
  c.moveTo(x - w / 2, y);
  c.lineTo(x - w / 2, y - h + w / 2);
  c.arc(x, y - h + w / 2, w / 2, Math.PI, 0);
  c.lineTo(x + w / 2, y);
  c.closePath();
  fs(c, col);
  c.fillStyle = INK; circ(c, x + w * 0.22, y - h * 0.42, w * 0.07); c.fill();
}

function win(c, x, y, r) {
  circ(c, x, y, r); fs(c, '#c8edff');
  c.beginPath(); c.moveTo(x - r, y); c.lineTo(x + r, y); c.moveTo(x, y - r); c.lineTo(x, y + r); c.stroke();
  c.save(); c.fillStyle = 'rgba(255,255,255,.8)'; circ(c, x - r * 0.4, y - r * 0.4, r * 0.22); c.fill(); c.restore();
}

// 줄무늬 차양
function awning(c, x, y, w, h, c1, c2) {
  const n = 5, sw = w / n, r = sw / 2;
  c.beginPath();
  c.moveTo(x - w / 2, y);
  c.lineTo(x + w / 2, y);
  c.lineTo(x + w / 2, y + h);
  for (let i = n - 1; i >= 0; i--) c.arc(x - w / 2 + (i + 0.5) * sw, y + h, r, 0, Math.PI);
  c.closePath();
  c.save(); c.clip();
  for (let i = 0; i < n; i++) {
    c.fillStyle = i % 2 ? c2 : c1;
    c.fillRect(x - w / 2 + i * sw, y - 1, sw + 0.5, h + r + 2);
  }
  c.restore();
  c.stroke();
}

function flower(c, x, y, r, col) {
  c.save();
  c.lineWidth = Math.max(0.6, c.lineWidth * 0.6);
  c.fillStyle = col;
  for (let k = 0; k < 5; k++) {
    const a = k / 5 * Math.PI * 2 - Math.PI / 2;
    circ(c, x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.48);
    c.fill(); c.stroke();
  }
  circ(c, x, y, r * 0.38); fs(c, '#ffd66b');
  c.restore();
}

function puff(c, x, y, s, t, n, spread) {
  c.save();
  for (let i = 0; i < n; i++) {
    const p = (t * 0.45 + i / n) % 1;
    c.globalAlpha = 0.75 * (1 - p);
    c.fillStyle = '#ffffff';
    circ(c, x + Math.sin(p * 5 + i) * s * spread, y - p * s * 0.35, s * (0.04 + p * 0.06));
    c.fill();
  }
  c.restore();
}

function building(c, x, y, s, o, t) {
  const w = s * o.w, h = s * o.h, bx = x - w / 2, by = y - h;
  shadow(c, x, y, w * 1.3);
  if (o.chim) { rr(c, x + w * 0.2, by - s * 0.3, s * 0.12, s * 0.24, s * 0.03); fs(c, '#d29373'); }
  rr(c, bx, by, w, h, s * 0.09); fs(c, o.wall);
  const wide = o.w >= 0.7;
  const dx = wide ? x : x + w * 0.14;
  if (wide) { win(c, x - w * 0.3, by + h * 0.45, s * 0.07); win(c, x + w * 0.3, by + h * 0.45, s * 0.07); }
  else win(c, x - w * 0.24, by + h * 0.45, s * 0.068);
  door(c, dx, y, s * 0.19, s * 0.27, o.door || '#d79a6b');
  dome(c, x, by + s * 0.03, w * 1.22, s * o.rh, o.roof);
  const g = { w, h, bx, by, dx };
  if (o.extra) o.extra(c, x, y, s, g, t);
  return g;
}

function sign(c, x, y, s, fill) { circ(c, x, y, s * 0.09); fs(c, fill || '#fff8ea'); }

const DRAW = {
  house(c, x, y, s, t) {
    const g = building(c, x, y, s, { w: 0.62, h: 0.42, rh: 0.36, wall: '#fff3df', roof: '#ff9b8e', chim: true }, t);
    puff(c, x + g.w * 0.26, g.by - s * 0.32, s, t, 3, 0.04);
  },
  bakery(c, x, y, s, t) {
    building(c, x, y, s, {
      w: 0.66, h: 0.44, rh: 0.36, wall: '#ffe6c9', roof: '#c98757', door: '#b7774d',
      extra(c, x, y, s, g) {
        awning(c, g.dx, y - s * 0.37, s * 0.3, s * 0.07, '#ff9fb2', '#ffffff');
        sign(c, x, g.by - s * 0.12, s);
        ell(c, x, g.by - s * 0.12, s * 0.055, s * 0.035); fs(c, '#e7a35d');
        c.beginPath(); c.moveTo(x - s * 0.02, g.by - s * 0.145); c.lineTo(x - s * 0.01, g.by - s * 0.1);
        c.moveTo(x + s * 0.015, g.by - s * 0.145); c.lineTo(x + s * 0.025, g.by - s * 0.1); c.stroke();
      }
    }, t);
  },
  flower(c, x, y, s, t) {
    building(c, x, y, s, {
      w: 0.64, h: 0.42, rh: 0.36, wall: '#e6f8ec', roof: '#ff92bd', door: '#8fcf9b',
      extra(c, x, y, s, g) {
        const pot = (px, col) => {
          c.beginPath();
          c.moveTo(px - s * 0.06, y - s * 0.1); c.lineTo(px + s * 0.06, y - s * 0.1);
          c.lineTo(px + s * 0.045, y); c.lineTo(px - s * 0.045, y); c.closePath();
          fs(c, '#e9946b');
          flower(c, px, y - s * 0.15, s * 0.06, col);
        };
        pot(x - g.w * 0.46, '#ff7aa8');
        pot(x + g.w * 0.46, '#fff27a');
        sign(c, x, g.by - s * 0.12, s, '#fff');
        flower(c, x, g.by - s * 0.12, s * 0.045, '#ff92bd');
      }
    }, t);
  },
  cafe(c, x, y, s, t) {
    building(c, x, y, s, {
      w: 0.72, h: 0.44, rh: 0.38, wall: '#fffaf0', roof: '#6fcac2', door: '#a7d8d2',
      extra(c, x, y, s, g) {
        awning(c, g.dx, y - s * 0.37, s * 0.32, s * 0.07, '#6fcac2', '#ffffff');
        sign(c, x, g.by - s * 0.13, s);
        rr(c, x - s * 0.04, g.by - s * 0.16, s * 0.07, s * 0.06, s * 0.02); fs(c, '#ffffff');
        c.beginPath(); c.arc(x + s * 0.035, g.by - s * 0.13, s * 0.018, -Math.PI / 2, Math.PI / 2); c.stroke();
        puff(c, x - s * 0.005, g.by - s * 0.17, s * 0.5, t, 2, 0.04);
      }
    }, t);
  },
  library(c, x, y, s, t) {
    building(c, x, y, s, {
      w: 0.8, h: 0.48, rh: 0.4, wall: '#efe6ff', roof: '#a58ae6', door: '#c3a77f',
      extra(c, x, y, s, g) {
        sign(c, x, g.by - s * 0.13, s);
        rr(c, x - s * 0.05, g.by - s * 0.165, s * 0.1, s * 0.07, s * 0.015); fs(c, '#ff9b8e');
        c.beginPath(); c.moveTo(x, g.by - s * 0.165); c.lineTo(x, g.by - s * 0.095); c.stroke();
      }
    }, t);
  },
  windmill(c, x, y, s, t) {
    const w = s * 0.52, h = s * 0.64, by = y - h;
    shadow(c, x, y, w * 1.4);
    c.beginPath();
    c.moveTo(x - w / 2, y); c.lineTo(x - w * 0.34, by); c.lineTo(x + w * 0.34, by); c.lineTo(x + w / 2, y);
    c.closePath(); fs(c, '#fff0d2');
    win(c, x, by + h * 0.35, s * 0.06);
    door(c, x, y, s * 0.17, s * 0.24, '#d79a6b');
    dome(c, x, by + s * 0.03, w * 0.95, s * 0.26, '#ee8f6f');
    const hx = x, hy = by - s * 0.06, L = s * 0.42, a = t * 1.3;
    for (let k = 0; k < 4; k++) {
      c.save(); c.translate(hx, hy); c.rotate(a + k * Math.PI / 2);
      rr(c, -s * 0.055, -L, s * 0.11, L - s * 0.05, s * 0.04); fs(c, '#fffaf0');
      c.beginPath(); c.moveTo(0, -L + s * 0.05); c.lineTo(0, -s * 0.07); c.stroke();
      c.restore();
    }
    circ(c, hx, hy, s * 0.05); fs(c, '#d58a5e');
  },
  onsen(c, x, y, s, t) {
    const g = building(c, x, y, s, {
      w: 0.8, h: 0.42, rh: 0.36, wall: '#f5dfc4', roof: '#7c9be0', door: '#9b6b4b',
      extra(c, x, y, s, g) {
        c.save();
        rr(c, x - s * 0.13, y - s * 0.3, s * 0.26, s * 0.13, s * 0.03); fs(c, '#5d78c9');
        c.beginPath(); c.moveTo(x, y - s * 0.3); c.lineTo(x, y - s * 0.17); c.stroke();
        c.restore();
      }
    }, t);
    puff(c, x - s * 0.14, g.by - s * 0.32, s, t, 3, 0.05);
    puff(c, x + s * 0.14, g.by - s * 0.3, s, t + 0.7, 3, 0.05);
  },
  clock(c, x, y, s, t) {
    const w = s * 0.46, h = s * 1.0, bx = x - w / 2, by = y - h;
    shadow(c, x, y, w * 1.7);
    rr(c, x - s * 0.38, y - s * 0.34, s * 0.76, s * 0.34, s * 0.08); fs(c, '#fde4ee');
    win(c, x - s * 0.27, y - s * 0.18, s * 0.055);
    win(c, x + s * 0.27, y - s * 0.18, s * 0.055);
    rr(c, bx, by, w, h, s * 0.09); fs(c, '#fff0f6');
    door(c, x, y, s * 0.17, s * 0.26, '#b48ae0');
    const cx = x, cy = by + h * 0.3, r = s * 0.14;
    circ(c, cx, cy, r); fs(c, '#ffffff');
    const d = new Date();
    const hr = (d.getHours() % 12 + d.getMinutes() / 60) / 12 * Math.PI * 2;
    const mn = (d.getMinutes() + d.getSeconds() / 60) / 60 * Math.PI * 2;
    c.beginPath();
    c.moveTo(cx, cy); c.lineTo(cx + Math.sin(hr) * r * 0.5, cy - Math.cos(hr) * r * 0.5);
    c.moveTo(cx, cy); c.lineTo(cx + Math.sin(mn) * r * 0.78, cy - Math.cos(mn) * r * 0.78);
    c.stroke();
    dome(c, x, by + s * 0.03, w * 1.35, s * 0.44, '#8b7ae6', true);
    const sy = by - s * 0.44, sr = s * 0.07;
    c.beginPath();
    for (let k = 0; k < 10; k++) {
      const rad = k % 2 ? sr * 0.45 : sr, a = k / 10 * Math.PI * 2 - Math.PI / 2;
      c.lineTo(x + Math.cos(a) * rad, sy + Math.sin(a) * rad);
    }
    c.closePath(); fs(c, '#ffd84d');
  },

  // ---------- 장식 ----------
  flowers(c, x, y, s) {
    const spots = [[-0.24, -0.08, '#ff8fb1'], [0.2, -0.14, '#fff27a'], [0.02, -0.02, '#ffffff'], [-0.06, -0.24, '#c9a6ff'], [0.27, 0.02, '#ff8fb1']];
    for (const [dx, dy, col] of spots) {
      c.save(); c.fillStyle = '#7fcf73'; ell(c, x + dx * s, y + dy * s + s * 0.05, s * 0.08, s * 0.035); c.fill(); c.restore();
      flower(c, x + dx * s, y + dy * s, s * 0.075, col);
    }
  },
  tree(c, x, y, s, t) {
    shadow(c, x, y, s * 0.6);
    rr(c, x - s * 0.06, y - s * 0.34, s * 0.12, s * 0.34, s * 0.04); fs(c, '#b07a52');
    const sw = Math.sin(t * 1.3 + x * 0.05) * s * 0.015;
    const balls = [[0, -0.58, 0.25], [-0.18, -0.44, 0.18], [0.18, -0.44, 0.18]];
    for (const [dx, dy, r] of balls) { circ(c, x + dx * s + sw, y + dy * s, r * s); c.stroke(); }
    c.fillStyle = '#7ccc6e';
    for (const [dx, dy, r] of balls) { circ(c, x + dx * s + sw, y + dy * s, r * s); c.fill(); }
    c.save(); c.fillStyle = 'rgba(255,255,255,.35)';
    circ(c, x - s * 0.08 + sw, y - s * 0.66, s * 0.07); c.fill();
    c.fillStyle = '#ff8f8f';
    circ(c, x + s * 0.12 + sw, y - s * 0.5, s * 0.035); c.fill();
    circ(c, x - s * 0.15 + sw, y - s * 0.4, s * 0.035); c.fill();
    c.restore();
  },
  bench(c, x, y, s) {
    shadow(c, x, y, s * 0.75);
    c.fillStyle = INK;
    rr(c, x - s * 0.26, y - s * 0.16, s * 0.05, s * 0.16, s * 0.02); fs(c, '#a8754d');
    rr(c, x + s * 0.21, y - s * 0.16, s * 0.05, s * 0.16, s * 0.02); fs(c, '#a8754d');
    rr(c, x - s * 0.33, y - s * 0.4, s * 0.66, s * 0.13, s * 0.05); fs(c, '#e2a46b');
    rr(c, x - s * 0.35, y - s * 0.2, s * 0.7, s * 0.08, s * 0.04); fs(c, '#d6955e');
  },
  lamp(c, x, y, s, t) {
    shadow(c, x, y, s * 0.4);
    const top = y - s * 0.78;
    const glow = c.createRadialGradient(x, top, 0, x, top, s * 0.32);
    const a = 0.35 + Math.sin(t * 2) * 0.08;
    glow.addColorStop(0, `rgba(255,236,140,${a})`); glow.addColorStop(1, 'rgba(255,236,140,0)');
    c.save(); c.fillStyle = glow; circ(c, x, top, s * 0.32); c.fill(); c.restore();
    rr(c, x - s * 0.1, y - s * 0.08, s * 0.2, s * 0.08, s * 0.03); fs(c, '#7b7fa3');
    rr(c, x - s * 0.03, top + s * 0.05, s * 0.06, y - top - s * 0.1, s * 0.03); fs(c, '#8d92b8');
    circ(c, x, top, s * 0.1); fs(c, '#fff3a8');
    dome(c, x, top - s * 0.06, s * 0.26, s * 0.1, '#8d92b8');
  },
  mushroom(c, x, y, s) {
    shadow(c, x, y, s * 0.7);
    rr(c, x - s * 0.18, y - s * 0.32, s * 0.36, s * 0.32, s * 0.08); fs(c, '#fff6e6');
    door(c, x, y, s * 0.13, s * 0.18, '#d79a6b');
    const cy = y - s * 0.28;
    c.beginPath();
    c.moveTo(x - s * 0.36, cy);
    c.bezierCurveTo(x - s * 0.36, cy - s * 0.42, x + s * 0.36, cy - s * 0.42, x + s * 0.36, cy);
    c.quadraticCurveTo(x, cy + s * 0.08, x - s * 0.36, cy);
    c.closePath(); fs(c, '#ff7a7a');
    c.save(); c.fillStyle = '#ffffff';
    for (const [dx, dy, r] of [[-0.18, -0.12, 0.05], [0.05, -0.22, 0.06], [0.2, -0.1, 0.045], [-0.02, -0.06, 0.035]]) {
      circ(c, x + dx * s, cy + dy * s, r * s); c.fill();
    }
    c.restore();
  },
  fountain(c, x, y, s, t) {
    shadow(c, x, y, s * 0.9);
    ell(c, x, y - s * 0.12, s * 0.4, s * 0.15); fs(c, '#d8e4ee');
    ell(c, x, y - s * 0.15, s * 0.32, s * 0.1); fs(c, '#8fd3f4');
    rr(c, x - s * 0.05, y - s * 0.48, s * 0.1, s * 0.34, s * 0.04); fs(c, '#d8e4ee');
    ell(c, x, y - s * 0.48, s * 0.15, s * 0.05); fs(c, '#d8e4ee');
    c.save(); c.fillStyle = '#8fd3f4';
    for (let i = 0; i < 6; i++) {
      const p = (t * 0.9 + i / 6) % 1, side = i % 2 ? 1 : -1;
      const px = x + side * p * s * 0.26, py = y - s * 0.52 - Math.sin(p * Math.PI) * s * 0.14 + p * s * 0.32;
      c.globalAlpha = 1 - p * 0.5; circ(c, px, py, s * 0.03); c.fill();
    }
    c.restore();
  },
  pond(c, x, y, s, t) {
    ell(c, x, y - s * 0.12, s * 0.44, s * 0.22); fs(c, '#8fd3f4');
    c.save();
    const p = (t * 0.5) % 1;
    c.strokeStyle = `rgba(255,255,255,${0.7 * (1 - p)})`;
    ell(c, x + s * 0.14, y - s * 0.1, s * 0.05 + p * s * 0.12, (s * 0.05 + p * s * 0.12) * 0.45); c.stroke();
    c.restore();
    c.beginPath(); c.moveTo(x - s * 0.12, y - s * 0.16);
    c.arc(x - s * 0.12, y - s * 0.16, s * 0.09, 0.3, Math.PI * 2 - 0.3); c.closePath(); fs(c, '#7ccc6e');
    flower(c, x - s * 0.14, y - s * 0.18, s * 0.04, '#ffb3cf');
  },
  rainbow(c, x, y, s) {
    shadow(c, x, y, s * 0.95);
    const cols = ['#ff9b9b', '#ffc98b', '#fff08a', '#a8e6a0', '#9fd3ff', '#c6a8ff'];
    const lw = s * 0.05, R = s * 0.42;
    c.save();
    c.lineCap = 'butt';
    for (let i = 0; i < cols.length; i++) {
      c.strokeStyle = cols[i]; c.lineWidth = lw + 0.5;
      c.beginPath(); c.arc(x, y - s * 0.08, R - i * lw, Math.PI, 0); c.stroke();
    }
    c.restore();
    for (const side of [-1, 1]) {
      const cx = x + side * (R - lw * 2.5);
      const balls = [[0, -0.1, 0.1], [-0.08, -0.05, 0.08], [0.08, -0.05, 0.08]];
      for (const [dx, dy, r] of balls) { circ(c, cx + dx * s, y + dy * s, r * s); c.stroke(); }
      c.fillStyle = '#ffffff';
      for (const [dx, dy, r] of balls) { circ(c, cx + dx * s, y + dy * s, r * s); c.fill(); }
    }
  },
};

// 동글동글 주민
function drawVillager(c, v, s, t) {
  const r = s * 0.13;
  const bob = v.moving ? Math.abs(Math.sin(t * 9 + v.ph)) * s * 0.05 : Math.abs(Math.sin(t * 2 + v.ph)) * s * 0.012;
  const x = v.x, y = v.y, by = y - r - bob;
  shadow(c, x, y, r * 1.8);
  c.beginPath(); c.moveTo(x, by - r); c.quadraticCurveTo(x + r * 0.1, by - r * 1.5, x + r * 0.45, by - r * 1.45);
  c.stroke();
  c.save(); c.fillStyle = '#7ccc6e'; ell(c, x + r * 0.42, by - r * 1.42, r * 0.22, r * 0.12); c.fill(); c.stroke(); c.restore();
  circ(c, x, by, r); fs(c, v.col);
  const ex = v.dir * r * 0.22;
  c.save();
  c.fillStyle = INK;
  if (v.blink > 0) {
    c.lineWidth = Math.max(1, r * 0.12);
    c.beginPath(); c.moveTo(x - r * 0.42 + ex, by - r * 0.08); c.lineTo(x - r * 0.2 + ex, by - r * 0.08);
    c.moveTo(x + r * 0.2 + ex, by - r * 0.08); c.lineTo(x + r * 0.42 + ex, by - r * 0.08); c.stroke();
  } else {
    circ(c, x - r * 0.31 + ex, by - r * 0.08, r * 0.12); c.fill();
    circ(c, x + r * 0.31 + ex, by - r * 0.08, r * 0.12); c.fill();
  }
  c.fillStyle = 'rgba(255,120,140,.45)';
  ell(c, x - r * 0.55 + ex, by + r * 0.2, r * 0.17, r * 0.1); c.fill();
  ell(c, x + r * 0.55 + ex, by + r * 0.2, r * 0.17, r * 0.1); c.fill();
  c.restore();
}

function drawCoin(c, x, y, r) {
  c.save();
  c.lineWidth = Math.max(1, r * 0.22);
  c.strokeStyle = '#c98a1e';
  circ(c, x, y, r); c.fillStyle = '#ffd34d'; c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.7)';
  circ(c, x - r * 0.3, y - r * 0.3, r * 0.25); c.fill();
  c.restore();
}

// 장소에 상관없이 아이콘 하나를 그리기 (상점 목록용)
function drawIcon(canvas, id, size) {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  canvas.width = size * dpr; canvas.height = size * dpr;
  canvas.style.width = size + 'px'; canvas.style.height = size + 'px';
  const c = canvas.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const hh = (ITEM[id] && ITEM[id].hh) || 1;
  const s = Math.min(size * 0.95, size * 0.84 / hh);
  setInk(c, s);
  DRAW[id](c, size / 2, size * 0.92, s, 1.2);
}
