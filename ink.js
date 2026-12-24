// Pen and paper: wobbly lines, hatching, and the drawings made with them.
// Class "c" marks the parts that take the colour of the place.

function dice(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function Pen(seed) {
  const rnd = dice(seed);
  let out = '', order = 0;
  const n1 = v => v.toFixed(1);
  const toPath = (pts, closed) => 'M' + pts.map(p => `${n1(p[0])} ${n1(p[1])}`).join('L') + (closed ? 'Z' : '');

  // A hand never draws a straight line: subdivide and drift a little
  function rough(pts, closed, amp = 1) {
    const res = [], all = closed ? [...pts, pts[0]] : pts;
    let drift = 0;
    for (let i = 0; i < all.length - 1; i++) {
      const [x0, y0] = all[i], [x1, y1] = all[i + 1];
      const len = Math.hypot(x1 - x0, y1 - y0) || 1, n = Math.max(1, Math.round(len / 14));
      for (let k = 0; k < n; k++) {
        drift = drift * .7 + (rnd() - .5) * amp;
        const t = k / n;
        res.push([x0 + (x1 - x0) * t - (y1 - y0) / len * drift, y0 + (y1 - y0) * t + (x1 - x0) / len * drift]);
      }
    }
    if (!closed) res.push(all[all.length - 1]);
    return res;
  }

  // Catmull-Rom through a few points
  function smooth(pts, closed, per = 8) {
    const n = pts.length, at = i => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))], res = [];
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      for (let k = 0; k < per; k++) {
        const t = k / per;
        res.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)));
      }
    }
    if (!closed) res.push(pts[n - 1]);
    return res;
  }

  const pen = {
    rnd, smooth,
    raw(s) { out += s; return pen; },
    group(cls, draw) { out += `<g class="${cls}">`; draw(); out += '</g>'; return pen; },
    line(pts, w = 1.8, cls = '') {
      out += `<path class="l ${cls}" pathLength="1" style="--i:${order++}" stroke-width="${w}" d="${toPath(rough(pts, false))}"/>`;
      return pen;
    },
    curve(pts, w, cls) { return pen.line(smooth(pts, false), w, cls); },
    // Paper-filled outline, so that nearer things hide farther ones
    shape(pts, { w = 2.2, cls = '', fill = '', hatch } = {}) {
      out += `<path class="f ${fill}" d="${toPath(pts, true)}"/>`;
      if (hatch) [].concat(hatch).forEach(h => pen.hatch(pts, h));
      return pen.line([...pts, pts[0]], w, cls);
    },
    blob(pts, opts) { return pen.shape(smooth(pts, true), opts); },
    // Parallel strokes clipped to a polygon; `cover` leaves the lit side blank
    hatch(pts, { angle = .9, gap = 6, w = 1, cover = .5, cls = '' } = {}) {
      const c = Math.cos(angle), s = Math.sin(angle);
      const turned = pts.map(([x, y]) => [x * c + y * s, -x * s + y * c]);
      const ys = turned.map(p => p[1]);
      let d = '';
      for (let y = Math.min(...ys) + gap / 2; y < Math.max(...ys); y += gap * (.8 + rnd() * .4)) {
        const xs = [];
        turned.forEach(([x0, y0], i) => {
          const [x1, y1] = turned[(i + 1) % turned.length];
          if ((y0 > y) !== (y1 > y)) xs.push(x0 + (y - y0) / (y1 - y0) * (x1 - x0));
        });
        xs.sort((a, b) => a - b);
        for (let i = 0; i + 1 < xs.length; i += 2) {
          const span = xs[i + 1] - xs[i], b = xs[i + 1] - 1, a = b - span * Math.min(1, cover * (.75 + rnd() * .5)) + 1;
          if (b - a < 2) continue;
          const dy = (rnd() - .5) * 1.4;
          d += `M${n1(a * c - y * s)} ${n1(a * s + y * c)}L${n1(b * c - (y + dy) * s)} ${n1(b * s + (y + dy) * c)}`;
        }
      }
      out += `<path class="h ${cls}" stroke-width="${w}" d="${d}"/>`;
      return pen;
    },
    rect(x, y, w, h, opts) { return pen.shape([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], opts); },
    grass(x, y, n = 5, size = 16) {
      for (let i = 0; i < n; i++) {
        const gx = x + (i - n / 2) * 5, lean = (i - n / 2) * 2.4 + (rnd() - .5) * 5;
        pen.curve([[gx, y], [gx + lean * .4, y - size * .6], [gx + lean * 1.6, y - size * (.8 + rnd() * .5)]], 1.3);
      }
      return pen;
    },
    flame(x, y, s) {
      const p = pts => pts.map(([a, b]) => [x + a * s, y + b * s]);
      return pen.group('flame', () => {
        out += `<path class="c" d="${toPath(smooth(p([[0, 0], [-15, -8], [-19, -26], [-9, -42], [-7, -58], [1, -78], [7, -56], [17, -40], [19, -20], [12, -5]]), true), true)}"/>`;
        out += `<path class="p" d="${toPath(smooth(p([[1, -3], [-6, -10], [-5, -22], [2, -36], [7, -22], [8, -9]]), true), true)}"/>`;
      });
    },
    ground(y, x0 = 20, x1 = 580) {
      pen.line([[x0, y], [x0 + (x1 - x0) * .38, y + 3]], 2).line([[x0 + (x1 - x0) * .42, y + 3], [x1, y - 1]], 2);
      for (let i = 0; i < 9; i++) {
        const x = x0 + rnd() * (x1 - x0 - 60), yy = y + 10 + rnd() * 26;
        pen.line([[x, yy], [x + 20 + rnd() * 40, yy + 1]], 1);
      }
      return pen;
    },
    done(w = 600, h = 700) { return `<svg viewBox="0 0 ${w} ${h}" class="ink">${out}</svg>`; },
  };
  return pen;
}

