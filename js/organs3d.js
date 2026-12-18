/* Scroll story in 3D: a mouse liver aging from 4 to 30 months, the human hippocampus aging,
   then SenLearner's view and the agent's labelled clusters. One pool of points morphs between
   views. Illustrative models: liver proportions follow our data; the rest is schematic. */
(function () {
  var root = document.querySelector('.story');
  if (!root) return;
  var frame = root.querySelector('.story-frame'), cv = frame.querySelector('canvas');
  var chaps = [].slice.call(root.querySelectorAll('.chap'));
  var tabs = [].slice.call(root.querySelectorAll('.story-tabs button'));
  var legend = root.querySelector('.story-legend'), badge = root.querySelector('.story-age');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var small = window.matchMedia('(max-width: 700px)').matches;
  var gl = cv.getContext('webgl', { antialias: true, premultipliedAlpha: true, alpha: true });
  if (!gl) { frame.classList.add('nogl'); return; }

  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var r = rng(4230);
  function g() { var u = 1 - r(), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185 * v); }
  function hex(h) { return [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]; }
  function pick(w) { var s = 0, i, x = r() * w.reduce(function (a, b) { return a + b; }, 0); for (i = 0; i < w.length; i++) { s += w[i]; if (x < s) return i; } return w.length - 1; }

  var N = small ? 9000 : 22000;
  var C = {
    hep: hex('#49c1b3'), endo: hex('#4d6fa8'), stel: hex('#4d6fa8'), chol: hex('#4d6fa8'), mye: hex('#ffbe0b'), lym: hex('#ffbe0b'),
    sen: hex('#ff4b2b'), grey: hex('#6b6680'),
    neu: hex('#a58bf0'), ast: hex('#49c1b3'), oli: hex('#4d6fa8'), mic: hex('#ffbe0b'), mono: hex('#ff4b2b'), mdm: hex('#fff176'), ves: hex('#b8324a'), shell: hex('#8a84a8'), ink: hex('#d6e9ff'), lsh: hex('#b06a5e')
  };

  /* ---------- shapes ---------- */
  function lprof(x) {
    var t = Math.max(0, 1 - Math.pow((x + 0.18) / 1.02, 2));
    var top = 0.04 + 0.38 * Math.pow(t, 0.55) - 0.16 * Math.max(0, x - 0.15);
    var bot = -0.30 + 0.26 * Math.min(1, Math.max(0, (x + 0.2) / 1.1)) + 0.10 * Math.exp(-Math.pow((x - 0.12) / 0.07, 2)) - 0.05 * Math.exp(-Math.pow((x + 0.55) / 0.3, 2));
    var w = 0.62 * Math.pow(t, 0.5) * (x > 0.2 ? 1 - 0.35 * (x - 0.2) : 1);
    return [top, bot, w];
  }
  function lmetric(x, y, z) {
    if (x < -1.2 || x > 0.84) return 9;
    var p = lprof(x), yc = (p[0] + p[1]) / 2, hy = (p[0] - p[1]) / 2;
    if (hy <= 0.01 || p[2] <= 0.01) return 9;
    var a = (y - yc) / hy, b = z / p[2]; return a * a + b * b;
  }
  function inLiver(x, y, z) { return lmetric(x, y, z) < 1; }
  function liverPoint(surf) {
    for (;;) {
      var x = -1.2 + r() * 2.04, y = -0.4 + r() * 0.85, z = -0.65 + r() * 1.3, m = lmetric(x, y, z);
      if (m < 1 && (!surf || m > 0.78)) return [x, y, z];
    }
  }
  // portal tree: a few branching curves running through the liver
  var vessels = [];
  (function () {
    var roots = [[-0.05, -0.18, 0.05]];
    function branch(p, dir, len, depth) {
      var pts = [], q = p.slice(), d = dir.slice();
      for (var i = 0; i < 26; i++) {
        d[0] += g() * 0.08; d[1] += g() * 0.05; d[2] += g() * 0.08;
        var L = Math.hypot(d[0], d[1], d[2]); d = [d[0] / L, d[1] / L, d[2] / L];
        q = [q[0] + d[0] * len / 26, q[1] + d[1] * len / 26, q[2] + d[2] * len / 26];
        if (!inLiver(q[0], q[1], q[2])) break;
        pts.push(q.slice());
        if (depth < 2 && i % 9 === 8) branch(q, [d[0] + g() * 0.9, d[1] + g() * 0.3, d[2] + g() * 0.9], len * 0.6, depth + 1);
      }
      if (pts.length > 3) vessels.push(pts);
    }
    roots.forEach(function (p) {
      [[-1, 0.25, 0.2], [-0.8, 0.2, -0.6], [1, 0.3, 0.1], [0.2, 0.35, 0.9], [-0.3, 0.4, -0.9]].forEach(function (d) { branch(p, d, 0.85, 0); });
    });
  })();
  var vpts = [].concat.apply([], vessels);
  function nearVessel(sd) { var v = vpts[(r() * vpts.length) | 0]; return [v[0] + g() * sd, v[1] + g() * sd, v[2] + g() * sd]; }

  // brain: two hemispheres with folded surface, cerebellum, brainstem; hippocampus inside
  /* brain: each hemisphere is a union of lobes (frontal, parietal, occipital, temporal), plus cerebellum and
     brainstem; points sit on the outer surface and are pushed in or out by a ridge pattern so gyri and sulci read */
  var LOBES = [
    [[0.42, 0.10, 0.30], [0.56, 0.46, 0.30]],   // frontal
    [[-0.16, 0.22, 0.31], [0.52, 0.44, 0.31]],  // parietal
    [[-0.62, 0.02, 0.27], [0.36, 0.36, 0.27]],  // occipital
    [[0.08, -0.20, 0.36], [0.50, 0.22, 0.24]]   // temporal
  ];
  var lastShade = 1;
  function brainF(x, y, z) {                                   // smooth union of lobes (signed, ~0 on the surface)
    var side = z < 0 ? -1 : 1, acc = 0, k = 0.12;
    for (var i = 0; i < LOBES.length; i++) {
      var c = LOBES[i][0], s = LOBES[i][1], dx = (x - c[0]) / s[0], dy = (y - c[1]) / s[1], dz = (z - side * c[2]) / s[2];
      acc += Math.exp(-(Math.sqrt(dx * dx + dy * dy + dz * dz) - 1) / k);
    }
    return -k * Math.log(acc);
  }
  function gyrus(x, y, z) {                                    // winding lines on the surface
    return Math.abs(Math.sin(10 * x + 3 * Math.sin(7 * y + 1.0) + 2 * Math.sin(5 * z)) + Math.sin(11 * y + 3 * Math.sin(6 * z + 0.5) + 1.5 * Math.sin(8 * x)));
  }
  var BP = null;
  if (window.BRAIN_PTS) { var bin = atob(window.BRAIN_PTS), buf = new ArrayBuffer(bin.length), u8 = new Uint8Array(buf); for (var bi2 = 0; bi2 < bin.length; bi2++) u8[bi2] = bin.charCodeAt(bi2); BP = new Int16Array(buf); }
  function brainShell() {
    var k = r();
    if (BP && k < 0.9) { var ix = ((r() * BP.length / 4) | 0) * 4; lastShade = BP[ix + 3] / 1e4; return [BP[ix] / 1e4, BP[ix + 1] / 1e4, BP[ix + 2] / 1e4]; }
    if (k < 0.86) {
      var wantLine = r() < 0.72;
      for (;;) {
        var x = -1.0 + r() * 2.0, y = -0.45 + r() * 0.95, z = (r() < 0.5 ? -1 : 1) * (0.03 + r() * 0.65);
        if (Math.abs(brainF(x, y, z)) > 0.022) continue;
        var gl2 = gyrus(x, y, z);
        if (wantLine) { if (gl2 > 0.22) continue; lastShade = 1; }
        else lastShade = 0.32;
        return [x, y, z];
      }
    } else if (k < 0.96) {                                    // cerebellum with fine horizontal folia
      for (;;) {
        var sd = r() < 0.5 ? -1 : 1, a2 = r() * 6.2832, b2 = Math.acos(2 * r() - 1);
        var px = -0.5 + 0.24 * Math.sin(b2) * Math.cos(a2), py = -0.5 + 0.17 * Math.cos(b2), pz = sd * (0.04 + 0.3 * Math.abs(Math.sin(b2) * Math.sin(a2)));
        if (py > -0.36 && px > -0.62) continue;
        lastShade = 0.35 + 0.55 * Math.pow(Math.abs(Math.cos(py * 55)), 3); return [px, py, pz];
      }
    }
    var t = r(), an = r() * 6.2832; lastShade = 0.55;              // brainstem
    return [-0.13 - 0.06 * t + 0.09 * Math.cos(an), -0.34 - 0.46 * t, 0.09 * Math.sin(an)];
  }
  function hippoAxis(t, side) {          // seahorse-shaped arc tucked into the medial temporal lobe
    return [-0.25 + 0.34 * t, -0.13 - 0.22 * t - 0.04 * Math.sin(t * 3.1), side * (0.3 - 0.03 * t + 0.02 * Math.sin(t * 3.1))];
  }
  function hippoPoint(rad) {
    var side = r() < 0.5 ? -1 : 1, t = r(), c = hippoAxis(t, side), w = rad * 0.62 * (0.7 + 0.6 * Math.sin(t * 3.1));
    return [c[0] + g() * w, c[1] + g() * w * 0.75, c[2] + g() * w];
  }
  var bvess = [];
  for (var bi = 0; bi < 7; bi++) {
    var side = bi % 2 ? -1 : 1, t0 = 0.1 + r() * 0.8, end = hippoAxis(t0, side), st = [end[0] + 0.04 + g() * 0.05, -0.72, side * (0.14 + r() * 0.08)], line = [];
    for (var k = 0; k <= 30; k++) { var f = k / 30; line.push([st[0] + (end[0] - st[0]) * f + Math.sin(f * 6 + bi) * 0.02, st[1] + (end[1] - st[1]) * f, st[2] + (end[2] - st[2]) * f]); }
    bvess.push(line);
  }
  var bvpts = [].concat.apply([], bvess);

  /* ---------- roles: each point gets a liver role and a brain role ---------- */
  // liver (units): hep kept 450, hep lost 300, endo 120, stellate 40 (+10), chol 25 (+15), myeloid 25 (+100), lymphoid 40 (+175)
  var LR = ['hep', 'hepLost', 'endo', 'stel', 'stelNew', 'chol', 'cholNew', 'mye', 'myeNew', 'lym', 'lymNew', 'vessel', 'lshell'];
  var LW = [450, 300, 120, 40, 20, 25, 25, 25, 100, 40, 90, 90, 260];
  // brain: shell, hippocampal neurons, astrocytes kept/lost, oligodendrocytes, microglia kept/lost, monocyte-derived (enter from vessels), vessel
  var BR = ['shell', 'neu', 'ast', 'astLost', 'oli', 'mic', 'micLost', 'mono', 'bves', 'ctx'];
  var BW = [1150, 130, 55, 35, 40, 20, 20, 22, 35, 60];

  var P = [];
  for (var i = 0; i < N; i++) {
    var lr = LR[pick(LW)], br = BR[pick(BW)], p = {};
    p.lr = lr; p.br = br;
    // liver positions
    if (lr === 'vessel') p.lp = nearVessel(0.012);
    else if (lr === 'lshell') p.lp = liverPoint(true);
    else if (lr === 'endo' || lr === 'chol' || lr === 'cholNew') p.lp = r() < 0.6 ? nearVessel(0.05) : liverPoint();
    else if (lr === 'myeNew' || lr === 'lymNew') p.lp = r() < 0.7 ? nearVessel(0.075) : liverPoint();
    else p.lp = liverPoint();
    var ty = lr.replace('Lost', '').replace('New', '');
    p.ty = ty;
    p.senY = ty === 'hep' && r() < 0.003;
    p.senO = (ty === 'hep' && lr === 'hep' && r() < 0.025) || (ty === 'chol' && r() < 0.06) || (ty === 'mye' && r() < 0.04) || (ty === 'lym' && r() < 0.02);
    // brain positions
    if (br === 'shell') { p.bp = brainShell(); p.bsh = lastShade; }
    else if (br === 'ctx') p.bp = (function () { for (;;) { var q = brainShell(); if (q[1] > -0.3 && q[0] > -0.6 || q[1] > 0) return [q[0] * 0.97, q[1] * 0.97, q[2] * 0.97]; } })();
    else if (br === 'bves') p.bp = (function () { var v = bvpts[(r() * bvpts.length) | 0]; return [v[0] + g() * 0.008, v[1] + g() * 0.008, v[2] + g() * 0.008]; })();
    else p.bp = hippoPoint(br === 'neu' ? 0.036 : 0.048);
    if (br === 'mono') { var v2 = bvpts[(r() * bvpts.length * 0.999) | 0]; p.bv = [v2[0], v2[1], v2[2]]; }
    p.lp[0] += 0.18;
    p.qcBad = r() < 0.045;
    p.raw = (function () { for (;;) { var x = g() * 0.27, y = g() * 0.2, z = g() * 0.24; return [x, y, z]; } })();
    P.push(p);
  }
  // cortex points first, so the brain views can draw them with additive glow
  P.sort(function (a, b) { return (b.br === 'shell') - (a.br === 'shell'); });
  var NSHELL = 0; while (NSHELL < N && P[NSHELL].br === 'shell') NSHELL++;
  // cluster embedding for the agent view (liver cell types)
  var CL = { hep: [-0.3, 0.0, 0.0], endo: [0.72, 0.12, -0.1], stel: [0.6, -0.38, 0.35], chol: [0.12, -0.5, -0.35], mye: [-0.12, 0.55, 0.15], lym: [-0.8, -0.38, 0.3] };
  var CC = { hep: hex('#49c1b3'), endo: hex('#3a86ff'), stel: hex('#e573da'), chol: hex('#ed217c'), mye: hex('#ffbe0b'), lym: hex('#8f6cf0') };
  var CLN = { hep: 'Hepatocytes', endo: 'Endothelial', stel: 'Stellate cells', chol: 'Cholangiocytes', mye: 'Myeloid cells', lym: 'T & B cells' };
  var CLS = { hep: 0.17, endo: 0.09, stel: 0.06, chol: 0.06, mye: 0.08, lym: 0.09 };

  /* ---------- views ---------- */
  function view(fn) {
    var pos = new Float32Array(N * 3), col = new Float32Array(N * 4), siz = new Float32Array(N);
    for (var i = 0; i < N; i++) {
      var o = fn(P[i]); pos.set(o[0], i * 3);
      var a = o[2]; col[i * 4] = o[1][0] * a; col[i * 4 + 1] = o[1][1] * a; col[i * 4 + 2] = o[1][2] * a; col[i * 4 + 3] = a; siz[i] = a > 0 ? o[3] : 0;
    }
    return { pos: pos, col: col, siz: siz };
  }
  function livCol(p) { return C[p.ty] || C.hep; }
  var V = [];
  V[0] = view(function (p) { // young liver
    var lr = p.lr;
    if (lr === 'lshell') return [p.lp, C.lsh, 0.12, 0.9];
    if (/New$/.test(lr)) return [p.lp, C.grey, 0, 0];
    if (lr === 'vessel') return [p.lp, C.ves, 0.35, 1];
    if (p.senY) return [p.lp, C.sen, 1, 1.7];
    return [p.lp, livCol(p), lr === 'hep' || lr === 'hepLost' ? 0.55 : 0.5, 1];
  });
  V[1] = view(function (p) { // old liver
    var lr = p.lr;
    if (lr === 'lshell') return [p.lp, C.lsh, 0.12, 0.9];
    if (lr === 'hepLost') return [p.lp, C.hep, 0, 0];
    if (lr === 'vessel') return [p.lp, C.ves, 0.35, 1];
    if (p.senO) return [p.lp, C.sen, 1, 1.7];
    return [p.lp, livCol(p), lr === 'hep' ? 0.55 : (p.ty === 'mye' || p.ty === 'lym' ? 0.9 : 0.5), 1];
  });
  V[2] = view(function (p) { // aging hippocampus, young state (animated to V3 on entry)
    var br = p.br;
    if (br === 'shell') return [p.bp, C.ink, 0.16 + 0.5 * p.bsh * p.bsh, 0.95 + 0.55 * p.bsh];
    if (br === 'ctx') return [p.bp, C.neu, 0.4, 1.0];
    if (br === 'bves') return [p.bp, C.ves, 0.5, 0.9];
    if (br === 'mono') return [p.bv, C.mono, 1, 1.35];
    var c = { neu: C.neu, ast: C.ast, astLost: C.ast, oli: C.oli, mic: C.mic, micLost: C.mic }[br];
    return [p.bp, c, br === 'neu' ? 0.85 : 0.9, br === 'mic' || br === 'micLost' ? 1.15 : 1.1];
  });
  V[3] = view(function (p) { // aging hippocampus, old state
    var br = p.br;
    if (br === 'shell') return [p.bp, C.ink, 0.06 + 0.18 * p.bsh * p.bsh, 0.85];
    if (br === 'ctx') return [p.bp, C.neu, 0.15, 1.0];
    if (br === 'bves') return [p.bp, C.ves, 0.5, 0.9];
    if (br === 'mono') return [p.bp, C.mdm, 1, 2.7];
    if (br === 'astLost' || br === 'micLost') return [p.bp, br === 'astLost' ? C.ast : C.mic, 0, 0];
    var c = { neu: C.neu, ast: C.ast, oli: C.oli, mic: C.mic }[br];
    return [p.bp, c, br === 'neu' ? 0.85 : 0.9, br === 'mic' ? 1.15 : 1.1];
  });
  V[4] = view(function (p) { // SenLearner on the old liver
    if (p.lr === 'hepLost') return [p.lp, C.grey, 0, 0];
    if (p.lr === 'lshell') return [p.lp, C.lsh, 0.12, 0.9];
    if (p.senO) return [p.lp, C.sen, 1, 2.1];
    return [p.lp, C.grey, p.lr === 'vessel' ? 0.08 : 0.16, 0.9];
  });
  V[5] = view(function (p) { // agent: tissue sorted into labelled cell types
    if (p.lr === 'hepLost' || p.lr === 'vessel' || p.lr === 'lshell' || p.qcBad) return [p.raw || p.lp, C.grey, 0, 0];
    var c = CL[p.ty], s = CLS[p.ty];
    return [[c[0] + g() * s, c[1] + g() * s * 0.8, c[2] + g() * s], CC[p.ty], 0.85, 1.1];
  });

  function vis(p) { return !(p.lr === 'hepLost' || p.lr === 'vessel' || p.lr === 'lshell'); }
  V[6] = view(function (p) { if (!vis(p)) return [p.lp, C.grey, 0, 0]; return [p.raw, C.shell, 0.6, 1.0]; });        // raw cells
  V[7] = view(function (p) { if (!vis(p)) return [p.lp, C.grey, 0, 0]; return [p.raw, p.qcBad ? C.sen : C.shell, p.qcBad ? 1 : 0.7, p.qcBad ? 1.25 : 1.0]; }); // QC flags
  V[8] = view(function (p) { if (!vis(p) || p.qcBad) return [p.raw, C.grey, 0, 0]; return [p.raw, C.shell, 0.6, 1.0]; });  // filtered
  V[9] = view(function (p) {
    var lr = p.lr;
    if (lr === 'lshell') return [p.lp, C.lsh, 0.12, 0.9];
    if (lr === 'hepLost' || /New$/.test(lr)) return [p.lp, C.hep, 0, 0];
    if (lr === 'vessel') return [p.lp, C.ves, 0.35, 1];
    return [p.lp, livCol(p), lr === 'hep' ? 0.55 : 0.5, 1];
  });
  V[10] = view(function (p) {
    var lr = p.lr;
    if (lr === 'lshell') return [p.lp, C.lsh, 0.12, 0.9];
    if (lr === 'hepLost') return [p.lp, C.hep, 0, 0];
    if (lr === 'vessel') return [p.lp, C.ves, 0.35, 1];
    return [p.lp, livCol(p), lr === 'hep' ? 0.55 : (p.ty === 'mye' || p.ty === 'lym' ? 0.9 : 0.5), 1];
  });
  V[11] = view(function (p) { // hippocampus: astrocytes lost, microglia not yet replaced
    var br = p.br;
    if (br === 'shell') return [p.bp, C.ink, 0.06 + 0.18 * p.bsh * p.bsh, 0.85];
    if (br === 'ctx') return [p.bp, C.neu, 0.15, 1.0];
    if (br === 'bves') return [p.bp, C.ves, 0.5, 0.9];
    if (br === 'mono') return [[p.bv[0] + (p.bp[0] - p.bv[0]) * 0.55, p.bv[1] + (p.bp[1] - p.bv[1]) * 0.55, p.bv[2] + (p.bp[2] - p.bv[2]) * 0.55], C.mono, 1, 1.6];
    if (br === 'astLost') return [p.bp, C.ast, 0, 0];
    var c = { neu: C.neu, ast: C.ast, oli: C.oli, mic: C.mic, micLost: C.mic }[br];
    return [p.bp, c, br === 'neu' ? 0.85 : 0.9, br === 'mic' || br === 'micLost' ? 1.15 : 1.1];
  });

  var mkr = rng(515);
  V[12] = view(function (p) {
    if (p.lr === 'hepLost') return [p.lp, C.grey, 0, 0];
    if (p.lr === 'lshell') return [p.lp, C.lsh, 0.1, 0.9];
    var on = p.senO ? mkr() < 0.35 : mkr() < 0.06;
    return on ? [p.lp, hex('#fde725'), 1, 1.6] : [p.lp, hex('#3b528b'), 0.35, 0.9];
  });


  /* ---------- chromatin: DNA wrapped on nucleosomes, opening and closing with age ----------
     Left region: a liver-identity enhancer (HNF4A). Right region: a stress-factor site (AP-1).
     state 0 = young (left open, right closed), state 1 = old (left closed, right open). */
  var KN = 14, HALF = 7;
  function nucCenters(state) {
    var cs = [];
    for (var k = 0; k < KN; k++) {
      var left = k < HALF, i = left ? k : k - HALF, open = left ? state === 0 : state === 1;
      var x0 = left ? -1.0 : 0.12, w = 0.86;
      if (open) cs.push([x0 + (i + 0.5) / HALF * w, 0.06 * Math.sin(i * 1.3), 0.05 * Math.cos(i * 1.1)]);
      else { var cx = x0 + w / 2, row = i % 2, col = (i / 2) | 0; cs.push([cx - 0.17 + col * 0.11 + row * 0.055, -0.02 + (row ? 0.1 : -0.02), (row ? 0.07 : -0.07)]); }
    }
    return cs;
  }
  var NC = [nucCenters(0), nucCenters(1)];
  var NSEG = 2 * KN - 1;
  function dnaAt(u, state, w) {             // u in [0,1): position along the fibre
    var cs = NC[state], f = u * NSEG, s = Math.min(NSEG - 1, Math.floor(f)), t = f - s;
    if (s % 2 === 0) {                       // wrap ~1.7 turns around nucleosome s/2
      var c = cs[s / 2], a = t * 1.7 * 6.2832, rad = 0.072;
      return [c[0] + (t - 0.5) * 0.05, c[1] + Math.cos(a) * rad, c[2] + Math.sin(a) * rad];
    }
    var A = cs[(s - 1) / 2], B = cs[(s + 1) / 2], e1 = [A[0] + 0.025, A[1] + 0.072, A[2]], e2 = [B[0] - 0.025, B[1] + 0.072, B[2]];
    var wob = 0.012 * Math.sin(t * 40 + w);
    return [e1[0] + (e2[0] - e1[0]) * t, e1[1] + (e2[1] - e1[1]) * t + wob, e1[2] + (e2[2] - e1[2]) * t + wob];
  }
  var crR = rng(333);
  P.forEach(function (p) {
    var x = crR();
    p.cr = x < 0.5 ? 'dna' : x < 0.86 ? 'nuc' : x < 0.9 ? 'ac' : x < 0.94 ? 'me' : x < 0.97 ? 'tfA' : 'tfB';
    p.cu = crR(); p.ck = (crR() * KN) | 0; p.cw = crR() * 6.28;
    var g1 = gaussR(crR), g2 = gaussR(crR), g3 = gaussR(crR); var L = Math.hypot(g1, g2, g3) || 1, rr = Math.cbrt(crR());
    p.co = [g1 / L * rr, g2 / L * rr, g3 / L * rr];
  });
  function gaussR(rf) { var u = 1 - rf(), v = rf(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185 * v); }
  var CH = { dna: hex('#b98cf0'), nuc: hex('#2bb3c0'), ac: hex('#ff9a3c'), me: hex('#f2f2f2'), tfA: hex('#49c1b3'), tfB: hex('#ff4b2b') };
  function chromView(state) {
    var cs = NC[state];
    return view(function (p) {
      var r = p.cr, k, c, leftOpen = state === 0;
      if (r === 'dna') return [dnaAt(p.cu, state, p.cw), CH.dna, 0.9, 1.0];
      if (r === 'nuc') { c = cs[p.ck]; return [[c[0] + p.co[0] * 0.055, c[1] + p.co[1] * 0.055, c[2] + p.co[2] * 0.055], CH.nuc, 0.75, 1.15]; }
      if (r === 'ac') {                       // acetyl marks on tails of nucleosomes in the open region
        k = p.ck; var leftK = k < HALF, open = leftK ? leftOpen : !leftOpen; c = cs[k];
        var tail = [c[0] + p.co[0] * 0.03, c[1] + 0.1 + Math.abs(p.co[1]) * 0.03, c[2] + p.co[2] * 0.03];
        return [tail, CH.ac, open ? 1 : 0, open ? 1.9 : 0];
      }
      if (r === 'me') {                       // DNA methylation: small clusters at CpG sites in the closed region
        var leftClosed = !leftOpen, segA = leftClosed ? 0 : 2 * HALF, segB = leftClosed ? 2 * HALF - 1 : NSEG;
        var site = Math.floor(p.cu * 10), su = (segA + (site + 0.5) / 10 * (segB - segA)) / NSEG, q = dnaAt(su, state, 0);
        return [[q[0] + p.co[0] * 0.02, q[1] + 0.035 + p.co[1] * 0.02, q[2] + p.co[2] * 0.02], CH.me, 1, 1.5];
      }
      // transcription factors: HNF4A bound at the open left enhancer when young; AP-1 at the open right site when old
      var isA = r === 'tfA', bound = isA ? leftOpen : !leftOpen, site = isA ? -0.57 : 0.55;
      var base = bound ? [site, 0.17, 0.02] : [site + (isA ? -0.2 : 0.2), 0.75, 0.1];
      return [[base[0] + p.co[0] * 0.065, base[1] + p.co[1] * 0.05, base[2] + p.co[2] * 0.065], isA ? CH.tfA : CH.tfB, bound ? 1 : 0, bound ? 1.5 : 0];
    });
  }
  V[13] = chromView(0); V[14] = chromView(1);
  var CHLAB = [
    [[-0.57, 0.34, 0.02], 'HNF4A bound', 0], [[0.55, 0.34, 0.02], 'AP-1 bound', 1],
    [[-0.57, -0.22, 0], 'open: gene on', 0], [[0.55, -0.22, 0], 'closed: gene off', 0],
    [[-0.57, -0.22, 0], 'closed: gene off', 1], [[0.55, -0.22, 0], 'open: gene on', 1]
  ];

  /* ---------- WebGL ---------- */
  var vs = 'attribute vec3 p;attribute vec4 c;attribute float s;uniform float a;uniform float t;uniform float asp;uniform float sz;uniform float sc;uniform vec3 ctr;uniform float zf;varying vec4 vc;varying float va;' +
    'void main(){vec3 pp=p-ctr;float ca=cos(a),sa=sin(a);vec3 q=vec3(ca*pp.x+sa*pp.z,pp.y,-sa*pp.x+ca*pp.z);' +
    'float ct=cos(t),st=sin(t);q=vec3(q.x,ct*q.y-st*q.z,st*q.y+ct*q.z);' +
    'float d=3.4;float k=d/(d-q.z);gl_Position=vec4(q.x*k*sc/asp,q.y*k*sc,0.0,1.0);' +
    'gl_PointSize=sz*k*s*zf;vc=c;va=0.5+0.5*clamp((q.z+1.2)/2.4,0.0,1.0);}';
  var fs = 'precision mediump float;varying vec4 vc;varying float va;void main(){vec2 d=gl_PointCoord-0.5;float r=length(d);if(r>0.5)discard;' +
    'float m=(1.0-smoothstep(0.3,0.5,r))*va;gl_FragColor=vc*m;}';
  function sh(type, src) { var x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); return x; }
  var prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { frame.classList.add('nogl'); return; }
  gl.useProgram(prog);
  var cur = { pos: new Float32Array(V[0].pos), col: new Float32Array(V[0].col), siz: new Float32Array(V[0].siz) };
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
  var U = {}; ['a', 't', 'asp', 'sz', 'sc', 'ctr', 'zf'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
  gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);

  var lab = document.createElement('div'); lab.className = 'story-labels'; frame.appendChild(lab);
  var clab = document.createElement('div'); clab.className = 'story-labels chrom'; frame.appendChild(clab);
  var clabs = CHLAB.map(function (d) { var e = document.createElement('span'); e.textContent = d[1]; e.className = /AP-1|closed|stress/.test(d[1]) && d[2] === 1 && /AP-1/.test(d[1]) ? 'red' : /HNF4A/.test(d[1]) ? 'teal' : ''; clab.appendChild(e); return { p: d[0], st: d[2], el: e }; });
  var labs = Object.keys(CL).map(function (k) { var e = document.createElement('span'); e.innerHTML = '<b>✓</b>' + CLN[k]; lab.appendChild(e); return { k: k, el: e }; });

  var W = 0, H = 0, dpr = 1;
  function resize() {
    var b = cv.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = b.width; H = b.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); gl.viewport(0, 0, cv.width, cv.height);
  }
  var angle = 0, base = 0, clock = 0, tilt = 0.22, scale = 0.86, dragging = false, dx0 = 0, a0 = 0, visible = true, last = 0, drag = 0;
  function project(p) {
    p = [p[0] - ctr[0], p[1] - ctr[1], p[2] - ctr[2]]; var ca = Math.cos(angle), sa = Math.sin(angle), x = ca * p[0] + sa * p[2], y = p[1], z = -sa * p[0] + ca * p[2];
    var ct = Math.cos(tilt), st = Math.sin(tilt), y2 = ct * y - st * z, z2 = st * y + ct * z, k = 3.4 / (3.4 - z2);
    return [W / 2 + (x * k * scale / (W / H)) * W / 2, H / 2 - (y2 * k * scale) * H / 2];
  }

  /* ---------- scroll-driven state ----------
     Every .step (and each chapter heading) is a stop with a view. The scene is the blend of the two
     stops around the middle of the screen, so scrolling drives the change and scrolling back reverses it. */
  var stops = [].slice.call(root.querySelectorAll('[data-v]'));
  var BASE = { chrom: 0, liver: 0, brain: 0.45, agent: 0.3, sen: 0 };
  var LEG = {
    liver: '<span><i style="background:#49c1b3"></i>hepatocytes</span><span><i style="background:#ffbe0b"></i>immune cells</span><span><i style="background:#4d6fa8"></i>other liver cells</span><span><i style="background:#ff4b2b"></i>senescent</span>',
    brain: '<span><i style="background:#49c1b3"></i>astrocytes</span><span><i style="background:#ffbe0b"></i>resident microglia</span><span><i style="background:#ff4b2b"></i>blood monocytes</span><span><i class="big" style="background:#fff176"></i>monocyte-derived microglia</span>',
    agent: '<span><i style="background:#8a84a8"></i>cells</span><span><i style="background:#ff4b2b"></i>fails quality control</span>',
    agent3: '<span><i style="background:linear-gradient(90deg,#49c1b3,#ffbe0b,#3a86ff,#8f6cf0)"></i>clusters, each a different color</span>',
chrom: '<span><i style="background:#2a9bb4"></i>nucleosomes</span><span><i style="background:#f07d1a"></i>acetyl marks</span><span><i style="background:#e9e6f2"></i>methylation</span><span><i style="background:#6a4fb3"></i>RNA polymerase</span>',
    gene: '<span><i style="background:#49c1b3"></i>open chromatin</span><span><i style="background:#ffbe0b"></i>active mark</span><span><i style="background:#a58bf0"></i>methylated CpG</span><span><i style="background:#ff5a3c"></i>stress factor sites</span>',
    net: '<span><i style="background:#7fb1e0"></i>closes in senescent cells</span><span><i style="background:#ff6a4d"></i>opens in senescent cells</span><span><i style="background:#666"></i>edges: ABC enhancer–gene links</span>',
    marker: '<span><i style="background:#fde725"></i>p16 detected</span><span><i style="background:#3b528b"></i>not detected</span>',
    senl: '<span><i style="background:#ff4b2b"></i>called senescent by SenLearner</span><span><i style="background:#6b6680"></i>other cells</span>',
    agent2: '<span><i class="ok">✓</i>label backed by its markers</span>'
  };
  var glowOn = false;
  var ctr = [0, 0, 0], HIP = [-0.08, -0.26, 0];
  function cenOf(v) { return v === 11 || v === 3 ? HIP : [0, 0, 0]; }
  function zoomOf(v) { if (v === 11 || v === 3) return small ? 1.9 : 2.1; if (v === 13 || v === 14) return small ? 0.9 : 0.9; return v <= 1 || v === 4 || v === 9 || v === 10 || v === 12 ? 0.86 : (v <= 3 || v === 11) ? 0.9 : (small ? 0.8 : 0.88); }
  var lastKey = '', curA = -1, curB = -1, curT = -1;
  function blend(a, b, t) {
    if (a === curA && b === curB && Math.abs(t - curT) < 0.002) return;
    curA = a; curB = b; curT = t;
    var A = V[a], B = V[b], n, e = t * t * (3 - 2 * t);
    for (n = 0; n < N * 3; n++) cur.pos[n] = A.pos[n] + (B.pos[n] - A.pos[n]) * e;
    for (n = 0; n < N * 4; n++) cur.col[n] = A.col[n] + (B.col[n] - A.col[n]) * e;
    for (n = 0; n < N; n++) cur.siz[n] = A.siz[n] + (B.siz[n] - A.siz[n]) * e;
    scale = zoomOf(a) + (zoomOf(b) - zoomOf(a)) * e;
    var ca3 = cenOf(a), cb3 = cenOf(b); ctr = [ca3[0] + (cb3[0] - ca3[0]) * e, ca3[1] + (cb3[1] - ca3[1]) * e, ca3[2] + (cb3[2] - ca3[2]) * e];
    upload();
  }

  /* heads-up panel: liver proportions, brain age timeline, agent pipeline */
  var hud = root.querySelector('.story-hud'), hudKey = '';
  function hudBuild(key) {
    if (key === 'liver') hud.innerHTML = [['Hepatocytes', '#49c1b3', 100], ['Myeloid cells', '#ffbe0b', 20], ['p21+ cells', '#ff5a3c', 20]].map(function (r) {
      return '<div class="hr"><span>' + r[0] + '</span><i><em style="background:' + r[1] + '" data-max="' + r[2] + '"></em></i><b>0%</b></div>'; }).join('') + '<p class="hs">share of all liver cells, 4 vs 30 months</p>';
    else if (key === 'brain') hud.innerHTML = '<div class="tl"><i></i><u style="left:37.5%"></u><em></em></div><div class="tlx"><span>20</span><span style="left:37.5%">turning point ~50</span><span style="right:0;left:auto">100</span></div>';
    else if (key === 'sen') hud.innerHTML = '';
    else hud.innerHTML = '<ol class="pp"><li>Raw cells</li><li>QC</li><li>Cluster</li><li>Annotate</li></ol>';
  }
  function hudUpdate(key, sa, sb, tt, near) {
    if (key !== hudKey) { hudKey = key; hudBuild(key); }
    if (key === 'liver') {
      var A = (sa.dataset.m || near.dataset.m || '').split(',').map(Number), B = (sb.dataset.m || near.dataset.m || '').split(',').map(Number);
      if (!sa.closest('[data-k="liver"]')) A = B; if (!sb.closest('[data-k="liver"]')) B = A;
      [].slice.call(hud.querySelectorAll('.hr')).forEach(function (row, i) {
        var v = A[i] + (B[i] - A[i]) * tt, em = row.querySelector('em');
        em.style.width = Math.min(100, v / +em.dataset.max * 100) + '%'; row.querySelector('b').textContent = (Math.abs(v - Math.round(v)) < 0.05 ? Math.round(v) : v.toFixed(1)) + '%';
      });
    } else if (key === 'brain') {
      var na = +(sa.dataset.n || 25), nb = +(sb.dataset.n || na), age = na + (nb - na) * tt;
      if (!sa.closest('[data-k="brain"]')) age = nb;
      hud.querySelector('em').style.left = ((age - 20) / 80 * 100) + '%';
      hud.querySelector('.tl i').style.width = ((age - 20) / 80 * 100) + '%';
    } else if (key === 'agent') {
      var k = +(near.dataset.i || 0);
      [].slice.call(hud.querySelectorAll('li')).forEach(function (li, i) { li.className = i < k ? 'done' : i === k ? 'on' : ''; });
    }
  }

  /* genome-browser view for the "inside the nucleus" steps (schematic) */
  var tracks = root.querySelector('.story-tracks'), gLast = -1;
  var PK = [{x: 0.16, w: 0.035, id: 1, lab: 'HNF4A'}, {x: 0.34, w: 0.03, id: 1, lab: 'CEBP'}, {x: 0.52, w: 0.03, id: 0, lab: 'AP-1'}, {x: 0.69, w: 0.03, id: 0, lab: 'NF-κB'}];
  var CPG = []; (function () { var rr = rng(77); for (var i = 0; i < 46; i++) CPG.push([0.03 + rr() * 0.94, rr()]); })();
  function peakPath(W2, y0, h, g, sel) {
    var d = 'M0,' + y0, n = 160;
    for (var i = 0; i <= n; i++) {
      var x = i / n, v = 0.03 * Math.sin(x * 47) * Math.sin(x * 13) + 0.03;
      PK.forEach(function (p) { var amp = sel(p, g); v += amp * Math.exp(-Math.pow((x - p.x) / p.w, 2)); });
      d += ' L' + (x * W2).toFixed(1) + ',' + (y0 - Math.max(0, v) * h).toFixed(1);
    }
    return d + ' L' + W2 + ',' + y0 + ' Z';
  }
  function drawTracks(g) {
    if (Math.abs(g - gLast) < 0.004) return; gLast = g;
    var W2 = 1000, H2 = 560, top = 120;
    var acc = function (p, g) { return p.id ? 1 - 0.8 * g : 0.08 + 0.85 * g; };
    var k27 = function (p, g) { return p.id ? 0.8 - 0.65 * g : 0.05 + 0.6 * g; };
    var svg = '<svg viewBox="0 0 ' + W2 + ' ' + H2 + '" preserveAspectRatio="xMidYMid meet">';
    var rows = [['Accessibility (ATAC)', '#49c1b3', acc, top + 120], ['H3K27ac', '#ffbe0b', k27, top + 250]];
    rows.forEach(function (r) {
      svg += '<text x="' + (W2 - 6) + '" y="' + (r[3] - 76) + '" text-anchor="end" class="tl">' + r[0] + '</text>';
      svg += '<path d="' + peakPath(W2, r[3], 95, g, r[2]) + '" fill="' + r[1] + '" fill-opacity=".85"/>';
      svg += '<line x1="0" x2="' + W2 + '" y1="' + r[3] + '" y2="' + r[3] + '" stroke="rgba(255,255,255,.15)"/>';
    });
    var my = top + 330;
    svg += '<text x="' + (W2 - 6) + '" y="' + (my - 40) + '" text-anchor="end" class="tl">DNA methylation (CpG)</text><line x1="0" x2="' + W2 + '" y1="' + my + '" y2="' + my + '" stroke="rgba(255,255,255,.15)"/>';
    CPG.forEach(function (c) {
      var near = PK.reduce(function (m, p) { return Math.min(m, Math.abs(c[0] - p.x)); }, 9) < 0.05;
      var lvl = near ? 0.12 : 0.7 + 0.25 * c[1];
      lvl = Math.max(0, Math.min(1, lvl));
      var X = c[0] * W2; svg += '<line x1="' + X + '" x2="' + X + '" y1="' + my + '" y2="' + (my - 22) + '" stroke="rgba(255,255,255,.3)"/><circle cx="' + X + '" cy="' + (my - 24) + '" r="6" fill="rgba(165,139,240,' + (0.15 + 0.85 * lvl).toFixed(2) + ')" stroke="#a58bf0"/>';
    });
    var gy = top + 390;
    svg += '<line x1="40" x2="960" y1="' + gy + '" y2="' + gy + '" stroke="rgba(255,255,255,.6)" stroke-width="2"/>';
    [[90, 60], [260, 40], [450, 70], [640, 45], [800, 90]].forEach(function (e) { svg += '<rect x="' + e[0] + '" y="' + (gy - 9) + '" width="' + e[1] + '" height="18" rx="2" fill="#e6e1f5"/>'; });
    svg += '<path d="M60,' + (gy - 22) + ' l0,-14 l40,0" fill="none" stroke="#e6e1f5" stroke-width="2"/><path d="M96,' + (gy - 42) + ' l8,6 l-8,6" fill="none" stroke="#e6e1f5" stroke-width="2"/>';
    svg += '<text x="960" y="' + (gy + 32) + '" text-anchor="end" class="tl">a liver gene and its enhancers</text>';
    PK.forEach(function (p) {
      var on = p.id ? 1 - g : g, X = p.x * W2;
      svg += '<g opacity="' + (0.35 + 0.65 * on).toFixed(2) + '"><rect x="' + (X - 46) + '" y="' + (top - 24) + '" width="92" height="28" rx="14" fill="' + (p.id ? '#49c1b3' : '#ff5a3c') + '"/><text x="' + X + '" y="' + (top - 5) + '" text-anchor="middle" class="tf">' + p.lab + '</text></g>';
    });
    tracks.innerHTML = svg + '</svg>';
  }

  /* gene regulatory network: hepatocyte senescence DARs (closing vs opening), from the liver study */
  var netEl = root.querySelector('.story-net'), nLast = -1, NET = null;
  function buildNet() {
    var hubs = {
      HNF4a: [330, 330, '#d0453c', 0], PPARa: [210, 320, '#2a5b86', 0], CEBP: [200, 150, '#b8964a', 0],
      AP1: [610, 320, '#d0453c', 1], STAT1: [740, 210, '#2d7a5f', 1], IRF1: [870, 240, '#2a5b86', 1], NFkB: [880, 420, '#b8964a', 1], p53: [720, 470, '#6b4c9a', 1]
    };
    var E = {
      HNF4a: ['Gsta3', 'Msh3', 'Cyp2c67', 'Akr1c14', 'Hao1', 'Car5a', 'Cyp2c38', 'Mgst1', 'Ddah1', 'Ces3a', 'Car3'],
      PPARa: ['Adipor2', 'Fam13a', 'Adh4', 'Car3', 'Hao1', 'Gm4756', 'Ddah1'],
      CEBP: ['Aldh1a1', 'Bbox1', 'Gm4756', 'Adh4'],
      AP1: ['Epha2', 'Nr2f6', 'Trf', 'Ctsa', 'Krt18', 'Mt2', 'Mt1', 'Cdkn1a', 'Eif2ak3', 'Il18', 'Fetub'],
      STAT1: ['Clu', 'Bcl3', 'Il18', 'Serpina1d', 'Iigp1', 'Irgm2', 'Parp14', 'Fgg', 'Tgm2'],
      IRF1: ['Hp', 'Rnf213', 'Irgm2', 'Parp14', 'Iigp1'],
      NFkB: ['Abhd2', 'Map3k1', 'Tgm2', 'Fgg'],
      p53: ['Cdkn1a', 'Cyp2d10', 'Pml', 'Actb', 'Mt1']
    };
    var SHOW = { Cdkn1a: 1, Il18: 1, Bcl3: 1, Mt1: 1, Clu: 1, Pml: 1, Map3k1: 1, Krt18: 1, Cyp2c38: 1, Hao1: 1, Car3: 1, Aldh1a1: 1, Adh4: 1, Gsta3: 1, Cyp2c67: 1, Ces3a: 1 };
    var tg = {}, rr = rng(91);
    Object.keys(E).forEach(function (h) { E[h].forEach(function (t, i) { (tg[t] = tg[t] || []).push(h); }); });
    var cnt = {};
    var nodes = Object.keys(tg).map(function (t) {
      var hs = tg[t], x = 0, y = 0;
      hs.forEach(function (h) { x += hubs[h][0]; y += hubs[h][1]; }); x /= hs.length; y /= hs.length;
      if (hs.length === 1) {
        var h = hs[0], n = E[h].length, idx = (cnt[h] = (cnt[h] || 0) + 1) - 1, side = hubs[h][3];
        var cx = side ? 760 : 250, cy = 320, base = Math.atan2(hubs[h][1] - cy, hubs[h][0] - cx);
        var ang = base + (idx / Math.max(1, n - 1) - 0.5) * 3.4, r = 105 + (idx % 2) * 55 + rr() * 15;
        x = hubs[h][0] + Math.cos(ang) * r; y = hubs[h][1] + Math.sin(ang) * r * 0.85;
      } else { x += (rr() - 0.5) * 50; y += (rr() - 0.5) * 50 + 30; }
      x = Math.max(30, Math.min(970, x)); y = Math.max(70, Math.min(560, y));
      return { t: t, x: x, y: y, hs: hs, side: hubs[hs[0]][3] };
    });
    NET = { hubs: hubs, nodes: nodes, show: SHOW };
  }
  function drawNet(g) {
    if (!NET) buildNet();
    if (Math.abs(g - nLast) < 0.004) return; nLast = g;
    var H = NET.hubs, svg = '<svg viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid meet">';
    var wL = 1 - g, wR = g;
    svg += '<text x="250" y="40" text-anchor="middle" class="nh" opacity="' + (0.4 + 0.6 * wL).toFixed(2) + '">Liver identity program</text>';
    svg += '<text x="760" y="40" text-anchor="middle" class="nh" opacity="' + (0.4 + 0.6 * wR).toFixed(2) + '">Stress and senescence program</text>';
    NET.nodes.forEach(function (n) {
      n.hs.forEach(function (h) {
        var w = H[h][3] ? wR : wL, col = H[h][3] ? '#ff6a4d' : '#7fb1e0';
        svg += '<path d="M' + H[h][0] + ',' + H[h][1] + ' Q' + ((H[h][0] + n.x) / 2 + 20) + ',' + ((H[h][1] + n.y) / 2 - 20) + ' ' + n.x.toFixed(1) + ',' + n.y.toFixed(1) + '" fill="none" stroke="' + col + '" stroke-width="' + (0.6 + 3 * w).toFixed(2) + '" stroke-opacity="' + (0.12 + 0.6 * w).toFixed(2) + '"/>';
      });
    });
    NET.nodes.forEach(function (n) {
      var w = n.side ? wR : wL;
      svg += '<circle cx="' + n.x.toFixed(1) + '" cy="' + n.y.toFixed(1) + '" r="' + (5 + 3 * w).toFixed(1) + '" fill="' + (n.side ? '#ff6a4d' : '#7fb1e0') + '" fill-opacity="' + (0.25 + 0.75 * w).toFixed(2) + '"/>';
      if (NET.show[n.t]) svg += '<text x="' + n.x.toFixed(1) + '" y="' + (n.y - 12).toFixed(1) + '" text-anchor="middle" class="ng" opacity="' + (0.3 + 0.7 * w).toFixed(2) + '">' + n.t + '</text>';
    });
    Object.keys(H).forEach(function (h) {
      var w = H[h][3] ? wR : wL, lab = h === 'PPARa' ? 'PPARα' : h === 'AP1' ? 'AP-1' : h === 'NFkB' ? 'NF-κB' : h === 'HNF4a' ? 'HNF4A' : h;
      var wd = lab.length * 13 + 22;
      svg += '<g opacity="' + (0.35 + 0.65 * w).toFixed(2) + '"><rect x="' + (H[h][0] - wd / 2) + '" y="' + (H[h][1] - 17) + '" width="' + wd + '" height="34" rx="8" fill="' + H[h][2] + '"/><text x="' + H[h][0] + '" y="' + (H[h][1] + 7) + '" text-anchor="middle" class="nt">' + lab + '</text></g>';
    });
    netEl.innerHTML = svg + '</svg>';
  }

  /* ---------- chromatin illustration (clean, BioRender-like) ----------
     One DNA fibre with two genes: a liver identity gene (top) and a stress-response gene (bottom).
     Open = nucleosomes slide aside, the enhancer and promoter are bound, RNA polymerase makes RNA.
     c = 0 young (liver gene open, stress gene closed) ... c = 1 old (the reverse). */
  var chEl = root.querySelector('.story-chrom'), chCtx = chEl ? chEl.getContext('2d') : null, chLast = -1;
  var NAVY = '#2e2a72', FONT = 'Inter, Helvetica, Arial, sans-serif';
  function ss(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  function rr(c, x, y, w, h, r) { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); }
  function tag(c, x, y, txt, fill, stroke, col, a, rot) {
    if (a <= 0.01) return; c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(rot || 0);
    c.font = '600 14px ' + FONT; var w = c.measureText(txt).width + 22;
    rr(c, -w / 2, -13, w, 26, 13); c.fillStyle = fill; c.fill(); c.lineWidth = 2; c.strokeStyle = stroke; c.stroke();
    c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 0, 1); c.restore();
  }
  function nucleosome(c, x, y, tilt, s) {
    c.save(); c.translate(x, y); c.rotate(tilt); c.scale(s, s);
    var w = 26, h = 40;
    // body
    c.fillStyle = '#2a9bb4'; rr(c, -w / 2, -h / 2, w, h, 6); c.fill();
    // back cap shading + front face
    var g = c.createLinearGradient(-w / 2, 0, w / 2, 0); g.addColorStop(0, '#1d7f96'); g.addColorStop(0.5, '#33b0c8'); g.addColorStop(1, '#5fd0e0');
    c.fillStyle = g; c.beginPath(); c.ellipse(w / 2, 0, 9, h / 2, 0, 0, 6.2832); c.fill();
    c.fillStyle = '#7ee0ec'; c.beginPath(); c.ellipse(w / 2, 0, 6, h / 2 - 4, 0, 0, 6.2832); c.fill();
    // two DNA wraps
    c.strokeStyle = NAVY; c.lineWidth = 3;
    [-5, 4].forEach(function (dx) { c.beginPath(); c.ellipse(dx, 0, 4, h / 2 + 1, 0, -Math.PI / 2, Math.PI / 2); c.stroke(); });
    c.restore();
  }
  function lolli(c, x, y, col, a, label) {
    if (a <= 0.01) return; c.globalAlpha = a; c.strokeStyle = '#5a5470'; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + 4, y - 16); c.stroke();
    c.fillStyle = col; c.beginPath(); c.arc(x + 4, y - 19, 5, 0, 6.2832); c.fill(); c.lineWidth = 1; c.strokeStyle = 'rgba(0,0,0,.25)'; c.stroke();
    if (label) { c.fillStyle = '#3a3450'; c.font = '700 9px ' + FONT; c.textAlign = 'center'; c.fillText(label, x + 4, y - 28); }
    c.globalAlpha = 1;
  }
  function polII(c, x, y, a) {
    if (a <= 0.01) return; c.save(); c.globalAlpha = a; c.translate(x, y);
    c.fillStyle = '#6a4fb3'; c.beginPath();
    c.moveTo(-26, -6); c.bezierCurveTo(-30, -30, -6, -36, 4, -26); c.bezierCurveTo(10, -34, 24, -30, 22, -16);
    c.bezierCurveTo(32, -8, 30, 14, 16, 22); c.bezierCurveTo(6, 34, -18, 32, -24, 18); c.bezierCurveTo(-32, 10, -30, 0, -26, -6); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(6, 2, 7, 4, 0, 0, 6.2832); c.fill();
    c.restore();
  }
  function tfComplex(c, x, y, cols, a, lab) {
    if (a <= 0.01) return; c.save(); c.globalAlpha = a;
    [[-16, 6, 17, 0], [6, -8, 19, 1], [18, 12, 16, 2], [-2, 18, 15, 3]].forEach(function (b) {
      var g = c.createRadialGradient(x + b[0] - 5, y + b[1] - 6, 2, x + b[0], y + b[1], b[2]);
      g.addColorStop(0, cols[b[3]][0]); g.addColorStop(1, cols[b[3]][1]); c.fillStyle = g;
      c.beginPath(); c.arc(x + b[0], y + b[1], b[2], 0, 6.2832); c.fill();
    });
    c.restore(); tag(c, x + 2, y - 40, lab, cols[1][1], cols[1][1], '#fff', a);
  }
  function region(c, y, o, title, tfLab, tfCols, onCol) {
    var x0 = 110, x1 = 900, N = 9, sh = ss(o);
    c.font = '700 17px ' + FONT; c.fillStyle = '#1e1b2e'; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillText(title, x0, y - 92);
    tag(c, x0 + c.measureText(title).width + 52, y - 98, sh > 0.5 ? 'gene on' : 'gene off', sh > 0.5 ? onCol : '#e9e7ef', sh > 0.5 ? onCol : '#cfcbdc', sh > 0.5 ? '#fff' : '#4a4560', 1);
    // enhancer & promoter elements (exposed when open)
    tag(c, 190, y + 34, 'Enhancer', '#fbf1d9', '#c9a35a', '#6b5320', 0.25 + 0.75 * sh, 0.15);
    tag(c, 330, y + 34, 'Promoter', '#e8f5dc', '#7fae5a', '#3d5c25', 0.25 + 0.75 * sh, -0.1);
    tfComplex(c, 250, y - 32, tfCols, ss((o - 0.45) / 0.45), tfLab);
    // RNA polymerases with RNA
    [420, 500].forEach(function (px, k) {
      var a = ss((o - 0.2 - k * 0.1) / 0.6);
      polII(c, px, y - 2, a);
      if (a > 0.01) { c.globalAlpha = a; c.strokeStyle = '#d0453c'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(px + 4, y - 30);
        for (var t = 0; t <= 1.001; t += 0.1) c.lineTo(px + 4 + t * 40 * a, y - 30 - t * 55 * a + 4 * Math.sin(t * 9)); c.stroke(); c.globalAlpha = 1; }
    });
    if (sh > 0.5) { c.globalAlpha = (sh - 0.5) * 2; c.fillStyle = '#d0453c'; c.font = '600 14px ' + FONT; c.fillText('RNA', 540, y - 80); c.globalAlpha = 1; }
    // nucleosomes: compact zigzag over the promoter when closed, spread out downstream when open
    for (var i = 0; i < N; i++) {
      var cx = 175 + i * 46, cy = y + (i % 2 ? -18 : 18), ox = 600 + i * 36, oy = y;
      var x = cx + (ox - cx) * sh, yy = cy + (oy - cy) * sh, tilt = (1 - sh) * (i % 2 ? -0.5 : 0.5);
      nucleosome(c, x, yy, tilt, 0.95);
      if (i < 3) lolli(c, x - 4, yy - 18, '#f07d1a', sh, 'Ac');
      if (i % 3 === 1) lolli(c, x + 6, yy - 18, '#ffffff', 1 - sh, 'Me');
    }
  }
  function drawChrom(cv2) {
    if (!chCtx) return;
    var b = chEl.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
    if (chEl.width !== Math.round(b.width * d)) { chEl.width = Math.round(b.width * d); chEl.height = Math.round(b.height * d); chLast = -1; }
    if (Math.abs(cv2 - chLast) < 0.003) return; chLast = cv2;
    var c = chCtx; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, chEl.width, chEl.height);
    var S = Math.min(b.width / 1000, b.height / 620);
    c.setTransform(d * S, 0, 0, d * S, d * (b.width - 1000 * S) / 2, d * (b.height - 620 * S) / 2);
    // light figure panel
    c.fillStyle = '#f6f8fb'; rr(c, 10, 10, 980, 600, 22); c.fill();
    // DNA fibre: in from the left, along the top gene, loop down on the right, back along the bottom gene
    var yT = 220, yB = 480;
    c.strokeStyle = NAVY; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath();
    c.moveTo(40, yT); c.lineTo(900, yT); c.bezierCurveTo(985, yT, 985, yB, 900, yB); c.lineTo(40, yB); c.stroke();
    region(c, yT, 1 - cv2, 'Liver identity gene', 'HNF4A', [['#a9f0dc', '#2fae8c'], ['#7fd7c4', '#14836b'], ['#b9e9f5', '#3a9fbd'], ['#9fd1c0', '#2b7d6a']], '#1f8f83');
    region(c, yB, cv2, 'Stress-response gene', 'AP-1', [['#ffc2b5', '#e0573d'], ['#ff9f8a', '#c0331d'], ['#ffd2a8', '#e08a3d'], ['#f5b3c0', '#c4486a']], '#d2452b');
  }

  /* overlays (chromatin, network, tracks) only appear once scrolling settles on their step,
     so a fast scroll past them doesn't flash every figure; they hide immediately when left */
  var ovWant = {}, ovTimer = {}, lastY = window.scrollY, speed = 0;
  function overlay(cls, on) {
    if (!on) { clearTimeout(ovTimer[cls]); ovTimer[cls] = null; ovWant[cls] = false; frame.classList.remove(cls); return; }
    if (frame.classList.contains(cls) || ovTimer[cls]) return;
    ovTimer[cls] = setTimeout(function () { ovTimer[cls] = null; if (speed < 1.2) frame.classList.add(cls); else overlayRetry(cls); }, 140);
  }
  function overlayRetry(cls) { ovTimer[cls] = setTimeout(function () { ovTimer[cls] = null; if (speed < 1.2) frame.classList.add(cls); else overlayRetry(cls); }, 120); }
  function fromScroll() {
    var mid = window.innerHeight * (small ? 0.68 : 0.5), i, k = 0, t = 0;
    var cs = stops.map(function (s) { var r = s.getBoundingClientRect(); return r.top + r.height / 2; });
    if (mid <= cs[0]) { k = 0; t = 0; }
    else if (mid >= cs[cs.length - 1]) { k = cs.length - 2; t = 1; }
    else for (i = 0; i < cs.length - 1; i++) if (mid >= cs[i] && mid < cs[i + 1]) { k = i; t = (mid - cs[i]) / (cs[i + 1] - cs[i]); break; }
    // hold each stop's view for the middle part of its block, change in between
    var tt = Math.max(0, Math.min(1, (t - 0.25) / 0.5));
    var sa = stops[k], sb = stops[k + 1], near = tt < 0.5 ? sa : sb;
    blend(+sa.dataset.v, +sb.dataset.v, tt);
    // active step highlight
    stops.forEach(function (s) { s.classList.toggle('on', s === near); });
    var chap = near.closest('.chap'); chaps.forEach(function (c) { c.classList.toggle('on', c === chap); });
    var key = chap.dataset.k; base = BASE[key] || 0; glowOn = key === 'brain';
    tabs.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.k === key ? 'true' : 'false'); });
    // badge: interpolate numbers when both stops have them
    var ttl = near.dataset.t, val = near.dataset.a;
    if (sa.dataset.n && sb.dataset.n && sa.dataset.t === sb.dataset.t) {
      var nv = Math.round(+sa.dataset.n + (+sb.dataset.n - +sa.dataset.n) * tt); val = sa.dataset.u === 'm' ? nv + ' months' : 'age ' + nv;
    }
    var bk = ttl + '|' + val; if (bk !== lastKey) { lastKey = bk; badge.innerHTML = '<b>' + ttl + '</b><span>' + val + '</span>'; }
    var lk = near.dataset.l || key; if (legend.dataset.k !== lk) { legend.dataset.k = lk; legend.innerHTML = LEG[lk]; }
    var lon = near.dataset.l === 'agent2' && tt > 0.4 || (sa.dataset.l === 'agent2' && sb.dataset.l === 'agent2');
    lab.classList.toggle('on', !!(near.dataset.l === 'agent2'));
    hudUpdate(key, sa, sb, tt, near);
    var con = near.dataset.l === 'chrom'; overlay('chrom-on', con);
    if (con) { var ca = sa.dataset.c != null ? +sa.dataset.c : 0, cb = sb.dataset.c != null ? +sb.dataset.c : ca; drawChrom(ca + (cb - ca) * tt); }
    var non = near.dataset.net != null;
    overlay('net-on', non);
    if (non) { var na2 = sa.dataset.net != null ? +sa.dataset.net : 0, nb2 = sb.dataset.net != null ? +sb.dataset.net : na2; netEl.style.setProperty('--open', (na2 + (nb2 - na2) * tt).toFixed(3)); }
    var gon = near.dataset.g != null;
    overlay('gene-on', gon);
    if (gon) { var ga = sa.dataset.g != null ? +sa.dataset.g : 0, gb = sb.dataset.g != null ? +sb.dataset.g : ga; drawTracks(ga + (gb - ga) * tt); }
  }

  function draw(ts) {
    if (!last) last = ts;
    var dt = Math.min(ts - last, 50); last = ts;
    if (!reduce && !dragging) { clock += dt * 0.0003; angle = base + drag + 0.4 * Math.sin(clock); }
    var y = window.scrollY; speed = speed * 0.7 + 0.3 * Math.abs(y - lastY) / Math.max(dt, 1); lastY = y;
    fromScroll();
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(U.a, angle); gl.uniform1f(U.t, tilt); gl.uniform1f(U.asp, W / H); gl.uniform1f(U.sc, W / H < 1 ? scale * 0.92 : scale); gl.uniform3f(U.ctr, ctr[0], ctr[1], ctr[2]); gl.uniform1f(U.zf, Math.max(1, Math.sqrt(scale / 0.9)));
    gl.uniform1f(U.sz, (small ? 2.5 : 2.7) * dpr);
    if (glowOn) {
      gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.POINTS, 0, NSHELL);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.POINTS, NSHELL, N - NSHELL);
    } else gl.drawArrays(gl.POINTS, 0, N);
    if (clab.classList.contains('on')) clabs.forEach(function (l) {
      if (l.el.style.display === 'none') return;
      var q = project(l.p); l.el.style.transform = 'translate(' + q[0].toFixed(1) + 'px,' + q[1].toFixed(1) + 'px) translate(-50%,-50%)';
    });
    if (lab.classList.contains('on')) labs.forEach(function (l) {
      var q = project(CL[l.k]); l.el.style.transform = 'translate(' + q[0].toFixed(1) + 'px,' + q[1].toFixed(1) + 'px) translate(-50%,-50%)';
    });
    if (visible) requestAnimationFrame(draw); else running = false;
  }
  var running = false;
  function wake() { if (!running) { running = true; last = 0; requestAnimationFrame(draw); } }
  tabs.forEach(function (b) { b.addEventListener('click', function () {
    var c = root.querySelector('.chap[data-k="' + b.dataset.k + '"] .step'); if (c) c.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
  }); });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; if (visible) wake(); }).observe(root);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) wake(); });
  cv.addEventListener('pointerdown', function (e) { dragging = true; dx0 = e.clientX; a0 = angle; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', function (e) { if (dragging) angle = a0 + (e.clientX - dx0) * 0.008; });
  function endDrag() { if (dragging) { dragging = false; drag = angle - base - 0.4 * Math.sin(clock); } }
  cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);
  window.addEventListener('resize', resize);
  resize(); wake();
})();
