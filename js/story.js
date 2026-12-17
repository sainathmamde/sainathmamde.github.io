/* Scroll story: one illustrative cell atlas that changes view as each chapter scrolls in.
   Synthetic data generated from a seed; it shows the idea, not a real dataset. */
(function () {
  var root = document.querySelector('.story');
  if (!root) return;
  var cv = root.querySelector('canvas'), ctx = cv.getContext('2d');
  var chaps = [].slice.call(root.querySelectorAll('.chap'));
  var tabs = [].slice.call(root.querySelectorAll('.story-tabs button'));
  var legend = root.querySelector('.story-legend');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var r = rng(1207);
  function gauss() { var u = 1 - r(), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185 * v); }
  function hex(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }

  // name, centre, axis angle, length, width, share, colour
  var TYPES = [
    ['Hepatocytes',    [ 0.00,  0.05],  0.35, 0.62, 0.075, 0.30, '#a99be0'],
    ['Endothelial',    [ 0.62, -0.48],  1.20, 0.34, 0.060, 0.13, '#7fd6c8'],
    ['Kupffer cells',  [-0.62, -0.42],  0.50, 0.26, 0.055, 0.10, '#e6c86a'],
    ['Stellate cells', [-0.70,  0.42],  1.40, 0.26, 0.050, 0.08, '#e8899a'],
    ['Cholangiocytes', [ 0.74,  0.50],  0.90, 0.16, 0.045, 0.05, '#9ad9a8'],
    ['T & NK cells',   [-0.05, -0.80], -0.20, 0.26, 0.050, 0.10, '#6fa8dc'],
    ['B cells',        [-0.88, -0.02],  1.00, 0.14, 0.040, 0.06, '#f2a7c3'],
    ['Monocytes',      [ 0.20,  0.78],  0.20, 0.20, 0.045, 0.06, '#f0b08a']
  ];
  var N = window.innerWidth < 700 ? 3200 : 5200;
  var P = [], tot = TYPES.reduce(function (s, t) { return s + t[5]; }, 0);
  TYPES.forEach(function (t, ti) {
    var m = Math.round(N * t[5] / tot), ca = Math.cos(t[2]), sa = Math.sin(t[2]);
    for (var i = 0; i < m; i++) {
      var u = Math.max(-1, Math.min(1, gauss() * 0.45)) * t[3], w = t[4] * (1 - Math.abs(u / t[3]) * 0.4);
      var a = gauss() * w, b = gauss() * w;
      var sen = r() < 0.022;
      // p16-like marker: often missed in senescent cells, sometimes on in healthy ones
      var mk = sen ? (r() < 0.35 ? 0.55 + r() * 0.45 : r() * 0.12) : (r() < 0.07 ? 0.45 + r() * 0.55 : r() * 0.12);
      var pr = sen ? 0.72 + r() * 0.28 : (r() < 0.03 ? 0.3 + r() * 0.25 : r() * 0.12);
      P.push({ x: t[1][0] + ca * u - sa * a, y: t[1][1] + sa * u + ca * a + b * 0.3, t: ti, sen: sen, mk: mk, pr: pr });
    }
  });
  // draw senescent cells last so they sit on top
  P.sort(function (p, q) { return p.sen - q.sen; });

  var VIR = ['#440154', '#3b528b', '#21918c', '#5ec962', '#fde725'].map(hex);
  function viridis(v) {
    v = Math.max(0, Math.min(1, v)) * 4; var i = Math.min(3, Math.floor(v)), f = v - i, a = VIR[i], b = VIR[i + 1];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  }
  var TC = TYPES.map(function (t) { return hex(t[6]); }), SEN = hex('#ff5a3c'), GREY = [70, 66, 84];

  // each view returns [r,g,b,alpha,radius] for a cell
  var VIEWS = [
    function (p) { var c = TC[p.t]; return p.sen ? [SEN[0], SEN[1], SEN[2], 1, 2.6] : [c[0], c[1], c[2], 0.42, 1.25]; },
    function (p) { var c = viridis(p.mk); return [c[0], c[1], c[2], 0.25 + p.mk * 0.75, 1.25 + p.mk * 0.9]; },
    function (p) { var v = p.pr, c = [GREY[0] + (SEN[0] - GREY[0]) * v, GREY[1] + (SEN[1] - GREY[1]) * v, GREY[2] + (SEN[2] - GREY[2]) * v]; return [c[0], c[1], c[2], 0.35 + v * 0.65, 1.2 + v * 1.4]; },
    function (p) { var c = TC[p.t]; return [c[0], c[1], c[2], 0.8, 1.3]; }
  ];
  var LEG = [
    '<span><i style="background:#ff5a3c"></i>senescent cells</span><span><i style="background:linear-gradient(90deg,#a99be0,#7fd6c8,#e6c86a)"></i>other cells, by type</span>',
    '<span><i style="background:linear-gradient(90deg,#440154,#21918c,#fde725)"></i>one marker (p16), low → high</span>',
    '<span><i style="background:linear-gradient(90deg,#46424f,#ff5a3c)"></i>SenLearner probability, 0 → 1</span>',
    '<span><i class="ok">✓</i>label backed by its markers</span>'
  ];

  var state = 0, from = VIEWS.map(function () { return null; }), cur = P.map(VIEWS[0]), start = 0, dur = reduce ? 0 : 700, prev = cur;
  var W = 0, H = 0, dpr = 1;
  function resize() {
    var b = cv.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = b.width; H = b.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); draw(1);
  }
  function xy(p) { var s = Math.min(W, H) * (W < 500 ? 0.4 : 0.44); return [W / 2 + p.x * s * (W > H * 1.15 ? 1.15 : 1), H / 2 - (W < 500 ? 8 : 0) + p.y * s]; }
  function draw(f) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    var tgt = P.map(VIEWS[state]);
    for (var i = 0; i < P.length; i++) {
      var a = prev[i], b = tgt[i], q = xy(P[i]);
      var cr = a[0] + (b[0] - a[0]) * f, cg = a[1] + (b[1] - a[1]) * f, cb = a[2] + (b[2] - a[2]) * f,
          al = a[3] + (b[3] - a[3]) * f, rad = a[4] + (b[4] - a[4]) * f;
      ctx.fillStyle = 'rgba(' + (cr | 0) + ',' + (cg | 0) + ',' + (cb | 0) + ',' + al.toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(q[0], q[1], rad, 0, 6.2832); ctx.fill();
      if (f === 1) cur[i] = b;
    }
    if (state === 3) labels(f);
  }
  function labels(f) {
    ctx.globalAlpha = f; ctx.textAlign = 'center';
    TYPES.forEach(function (t) {
      var q = xy({ x: t[1][0], y: t[1][1] }), txt = t[0], fs = W < 420 ? 10.5 : 12;
      ctx.font = '600 ' + fs + 'px Helvetica, Arial, sans-serif';
      var w = ctx.measureText(txt).width + 30;
      ctx.fillStyle = 'rgba(12,10,18,.78)'; ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(q[0] - w / 2, q[1] - 11, w, 22, 11); else ctx.rect(q[0] - w / 2, q[1] - 11, w, 22);
      ctx.fill();
      ctx.fillStyle = '#5ec962'; ctx.fillText('✓', q[0] - w / 2 + 11, q[1] + 4);
      ctx.fillStyle = '#fff'; ctx.fillText(txt, q[0] + 7, q[1] + 4);
    });
    ctx.globalAlpha = 1;
  }
  function go(s) {
    if (s === state) return;
    prev = cur.slice(); state = s; start = performance.now();
    chaps.forEach(function (c, i) { c.classList.toggle('on', i === s); });
    tabs.forEach(function (b, i) { b.setAttribute('aria-pressed', i === s ? 'true' : 'false'); });
    legend.innerHTML = LEG[s];
    if (!dur) { draw(1); return; }
    requestAnimationFrame(function tick(now) {
      var f = Math.min(1, (now - start) / dur); f = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2;
      draw(f); if (f < 1) requestAnimationFrame(tick);
    });
  }
  legend.innerHTML = LEG[0]; chaps[0].classList.add('on');
  tabs.forEach(function (b, i) { b.addEventListener('click', function () {
    go(i); var c = chaps[i]; if (c) c.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
  }); });
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) go(chaps.indexOf(e.target)); });
    }, { rootMargin: '-45% 0px -45% 0px' });
    chaps.forEach(function (c) { io.observe(c); });
  }
  window.addEventListener('resize', resize);
  resize();
})();