const arc = (cx, cy, rx, ry, a0, a1, n = 18) =>
  Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });

const ART = {
  cottage() {
    const p = Pen(3);
    p.ground(640);
    p.shape([[392, 210], [396, 118], [436, 116], [440, 260]], { hatch: { angle: 0, gap: 9, cover: .6 } });
    p.rect(386, 104, 60, 16);
    p.group('smoke', () => p.curve([[414, 98], [396, 72], [428, 52], [410, 22], [440, -4]], 2, 'cs').curve([[424, 98], [416, 76], [446, 58], [434, 30], [464, 12]], 1.4, 'cs'));
    p.shape([[150, 640], [154, 392], [470, 392], [474, 640]], { hatch: { angle: 1.2, gap: 9, cover: .3 } });
    const roof = p.smooth([[92, 414], [150, 330], [214, 216], [262, 178], [380, 176], [430, 226], [488, 330], [534, 412], [420, 396], [310, 408], [200, 396]], true);
    p.shape(roof, { w: 2.8, hatch: [{ angle: 1.15, gap: 6, cover: .6 }, { angle: 1.75, gap: 11, cover: .4 }] });
    for (let i = 0; i < 5; i++) p.curve([[176 + i * 14 - i * 8, 340 - i * 32], [300, 350 - i * 34], [436 - i * 12, 338 - i * 32]], 1.3);
    p.shape([[204, 640], [204, 520], ...arc(250, 516, 46, 58, Math.PI, Math.PI * 2), [296, 640]], { w: 2.6, hatch: { angle: Math.PI / 2, gap: 13, cover: 1 } });
    p.raw('<circle class="c" cx="284" cy="566" r="5"/>');
    const win = arc(396, 500, 36, 36, 0, Math.PI * 2, 26);
    p.shape(win, { w: 2.6, fill: 'c glow' }).line([[396, 464], [396, 536]], 3, 'ps').line([[360, 500], [432, 500]], 3, 'ps');
    [[190, 646, 120], [178, 662, 150], [160, 680, 190]].forEach(([x, y, w]) => p.line([[x, y], [x + w, y + 2]], 1.6));
    p.grass(140, 640, 7, 24).grass(494, 640, 9, 28).grass(332, 640, 5, 15);
    for (let i = 0; i < 3; i++) p.shape([[504 + i * 28, 640], [505 + i * 28, 582], [513 + i * 28, 570], [521 + i * 28, 582], [522 + i * 28, 640]], { hatch: { angle: 1.5, gap: 5, cover: .3 } });
    return p.line([[496, 604], [592, 600]], 2).done();
  },

  library() {
    const p = Pen(11);
    // the arched window behind
    const arch = [[176, 640], [176, 230], ...arc(320, 232, 144, 190, Math.PI, Math.PI * 2, 24), [464, 640]];
    p.shape(arch, { w: 2.6 });
    p.line([[320, 44], [320, 400]], 1.4);
    for (let y = 130; y < 400; y += 66) p.line([[180, y], [460, y + 1]], 1.3);
    p.raw('<circle class="c" cx="392" cy="164" r="17"/>');
    p.ground(640);
    // a pile of books, from the floor up
    const books = [[128, 330, 46], [150, 300, 38], [116, 320, 52], [166, 262, 34], [140, 300, 44]];
    let y = 640;
    books.forEach(([x, w, h], i) => {
      y -= h;
      const left = i % 2;
      p.shape([[x, y], [x + w, y + 1], [x + w, y + h], [x, y + h]], { w: 2.6 });
      const px = left ? x + 2 : x + w - 60;
      for (let k = 1; k < 6; k++) p.line([[px, y + h * k / 6], [px + 56, y + h * k / 6]], .9);
      const sx = left ? x + 62 : x, sw = w - 62;
      p.hatch([[sx, y], [sx + sw, y], [sx + sw, y + h], [sx, y + h]], { angle: 1.1, gap: i % 3 ? 5 : 9, cover: i % 3 ? .9 : .4 });
      [.18, .78].forEach(t => p.rect(sx + sw * t, y, 12, h, { w: 1.6, fill: i === 2 ? 'c' : '' }));
    });
    // an open book on top
    p.shape([[180, y], ...p.smooth([[172, y - 34], [220, y - 54], [292, y - 30]]), [292, y - 2]], { hatch: { angle: .1, gap: 8, cover: .75 } });
    p.shape([[404, y], ...p.smooth([[412, y - 34], [364, y - 54], [292, y - 30]]), [292, y - 2]], { hatch: { angle: -.1, gap: 8, cover: .85 } });
    p.raw(`<path class="c" d="M286 ${y - 32}L300 ${y - 32}L306 ${y + 58}L296 ${y + 46}L286 ${y + 60}Z"/>`);
    // candle on the floor
    p.shape([[498, 634], [500, 470], [534, 468], [536, 634]], { hatch: { angle: 1.4, gap: 5, cover: .45 } });
    p.curve([[500, 480], [507, 512], [512, 486], [520, 500], [533, 478]], 1.6);
    p.blob([[470, 632], [516, 622], [564, 632], [548, 646], [486, 646]], { hatch: { angle: 0, gap: 5, cover: .6 } });
    p.line([[517, 468], [518, 452]], 2.4);
    return p.flame(518, 456, .8).done();
  },

  campfire() {
    const p = Pen(8);
    p.ground(640);
    p.group('smoke', () => p.curve([[330, 180], [300, 140], [350, 104], [318, 60], [346, 16]], 1.8, 'cs').curve([[352, 172], [340, 140], [378, 112], [360, 74]], 1.3, 'cs'));
    // tripod
    p.shape([[318, 178], [330, 172], [186, 640], [168, 640]], { hatch: { angle: 1.2, gap: 5, cover: .5 } });
    p.shape([[318, 172], [330, 178], [492, 640], [474, 640]], { hatch: { angle: .3, gap: 5, cover: .5 } });
    p.shape([[318, 160], [332, 160], [346, 250], [336, 250]], { hatch: { angle: 0, gap: 4, cover: .8 } });
    for (let i = 0; i < 4; i++) p.line([[308, 190 + i * 6], [342, 186 + i * 6]], 2.6);
    p.line([[325, 212], [325, 300]], 1.6);
    p.curve([[268, 362], [282, 308], [325, 296], [368, 308], [382, 362]], 2.2);
    const pot = p.smooth([[262, 362], [244, 410], [258, 464], [325, 486], [392, 464], [406, 410], [388, 362], [325, 354]], true);
    p.shape(pot, { w: 3, hatch: [{ angle: .8, gap: 5, cover: .75, w: 1.3 }, { angle: 2.3, gap: 7, cover: .45, w: 1.1 }] });
    p.blob([[254, 360], [325, 346], [396, 360], [325, 374]], { w: 2.6, hatch: { angle: 0, gap: 4, cover: .9 } });
    // fire, logs, ring of stones
    p.flame(286, 622, 1.35).flame(366, 622, 1.3).flame(326, 630, 1.65);
    p.shape([[222, 632], [416, 588], [424, 606], [230, 650]], { hatch: { angle: -.22, gap: 5, cover: .7 } });
    p.shape([[234, 588], [428, 634], [420, 652], [226, 606]], { hatch: { angle: .23, gap: 5, cover: .7 } });
    [[196, 652, 26], [246, 664, 24], [298, 670, 27], [354, 670, 26], [406, 664, 25], [454, 652, 27]].forEach(([x, y, r]) =>
      p.blob([[x - r, y + 10], [x - r * .7, y - 12], [x + 2, y - 17], [x + r * .8, y - 9], [x + r, y + 11]], { hatch: { angle: .9, gap: 5, cover: .5 } }));
    // a log to sit on, a mug
    p.shape([[494, 640], [494, 596], [590, 594], [590, 640]], { hatch: { angle: 0, gap: 6, cover: .7 } });
    p.blob([[494, 640], [482, 618], [494, 596], [506, 618]], { w: 2 }).blob([[494, 628], [489, 618], [494, 608], [499, 618]], { w: 1.2 });
    p.rect(536, 562, 28, 32, { hatch: { angle: 1.5, gap: 5, cover: .3 } }).curve([[564, 568], [578, 570], [576, 586], [564, 588]], 2.4);
    return p.grass(110, 640, 8, 26).grass(60, 642, 5, 18).done();
  },

  forge() {
    const p = Pen(21);
    p.ground(652);
    // tools on the wall
    p.line([[90, 128], [520, 122]], 3.4);
    p.line([[90, 138], [520, 133]], 1.2);
    p.line([[150, 132], [150, 158]], 1.6).shape([[143, 156], [157, 156], [158, 300], [142, 300]], { hatch: { angle: 1.5, gap: 4, cover: .4 } });
    p.rect(118, 156, 64, 34, { hatch: { angle: .9, gap: 4, cover: .7 } });
    [[232, 0], [252, 1]].forEach(([x, k]) => p.curve([[x, 132], [x + (k ? -26 : 26), 200], [x + (k ? 6 : -6), 240], [x + (k ? -14 : 14), 312]], 4));
    p.shape([[346, 150], [404, 146], [410, 214], [377, 262], [342, 218]], { w: 2.8 }).shape([[376, 148], [404, 146], [410, 214], [377, 262]], { fill: 'c' }).line([[375, 134], [376, 150]], 1.4);
    // stump
    const stump = [[226, 652], [240, 520], [424, 520], [440, 652]];
    p.shape(stump, { w: 2.6, hatch: { angle: 1.5, gap: 7, cover: .7 } });
    p.line([[232, 560], [432, 562]], 5).line([[228, 618], [438, 618]], 5);
    // anvil
    const anvil = [[122, 402], [178, 390], [500, 388], [502, 424], [430, 436], [396, 462], [398, 492], [436, 506], [438, 524], [228, 524], [230, 506], [270, 492], [272, 462], [238, 440], [172, 428]];
    p.shape(anvil, { w: 3.2, hatch: [{ angle: .8, gap: 5, cover: .65, w: 1.3 }, { angle: 2.3, gap: 7, cover: .35, w: 1.1 }] });
    p.line([[180, 402], [498, 400]], 1.4);
    // hot blade
    p.shape([[190, 388], [168, 380], [190, 372], [404, 370], [404, 388]], { w: 2.2, fill: 'c glow' });
    p.rect(404, 356, 10, 46, { hatch: { angle: 0, gap: 4, cover: 1 } }).rect(414, 372, 62, 14, { hatch: { angle: 1.1, gap: 5, cover: 1 } });
    p.blob([[476, 379], [484, 368], [494, 379], [484, 390]]);
    // hammer, mid blow
    p.group('hammer', () => {
      p.shape([[296, 268], [306, 258], [470, 328], [464, 342]], { hatch: { angle: .4, gap: 4, cover: .5 } });
      p.shape([[262, 248], [288, 226], [330, 294], [300, 316]], { w: 3, hatch: { angle: .9, gap: 4, cover: .7, w: 1.3 } });
    });
    for (let i = 0; i < 15; i++) {
      const a = -Math.PI * (.1 + .8 * i / 14), r = 44 + p.rnd() * 26, l = 12 + p.rnd() * 30;
      p.raw(`<path class="spark cs" style="--d:${(p.rnd() * .3).toFixed(2)}s" stroke-width="2.6" d="M${(288 + Math.cos(a) * r * 1.5).toFixed(1)} ${(366 + Math.sin(a) * r * .8).toFixed(1)}l${(Math.cos(a) * l * 1.4).toFixed(1)} ${(Math.sin(a) * l * .8).toFixed(1)}"/>`);
    }
    // bucket
    p.shape([[494, 566], [570, 566], [558, 652], [506, 652]], { hatch: { angle: 1.5, gap: 8, cover: .8 } });
    return p.blob([[494, 566], [532, 556], [570, 566], [532, 577]], { hatch: { angle: 0, gap: 4, cover: .7 } }).curve([[496, 564], [532, 508], [568, 564]], 1.8).done();
  },

  dragon() {
    const p = Pen(14), at = pts => pts.map(([x, y]) => [x * .92 + 85, y]);
    // the head is drawn level, then bowed over the book
    const nod = pts => pts.map(([x, y]) => { const a = x - 290, b = y - 190; return [290 + a * .743 + b * .669, 190 - a * .669 + b * .743]; });
    p.ground(652);
    // a thread of smoke from the nose
    p.group('smoke', () => p.curve(at([[166, 270], [144, 244], [168, 218], [148, 186], [166, 156]]), 2, 'cs').curve(at([[154, 278], [124, 256], [142, 232], [122, 206]]), 1.4, 'cs'));
    // tail, curling up behind
    p.shape(at(p.smooth([[400, 560], [466, 590], [500, 556], [498, 500], [474, 462], [488, 452], [522, 494], [530, 570], [490, 634], [400, 640]], true)), { w: 2.6, hatch: { angle: .9, gap: 6, cover: .5 } });
    p.shape(at([[481, 466], [454, 462], [464, 408], [508, 440], [490, 458]]), { fill: 'c' });
    // crest, horns
    [[286, 168, 26], [314, 204, 27], [334, 250, 28], [358, 296, 28]].forEach(([x, y, s]) => p.shape(at([[x - 10, y - 16], [x + s, y - 12], [x + 8, y + 24]]), { w: 2, fill: 'c' }));
    p.shape(at(p.smooth(nod([[240, 136], [262, 92], [304, 72], [288, 104], [276, 142]]), true)), { hatch: { angle: .3, gap: 5, cover: .6 } });
    // body and head, one line
    const body = at(p.smooth([...nod([[138, 188], [180, 174], [206, 138], [252, 122], [296, 142]]), [318, 204], [344, 276], [402, 350], [450, 450], [460, 556], [418, 632], [300, 640], [214, 632], [196, 544], [202, 452], [228, 380], [270, 334], ...nod([[214, 262], [160, 256], [122, 226]])], true));
    p.shape(body, { w: 3, hatch: { angle: 1.1, gap: 7, cover: .4 } });
    // belly
    p.curve(at([[290, 326], [282, 370], [262, 450], [262, 540], [282, 620]]), 1.8);
    [[352, 256, 284], [388, 231, 276], [424, 209, 266], [522, 197, 261], [556, 198, 264], [590, 204, 272]].forEach(([y, a, b]) => p.curve(at([[a, y], [(a + b) / 2, y + 8], [b, y]]), 1.4));
    // face: a quiet smile, one tooth, eyes on the page
    p.curve(at(nod([[128, 226], [166, 236], [212, 230], [238, 204]])), 2.8).curve(at(nod([[230, 200], [239, 202], [246, 210]])), 2);
    p.shape(at(nod([[158, 236], [172, 236], [164, 250]])), { w: 1.8 });
    p.curve(at(nod([[144, 200], [152, 194], [158, 202]])), 2.4);
    // the eye at (293, 230) looks along the snout: that line meets the open pages at about (200, 412)
    p.group('blink', () => p.shape(arc(293, 230, 13, 15, 0, Math.PI * 2, 18), { w: 2 }).raw('<ellipse class="k" cx="288" cy="238" rx="6.500" ry="6.500"/><circle class="p" cx="286" cy="236" r="2"/>'));
    p.shape([...arc(293, 230, 14, 16, Math.PI * 1.02, Math.PI * 1.98, 12)], { w: 2.4 });
    p.curve([[274, 206], [290, 197], [308, 204]], 2.6);
    // small, proud wing
    const wing = [[326, 366], [372, 268], [436, 196], [452, 246], [506, 250], [494, 300], [530, 332], [484, 356], [480, 398], [424, 388], [384, 414]];
    p.shape(at(wing), { w: 2.8, fill: 'c' });
    [[452, 246], [494, 300], [484, 356]].forEach(to => p.line(at([[334, 366], [(334 + to[0]) / 2, (366 + to[1]) / 2 - 10], to]), 2.2, 'ps'));
    // the hoard: coins and gems
    const mound = p.smooth([[36, 664], [110, 628], [200, 610], [300, 622], [400, 606], [500, 618], [580, 664]], false);
    p.shape(mound, { w: 2.4 });
    for (let i = 0; i < 34; i++) {
      const x = 86 + p.rnd() * 440, top = 628 + Math.abs(x - 306) * .06, y = top + p.rnd() * (654 - top);
      p.shape(arc(x, y, 14, 6, 0, Math.PI * 2, 12), { w: 1.6 });
    }
    [[170, 618], [420, 612], [510, 638]].forEach(([x, y]) => p.shape([[x - 17, y - 8], [x - 9, y - 20], [x + 9, y - 20], [x + 17, y - 8], [x, y + 14]], { w: 2, fill: 'c' }).line([[x - 17, y - 8], [x + 17, y - 8]], 1.4, 'ps'));
    // the book, open towards the dragon: we see its covers, the spine is the edge nearest to us
    p.raw('<g transform="translate(-60 16)">');
    p.shape([[178, 388], ...p.smooth([[182, 378], [210, 374], [234, 396], [284, 372], [354, 384]]), [360, 396], [232, 410]], { w: 1.8 });
    p.line([[196, 382], [232, 402], [286, 380], [346, 390]], 1);
    p.shape([[232, 406], [174, 386], [180, 546], [234, 574]], { w: 2.8, fill: 'c' });
    p.shape([[232, 406], [364, 393], [358, 556], [234, 574]], { w: 2.8, fill: 'c' });
    p.raw('<g class="p cover" transform="matrix(1 -.1 .012 1 232 406)" text-anchor="middle"><text x="65" y="33" font-size="24">The Dragon</text><text x="65" y="57" font-size="24">Book:</text>' +
      '<path d="M22 67H108V68.500H22Z"/><text x="65" y="89" font-size="19">Compilers:</text><text x="65" y="108" font-size="15">Principles,</text><text x="65" y="125" font-size="15">Techniques,</text><text x="65" y="142" font-size="15">and Tools</text></g>');
    p.raw('</g>');
    // paws on its edges
    p.shape(p.smooth([[424, 410], [450, 452], [420, 498], [354, 518], [288, 522], [278, 506], [290, 493], [336, 482], [388, 446]], true), { w: 2.6, hatch: { angle: .9, gap: 6, cover: .35 } });
    p.curve([[280, 504], [292, 506], [302, 502]], 1.6).curve([[283, 515], [294, 515], [304, 511]], 1.6);
    p.blob([[108, 486], [124, 478], [136, 486], [134, 510], [120, 516], [108, 508]], { w: 2.4 });
    return p.curve([[118, 490], [128, 492], [135, 490]], 1.4).curve([[118, 502], [128, 503], [134, 500]], 1.4).done();
  },

  caravan() {
    const p = Pen(5), round = (x, y, r) => arc(x, y, r, r, 0, Math.PI * 2, 30);
    p.ground(650);
    // shafts resting on the ground
    p.shape([[200, 512], [204, 526], [62, 646], [52, 640]], { hatch: { angle: -.7, gap: 5, cover: .5 } });
    // pennant
    p.line([[350, 220], [350, 92]], 3).shape([[352, 94], [436, 116], [352, 142]], { fill: 'c' });
    // canvas over its hoops
    const hoops = [[196, 216], [273, 206], [350, 202], [427, 206], [504, 216]];
    const top = [[132, 222], [166, 226], ...hoops.flatMap(([x, y], i) => i < 4 ? [[x, y], [x + 38, y + 5]] : [[x, y]]), [534, 226], [568, 222]];
    const canvas = [...p.smooth(top), [532, 440], [168, 440]];
    p.shape(canvas, { w: 3 });
    hoops.forEach(([x, y]) => p.curve([[x, y], [350 + (x - 350) * 1.03, 320], [350 + (x - 350) * .97, 440]], 1.9));
    hoops.slice(1).forEach(([x, y]) => p.hatch([[x - 26, y + 6], [x, y], [x, 440], [x - 20, 440]], { angle: .5, gap: 9, cover: .9 }));
    // wooden box
    p.shape([[172, 440], [528, 440], [514, 532], [186, 532]], { w: 2.8 });
    p.line([[178, 472], [522, 473]], 1.6).line([[182, 503], [518, 503]], 1.6);
    p.hatch([[178, 503], [518, 503], [514, 532], [186, 532]], { angle: 1.1, gap: 6, cover: 1 });
    // coloured trim along the canvas
    for (let i = 0; i < 9; i++) p.shape(arc(190 + i * 40, 440, 20, 20, 0, Math.PI, 10), { w: 1.8, fill: i % 2 ? '' : 'c' });
    // wheels
    [[256, 580, 70], [434, 566, 84]].forEach(([x, y, r]) => {
      p.shape(round(x, y, r), { w: 3.2 }).line(round(x, y, r - 12), 2);
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI / 5 + .2, c = Math.cos(a), s = Math.sin(a);
        p.line([[x + c * 14, y + s * 14], [x + c * (r - 12), y + s * (r - 12)]], 4);
      }
      p.shape(round(x, y, 14), { fill: 'c' });
    });
    // lantern at the front
    p.line([[140, 226], [140, 268]], 1.8).shape([[124, 280], [140, 266], [156, 280]], { w: 2 });
    p.rect(126, 280, 28, 40, { w: 2.2 }).raw('<path class="c" d="M140 288Q151 304 140 314Q129 304 140 288Z"/>');
    // your letter, at the back
    p.group('letter', () => {
      p.line([[530, 226], [522, 300]], 1.6);
      p.shape([[468, 302], [566, 296], [570, 362], [472, 368]], { w: 2.4 });
      p.line([[468, 302], [520, 338], [566, 296]], 2);
      p.raw('<circle class="c" cx="520" cy="338" r="11"/>');
    });
    return p.grass(100, 650, 7, 24).grass(344, 652, 6, 20).grass(552, 650, 9, 28).done();
  },
};

