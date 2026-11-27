/* Draws a decorative, UMAP-like single-cell embedding on a <canvas>.
   Deterministic (seeded), so it looks the same on every load. */
(function () {
  var VIRIDIS = ["#440154", "#482878", "#3e4989", "#31688e", "#26828e",
                 "#1f9e89", "#35b779", "#6ece58", "#b5de2b", "#fde725"];

  function rng(seed) {             // mulberry32
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gauss(r) {
    var u = 1 - r(), v = r();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  // clusters in a 0..1 box: [cx, cy, sx, sy, angle, n, colorIndex, curve]
  var CLUSTERS = [
    [0.30, 0.22, 0.075, 0.035, 0.5, 520, 0, 0.0],
    [0.52, 0.12, 0.050, 0.040, -0.3, 360, 1, 0.0],
    [0.70, 0.30, 0.060, 0.030, 1.1, 430, 3, 0.0],
    [0.80, 0.18, 0.030, 0.022, 0.2, 140, 2, 0.0],
    [0.18, 0.46, 0.060, 0.045, -0.6, 480, 8, 0.0],
    [0.38, 0.55, 0.080, 0.030, 0.25, 600, 5, 0.6],
    [0.58, 0.50, 0.065, 0.030, -0.15, 520, 4, -0.5],
    [0.83, 0.55, 0.040, 0.070, 0.1, 460, 6, 0.0],
    [0.72, 0.78, 0.050, 0.050, 0.6, 520, 9, 0.0],
    [0.46, 0.80, 0.040, 0.025, -0.4, 220, 7, 0.0],
    [0.10, 0.70, 0.022, 0.018, 0.0, 90, 2, 0.0],
    [0.92, 0.84, 0.020, 0.016, 0.0, 70, 8, 0.0],
    [0.26, 0.84, 0.026, 0.020, 0.3, 110, 6, 0.0]
  ];
  // thin bridges between clusters (trajectories)
  var BRIDGES = [[4, 5, 140, 8], [5, 6, 160, 5], [6, 7, 120, 6], [7, 8, 120, 7], [2, 6, 90, 4], [0, 4, 70, 3]];

  function points(seed, target) {
    var r = rng(seed), pts = [];
    var base = 0; CLUSTERS.forEach(function (c) { base += c[5]; }); BRIDGES.forEach(function (b) { base += b[2]; });
    var k = (target || 5500) / (base + 160);
    CLUSTERS.forEach(function (c) {
      var ca = Math.cos(c[4]), sa = Math.sin(c[4]);
      for (var i = 0, n = Math.round(c[5] * k); i < n; i++) {
        var x = gauss(r) * c[2], y = gauss(r) * c[3];
        y += c[7] * (x * x) * 18;                 // bend into an arc
        pts.push([c[0] + x * ca - y * sa, c[1] + x * sa + y * ca, c[6]]);
      }
    });
    BRIDGES.forEach(function (b) {
      var A = CLUSTERS[b[0]], B = CLUSTERS[b[1]];
      for (var i = 0, n = Math.round(b[2] * k); i < n; i++) {
        var t = r(), w = 0.012;
        pts.push([A[0] + (B[0] - A[0]) * t + gauss(r) * w,
                  A[1] + (B[1] - A[1]) * t + gauss(r) * w,
                  t < 0.5 ? A[6] : B[6]]);
      }
    });
    for (var q = 0, nb = 260; q < nb; q++) pts.push([r(), r(), Math.floor(r() * 10)]); // sparse background cells
    return pts;
  }

  function draw(canvas, opts) {
    opts = opts || {};
    var dpr = window.devicePixelRatio || 1;
    var w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    var ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);
    var pad = Math.min(w, h) * 0.04;
    var n = opts.n || +canvas.getAttribute("data-n") || 100000;
    var size = opts.size || Math.max(0.45, Math.min(w, h) / 800);
    var pts = points(opts.seed || 7, n);
    ctx.globalAlpha = opts.alpha || 0.8;
    var byColor = VIRIDIS.map(function () { return []; });
    pts.forEach(function (p) { byColor[p[2]].push(p); });
    byColor.forEach(function (list, ci) {          // one path per colour: fast for 100k points
      ctx.fillStyle = VIRIDIS[ci];
      ctx.beginPath();
      for (var i = 0; i < list.length; i++) {
        var x = pad + list[i][0] * (w - 2 * pad), y = pad + list[i][1] * (h - 2 * pad);
        ctx.moveTo(x + size, y);
        ctx.arc(x, y, size, 0, 6.2832);
      }
      ctx.fill();
    });
  }

  window.drawUMAP = draw;
  function init() {
    document.querySelectorAll("canvas[data-umap]").forEach(function (c) { draw(c); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
  var t; window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(init, 150); });
})();
