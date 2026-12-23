/* Scroll stories for single papers: a point cloud that morphs between illustrative 3D scenes as you scroll.
   Same rendering idea as organs3d.js (home page), but small and self-contained, one scene per page:
   <section class="story" data-scene="endolysosome|microglia|chromatin"> with [data-v] steps. */
(function () {
  var root = document.querySelector('.story[data-scene]');
  if (!root) return;
  var scene = root.dataset.scene;
  var frame = root.querySelector('.story-frame'), cv = frame.querySelector('canvas');
  var legend = root.querySelector('.story-legend'), badge = root.querySelector('.story-age');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var small = window.matchMedia('(max-width: 700px)').matches;
  var gl = cv.getContext('webgl', { antialias: true, premultipliedAlpha: true, alpha: true });
  if (!gl) { frame.classList.add('nogl'); return; }

  function rng(seed) { var s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  var r = rng(9127);
  function g() { var u = 1 - r(), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185 * v); }
  function hex(h) { return [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]; }
  function pick(w) { var s = 0, i, x = r() * w.reduce(function (a, b) { return a + b; }, 0); for (i = 0; i < w.length; i++) { s += w[i]; if (x < s) return i; } return w.length - 1; }
  function unit() { var x = g(), y = g(), z = g(), n = Math.hypot(x, y, z) || 1; return [x / n, y / n, z / n]; }
  function add(a, b, k) { k = k == null ? 1 : k; return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }
  function lerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function onSphere(c, rad) { return add(c, unit(), rad); }
  function inBall(c, rad) { return add(c, unit(), rad * Math.cbrt(r())); }
  function jit(p, s) { return [p[0] + g() * s, p[1] + g() * s, p[2] + g() * s]; }
  function bez(a, b, c, t) { var u = 1 - t; return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1], u * u * a[2] + 2 * u * t * b[2] + t * t * c[2]]; }

  var N = small ? 8000 : 18000;
  var P = [], V = {}, SC = null;

  function view(fn) {
    var pos = new Float32Array(N * 3), col = new Float32Array(N * 4), siz = new Float32Array(N);
    for (var i = 0; i < N; i++) {
      var o = fn(P[i], i); pos.set(o[0], i * 3);
      var a = o[2]; col[i * 4] = o[1][0] * a; col[i * 4 + 1] = o[1][1] * a; col[i * 4 + 2] = o[1][2] * a; col[i * 4 + 3] = a; siz[i] = a > 0 ? o[3] : 0;
    }
    return { pos: pos, col: col, siz: siz };
  }

  /* ============ scene: endolysosomal risk (AD genetics) ============ */
  function sceneEndo() {
    var C = { dna: hex('#7d7896'), locus: hex('#fde725'), neu: hex('#a58bf0'), nuc: hex('#5b6bd6'), endo: hex('#5ad17a'), lyso: hex('#ff8a3d'), mic: hex('#ffbe0b'),
              ast: hex('#49c1b3'), ves: hex('#e0475e'), nrx: hex('#ff6fcf'), vegf: hex('#7fb1e0'), cyt: hex('#cfc8ea') };
    var ROLE = ['mem', 'nuc', 'endo', 'lyso', 'locus', 'bg'], RW = [46, 10, 12, 9, 5, 18];
    // genome: a long double helix with 13 risk loci
    var LOCI = []; for (var k = 0; k < 13; k++) LOCI.push(-1.15 + 2.3 * (k + 0.5) / 13 + (r() - 0.5) * 0.08);
    function helix(x, strand) { var a = x * 9 + strand * Math.PI; return [x, 0.05 * Math.sin(x * 2.2) + 0.13 * Math.cos(a), 0.13 * Math.sin(a)]; }
    // neuron: soma, branching dendrites, an axon
    var SOMA = [0, 0.08, 0], SR = 0.3;
    var DEND = []; for (k = 0; k < 6; k++) { var an = -0.3 + k * 0.72 + (r() - 0.5) * 0.3, d = [Math.cos(an), Math.sin(an) * 0.9 + 0.35, (r() - 0.5) * 0.8], dn = Math.hypot(d[0], d[1], d[2]); d = [d[0] / dn, d[1] / dn, d[2] / dn];
      var a0 = add(SOMA, d, SR * 0.9), mid = add(add(SOMA, d, 0.75), [g() * 0.12, g() * 0.12, g() * 0.1]), end = add(add(SOMA, d, 1.15), [g() * 0.15, g() * 0.15, g() * 0.12]);
      DEND.push([a0, mid, end]); DEND.push([mid, add(mid, [g() * 0.25, 0.2 + r() * 0.2, g() * 0.2]), add(mid, [g() * 0.45, 0.35 + r() * 0.3, g() * 0.3])]); }
    var AXON = [add(SOMA, [0.05, -SR, 0]), [0.25, -0.75, 0.05], [0.6, -1.05, -0.05]];
    function neuMem() { var u = r(); if (u < 0.42) return onSphere(SOMA, SR * (0.97 + 0.03 * r())); if (u < 0.86) { var b = DEND[(r() * DEND.length) | 0], t = r(); return jit(bez(b[0], b[1], b[2], t), 0.012 * (1.4 - t)); } return jit(bez(AXON[0], AXON[1], AXON[2], r()), 0.01); }
    function vesicles(n, rad, seed) { var rr = rng(seed), out = []; while (out.length < n) { var q = [SOMA[0] + (rr() - 0.5) * 0.4, SOMA[1] + (rr() - 0.5) * 0.4, SOMA[2] + (rr() - 0.5) * 0.4]; if (Math.hypot(q[0] - SOMA[0], q[1] - SOMA[1], q[2] - SOMA[2]) > SR - rad - 0.02) continue; if (Math.hypot(q[0] - NUC[0], q[1] - NUC[1], q[2] - NUC[2]) < 0.14 + rad) continue; out.push(q); } return out; }
    var NUC = [-0.05, 0.12, 0.02];
    var EL = vesicles(6, 0.03, 11), EH = vesicles(13, 0.045, 12);
    // microglia: small soma, many ramified processes, lysosomes
    var MS = [0, 0, 0], MR = 0.16, MP = [];
    for (k = 0; k < 9; k++) { var dm = unit(); dm[1] *= 0.8; var s0 = add(MS, dm, MR * 0.9), m1 = add(add(MS, dm, 0.5), jit([0, 0, 0], 0.1)), e1 = add(add(MS, dm, 0.95), jit([0, 0, 0], 0.15));
      MP.push([s0, m1, e1]); for (var j = 0; j < 2; j++) MP.push([m1, add(m1, jit([0, 0, 0], 0.18)), add(m1, jit(dm, 0.25), 0.4)]); }
    function micMem() { if (r() < 0.35) return onSphere(MS, MR * (0.96 + 0.04 * r())); var b = MP[(r() * MP.length) | 0], t = r(); return jit(bez(b[0], b[1], b[2], t), 0.008 * (1.3 - t)); }
    function lyso(n, rad, seed) { var rr = rng(seed), out = []; while (out.length < n) { var q = [(rr() - 0.5) * 0.26, (rr() - 0.5) * 0.26, (rr() - 0.5) * 0.26]; if (Math.hypot(q[0], q[1], q[2]) < MR - rad - 0.01 && Math.hypot(q[0] - 0.03, q[1] - 0.04, q[2]) > 0.07 + rad * 0.5) out.push(q); else if (out.length < n && rr() < 0.02) out.push([(rr() - 0.5) * 0.08, -0.08, 0.05]); } return out; }
    var LL = lyso(7, 0.02, 21), LH = lyso(7, 0.048, 22);
    // communication: four excitatory neurons, an astrocyte, a blood vessel
    var NS = [[-0.75, 0.35, 0.1], [-0.3, 0.55, -0.15], [-0.55, -0.15, -0.1], [-0.1, 0.05, 0.2]], AS = [0.55, 0.15, 0.0];
    var VES = [[0.95, -0.9, 0.1], [0.85, 0.1, 0.0], [1.0, 0.95, -0.1]];
    var NX = [[0, 1], [0, 2], [1, 3], [2, 3], [0, 3], [1, 2]];
    function arc(a, b, lift) { var m = lerp(a, b, 0.5); return [a, add(m, [0, lift, 0.1]), b]; }
    for (var i = 0; i < N; i++) {
      var p = { role: ROLE[pick(RW)] }, ro = p.role;
      // genome
      if (ro === 'locus') { var li = (r() * 13) | 0; p.li = li; p.g = jit(helix(LOCI[li] + (r() - 0.5) * 0.05, r() < 0.5 ? 0 : 1), 0.012); }
      else p.g = jit(helix(-1.25 + 2.5 * r(), r() < 0.5 ? 0 : 1), 0.006);
      // neuron (low/high risk)
      if (ro === 'mem') { p.n = neuMem(); }
      else if (ro === 'nuc') p.n = inBall(NUC, 0.13);
      else if (ro === 'endo') { var e = EL[(r() * EL.length) | 0]; p.nl = onSphere(e, 0.03 * (0.8 + 0.2 * r())); var e2 = EH[(r() * EH.length) | 0]; p.nh = onSphere(e2, 0.045 * (0.8 + 0.2 * r())); p.n = p.nl; }
      else if (ro === 'locus') { var e3 = EH[(r() * EH.length) | 0]; p.nh = onSphere(e3, 0.045 * (0.75 + 0.25 * r())); p.nl = inBall(NUC, 0.1); p.n = p.nl; }
      else p.n = r() < 0.5 ? inBall(SOMA, SR * 0.9) : neuMem();
      // microglia (low/high risk)
      if (ro === 'lyso') { var l1 = LL[(r() * LL.length) | 0], l2 = LH[(r() * LH.length) | 0]; p.ml = onSphere(l1, 0.022 * (0.8 + 0.2 * r())); p.mh = onSphere(l2, 0.045 * (0.75 + 0.25 * r())); }
      else if (ro === 'nuc') { p.ml = p.mh = jit([0.03, 0.04, 0], 0.035); }
      else { p.ml = p.mh = micMem(); }
      // communication
      if (ro === 'mem' || ro === 'nuc') { var u = r(); p.c = u < 0.6 ? jit(onSphere(NS[(r() * 4) | 0], 0.11), 0.005) : (u < 0.92 ? (function () { var b = [AS, add(AS, jit([0, 0, 0], 0.25)), add(AS, unit(), 0.5)]; return r() < 0.3 ? onSphere(AS, 0.12) : jit(bez(b[0], b[1], b[2], r()), 0.008); })() : inBall(NS[(r() * 4) | 0], 0.06)); p.ck = u < 0.6 || u >= 0.92 ? 'neu' : 'ast'; }
      else if (ro === 'endo' || ro === 'locus') { var pr = NX[(r() * NX.length) | 0], A = arc(NS[pr[0]], NS[pr[1]], 0.18); p.c = jit(bez(A[0], A[1], A[2], r()), 0.006); p.ck = 'nrx'; }
      else if (ro === 'lyso') { var B = arc(AS, VES[1], 0.15); p.c = jit(bez(B[0], B[1], B[2], r()), 0.006); p.ck = 'vegf'; }
      else { var t = r(); p.c = jit(bez(VES[0], VES[1], VES[2], t), 0.0) ; p.c = add(p.c, unit(), 0.055); p.ck = 'ves'; }
      P.push(p);
    }
    function genome(p) { return p.role === 'locus' ? [p.g, C.locus, 1, 1.35] : [p.g, C.dna, 0.55, 0.85]; }
    function neuron(p, high) {
      var ro = p.role;
      if (ro === 'mem') return [p.n, C.neu, 0.55, 0.9];
      if (ro === 'nuc') return [p.n, C.nuc, 0.45, 0.9];
      if (ro === 'endo') return [high ? p.nh : p.nl, C.endo, 1, high ? 1.35 : 1.1];
      if (ro === 'locus') return high ? [p.nh, C.endo, 1, 1.35] : [p.nl, C.nuc, 0, 0];
      if (ro === 'lyso') return [p.n || p.ml, C.cyt, 0, 0];
      return [p.n, C.cyt, 0.07, 0.8];
    }
    function microglia(p, high) {
      if (p.role === 'lyso') return [high ? p.mh : p.ml, C.lyso, 1, high ? 1.4 : 1.1];
      if (p.role === 'nuc') return [p.ml, C.nuc, 0.6, 1];
      return [p.ml, C.mic, p.role === 'bg' ? 0.25 : 0.6, 0.85];
    }
    function comm(p) {
      var k = p.ck;
      if (k === 'neu') return [p.c, C.neu, 0.6, 0.9];
      if (k === 'ast') return [p.c, C.ast, 0.7, 0.9];
      if (k === 'nrx') return [p.c, C.nrx, 0.95, 1.05];
      if (k === 'vegf') return [p.c, C.vegf, 0.38, 0.9];
      return [p.c, C.ves, 0.45, 0.9];
    }
    V[0] = view(genome);
    V[1] = view(function (p) { return neuron(p, false); });
    V[2] = view(function (p) { return neuron(p, true); });
    V[3] = view(function (p) { return microglia(p, false); });
    V[4] = view(function (p) { return microglia(p, true); });
    V[5] = view(comm);
    return {
      zoom: { 0: 0.78, 1: 1.15, 2: 1.15, 3: 1.7, 4: 1.7, 5: 0.82 }, cen: { 1: [0, 0.05, 0], 2: [0, 0.05, 0] }, base: 0.35,
      leg: {
        genome: '<span><i style="background:#7d7896"></i>genome</span><span><i style="background:#fde725"></i>13 endolysosomal risk loci</span>',
        neuron: '<span><i style="background:#a58bf0"></i>neuron</span><span><i style="background:#5b6bd6"></i>nucleus</span><span><i style="background:#5ad17a"></i>early endosomes</span>',
        mic: '<span><i style="background:#ffbe0b"></i>microglia</span><span><i style="background:#ff8a3d"></i>lysosomes</span>',
        comm: '<span><i style="background:#a58bf0"></i>excitatory neurons</span><span><i style="background:#ff6fcf"></i>neurexin signaling, up</span><span><i style="background:#49c1b3"></i>astrocyte</span><span><i style="background:#7fb1e0"></i>VEGF signaling to vessels, down</span>'
      }
    };
  }

  /* ============ scene: human microglia states (Nature Aging 2023) ============ */
  function sceneMicroglia() {
    var TY = ['neu', 'oli', 'ast', 'opc', 'vas', 'mic'], TW = [36, 26, 13, 7, 4, 5];
    var TC = { neu: hex('#a58bf0'), oli: hex('#3a86ff'), ast: hex('#49c1b3'), opc: hex('#8fd1ff'), vas: hex('#e0475e'), mic: hex('#ffbe0b') };
    var TPOS = { neu: [-0.5, 0.15, 0], oli: [0.45, 0.3, -0.1], ast: [0.35, -0.4, 0.2], opc: [0.75, -0.05, 0.3], vas: [-0.2, -0.6, -0.25], mic: [-0.75, -0.45, 0.25] };
    // ten states; ids: 0,1 homeostatic (1 = AD-only subpopulation), 2 dystrophic, 3 motile, 4 inflammatory, 5 senescent-like, 6 cell cycle, 7,8 endolysosomal, 9 endolysosomal IRF7 (AD)
    var SW = [30, 4, 9, 8, 9, 7, 5, 9, 9, 10];
    var SCOL = ['#ffd84a', '#fff7cf', '#9aa0b8', '#4fc3f7', '#ff7a59', '#c792ea', '#7ee08a', '#2ec4b6', '#3a86ff', '#ff3d6e'].map(hex);
    var SPOS = [[0, 0, 0], [0.16, 0.2, 0.12], [-0.72, 0.38, -0.2], [-0.62, -0.42, 0.3], [0.1, 0.78, -0.25], [0.55, 0.55, 0.35], [-0.2, -0.8, -0.3], [0.78, -0.12, -0.3], [0.5, -0.62, 0.25], [0.88, 0.32, 0.1]];
    var SR = [0.22, 0.07, 0.13, 0.12, 0.13, 0.11, 0.1, 0.13, 0.13, 0.13];
    function blob(c, rad) { return [c[0] + g() * rad * 0.55, c[1] + g() * rad * 0.55, c[2] + g() * rad * 0.55]; }
    for (var i = 0; i < N; i++) {
      var p = {}, t = TY[pick(TW)], s = pick(SW);
      p.t = t; p.s = s;
      var sub = t === 'neu' ? [g() * 0.12, g() * 0.12, g() * 0.1] : [0, 0, 0];
      p.a = add(blob(TPOS[t], t === 'neu' ? 0.34 : t === 'oli' ? 0.3 : t === 'mic' ? 0.14 : 0.2), sub);
      p.b = inBall([0, 0, 0], 0.72);                         // PU.1-sorted: one big microglia cloud
      p.c = blob(SPOS[s], SR[s] * 1.4);                    // ten states
      if (s <= 1) p.d = p.c;                               // trajectory: homeostatic hub, branches out to each state
      else { var tt = Math.pow(r(), 0.7), mid = add(lerp([0, 0, 0], SPOS[s], 0.5), [(s % 3 - 1) * 0.18, ((s * 7) % 3 - 1) * 0.15, 0.1]); p.d = jit(bez([0, 0, 0], mid, SPOS[s], tt), 0.012 + 0.05 * tt * tt); }
      P.push(p);
    }
    V[0] = view(function (p) { return [p.a, TC[p.t], p.t === 'mic' ? 1 : 0.45, p.t === 'mic' ? 1.25 : 0.85]; });
    V[1] = view(function (p) { return [p.b, TC.mic, 0.55, 0.9]; });
    V[2] = view(function (p) { return [p.c, SCOL[p.s], 0.75, 0.95]; });
    V[3] = view(function (p) { return [p.d, SCOL[p.s], p.s <= 1 ? 0.75 : 0.65, 0.9]; });
    V[4] = view(function (p) {
      if (p.s === 9) return [p.c, SCOL[9], 1, 1.35];
      if (p.s === 1) return [p.c, SCOL[1], 1, 1.3];
      return [p.c, hex('#6b6680'), 0.28, 0.85];
    });
    return {
      zoom: { 0: 0.85, 1: 0.8, 2: 0.82, 3: 0.82, 4: 0.82 }, cen: {}, base: 0.2,
      leg: {
        all: '<span><i style="background:#a58bf0"></i>neurons</span><span><i style="background:#3a86ff"></i>oligodendrocytes</span><span><i style="background:#49c1b3"></i>astrocytes</span><span><i style="background:#ffbe0b"></i>microglia, a small fraction</span>',
        sorted: '<span><i style="background:#ffbe0b"></i>microglia after PU.1 sorting, about 20&times; more</span>',
        states: '<span><i style="background:#ffd84a"></i>homeostatic</span><span><i style="background:linear-gradient(90deg,#2ec4b6,#3a86ff,#ff3d6e)"></i>endolysosomal (new)</span><span><i style="background:linear-gradient(90deg,#9aa0b8,#4fc3f7,#ff7a59,#c792ea,#7ee08a)"></i>dystrophic, motile, inflammatory, senescent-like, cycling</span>',
        ad: '<span><i style="background:#ff3d6e"></i>interferon / IRF7 endolysosomal state, enriched in AD</span><span><i style="background:#fff7cf"></i>homeostatic cells seen almost only in AD</span>'
      }
    };
  }

  /* ============ scene: mouse brain aging, heterochromatin (Cell Reports) ============ */
  function sceneChromatin() {
    // mouse brain from the side: olfactory bulb front (left), cerebrum, cerebellum, brainstem
    var PARTS = [
      { c: [0.0, 0.08, 0], r: [0.62, 0.38, 0.42], w: 60 },     // cerebrum
      { c: [-0.78, -0.02, 0], r: [0.2, 0.13, 0.16], w: 6 },    // olfactory bulbs
      { c: [0.72, -0.02, 0], r: [0.22, 0.24, 0.3], w: 14 },    // cerebellum
      { c: [0.45, -0.32, 0], r: [0.32, 0.12, 0.13], w: 8 }     // brainstem
    ];
    var REG = [ // eight sampled regions (schematic), as boxes in brain coordinates
      function (q) { return q[1] > 0.18 && q[0] < 0.4; },               // cortex, top
      function (q) { return q[0] < -0.6; },                            // olfactory bulb
      function (q) { return q[0] > 0.5 && q[1] > -0.2; },              // cerebellum
      function (q) { return q[0] > 0.25 && q[1] <= -0.2; },            // brainstem
      function (q) { return q[1] > -0.02 && q[0] > 0.0; },             // hippocampus
      function (q) { return q[1] > -0.02 && q[0] <= 0.0; },            // striatum
      function (q) { return q[0] > -0.05; },                           // thalamus
      function () { return true; }                                     // hypothalamus / rest
    ];
    var RCOL = ['#fde725', '#b5de2b', '#6ece58', '#35b779', '#1f9e89', '#26828e', '#31688e', '#3e4989'].map(hex);
    function regionOf(q) { for (var k = 0; k < 8; k++) if (REG[k](q)) return k; return 7; }
    function brainSurf() { var Pt = PARTS[pick(PARTS.map(function (x) { return x.w; }))], u = unit(); return [Pt.c[0] + u[0] * Pt.r[0], Pt.c[1] + u[1] * Pt.r[1], Pt.c[2] + u[2] * Pt.r[2]]; }
    function brainIn() { var Pt = PARTS[pick(PARTS.map(function (x) { return x.w; }))], u = unit(), k = Math.cbrt(r()) * 0.92; return [Pt.c[0] + u[0] * Pt.r[0] * k, Pt.c[1] + u[1] * Pt.r[1] * k, Pt.c[2] + u[2] * Pt.r[2] * k]; }
    var PROG = [[-0.25, 0.02, 0.12], [-0.25, 0.02, -0.12], [0.12, 0.02, 0.16], [0.12, 0.02, -0.16]];   // ventricle walls, dentate gyrus (schematic)
    // nucleus: euchromatin strands, chromocenters (mouse H3K9me3 foci), peripheral heterochromatin
    var NR = 0.78, CCN = [];
    var cr = rng(5); while (CCN.length < 9) { var u0 = [(cr() - 0.5) * 1.1, (cr() - 0.5) * 1.1, (cr() - 0.5) * 1.1]; if (Math.hypot(u0[0], u0[1], u0[2]) < NR * 0.68 && CCN.every(function (c) { return Math.hypot(c[0] - u0[0], c[1] - u0[1], c[2] - u0[2]) > 0.32; })) CCN.push(u0); }
    var STR = []; var sr = rng(8); for (var k = 0; k < 40; k++) { var q = [(sr() - 0.5) * 1.2, (sr() - 0.5) * 1.2, (sr() - 0.5) * 1.2], path = [q]; for (var j = 0; j < 22; j++) { q = [q[0] + (sr() - 0.5) * 0.14, q[1] + (sr() - 0.5) * 0.14, q[2] + (sr() - 0.5) * 0.14]; var n = Math.hypot(q[0], q[1], q[2]); if (n > NR * 0.85) q = [q[0] * 0.8, q[1] * 0.8, q[2] * 0.8]; path.push(q); } STR.push(path); }
    function strandPt() { var s = STR[(r() * STR.length) | 0], f = r() * (s.length - 1), i0 = f | 0; return jit(lerp(s[i0], s[i0 + 1], f - i0), 0.012); }
    var NROLE = ['eu', 'cc', 'rim', 'env', 'tf', 'ap1', 'te'], NW = [44, 22, 12, 10, 5, 5, 2];
    for (var i = 0; i < N; i++) {
      var p = {}, nr = NROLE[pick(NW)];
      p.nr = nr;
      var surf = r() < 0.7;
      p.b = surf ? brainSurf() : brainIn(); p.reg = regionOf(p.b); p.surf = surf;
      p.prog = !surf && r() < 0.09; if (p.prog) p.b = jit(PROG[(r() * 4) | 0], 0.05);
      // nucleus, young and old
      if (nr === 'eu' || nr === 'tf' || nr === 'ap1') { p.y = strandPt(); p.o = p.y; }
      else if (nr === 'cc' || nr === 'te') { var c = CCN[(r() * CCN.length) | 0]; p.y = inBall(c, 0.075); p.o = inBall(c, 0.2 + 0.08 * r()); if (nr === 'te') p.o = inBall(c, 0.3); }
      else if (nr === 'rim') { var uu = unit(), rad = NR * (0.9 + 0.06 * r()); p.y = [uu[0] * rad, uu[1] * rad, uu[2] * rad]; p.o = r() < 0.55 ? p.y : [uu[0] * rad * 0.8, uu[1] * rad * 0.8, uu[2] * rad * 0.8]; }
      else { var ue = unit(); p.y = p.o = [ue[0] * NR, ue[1] * NR, ue[2] * NR]; }
      P.push(p);
    }
    var NC = { eu: hex('#49c1b3'), cc: hex('#d65bd1'), rim: hex('#b04aa8'), env: hex('#cfc8ea'), tf: hex('#3a86ff'), ap1: hex('#ff8a3d'), te: hex('#fff6b0') };
    function brain(p, old) {
      if (p.prog) return [p.b, hex('#7fffd4'), old ? 0.12 : 1, old ? 0.9 : 1.35];
      return [p.b, RCOL[p.reg], p.surf ? 0.5 : 0.22, 0.85];
    }
    function nucleus(p, stage) {   // stage 0 young, 1 TF shift, 2 heterochromatin unravels
      var nr = p.nr;
      if (nr === 'env') return [p.y, NC.env, 0.14, 0.8];
      if (nr === 'eu') return [p.y, NC.eu, 0.33, 0.85];
      if (nr === 'tf') return [p.y, NC.tf, stage ? 0.25 : 1, stage ? 0.9 : 1.3];
      if (nr === 'ap1') return [p.y, NC.ap1, stage ? 1 : 0, 1.3];
      if (nr === 'cc') return stage === 2 ? [p.o, NC.cc, 0.35, 0.95] : [p.y, NC.cc, 0.95, 1.05];
      if (nr === 'rim') return stage === 2 ? [p.o, NC.rim, 0.35, 0.9] : [p.y, NC.rim, 0.7, 0.95];
      if (nr === 'te') return stage === 2 ? [p.o, NC.te, 1, 1.45] : [p.y, NC.cc, 0.95, 1.05];
      return [p.y, NC.eu, 0.3, 0.85];
    }
    V[0] = view(function (p) { return brain(p, false); });
    V[1] = view(function (p) { return brain(p, true); });
    V[2] = view(function (p) { return nucleus(p, 0); });
    V[3] = view(function (p) { return nucleus(p, 1); });
    V[4] = view(function (p) { return nucleus(p, 2); });
    return {
      zoom: { 0: 0.95, 1: 0.95, 2: 0.95, 3: 0.95, 4: 0.95 }, cen: {}, base: 0.25,
      leg: {
        regions: '<span><i style="background:linear-gradient(90deg,#fde725,#6ece58,#1f9e89,#31688e,#3e4989)"></i>8 sampled regions</span><span><i style="background:#7fffd4"></i>progenitor cells</span>',
        nucleus: '<span><i style="background:#49c1b3"></i>open chromatin</span><span><i style="background:#d65bd1"></i>H3K9me3 heterochromatin</span><span><i style="background:#3a86ff"></i>identity TF sites</span><span><i style="background:#ff8a3d"></i>AP-1 sites</span>',
        te: '<span><i style="background:#d65bd1"></i>heterochromatin, loosening</span><span><i style="background:#fff6b0"></i>transposable elements switching on</span><span><i style="background:#ff8a3d"></i>AP-1 sites</span>'
      }
    };
  }

  /* ============ scene: thyroid eye disease, the orbit and its tissue ============ */
  function sceneOrbit() {
    var C = { wall: hex('#8a8398'), eye: hex('#e9eef5'), iris: hex('#3a86ff'), pupil: hex('#14121c'), nerve: hex('#f2d28c'), mus: hex('#e0475e'), fat: hex('#fde725'),
              tcell: hex('#ff3d6e'), mac: hex('#ff8a3d'), fib: hex('#21c4a8'), adi: hex('#f6d743'), ves: hex('#c0394e'), col: hex('#7fb1e0'), atac: hex('#a58bf0') };
    var APEX = [-0.95, 0, 0];
    function orbitR(x) { return 0.08 + 0.55 * Math.max(0, (x - APEX[0]) / 1.4); }     // cone radius along x
    function eyeOf(ted) { return { c: [ted ? 0.47 : 0.25, 0, 0], r: 0.32 }; }
    var MUS = [[0, 1], [0, -1], [1, 0], [-1, 0]];                                         // up, down, two sides (y, z)
    function muscle(ted, k, t, a) {   // point on a rectus muscle band
      var E = eyeOf(ted), d = MUS[k], th = ted ? 0.075 : 0.035;
      var end = [E.c[0] + 0.02, d[0] * 0.33, d[1] * 0.33], st = [APEX[0] + 0.05, d[0] * 0.05, d[1] * 0.05];
      var p = lerp(st, end, t), bulge = Math.sin(Math.PI * t) * (ted ? 1.35 : 1);
      var w = th * bulge * (0.5 + 0.5 * Math.cos(a)), h = th * 2.2 * bulge * Math.sin(a) * 0.5;
      var nrm = [0, d[0], d[1]], side = [0, -d[1], d[0]];
      return add(add(p, nrm, w), side, h);
    }
    function inFat(ted) {  // a point in the fat cushion behind the eye, inside the cone
      var E = eyeOf(ted);
      for (var k = 0; k < 40; k++) {
        var x = APEX[0] + 0.1 + r() * (E.c[0] + 0.05 - APEX[0] - 0.1), R = orbitR(x) * (ted ? 1.06 : 0.95);
        var a = r() * 6.283, rr = R * Math.sqrt(r()), q = [x, rr * Math.cos(a), rr * Math.sin(a)];
        if (Math.hypot(q[0] - E.c[0], q[1], q[2]) < E.r + 0.02) continue;
        if (Math.hypot(q[1], q[2]) < 0.05) continue;
        return q;
      }
      return [APEX[0] + 0.3, 0.1, 0.1];
    }
    // ---------- tissue patches: lists of cells ----------
    function patch(seed, cx, w, h, d, n) {
      var rr = rng(seed), cells = [], k;
      function P() { return [cx + (rr() - 0.5) * w, (rr() - 0.5) * h, (rr() - 0.5) * d]; }
      for (k = 0; k < n.adi; k++) cells.push({ t: 'adi', c: P(), r: 0.07 + rr() * 0.05 });
      for (k = 0; k < n.fib; k++) { var ang = (rr() - 0.5) * (n.align ? 0.5 : 3), dir = [Math.cos(ang), Math.sin(ang) * 0.6, (rr() - 0.5) * 0.4]; cells.push({ t: 'fib', c: P(), d: dir, l: 0.07 + rr() * 0.04 }); }
      for (k = 0; k < n.col; k++) { var y0 = (rr() - 0.5) * h; cells.push({ t: 'col', a: [cx - w / 2, y0, (rr() - 0.5) * d], b: [cx + w / 2, y0 + (rr() - 0.5) * 0.25, (rr() - 0.5) * d] }); }
      for (k = 0; k < n.tc; k++) cells.push({ t: 'tcell', c: P(), r: 0.022 });
      for (k = 0; k < n.mac; k++) cells.push({ t: 'mac', c: P(), r: 0.035 });
      cells.push({ t: 'ves', a: [cx - w / 2, -h * 0.15, 0], b: [cx + w / 2, h * 0.2, 0.05], r: 0.035 });
      return cells;
    }
    var BUD = { adi: 34, fib: 10, col: 14, tcell: 3, mac: 5, ves: 60 };
    function layout(cells) { var cum = [], s = 0; cells.forEach(function (c) { s += BUD[c.t]; cum.push(s); }); return { cells: cells, cum: cum, tot: s }; }
    function cellAt(L, u) { var x = u * L.tot, lo = 0, hi = L.cum.length - 1; while (lo < hi) { var m = (lo + hi) >> 1; if (L.cum[m] < x) lo = m + 1; else hi = m; } return L.cells[lo]; }
    function cellPt(c) {
      if (c.t === 'adi') return onSphere(c.c, c.r * (0.96 + 0.04 * r()));
      if (c.t === 'fib') { var t = (r() - 0.5) * 2; return jit(add(c.c, c.d, t * c.l), 0.008 * (1.2 - Math.abs(t))); }
      if (c.t === 'col') return jit(lerp(c.a, c.b, r()), 0.006);
      if (c.t === 'ves') return add(lerp(c.a, c.b, r()), unit(), c.r);
      return inBall(c.c, c.r);
    }
    var ACT = layout(patch(31, 0, 1.7, 1.0, 0.45, { adi: 16, fib: 22, col: 3, tc: 34, mac: 18 }));
    var S3 = [layout(patch(41, -1.2, 0.85, 0.95, 0.4, { adi: 9, fib: 12, col: 2, tc: 22, mac: 11 })),
              layout(patch(42, 0, 0.85, 0.95, 0.4, { adi: 6, fib: 16, col: 9, tc: 5, mac: 4, align: 1 })),
              layout(patch(43, 1.2, 0.85, 0.95, 0.4, { adi: 5, fib: 12, col: 4, tc: 4, mac: 3 }))];
    var ROLE = ['wall', 'eye', 'iris', 'nerve', 'mus', 'fat', 'imm'], RW = [14, 18, 3, 4, 20, 38, 2.2];
    for (var i = 0; i < N; i++) {
      var p = { role: ROLE[pick(RW)], u: r(), u2: r(), s3: (r() * 3) | 0 };
      var ro = p.role;
      if (ro === 'wall') { var x = APEX[0] + r() * 1.42, a = r() * 6.283, R = orbitR(x) + 0.02; p.h = p.t = [x, R * Math.cos(a), R * Math.sin(a)]; }
      else if (ro === 'eye' || ro === 'iris') {
        var uu = unit(); if (ro === 'iris') { var aa = r() * 6.283, rad = 0.06 + 0.1 * Math.sqrt(r()); uu = [Math.sqrt(1 - rad * rad / 0.1024) , rad / 0.32 * Math.cos(aa), rad / 0.32 * Math.sin(aa)]; p.pup = rad < 0.085; }
        p.uu = uu; p.h = add(eyeOf(0).c, uu, 0.32); p.t = add(eyeOf(1).c, uu, 0.32);
      }
      else if (ro === 'nerve') { var tn = r(), aN = r() * 6.283; p.h = add(lerp(APEX, add(eyeOf(0).c, [-0.32, 0, 0]), tn), [0, Math.cos(aN), Math.sin(aN)], 0.03); p.t = add(lerp(APEX, add(eyeOf(1).c, [-0.32, 0, 0]), tn), [0, Math.cos(aN), Math.sin(aN)], 0.034); }
      else if (ro === 'mus') { var k = (r() * 4) | 0, tm = r(), am = r() * 6.283; p.h = muscle(0, k, tm, am); p.t = muscle(1, k, tm, am); }
      else { p.h = inFat(0); p.t = inFat(1); }
      // tissue views
      var c1 = cellAt(ACT, p.u); p.z1 = cellPt(c1); p.k1 = c1.t; p.cc1 = c1.c || lerp(c1.a, c1.b, 0.5);
      var L3 = S3[p.s3], c3 = cellAt(L3, p.u2); p.z3 = cellPt(c3); p.k3 = c3.t;
      P.push(p);
    }
    function orbit(p, ted) {
      var ro = p.role, q = ted ? p.t : p.h;
      if (ro === 'wall') return [q, C.wall, 0.2, 0.8];
      if (ro === 'eye') return [q, C.eye, p.uu[0] > 0.2 ? 0.55 : 0.3, 0.9];
      if (ro === 'iris') return [q, p.pup ? C.pupil : C.iris, 1, 1.1];
      if (ro === 'nerve') return [q, C.nerve, 0.8, 0.9];
      if (ro === 'mus') return [q, C.mus, ted ? 0.85 : 0.75, ted ? 1.0 : 0.9];
      if (ro === 'imm') return ted ? [q, (p.u < 0.6 ? C.tcell : C.mac), 1, 1.45] : [q, C.fat, 0.26, 0.75];
      return [q, C.fat, ted ? 0.34 : 0.26, ted ? 0.85 : 0.75];
    }
    var KC = { adi: C.adi, fib: C.fib, col: C.col, tcell: C.tcell, mac: C.mac, ves: C.ves };
    var KA = { adi: 0.45, fib: 0.95, col: 0.35, tcell: 1, mac: 1, ves: 0.55 };
    var KS = { adi: 0.85, fib: 1.05, col: 0.8, tcell: 1.35, mac: 1.3, ves: 0.85 };
    V[0] = view(function (p) { return orbit(p, false); });
    V[1] = view(function (p) { return orbit(p, true); });
    V[2] = view(function (p) { return [p.z1, KC[p.k1], KA[p.k1], KS[p.k1]]; });
    V[3] = view(function (p) { return [p.z3, KC[p.k3], KA[p.k3], KS[p.k3]]; });
    V[4] = view(function (p) {   // same cells, two layers: RNA above, chromatin below, linked
      var k = p.k1, q = p.z1, c = p.cc1;
      if (p.u2 < 0.44) return [[q[0], q[1] * 0.45 + 0.42, q[2] * 0.5], KC[k], KA[k], KS[k]];
      if (p.u2 < 0.88) { var j = [q[0], q[1] * 0.45 - 0.42, q[2] * 0.5]; return [j, (k === 'tcell' || k === 'mac' || k === 'fib') ? C.atac : hex('#5b5470'), (k === 'col' || k === 'ves') ? 0.2 : 0.75, 0.95]; }
      if (k === 'tcell' || k === 'mac' || k === 'fib') { var t = r(); return [[c[0], (c[1] * 0.45 + 0.42) * t + (c[1] * 0.45 - 0.42) * (1 - t), c[2] * 0.5], hex('#cfc8ea'), 0.18, 0.6]; }
      return [q, C.col, 0, 0];
    });
    return {
      zoom: { 0: 1.05, 1: 1.0, 2: 0.95, 3: 0.6, 4: 0.95 }, cen: { 0: [-0.2, 0, 0], 1: [-0.12, 0, 0] }, base: 0.3,
      leg: {
        orbit: '<span><i style="background:#e9eef5"></i>eye</span><span><i style="background:#e0475e"></i>eye muscles</span><span><i style="background:#fde725"></i>orbital fat</span><span><i style="background:#f2d28c"></i>optic nerve</span>',
        ted: '<span><i style="background:#e0475e"></i>swollen muscles</span><span><i style="background:#fde725"></i>expanded fat</span><span><i style="background:#ff3d6e"></i>T cells</span><span><i style="background:#ff8a3d"></i>macrophages</span>',
        tissue: '<span><i style="background:#21c4a8"></i>fibroblasts</span><span><i style="background:#f6d743"></i>fat cells</span><span><i style="background:#ff3d6e"></i>T cells</span><span><i style="background:#ff8a3d"></i>macrophages</span><span><i style="background:#7fb1e0"></i>scar-like fibers</span>',
        states: '<span>active</span><span>&middot; dormant</span><span>&middot; after teprotumumab</span><span><i style="background:#21c4a8"></i>fibroblasts</span><span><i style="background:#ff3d6e"></i>immune cells</span>',
        multi: '<span><i style="background:linear-gradient(90deg,#21c4a8,#ff3d6e)"></i>gene expression (top)</span><span><i style="background:#a58bf0"></i>open chromatin (bottom), same cells</span>'
      }
    };
  }

  SC = scene === 'orbit' ? sceneOrbit() : scene === 'endolysosome' ? sceneEndo() : scene === 'microglia' ? sceneMicroglia() : sceneChromatin();

  /* ---------- WebGL ---------- */
  var vs = 'attribute vec3 p;attribute vec4 c;attribute float s;uniform float a;uniform float t;uniform float asp;uniform float sz;uniform float sc;uniform vec3 ctr;varying vec4 vc;varying float va;' +
    'void main(){vec3 pp=p-ctr;float ca=cos(a),sa=sin(a);vec3 q=vec3(ca*pp.x+sa*pp.z,pp.y,-sa*pp.x+ca*pp.z);' +
    'float ct=cos(t),st=sin(t);q=vec3(q.x,ct*q.y-st*q.z,st*q.y+ct*q.z);' +
    'float d=3.4;float k=d/(d-q.z);gl_Position=vec4(q.x*k*sc/asp,q.y*k*sc,0.0,1.0);' +
    'gl_PointSize=sz*k*s;vc=c;va=0.5+0.5*clamp((q.z+1.2)/2.4,0.0,1.0);}';
  var fs = 'precision mediump float;varying vec4 vc;varying float va;void main(){vec2 d=gl_PointCoord-0.5;float r=length(d);if(r>0.5)discard;' +
    'float m=(1.0-smoothstep(0.3,0.5,r))*va;gl_FragColor=vc*m;}';
  function sh(type, src) { var x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); return x; }
  var prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { frame.classList.add('nogl'); return; }
  gl.useProgram(prog);
  var first = V[0];
  var cur = { pos: new Float32Array(first.pos), col: new Float32Array(first.col), siz: new Float32Array(first.siz) };
  function mk(arr, name, n) {
    var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.DYNAMIC_DRAW);
    var loc = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0); return b;
  }
  var bP = mk(cur.pos, 'p', 3), bC = mk(cur.col, 'c', 4), bS = mk(cur.siz, 's', 1);
  function upload() {
    gl.bindBuffer(gl.ARRAY_BUFFER, bP); gl.bufferSubData(gl.ARRAY_BUFFER, 0, cur.pos);
    gl.bindBuffer(gl.ARRAY_BUFFER, bC); gl.bufferSubData(gl.ARRAY_BUFFER, 0, cur.col);
    gl.bindBuffer(gl.ARRAY_BUFFER, bS); gl.bufferSubData(gl.ARRAY_BUFFER, 0, cur.siz);
  }
  var U = {}; ['a', 't', 'asp', 'sz', 'sc', 'ctr'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
  gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);

  var W = 0, H = 0, dpr = 1;
  function resize() { var b = cv.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, 2); W = b.width; H = b.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); gl.viewport(0, 0, cv.width, cv.height); }

  /* ---------- scroll ---------- */
  var stops = [].slice.call(root.querySelectorAll('[data-v]'));
  var angle = 0, base = SC.base, clock = 0, tilt = 0.2, scale = 0.85, ctr = [0, 0, 0], dragging = false, dx0 = 0, a0 = 0, drag = 0, visible = true, last = 0;
  function zoomOf(v) { return SC.zoom[v] || 0.85; }
  function cenOf(v) { return SC.cen[v] || [0, 0, 0]; }
  var curA = -1, curB = -1, curT = -1, lastKey = '';
  function blend(a, b, t) {
    if (a === curA && b === curB && Math.abs(t - curT) < 0.002) return;
    curA = a; curB = b; curT = t;
    var A = V[a], B = V[b], n, e = t * t * (3 - 2 * t);
    for (n = 0; n < N * 3; n++) cur.pos[n] = A.pos[n] + (B.pos[n] - A.pos[n]) * e;
    for (n = 0; n < N * 4; n++) cur.col[n] = A.col[n] + (B.col[n] - A.col[n]) * e;
    for (n = 0; n < N; n++) cur.siz[n] = A.siz[n] + (B.siz[n] - A.siz[n]) * e;
    scale = zoomOf(a) + (zoomOf(b) - zoomOf(a)) * e;
    ctr = lerp(cenOf(a), cenOf(b), e);
    upload();
  }
  function fromScroll() {
    var mid = window.innerHeight * (small ? 0.68 : 0.5), i, k = 0, t = 0;
    var cs = stops.map(function (s) { var b = s.getBoundingClientRect(); return b.top + b.height / 2; });
    if (mid <= cs[0]) { k = 0; t = 0; }
    else if (mid >= cs[cs.length - 1]) { k = cs.length - 2; t = 1; }
    else for (i = 0; i < cs.length - 1; i++) if (mid >= cs[i] && mid < cs[i + 1]) { k = i; t = (mid - cs[i]) / (cs[i + 1] - cs[i]); break; }
    var tt = Math.max(0, Math.min(1, (t - 0.25) / 0.5));
    var sa = stops[k], sb = stops[k + 1] || sa, near = tt < 0.5 ? sa : sb;
    blend(+sa.dataset.v, +sb.dataset.v, tt);
    stops.forEach(function (s) { s.classList.toggle('on', s === near); });
    var ttl = near.dataset.t, val = near.dataset.a;
    if (sa.dataset.n && sb.dataset.n && sa.dataset.t === sb.dataset.t) { var nv = Math.round(+sa.dataset.n + (+sb.dataset.n - +sa.dataset.n) * tt); val = nv + (sa.dataset.u === 'm' ? ' months' : ''); }
    var bk = ttl + '|' + val; if (bk !== lastKey) { lastKey = bk; badge.innerHTML = '<b>' + ttl + '</b><span>' + val + '</span>'; }
    var lk = near.dataset.l; if (lk && legend.dataset.k !== lk) { legend.dataset.k = lk; legend.innerHTML = SC.leg[lk] || ''; }
  }
  function draw(ts) {
    if (!last) last = ts;
    var dt = Math.min(ts - last, 50); last = ts;
    if (!reduce && !dragging) { clock += dt * 0.0003; angle = base + drag + 0.4 * Math.sin(clock); }
    fromScroll();
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(U.a, angle); gl.uniform1f(U.t, tilt); gl.uniform1f(U.asp, W / H); gl.uniform1f(U.sc, W / H < 1 ? scale * 0.92 : scale); gl.uniform3f(U.ctr, ctr[0], ctr[1], ctr[2]);
    gl.uniform1f(U.sz, (small ? 2.5 : 2.8) * dpr);
    gl.drawArrays(gl.POINTS, 0, N);
    if (visible) requestAnimationFrame(draw); else running = false;
  }
  var running = false;
  function wake() { if (!running) { running = true; last = 0; requestAnimationFrame(draw); } }
  if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; if (visible) wake(); }).observe(root);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) wake(); });
  cv.addEventListener('pointerdown', function (e) { dragging = true; dx0 = e.clientX; a0 = angle; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', function (e) { if (dragging) angle = a0 + (e.clientX - dx0) * 0.008; });
  function endDrag() { if (dragging) { dragging = false; drag = angle - base - 0.4 * Math.sin(clock); } }
  cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);
  window.addEventListener('resize', resize);
  resize(); wake();
})();