/* ---------- The landscape ---------- */

// Things that stand along the path. Each is one unit tall, on (0, 0), as layers of
// { d, fill, w }: a path, its fill, and the width of its ink line.
const INK = '#111', PAPER = '#fff', RED = '#c92a1c', GREEN = '#0a6b47', OCHRE = '#e3a11f', VIOLET = '#6d2a96';
const poly = pts => 'M' + pts.map(p => p.map(v => v.toFixed(4)).join(' ')).join('L') + 'Z';

// A clump of leaves: scalloped edge, small leaf marks on the shaded side
function clump(rnd, cx, cy, r, fill, w = .0055) {
  const n = 11, turn = rnd() * 6, at = (a, k) => `${(cx + Math.cos(a) * r * k * 1.12).toFixed(4)} ${(cy + Math.sin(a) * r * k * .92).toFixed(4)}`;
  let edge = 'M' + at(turn, 1), marks = '';
  for (let i = 1; i <= n; i++) {
    const a = turn + i / n * Math.PI * 2;
    edge += `Q${at(a - Math.PI / n, 1.3 + rnd() * .14)} ${i === n ? at(turn, 1) : at(a, .95 + rnd() * .1)}`;
  }
  for (let i = 0; i < 15; i++) {
    const a = -.5 + rnd() * 2.6, k = .25 + rnd() * .65, x = cx + Math.cos(a) * r * k, y = cy + Math.sin(a) * r * k * .9, s = r * .11;
    marks += `M${(x - s).toFixed(4)} ${y.toFixed(4)}q${s.toFixed(4)} ${(s * 1.3).toFixed(4)} ${(s * 2).toFixed(4)} 0`;
  }
  return [{ d: edge + 'Z', fill, w }, { d: marks, w: w * .75 }];
}

