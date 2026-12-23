/* Thyroid eye disease scroll story: a drawn (SVG) illustration driven by scroll.
   Steps are [data-v] elements: 0 healthy orbit, 1 active disease, 2 tissue, 3 three states, 4 two readouts. */
(function () {
  var root = document.querySelector('.story[data-scene="ted"]');
  if (!root) return;
  var frame = root.querySelector('.story-frame'), host = frame.querySelector('.ted-stage');
  var badge = root.querySelector('.story-age'), legend = root.querySelector('.story-legend');
  var small = window.matchMedia('(max-width: 700px)').matches;
  var NS = 'http://www.w3.org/2000/svg';
  var W = 600, H = 560, CLOCK = 0, ANIM = [];
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function rng(seed) { var s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function el(tag, attrs, parent) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(x) { return Math.max(0, Math.min(1, x)); }
  function ease(t) { return t * t * (3 - 2 * t); }
  function f(n) { return Math.round(n * 10) / 10; }

  /* ---------------- anatomy (sagittal section, eye faces right) ---------------- */
  var anat = el('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'ted-svg ted-anat', preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true' }, host);
  var defs = el('defs', {}, anat);
  var g1 = el('radialGradient', { id: 'tedEye', cx: '62%', cy: '40%', r: '70%' }, defs);
  el('stop', { offset: '0%', 'stop-color': '#ffffff' }, g1); el('stop', { offset: '100%', 'stop-color': '#e6e9ef' }, g1);
  var g2 = el('linearGradient', { id: 'tedMus', x1: '0', y1: '0', x2: '0', y2: '1' }, defs);
  el('stop', { offset: '0%', 'stop-color': '#d9645f' }, g2); el('stop', { offset: '100%', 'stop-color': '#b9443f' }, g2);
  var g3 = el('linearGradient', { id: 'tedBone', x1: '0', y1: '0', x2: '1', y2: '0' }, defs);
  el('stop', { offset: '0%', 'stop-color': '#ddd3c2' }, g3); el('stop', { offset: '100%', 'stop-color': '#efe8dc' }, g3);
  var g4 = el('radialGradient', { id: 'tedFat', cx: '38%', cy: '34%', r: '70%' }, defs);
  el('stop', { offset: '0%', 'stop-color': '#fff7d9' }, g4); el('stop', { offset: '100%', 'stop-color': '#f0d27e' }, g4);
  var pat = el('pattern', { id: 'tedTrab', width: 14, height: 14, patternUnits: 'userSpaceOnUse' }, defs);
  el('circle', { cx: 3, cy: 4, r: 1.6, fill: '#c9bba3' }, pat); el('circle', { cx: 10, cy: 10, r: 1.1, fill: '#d3c7b2' }, pat); el('circle', { cx: 11, cy: 2, r: 0.8, fill: '#cdbfa8' }, pat);
  var mk = el('marker', { id: 'tedArrow', viewBox: '0 0 10 10', refX: '8', refY: '5', markerWidth: '7', markerHeight: '7', orient: 'auto' }, defs);
  el('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#b0482f' }, mk);

  var APX = 92, APY = 290;                       // orbital apex
  var RIMX = 455, RIMT = 118, RIMB = 462;        // orbital rim (top / bottom)
  // bony walls: roof and floor, thick wedges
  var bone = el('g', {}, anat);
  el('path', { d: 'M40,104 Q200,60 ' + (RIMX + 40) + ',84 L' + (RIMX + 40) + ',' + (RIMT - 4) + ' Q' + (RIMX + 10) + ',' + (RIMT - 14) + ' ' + RIMX + ',' + RIMT + ' C330,150 190,220 ' + APX + ',' + (APY - 10) + ' L40,' + (APY - 10) + ' Z', fill: 'url(#tedBone)', stroke: '#c8bca7', 'stroke-width': 1.5 }, bone);
  el('path', { d: 'M40,476 Q200,520 ' + (RIMX + 40) + ',496 L' + (RIMX + 40) + ',' + (RIMB + 4) + ' Q' + (RIMX + 10) + ',' + (RIMB + 14) + ' ' + RIMX + ',' + RIMB + ' C330,430 190,360 ' + APX + ',' + (APY + 10) + ' L40,' + (APY + 10) + ' Z', fill: 'url(#tedBone)', stroke: '#c8bca7', 'stroke-width': 1.5 }, bone);
  [].slice.call(bone.querySelectorAll('path')).forEach(function (pth) { el('path', { d: pth.getAttribute('d'), fill: 'url(#tedTrab)', opacity: 0.55 }, bone); });
  // fat cushion: lobules inside the cone
  var fatG = el('g', {}, anat), lob = [], R = rng(7);
  function inCone(x, y) { var t = (x - APX) / (RIMX - APX); var top = lerp(APY - 10, RIMT + 10, Math.pow(t, 0.8)), bot = lerp(APY + 10, RIMB - 10, Math.pow(t, 0.8)); return y > top + 6 && y < bot - 6; }
  for (var k = 0; k < 900 && lob.length < 85; k++) {
    var x = APX + 30 + R() * (RIMX - APX - 40), y = RIMT + R() * (RIMB - RIMT);
    if (!inCone(x, y)) continue;
    var rr = 9 + R() * 9;
    if (lob.some(function (o) { return Math.hypot(o.x - x, o.y - y) < (o.r + rr) * 0.82; })) continue;
    lob.push({ x: x, y: y, r: rr, c: el('circle', { cx: f(x), cy: f(y), r: f(rr), fill: 'url(#tedFat)', stroke: '#dcbc5e', 'stroke-width': 1.2 }, fatG), ph: R() * 6.283 });
  }
  // optic nerve
  var nerve = el('path', { fill: '#f1dfb8', stroke: '#d9c08a', 'stroke-width': 1.5 }, anat);
  // muscles (superior and inferior rectus)
  var musT = el('path', { fill: 'url(#tedMus)', stroke: '#a33b36', 'stroke-width': 1.2 }, anat);
  var musB = el('path', { fill: 'url(#tedMus)', stroke: '#a33b36', 'stroke-width': 1.2 }, anat);
  var strT = el('path', { fill: 'none', stroke: 'rgba(120,28,28,.38)', 'stroke-width': 1 }, anat);
  var strB = el('path', { fill: 'none', stroke: 'rgba(120,28,28,.38)', 'stroke-width': 1 }, anat);
  // immune cells in the fat
  var immG = el('g', {}, anat), imm = [];
  for (k = 0; k < 46; k++) { var o = lob[(R() * lob.length) | 0]; imm.push({ x: o.x + (R() - 0.5) * 18, y: o.y + (R() - 0.5) * 18, t: R() < 0.6, e: el('circle', { r: R() < 0.6 ? 3.6 : 5, fill: R() < 0.6 ? '#e8395f' : '#f08a3c', stroke: '#fff', 'stroke-width': 0.8 }, immG) }); }
  // ghost of the original eye position + arrow
  var ghost = el('circle', { cx: 0, cy: 290, r: 98, fill: 'none', stroke: '#9a8f80', 'stroke-width': 1.5, 'stroke-dasharray': '5 5' }, anat);
  var arrow = el('path', { d: '', stroke: '#b0482f', 'stroke-width': 2.4, fill: 'none', 'marker-end': 'url(#tedArrow)' }, anat);
  // eyeball
  var eye = el('g', {}, anat);
  el('circle', { cx: 0, cy: 0, r: 98, fill: 'url(#tedEye)', stroke: '#9aa3b2', 'stroke-width': 1.8 }, eye);
  el('path', { d: 'M88,-44 Q128,0 88,44', fill: 'rgba(214,236,250,.55)', stroke: '#8fb3c9', 'stroke-width': 1.5 }, eye);          // cornea
  el('ellipse', { cx: 70, cy: 0, rx: 16, ry: 40, fill: '#dfe9f2', stroke: '#9fb7c9', 'stroke-width': 1.2 }, eye);                   // lens
  el('path', { d: 'M86,-44 L80,-15 M86,44 L80,15', stroke: '#3a6fd8', 'stroke-width': 7, 'stroke-linecap': 'round' }, eye);       // iris
  el('ellipse', { cx: 28, cy: -52, rx: 26, ry: 13, fill: '#fff', opacity: 0.75, transform: 'rotate(-28 28 -52)' }, eye);
  el('path', { d: 'M-90,-36 Q-100,0 -90,36', fill: 'none', stroke: '#d36a6a', 'stroke-width': 3, opacity: 0.5 }, eye);             // retina hint
  // eyelids
  var lidT = el('path', { fill: '#efc3ab', stroke: '#cf9c82', 'stroke-width': 1.5 }, anat);
  var lidB = el('path', { fill: '#efc3ab', stroke: '#cf9c82', 'stroke-width': 1.5 }, anat);
  // labels
  var labG = el('g', { 'font-family': 'Helvetica, Arial, sans-serif', 'font-size': small ? 25 : 15, fill: '#3d3a44' }, anat);
  function label(txt, x, y, lx, ly, anchor) {
    var g = el('g', {}, labG);
    el('line', { x1: lx, y1: ly, x2: x, y2: y + (y < ly ? 4 : -12), stroke: '#6b6474', 'stroke-width': 1 }, g);
    el('circle', { cx: lx, cy: ly, r: 2.5, fill: '#6b6474' }, g);
    var t = el('text', { x: x, y: y, 'text-anchor': anchor || 'middle', 'font-weight': 600 }, g); t.textContent = txt;
    return g;
  }
  var L0 = [label('bony socket', 150, 108, 170, 168), label('eye muscle', 300, 112, 300, 178), label('orbital fat', 205, 470, 220, 365), label('optic nerve', 150, 405, 170, 300)];
  var L1 = [label(small ? 'thicker muscles' : 'muscles thicken', 250, 104, 290, 172), label('fat expands', 215, 478, 225, 372), label(small ? 'immune cells' : 'immune cells move in', 335, 528, 330, 410), label(small ? 'eye forward' : 'eye pushed forward', small ? 500 : 520, 100, 535, 195)];
  // zoom box (shown just before the zoom)
  var zbox = el('rect', { x: 170, y: 250, width: 120, height: 112, rx: 6, fill: 'none', stroke: '#b0482f', 'stroke-width': 2.2, 'stroke-dasharray': '6 4' }, anat);

  function drawAnat(s, zoomT) {
    var ex = lerp(352, 400, s), ey = 290;
    eye.setAttribute('transform', 'translate(' + f(ex) + ',' + ey + ')');
    ghost.setAttribute('cx', 352); ghost.setAttribute('opacity', f(clamp((s - 0.4) / 0.6)));
    arrow.setAttribute('d', 'M' + 470 + ',196 L' + f(470 + 44 * s) + ',196'); arrow.setAttribute('opacity', f(clamp((s - 0.5) / 0.5)));
    // muscles: spindle from apex to eye, belly grows
    function spindle(sign) {
      var x0 = APX + 18, y0 = APY + sign * 8, x1 = ex - 12, y1 = ey + sign * 84;
      var b = lerp(13, 30, s), mx = lerp(x0, x1, 0.55), my = lerp(y0, y1, 0.55) - sign * 4;
      var nx = -(y1 - y0), ny = (x1 - x0), nl = Math.hypot(nx, ny); nx /= nl; ny /= nl;
      return 'M' + f(x0) + ',' + f(y0) + ' Q' + f(mx + nx * b * 2) + ',' + f(my + ny * b * 2) + ' ' + f(x1) + ',' + f(y1 - sign * 6) +
        ' L' + f(x1) + ',' + f(y1 + sign * 6) + ' Q' + f(mx - nx * b * 2) + ',' + f(my - ny * b * 2) + ' ' + f(x0) + ',' + f(y0 + sign * 2) + ' Z';
    }
    musT.setAttribute('d', spindle(-1)); musB.setAttribute('d', spindle(1));
    function fibers(sign) {
      var x0 = APX + 22, y0 = APY + sign * 9, x1 = ex - 16, y1 = ey + sign * 84;
      var b = lerp(13, 30, s), mx = lerp(x0, x1, 0.55), my = lerp(y0, y1, 0.55) - sign * 4, d = '';
      var nx = -(y1 - y0), ny = (x1 - x0), nl = Math.hypot(nx, ny); nx /= nl; ny /= nl;
      for (var j = -2; j <= 2; j++) { var o = j * b * 0.55; d += 'M' + f(x0) + ',' + f(y0) + ' Q' + f(mx + nx * o) + ',' + f(my + ny * o) + ' ' + f(x1) + ',' + f(y1) + ' '; }
      return d;
    }
    strT.setAttribute('d', fibers(-1)); strB.setAttribute('d', fibers(1));
    nerve.setAttribute('d', 'M' + APX + ',' + (APY - 9) + ' C' + 180 + ',' + (APY - 16) + ' ' + f(ex - 160) + ',' + (ey - 2) + ' ' + f(ex - 92) + ',' + (ey - 13) +
      ' L' + f(ex - 92) + ',' + (ey + 13) + ' C' + f(ex - 160) + ',' + (ey + 2) + ' 180,' + (APY + 16) + ' ' + APX + ',' + (APY + 9) + ' Z');
    // fat lobules swell and push forward
    lob.forEach(function (o) { var t = (o.x - APX) / (RIMX - APX); o.c.setAttribute('cx', f(o.x + s * 26 * t)); o.c.setAttribute('r', f(o.r * (1 + 0.22 * s) * (1 + 0.015 * Math.sin(CLOCK * 0.9 + o.ph)))); });
    imm.forEach(function (o, i) { var t = (o.x - APX) / (RIMX - APX); var ph = i * 1.7; o.e.setAttribute('cx', f(o.x + s * 26 * t + Math.sin(CLOCK * 0.8 + ph) * 4)); o.e.setAttribute('cy', f(o.y + Math.cos(CLOCK * 0.6 + ph) * 4)); o.e.setAttribute('opacity', f(clamp(s * 1.6 - (i % 7) * 0.08))); });
    // eyelids at the rim; the eye pushes past them
    lidT.setAttribute('d', 'M' + RIMX + ',' + (RIMT + 2) + ' C' + (RIMX + 50) + ',' + (RIMT + 10) + ' ' + f(ex + 112) + ',' + (ey - 120) + ' ' + f(ex + 104) + ',' + (ey - 38) + ' L' + f(ex + 92) + ',' + (ey - 40) + ' C' + f(ex + 96) + ',' + (ey - 104) + ' ' + (RIMX + 30) + ',' + (RIMT + 22) + ' ' + RIMX + ',' + (RIMT + 18) + ' Z');
    lidB.setAttribute('d', 'M' + RIMX + ',' + (RIMB - 2) + ' C' + (RIMX + 50) + ',' + (RIMB - 10) + ' ' + f(ex + 112) + ',' + (ey + 120) + ' ' + f(ex + 104) + ',' + (ey + 42) + ' L' + f(ex + 92) + ',' + (ey + 44) + ' C' + f(ex + 96) + ',' + (ey + 104) + ' ' + (RIMX + 30) + ',' + (RIMB - 22) + ' ' + RIMX + ',' + (RIMB - 18) + ' Z');
    var a0 = clamp(1 - s * 2.5) * clamp(1 - zoomT * 4), a1 = clamp((s - 0.5) * 2) * clamp(1 - zoomT * 4);
    L0.forEach(function (g) { g.setAttribute('opacity', f(a0)); });
    L1.forEach(function (g) { g.setAttribute('opacity', f(a1)); });
    zbox.setAttribute('opacity', f(clamp(zoomT * 5) * clamp(1 - (zoomT - 0.5) * 3)));
    // zoom: viewBox from full frame to the boxed fat region
    var z = ease(zoomT), vx = lerp(0, 170, z), vy = lerp(0, 250, z), vw = lerp(W, 120, z), vh = lerp(H, 112, z);
    anat.setAttribute('viewBox', f(vx) + ' ' + f(vy) + ' ' + f(vw) + ' ' + f(vh));
    anat.style.opacity = f(clamp(1 - (zoomT - 0.55) / 0.35));
  }

  /* ---------------- tissue (histology-style drawing) ---------------- */
  var tis = el('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'ted-svg ted-tis', preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true' }, host);
  function cellGlyphs(parent, seed, box, p) {
    var r = rng(seed), g = el('g', {}, parent), x0 = box[0], y0 = box[1], bw = box[2], bh = box[3];
    el('rect', { x: x0, y: y0, width: bw, height: bh, rx: 10, fill: '#fbf1dc', stroke: '#e6d3ac', 'stroke-width': 1.2 }, g);
    var clip = 'tclip' + seed; var cp = el('clipPath', { id: clip }, g); el('rect', { x: x0, y: y0, width: bw, height: bh, rx: 10 }, cp);
    var inner = el('g', { 'clip-path': 'url(#' + clip + ')' }, g);
    // fat cells: packed rounded cells on a jittered hex grid
    var ar = p.adiR, dx = ar * 1.78, dy = ar * 1.55, row = 0, cells = [];
    for (var yy = y0 - ar; yy < y0 + bh + ar; yy += dy, row++) for (var xx = x0 - ar + (row % 2 ? dx / 2 : 0); xx < x0 + bw + ar; xx += dx) cells.push([xx + (r() - 0.5) * ar * 0.35, yy + (r() - 0.5) * ar * 0.35]);
    cells.forEach(function (c) {
      var rad = ar * (0.82 + r() * 0.22);
      el('circle', { cx: f(c[0]), cy: f(c[1]), r: f(rad), fill: '#fff8e3', stroke: '#e0c27a', 'stroke-width': 2.2 }, inner);
      var a = r() * 6.283; el('ellipse', { cx: f(c[0] + Math.cos(a) * rad * 0.86), cy: f(c[1] + Math.sin(a) * rad * 0.86), rx: 4.5, ry: 2.2, fill: '#8a6d3b', transform: 'rotate(' + f(a * 57.3 + 90) + ' ' + f(c[0] + Math.cos(a) * rad * 0.86) + ' ' + f(c[1] + Math.sin(a) * rad * 0.86) + ')' }, inner);
    });
    // a septum band across the tissue: collagen fibers + fibroblasts sit here
    var sy = y0 + bh * (0.35 + r() * 0.3), band = el('g', {}, inner);
    el('path', { d: 'M' + (x0 - 10) + ',' + f(sy - p.septW) + ' C' + f(x0 + bw * 0.3) + ',' + f(sy - p.septW - 18) + ' ' + f(x0 + bw * 0.7) + ',' + f(sy - p.septW + 18) + ' ' + (x0 + bw + 10) + ',' + f(sy - p.septW) + ' L' + (x0 + bw + 10) + ',' + f(sy + p.septW) + ' C' + f(x0 + bw * 0.7) + ',' + f(sy + p.septW + 18) + ' ' + f(x0 + bw * 0.3) + ',' + f(sy + p.septW - 18) + ' ' + (x0 - 10) + ',' + f(sy + p.septW) + ' Z', fill: '#f3e3cf', stroke: 'none' }, band);
    for (var k = 0; k < p.fibers; k++) {
      var off = (r() - 0.5) * p.septW * 1.7;
      el('path', { d: 'M' + (x0 - 10) + ',' + f(sy + off) + ' C' + f(x0 + bw * 0.3) + ',' + f(sy + off - 18 + (r() - 0.5) * 8) + ' ' + f(x0 + bw * 0.7) + ',' + f(sy + off + 18 + (r() - 0.5) * 8) + ' ' + (x0 + bw + 10) + ',' + f(sy + off), fill: 'none', stroke: '#8fb5dc', 'stroke-width': 1.3, opacity: 0.85 }, band);
    }
    function onSeptum(t) { var x = x0 + bw * t, u = t, yy = sy + (-18 * 3 * u * (1 - u) * (1 - u) + 18 * 3 * u * u * (1 - u)) * 0.9; return [x, yy]; }
    for (k = 0; k < p.fib; k++) {
      var q = onSeptum(0.05 + r() * 0.9), off2 = (r() - 0.5) * p.septW * 1.2, L = 26 + r() * 12, ang = (r() - 0.5) * 0.5;
      var cx = q[0], cy = q[1] + off2, ca = Math.cos(ang), sa = Math.sin(ang);
      el('path', { d: 'M' + f(cx - ca * L) + ',' + f(cy - sa * L) + ' Q' + f(cx - sa * 7) + ',' + f(cy + ca * 7) + ' ' + f(cx + ca * L) + ',' + f(cy + sa * L) + ' Q' + f(cx + sa * 7) + ',' + f(cy - ca * 7) + ' ' + f(cx - ca * L) + ',' + f(cy - sa * L) + ' Z', fill: '#2bb3a0', stroke: '#15806f', 'stroke-width': 1 }, inner);
      el('ellipse', { cx: f(cx), cy: f(cy), rx: 7, ry: 3, fill: '#0f5e52', transform: 'rotate(' + f(ang * 57.3) + ' ' + f(cx) + ' ' + f(cy) + ')' }, inner);
    }
    // a small vessel with red cells
    var vy = y0 + bh * 0.82, vg = el('g', {}, inner);
    el('path', { d: 'M' + (x0 - 10) + ',' + f(vy) + ' Q' + f(x0 + bw / 2) + ',' + f(vy - 30) + ' ' + (x0 + bw + 10) + ',' + f(vy - 8), fill: 'none', stroke: '#e7a3a3', 'stroke-width': 24, 'stroke-linecap': 'round' }, vg);
    el('path', { d: 'M' + (x0 - 10) + ',' + f(vy) + ' Q' + f(x0 + bw / 2) + ',' + f(vy - 30) + ' ' + (x0 + bw + 10) + ',' + f(vy - 8), fill: 'none', stroke: '#fbe0dc', 'stroke-width': 16, 'stroke-linecap': 'round' }, vg);
    for (k = 0; k < 9; k++) { ANIM.push({ kind: 'rbc', e: el('ellipse', { rx: 5, ry: 3.4, fill: '#d64545' }, vg), t0: k / 9, x0: x0, bw: bw, vy: vy }); }
    // immune cells
    for (k = 0; k < p.tc; k++) { var tx = x0 + 12 + r() * (bw - 24), ty = y0 + 12 + r() * (bh - 24), tg = el('g', {}, inner); el('circle', { cx: 0, cy: 0, r: 7, fill: '#ff5c7f', stroke: '#c22a4d', 'stroke-width': 1.2 }, tg); el('circle', { cx: 0.8, cy: -0.6, r: 4.6, fill: '#9c1d3a' }, tg); ANIM.push({ kind: 'crawl', e: tg, x: tx, y: ty, ph: r() * 6.283, amp: 7, sp: 0.5 + r() * 0.4 }); }
    for (k = 0; k < p.mac; k++) {
      var mx = x0 + 14 + r() * (bw - 28), my = y0 + 14 + r() * (bh - 28), pts = [];
      var mg = el('g', {}, inner);
      for (var j = 0; j < 9; j++) { var aa = j / 9 * 6.283, rad2 = 10 + r() * 6 + (j % 3 === 0 ? 5 : 0); pts.push(f(Math.cos(aa) * rad2) + ',' + f(Math.sin(aa) * rad2)); }
      el('polygon', { points: pts.join(' '), fill: '#f6a25b', stroke: '#c86a1f', 'stroke-width': 1.2, 'stroke-linejoin': 'round' }, mg);
      el('path', { d: 'M-5,-2 q5,-6 10,0 q-5,7 -10,0', fill: '#8a4510' }, mg);
      ANIM.push({ kind: 'crawl', e: mg, x: mx, y: my, ph: r() * 6.283, amp: 4, sp: 0.3 + r() * 0.2, rot: 1 });
    }
    return g;
  }
  var single = el('g', {}, tis);
  cellGlyphs(single, 11, [40, 40, 520, 470], { adiR: 34, septW: 20, fibers: 7, fib: 9, tc: 16, mac: 8 });
  var tlabG = el('g', { 'font-family': 'Helvetica, Arial, sans-serif', 'font-size': small ? 24 : 14, 'font-weight': 600, fill: '#3d3a44' }, single);
  function tl(txt, x, y) { var t = el('text', { x: x, y: y, 'paint-order': 'stroke', stroke: '#fbf1dc', 'stroke-width': 4 }, tlabG); t.textContent = txt; }
  tl('fat cells', 60, 78); tl(small ? 'fibroblasts' : 'fibroblasts in a scar-like band', small ? 330 : 300, 70); tl(small ? 'immune cells' : 'T cells and macrophages', small ? 360 : 330, 498);

  var split = el('g', {}, tis);
  var states = [['Active', { adiR: 25, septW: 12, fibers: 4, fib: 5, tc: 14, mac: 7 }], ['Dormant', { adiR: 21, septW: 24, fibers: 12, fib: 9, tc: 2, mac: 2 }], ['After teprotumumab', { adiR: 19, septW: 12, fibers: 5, fib: 3, tc: 2, mac: 1 }]];
  states.forEach(function (st, i) {
    var bx = 18 + i * 194, bw = 178;
    cellGlyphs(split, 21 + i, [bx, 92, bw, 380], st[1]);
    var t = el('text', { x: bx + bw / 2, y: 70, 'text-anchor': 'middle', 'font-family': 'Helvetica, Arial, sans-serif', 'font-size': small ? 17 : 16, 'font-weight': 700, fill: ['#c22a4d', '#6b6474', '#15806f'][i] }, split); t.textContent = st[0];
  });
  var q = el('text', { x: W / 2, y: 512, 'text-anchor': 'middle', 'font-family': 'Fraunces, Georgia, serif', 'font-style': 'italic', 'font-size': 19, fill: '#3d3a44' }, split); q.textContent = 'Do their cells differ, gene by gene?';

  // two readouts from the same nucleus
  var multi = el('g', { 'font-family': 'Helvetica, Arial, sans-serif' }, tis);
  var hdr = [['cell', 70], ['gene expression', 250], ['open chromatin', 465]];
  hdr.forEach(function (h) { var t = el('text', { x: h[1], y: 58, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, fill: '#3d3a44', 'letter-spacing': '.04em' }, multi); t.textContent = h[0].toUpperCase(); });
  var rowsDef = [['T cell', '#ff5c7f', 'CD3E', 0], ['Macrophage', '#f6a25b', 'CD68', 1], ['Fibroblast', '#2bb3a0', 'PDGFRA', 2], ['Fat cell', '#e0c27a', 'ADIPOQ', 3]];
  var rr2 = rng(5);
  rowsDef.forEach(function (rw, i) {
    var y = 110 + i * 108, g = el('g', {}, multi);
    el('rect', { x: 20, y: y - 38, width: 560, height: 92, rx: 12, fill: i % 2 ? '#fbf6ec' : '#f7efe0' }, g);
    // icon
    if (i === 3) el('circle', { cx: 70, cy: y + 8, r: 26, fill: '#fff8e3', stroke: rw[1], 'stroke-width': 3 }, g);
    else if (i === 2) el('ellipse', { cx: 70, cy: y + 8, rx: 34, ry: 9, fill: rw[1] }, g);
    else el('circle', { cx: 70, cy: y + 8, r: i === 1 ? 18 : 13, fill: rw[1] }, g);
    var nm = el('text', { x: 70, y: y + 48, 'text-anchor': 'middle', 'font-size': 12.5, fill: '#5f5a66' }, g); nm.textContent = rw[0];
    // expression bars: 6 genes, the marker high
    for (var b = 0; b < 6; b++) {
      var hgt = b === rw[3] + 1 ? 52 : 6 + rr2() * 16;
      el('rect', { x: 170 + b * 28, y: f(y + 34 - hgt), width: 18, height: f(hgt), rx: 3, fill: b === rw[3] + 1 ? rw[1] : '#cfc7bb' }, g);
    }
    var gn = el('text', { x: 170 + (rw[3] + 1) * 28 + 9, y: f(y + 34 - 58), 'text-anchor': 'middle', 'font-size': 11.5, 'font-weight': 700, fill: '#3d3a44' }, g); gn.textContent = rw[2];
    // chromatin track: baseline with peaks, one opened near the marker
    var px = [], base = y + 34;
    for (var s2 = 0; s2 <= 60; s2++) { var xx2 = 370 + s2 * 3.4, hh = 2 + rr2() * 4; var pk = Math.abs(s2 - (10 + rw[3] * 12)) < 3 ? 40 * (1 - Math.abs(s2 - (10 + rw[3] * 12)) / 3) : 0; px.push(f(xx2) + ',' + f(base - hh - pk)); }
    el('polyline', { points: f(370) + ',' + base + ' ' + px.join(' ') + ' ' + f(370 + 60 * 3.4) + ',' + base, fill: '#d9cff3', stroke: '#7a62d6', 'stroke-width': 1.5, 'stroke-linejoin': 'round' }, g);
    el('line', { x1: 370, y1: base, x2: 574, y2: base, stroke: '#a69cc0', 'stroke-width': 1 }, g);
  });
  var foot = el('text', { x: W / 2, y: 548, 'text-anchor': 'middle', 'font-family': 'Fraunces, Georgia, serif', 'font-style': 'italic', 'font-size': 17, fill: '#3d3a44' }, multi); foot.textContent = 'Both readouts come from the same nucleus.';

  function drawTis(a, splitT, multiT) {
    tis.style.opacity = f(a);
    single.setAttribute('opacity', f((1 - splitT) * (1 - multiT)));
    split.setAttribute('opacity', f(splitT * (1 - multiT)));
    multi.setAttribute('opacity', f(multiT));
  }

  /* ---------------- scroll ---------------- */
  // per step: swell, zoom, tissue, split, multi
  var ST = { 0: [0, 0, 0, 0, 0], 1: [1, 0, 0, 0, 0], 2: [1, 1, 1, 0, 0], 3: [1, 1, 1, 1, 0], 4: [1, 1, 1, 0, 1] };
  var LEG = {
    orbit: '<span><i style="background:#d9645f"></i>eye muscle</span><span><i style="background:#f8e6a6"></i>orbital fat</span><span><i style="background:#f1dfb8"></i>optic nerve</span>',
    ted: '<span><i style="background:#e8395f"></i>T cells</span><span><i style="background:#f08a3c"></i>macrophages</span><span><i style="background:#d9645f"></i>thickened muscle</span>',
    tissue: '<span><i style="background:#2bb3a0"></i>fibroblasts</span><span><i style="background:#fff3cf;border:1px solid #e0c27a"></i>fat cells</span><span><i style="background:#ff5c7f"></i>T cells</span><span><i style="background:#f6a25b"></i>macrophages</span><span><i style="background:#8fb5dc"></i>collagen</span>',
    states: '<span>Illustration of the question, not results</span>',
    multi: '<span><i style="background:#7a62d6"></i>chromatin peaks</span><span>Marker genes shown for orientation only</span>'
  };
  var stops = [].slice.call(root.querySelectorAll('[data-v]')), lastKey = '', lastL = '';
  function vec(v) { return ST[v] || ST[0]; }
  function update() {
    var mid = window.innerHeight * (small ? 0.68 : 0.5), k = 0, t = 0;
    var cs = stops.map(function (s) { var b = s.getBoundingClientRect(); return b.top + b.height / 2; });
    if (mid <= cs[0]) { k = 0; t = 0; } else if (mid >= cs[cs.length - 1]) { k = cs.length - 2; t = 1; }
    else for (var i = 0; i < cs.length - 1; i++) if (mid >= cs[i] && mid < cs[i + 1]) { k = i; t = (mid - cs[i]) / (cs[i + 1] - cs[i]); break; }
    var tt = ease(clamp((t - 0.2) / 0.6)), sa = stops[k], sb = stops[k + 1] || sa, A = vec(+sa.dataset.v), B = vec(+sb.dataset.v), P = A.map(function (a, j) { return lerp(a, B[j], tt); });
    // the zoom runs ahead of the tissue fade so the eye flies in first
    drawAnat(P[0], P[1]);
    drawTis(clamp((P[2] - 0.55) / 0.4), P[3], P[4]);
    var near = tt < 0.5 ? sa : sb;
    stops.forEach(function (s) { s.classList.toggle('on', s === near); });
    var key = near.dataset.t + '|' + near.dataset.a; if (key !== lastKey) { lastKey = key; badge.innerHTML = '<b>' + near.dataset.t + '</b><span>' + near.dataset.a + '</span>'; }
    var lk = near.dataset.l; if (lk !== lastL) { lastL = lk; legend.innerHTML = LEG[lk] || ''; }
  }
  function animTissue() {
    ANIM.forEach(function (a) {
      if (a.kind === 'rbc') { var t = (a.t0 + CLOCK * 0.06) % 1, x = a.x0 + a.bw * t, y = (1 - t) * (1 - t) * a.vy + 2 * t * (1 - t) * (a.vy - 30) + t * t * (a.vy - 8); a.e.setAttribute('cx', f(x)); a.e.setAttribute('cy', f(y)); }
      else { var dx = Math.sin(CLOCK * a.sp + a.ph) * a.amp, dy = Math.cos(CLOCK * a.sp * 0.8 + a.ph * 1.3) * a.amp * 0.7; a.e.setAttribute('transform', 'translate(' + f(a.x + dx) + ',' + f(a.y + dy) + ')' + (a.rot ? ' rotate(' + f(Math.sin(CLOCK * 0.7 + a.ph) * 25) + ')' : '')); }
    });
  }
  var visible = true, last = 0;
  function loop(ts) {
    if (!last) last = ts; CLOCK += Math.min(ts - last, 60) / 1000; last = ts;
    update(); animTissue();
    if (visible && !reduce) requestAnimationFrame(loop); else running = false;
  }
  var running = false;
  function wake() { if (!running && !reduce) { running = true; last = 0; requestAnimationFrame(loop); } }
  if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; if (visible) wake(); }).observe(root);
  var ticking = false;
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(function () { ticking = false; update(); }); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update(); animTissue(); wake();
})();
