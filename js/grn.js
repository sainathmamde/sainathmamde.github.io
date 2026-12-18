/* Interactive hepatocyte senescence regulatory network (edges read from the liver study's GRN figure).
   Hover or tap a transcription factor to see its targets; hover or tap a gene to see what regulates it. */
(function () {
  [].slice.call(document.querySelectorAll('[data-grn]')).forEach(build);
  function build(host) {
  var HUBS = {
    HNF4a: { side: 0, col: '#c8453c', lab: 'HNF4A' }, PPARa: { side: 0, col: '#2a5b86', lab: 'PPARα' }, CEBP: { side: 0, col: '#b8964a', lab: 'CEBP' },
    AP1: { side: 1, col: '#c8453c', lab: 'AP-1' }, STAT1: { side: 1, col: '#2d7a5f', lab: 'STAT1' }, IRF1: { side: 1, col: '#2a5b86', lab: 'IRF1' },
    NFkB: { side: 1, col: '#b8964a', lab: 'NF-κB' }, p53: { side: 1, col: '#6b4c9a', lab: 'p53' }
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
  var W = 1000, H = 640, OPEN = '#e0573d', CLOSE = '#3f78b5';
  var hubPos = { HNF4a: [300, 360], PPARa: [175, 330], CEBP: [215, 170], AP1: [610, 350], STAT1: [730, 230], IRF1: [870, 215], NFkB: [880, 430], p53: [700, 500] };
  var nodes = [], byId = {};
  Object.keys(HUBS).forEach(function (h) { var n = { id: h, hub: true, x: hubPos[h][0], y: hubPos[h][1], fixed: true, side: HUBS[h].side }; nodes.push(n); byId[h] = n; });
  var links = [];
  Object.keys(E).forEach(function (h) {
    E[h].forEach(function (t) {
      if (!byId[t]) { var a = Math.random() * 6.28; var n = { id: t, hub: false, x: hubPos[h][0] + Math.cos(a) * 120, y: hubPos[h][1] + Math.sin(a) * 120, vx: 0, vy: 0, side: HUBS[h].side, hubs: [] }; nodes.push(n); byId[t] = n; }
      byId[t].hubs.push(h); links.push({ s: h, t: t });
    });
  });
  // seeded random for a stable layout
  var seed = 9; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  nodes.forEach(function (n) { if (!n.hub) { var h = byId[n.hubs[0]], a = rnd() * 6.283; n.x = h.x + Math.cos(a) * 120; n.y = h.y + Math.sin(a) * 120; } });
  // tiny force layout: springs to hubs, repulsion between genes, keep inside the box
  for (var it = 0; it < 500; it++) {
    var alpha = 1 - it / 500;
    links.forEach(function (l) {
      var a = byId[l.s], b = byId[l.t], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, k = (d - 115) * 0.04 * alpha;
      b.x -= dx / d * k; b.y -= dy / d * k;
    });
    for (var i = 0; i < nodes.length; i++) for (var j = i + 1; j < nodes.length; j++) {
      var p = nodes[i], q = nodes[j], dx = q.x - p.x, dy = q.y - p.y, d2 = dx * dx + dy * dy, min = (p.hub || q.hub) ? 70 : 52;
      if (d2 < min * min) { var d = Math.sqrt(d2) || 1, f = (min - d) / d * 0.5 * alpha;
        if (!p.hub) { p.x -= dx * f; p.y -= dy * f; } if (!q.hub) { q.x += dx * f; q.y += dy * f; } }
    }
    nodes.forEach(function (n) { if (!n.hub) { n.x = Math.max(40, Math.min(W - 40, n.x)); n.y = Math.max(60, Math.min(H - 30, n.y)); } });
  }
  function el(tag, attrs, parent) { var e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'grn-svg', role: 'img', 'aria-label': 'Interactive gene regulatory network of senescent hepatocytes' });
  var t1 = el('text', { x: 230, y: 34, 'text-anchor': 'middle', class: 'grn-h grn-s0' }, svg); t1.textContent = 'Closes in senescent cells';
  var t2 = el('text', { x: 760, y: 34, 'text-anchor': 'middle', class: 'grn-h grn-s1' }, svg); t2.textContent = 'Opens in senescent cells';
  el('line', { x1: 470, y1: 20, x2: 470, y2: H - 20, class: 'grn-div' }, svg);
  var gE = [el('g', { class: 'grn-s0' }, svg), el('g', { class: 'grn-s1' }, svg)], gN = [el('g', { class: 'grn-s0' }, svg), el('g', { class: 'grn-s1' }, svg)];
  links.forEach(function (l) {
    var a = byId[l.s], b = byId[l.t], mx = (a.x + b.x) / 2 + (b.y - a.y) * 0.12, my = (a.y + b.y) / 2 - (b.x - a.x) * 0.12;
    l.el = el('path', { d: 'M' + a.x + ',' + a.y + ' Q' + mx + ',' + my + ' ' + b.x + ',' + b.y, class: 'grn-e', stroke: a.side ? OPEN : CLOSE }, gE[a.side]);
  });
  nodes.forEach(function (n) {
    var g = el('g', { class: 'grn-n' + (n.hub ? ' hub' : ''), tabindex: 0, transform: 'translate(' + n.x.toFixed(1) + ',' + n.y.toFixed(1) + ')' }, gN[n.side]);
    if (n.hub) {
      var lab = HUBS[n.id].lab, w = lab.length * 11 + 26;
      el('rect', { x: -w / 2, y: -16, width: w, height: 32, rx: 8, fill: HUBS[n.id].col }, g);
      var tx = el('text', { y: 6, 'text-anchor': 'middle', class: 'grn-ht' }, g); tx.textContent = lab;
    } else {
      el('circle', { r: 6, fill: n.side ? OPEN : CLOSE }, g);
      var tg = el('text', { y: -10, 'text-anchor': 'middle', class: 'grn-gt' }, g); tg.textContent = n.id;
    }
    n.g = g;
  });
  host.appendChild(svg);
  var info = document.createElement('p'); info.className = 'grn-info'; host.appendChild(info);
  var DEF = '<b>Hover or tap</b> a transcription factor to see the genes it controls, or a gene to see what controls it.';
  info.innerHTML = DEF;
  function focus(id) {
    var set = {}; set[id] = 1; var n = byId[id];
    links.forEach(function (l) { var on = l.s === id || l.t === id; l.el.classList.toggle('on', on); if (on) { set[l.s] = 1; set[l.t] = 1; } });
    nodes.forEach(function (m) { m.g.classList.toggle('on', !!set[m.id]); });
    svg.classList.add('focus');
    if (n.hub) {
      var ts = E[id].map(function (t) { return '<i>' + t + '</i>'; }).join(', ');
      info.innerHTML = '<b>' + HUBS[id].lab + '</b> ' + (n.side ? 'gains' : 'loses') + ' regulatory sites in senescent hepatocytes. Linked to ' + E[id].length + ' genes: ' + ts + '.';
    } else {
      info.innerHTML = '<b><i>' + id + '</i></b> sits near regions that ' + (n.side ? 'open' : 'close') + ' in senescent hepatocytes, linked to ' + n.hubs.map(function (h) { return HUBS[h].lab; }).join(' and ') + '.';
    }
  }
  function clear() { svg.classList.remove('focus'); nodes.forEach(function (m) { m.g.classList.remove('on'); }); links.forEach(function (l) { l.el.classList.remove('on'); }); info.innerHTML = DEF; }
  var pinned = null;
  nodes.forEach(function (n) {
    n.g.addEventListener('mouseenter', function () { if (!pinned) focus(n.id); });
    n.g.addEventListener('mouseleave', function () { if (!pinned) clear(); });
    n.g.addEventListener('click', function (e) { e.stopPropagation(); if (pinned === n.id) { pinned = null; clear(); } else { pinned = n.id; focus(n.id); } });
    n.g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); n.g.dispatchEvent(new Event('click')); } });
  });
  svg.addEventListener('click', function () { pinned = null; clear(); });
  }
})();