const GROWS = {
  oak(rnd, fill) {
    return [
      { d: poly([[-.085, .005], [-.045, -.07], [-.036, -.3], [-.17, -.47], [-.14, -.5], [-.01, -.38], [.12, -.52], [.16, -.49], [.036, -.3], [.045, -.07], [.095, .005], [.03, -.012]]), fill: INK },
      ...[[0, -.85, .14], [-.17, -.75, .15], [.17, -.76, .15], [-.27, -.58, .135], [.28, -.59, .135], [-.01, -.63, .165]].flatMap(([x, y, r]) => clump(rnd, x, y, r, fill)),
    ];
  },
  pine(rnd, fill) {
    const out = [{ d: poly([[-.025, 0], [-.02, -.2], [.02, -.2], [.03, 0]]), fill: INK }];
    for (let i = 0; i < 6; i++) {
      const y = -.13 - i * .135, half = .21 - i * .029, top = Math.max(-1, y - .25);
      let d = `M0 ${top}Q${half * .35} ${y - .08} ${half} ${y}`, marks = '';
      for (let k = 1; k <= 6; k++) d += `L${(half - half * 2 * (k - .5) / 6).toFixed(4)} ${(y + (k % 2 ? .035 : .028) + rnd() * .008).toFixed(4)}L${(half - half * 2 * k / 6).toFixed(4)} ${y.toFixed(4)}`;
      for (let k = 0; k < 6; k++) { const x = half * (.05 + k * .13); marks += `M${x.toFixed(4)} ${(y - .11 + k * .014).toFixed(4)}l${(.012 + rnd() * .01).toFixed(4)} ${(.09 - k * .007).toFixed(4)}`; }
      out.push({ d: d + `Q${-half * .35} ${y - .08} 0 ${top}Z`, fill, w: .0055 }, { d: marks, w: .0045 });
    }
    return out;
  },
  cypress(rnd, fill) {
    let marks = '';
    for (let i = 0; i < 26; i++) { const y = -.14 - rnd() * .68, x = (rnd() - .35) * .13 * Math.sin(Math.PI * Math.min(1, -y + .1)); marks += `M${x.toFixed(4)} ${y.toFixed(4)}q.02 -.05 ${(-x * .2).toFixed(4)} -.1`; }
    return [{ d: 'M-.02 0L-.015 -.12H.015L.022 0Z', fill: INK }, { d: 'M0 -1C.05 -.85 .125 -.6 .12 -.34C.12 -.16 .07 -.09 0 -.09C-.07 -.09 -.12 -.16 -.12 -.34C-.125 -.6 -.04 -.85 0 -1Z', fill, w: .0055 }, { d: marks, w: .0045 }];
  },
  bush(rnd, fill) {
    return [[-.42, -.3, .3], [.42, -.28, .28], [0, -.48, .4]].flatMap(([x, y, r]) => clump(rnd, x, y, r, fill, .022));
  },
  mushrooms(rnd, fill) {
    return [[-.42, .62], [.36, .46], [0, 1]].flatMap(([x, s]) => {
      const q = (a, b) => `${(x + a * s).toFixed(3)} ${(b * s).toFixed(3)}`;
      return [
        { d: `M${q(-.1, 0)}L${q(-.08, -.55)}H${(x + .08 * s).toFixed(3)}L${q(.12, 0)}Z`, fill: PAPER, w: .03 },
        { d: `M${q(-.42, -.5)}C${q(-.38, -.85)} ${q(-.15, -1)} ${q(0, -1)}C${q(.15, -1)} ${q(.38, -.85)} ${q(.42, -.5)}Q${q(0, -.4)} ${q(-.42, -.5)}Z`, fill, w: .03 },
        { d: [[-.17, -.7], [.07, -.83], [.2, -.63]].map(([a, b]) => `M${q(a - .05, b)}a${.05 * s} ${.05 * s} 0 1 0 ${.1 * s} 0a${.05 * s} ${.05 * s} 0 1 0 ${-.1 * s} 0Z`).join(''), fill: PAPER },
      ];
    });
  },
  fence() {
    const out = [-.62, -.32].map(y => ({ d: poly([[-1.5, y], [1.5, y + .04], [1.5, y + .15], [-1.5, y + .11]]), fill: PAPER, w: .03 }));
    [-1.15, 0, 1.15].forEach(x => out.push({ d: poly([[x - .1, 0], [x - .09, -.88], [x, -1], [x + .1, -.88], [x + .1, 0]]), fill: PAPER, w: .03 }, { d: `M${x + .04} -.8V-.1M${x} -.6V-.15`, w: .02 }));
    return out;
  },
  stone() {
    return [{ d: poly([[-.6, 0], [-.55, -.5], [-.2, -.95], [.25, -1], [.6, -.55], [.68, 0]]), fill: PAPER, w: .035 }, { d: 'M.25 -.98L.1 -.5L.2 0M.3 -.7L.5 -.5M.25 -.5L.58 -.22M.24 -.28L.5 -.05', w: .025 }];
  },
  flowers(rnd, fill) {
    return [-.6, -.3, 0, .3, .62].flatMap(x => {
      const h = .55 + rnd() * .45, t = x * 1.25;
      return [{ d: `M${x} 0Q${x} ${-h / 2} ${t} ${-h}M${x} ${-h * .3}q.12 -.02 .16 -.14`, w: .035 }, { d: `M${t - .11} ${-h}a.11 .11 0 1 0 .22 0a.11 .11 0 1 0 -.22 0Z`, fill, w: .03 }];
    });
  },
};
const grow = (kind, seed, fill = PAPER) => GROWS[kind](dice(seed), fill);

// Far away, behind the name: a ridge, and nothing above it
const RIDGE = {
  wide: { w: 1400, h: 160, line: [[150, 160], [290, 112], [372, 122], [500, 66], [566, 76], [660, 16], [742, 72], [812, 60], [930, 116], [1034, 100], [1230, 160]] },
  tall: { w: 700, h: 180, line: [[-20, 180], [70, 125], [130, 132], [230, 68], [270, 76], [340, 18], [410, 72], [465, 62], [560, 125], [620, 114], [720, 180]] },
};

function drawFar(shape) {
  const { w, h, line } = RIDGE[shape], p = Pen(17);
  const top = line.reduce((a, b) => b[1] < a[1] ? b : a), next = line[line.indexOf(top) + 1];
  p.hatch([top, next, [next[0] - 10, h], [top[0] + 14, h], [top[0] - 8, top[1] + 62], [top[0] + 10, top[1] + 34]], { angle: 1.05, gap: 8, cover: .95 });
  return p.line(line, 2.2).done(w, h);
}

/* ---------- The signpost ---------- */

// The post and its boards, drawn at real size. Returns the svg of each board on its own.
function drawSign(w, h, rows) {
  const post = Pen(2), cx = w / 2, half = Math.max(7, w * .017);
  post.shape([[cx - half, h], [cx - half * .85, 14], [cx, 2], [cx + half * .85, 14], [cx + half, h]], { w: 2.6, hatch: { angle: 1.45, gap: 4, cover: .5 } });
  post.grass(cx - half - 12, h, 6, 20).grass(cx + half + 14, h, 7, 24);
  const boards = rows.map((r, i) => {
    const p = Pen(40 + i), W = r.w, H = r.h, tip = H * .42, b = 3;
    const pts = [[b, b + 2], [W - tip, b], [W - b, H / 2], [W - tip, H - b], [b + 2, H - b - 1]].map(([x, y]) => r.left ? [W - x, y] : [x, y]);
    p.shape(pts, { w: 2.4 });
    for (let k = 0; k < 4; k++) {
      const y = H * (.16 + .7 * p.rnd()), x = W * (k % 2 ? .82 : .07) + p.rnd() * W * .04;
      p.line([[x, y], [x + W * .06, y + 1]], .8);
    }
    const nail = r.left ? W - (cx - r.x) + (W - 2 * (W - (cx - r.x))) : cx - r.x;
    p.raw(`<circle class="k" cx="${nail}" cy="9" r="2.200"/><circle class="k" cx="${nail}" cy="${H - 10}" r="2.200"/>`);
    return p.done(W, H);
  });
  return { post: post.done(w, h), boards };
}
