/* Rotating 3D single-cell embedding with glowing points and labelled cell types.
   Decorative: positions are generated (seeded), modelled on an aging-liver atlas.
   Uses WebGL; if WebGL is unavailable the 2D canvas from umap.js is used instead. */
(function () {
  var host = document.querySelector('.art');
  var old = host && host.querySelector('canvas[data-umap]');
  if (!host || !old) return;

  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gauss(r) { var u = 1 - r(), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185 * v); }
  function hex(h) { return [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]; }

  // name, centre [x,y,z], axis [x,y,z], length, width, share of points, colour, bend
  var TYPES = [
    ['Hepatocytes',      [ 0.05, -0.15,  0.00], [ 1.0,  0.25,  0.15], 0.95, 0.075, 0.30, '#a99be0', 0.35],
    ['Endothelial',      [ 0.80,  0.35, -0.25], [ 0.3,  1.0,  -0.2], 0.50, 0.06, 0.13, '#7fd6c8', -0.2],
    ['Kupffer cells',    [-0.72,  0.48,  0.25], [ 1.0,  0.2,   0.5], 0.34, 0.055, 0.10, '#e6c86a', 0.0],
    ['Stellate cells',   [-0.88, -0.38, -0.20], [ 0.2,  1.0,   0.3], 0.36, 0.05, 0.07, '#e8899a', 0.25],
    ['Cholangiocytes',   [ 0.98, -0.60,  0.35], [ 0.6,  0.4,   1.0], 0.20, 0.04, 0.04, '#9ad9a8', 0.0],
    ['T cells',          [-0.18,  0.92, -0.45], [ 1.0, -0.3,   0.2], 0.30, 0.045, 0.08, '#6fa8dc', 0.0],
    ['NK cells',         [ 0.30,  1.02, -0.10], [ 0.8,  0.4,   0.1], 0.16, 0.04, 0.04, '#8fd3e8', 0.0],
    ['B cells',          [-0.78,  0.98,  0.55], [ 0.5,  0.8,   0.2], 0.20, 0.04, 0.06, '#f2a7c3', 0.0],
    ['Monocytes',        [-0.38,  0.12, -0.90], [ 0.9,  0.1,   0.4], 0.28, 0.045, 0.06, '#f0b08a', 0.15],
    ['Neutrophils',      [ 0.62,  0.88,  0.65], [ 0.3,  0.9,   0.3], 0.15, 0.04, 0.03, '#b8c46a', 0.0],
    ['Plasma cells',     [-1.08,  0.35,  0.90], [ 0.2,  0.4,   1.0], 0.09, 0.03, 0.015, '#d7a8f0', 0.0]
  ];
  var BRIDGES = [[0, 4, 0.008], [8, 2, 0.010], [5, 6, 0.008], [3, 1, 0.006]];

  function build(n) {
    var r = rng(20260127), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), siz = new Float32Array(n), k = 0, SEN = hex('#ff5a3c'), senPts = [];
    var bridgeShare = BRIDGES.reduce(function (s, b) { return s + b[2]; }, 0);
    var total = TYPES.reduce(function (s, t) { return s + t[5]; }, 0) + bridgeShare;
    function put(x, y, z, c, dim, big) {
      if (k >= n) return;
      siz[k] = big ? 1.25 : 1.0;
      pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
      col[k * 3] = c[0] * dim; col[k * 3 + 1] = c[1] * dim; col[k * 3 + 2] = c[2] * dim; k++;
    }
    TYPES.forEach(function (t) {
      var m = Math.round(n * t[5] / total), a = t[2], L = Math.hypot(a[0], a[1], a[2]);
      var ax = [a[0] / L, a[1] / L, a[2] / L], c = hex(t[6]);
      var px = [-ax[1], ax[0], 0]; var pl = Math.hypot(px[0], px[1]) || 1; px = [px[0] / pl, px[1] / pl, 0];
      var side = r() < 0.5 ? 1 : -1;
      for (var i = 0; i < m; i++) {
        var sen = r() < (t[5] > 0.2 ? 0.0035 : 0.007);
        var u = Math.max(-1, Math.min(1, gauss(r) * 0.42));
        var s = u * t[3], bend = t[7] * (u * u * 4 - 0.5) * t[3];
        var w = t[4] * (1 - Math.min(Math.abs(u), 1) * 0.45) * (sen ? 1.05 : 1);
        var X = t[1][0] + ax[0] * s + px[0] * bend + gauss(r) * w,
            Y = t[1][1] + ax[1] * s + px[1] * bend + gauss(r) * w,
            Z = t[1][2] + ax[2] * s + gauss(r) * w;
        if (sen) senPts.push([X, Y, Z]); else put(X, Y, Z, c, 0.75 + r() * 0.35, false);
      }
    });
    BRIDGES.forEach(function (b) {
      var A = TYPES[b[0]], B = TYPES[b[1]], m = Math.round(n * b[2] / total);
      var ca = hex(A[6]), cb = hex(B[6]);
      for (var i = 0; i < m; i++) {
        var f = r(), c = [ca[0] + (cb[0] - ca[0]) * f, ca[1] + (cb[1] - ca[1]) * f, ca[2] + (cb[2] - ca[2]) * f];
        put(A[1][0] + (B[1][0] - A[1][0]) * f + gauss(r) * 0.025,
            A[1][1] + (B[1][1] - A[1][1]) * f + gauss(r) * 0.025,
            A[1][2] + (B[1][2] - A[1][2]) * f + gauss(r) * 0.025, c, 0.6);
      }
    });
    var nSen = senPts.length, limit = n - nSen;
    while (k < limit) { var j = Math.floor(r() * TYPES.length), t = TYPES[j]; put(t[1][0] + gauss(r) * t[4] * 2, t[1][1] + gauss(r) * t[4] * 2, t[1][2] + gauss(r) * t[4] * 2, hex(t[6]), 0.45); }
    var senStart = k; senPts.forEach(function (q) { put(q[0], q[1], q[2], SEN, 1.0, true); });
    return { pos: pos, col: col, siz: siz, senStart: senStart };
  }

  var canvas = document.createElement('canvas');
  canvas.className = 'umap3d-canvas';
  var gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: true, alpha: true }) ||
           canvas.getContext('experimental-webgl');
  if (!gl) return;                      // umap.js will draw the 2D version

  old.removeAttribute('data-umap'); old.style.display = 'none';
  var stage = document.createElement('div'); stage.className = 'umap3d';
  var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'umap3d-lines');
  var labels = document.createElement('div'); labels.className = 'umap3d-labels';
  stage.appendChild(canvas); stage.appendChild(svg); stage.appendChild(labels); host.appendChild(stage);
  var cap = document.createElement('p'); cap.className = 'umap3d-cap'; cap.innerHTML = '<span class="sen-dot"></span>Senescent cells in every cell type · illustrative liver atlas · drag to rotate'; host.appendChild(cap);

  var small = window.matchMedia('(max-width: 640px)').matches;
  var N = small ? 24000 : 70000;
  var data = build(N);

  var vs = 'attribute vec3 p;attribute vec3 c;attribute float z;uniform float a;uniform float t;uniform float asp;uniform float sz;varying vec3 vc;varying float va;' +
    'void main(){float ca=cos(a),sa=sin(a);vec3 q=vec3(ca*p.x+sa*p.z,p.y,-sa*p.x+ca*p.z);' +
    'float ct=cos(t),st=sin(t);q=vec3(q.x,ct*q.y-st*q.z,st*q.y+ct*q.z);' +
    'float d=3.4;float s=d/(d-q.z);gl_Position=vec4(q.x*s*0.64/asp,q.y*s*0.64,0.0,1.0);' +
    'gl_PointSize=sz*s*z;vc=c;va=0.35+0.65*clamp((q.z+1.3)/2.6,0.0,1.0);}';
  var fs = 'precision mediump float;uniform float cr;varying vec3 vc;varying float va;void main(){vec2 d=gl_PointCoord-0.5;float r=length(d);if(r>0.5)discard;' +
    'if(cr>0.5){float core=1.0-smoothstep(0.28,0.42,r);float halo=(1.0-smoothstep(0.0,0.5,r))*0.25;float al=max(core,halo)*(0.55+0.45*va);gl_FragColor=vec4(mix(vc,vec3(1.0,0.85,0.75),core*0.25)*al,al);}' +
    'else{float g=(1.0-smoothstep(0.0,0.5,r));g=g*g;float al=g*va*0.15;gl_FragColor=vec4(vc*al,al);}}';
  function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
  var prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { stage.remove(); old.style.display = ''; old.setAttribute('data-umap', ''); return; }
  gl.useProgram(prog);
  function buf(arr, name) {
    var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0);
  }
  buf(data.pos, 'p'); buf(data.col, 'c');
  var bz = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bz); gl.bufferData(gl.ARRAY_BUFFER, data.siz, gl.STATIC_DRAW);
  var lz = gl.getAttribLocation(prog, 'z'); gl.enableVertexAttribArray(lz); gl.vertexAttribPointer(lz, 1, gl.FLOAT, false, 0, 0);
  var uCr = gl.getUniformLocation(prog, 'cr'), uA = gl.getUniformLocation(prog, 'a'), uT = gl.getUniformLocation(prog, 't'),
      uAsp = gl.getUniformLocation(prog, 'asp'), uSz = gl.getUniformLocation(prog, 'sz');
  gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
  gl.clearColor(0, 0, 0, 0);

  // labels
  var showLabels = !small;
  var items = TYPES.map(function (t) {
    var el = document.createElement('span'); el.textContent = t[0]; el.style.color = t[6]; labels.appendChild(el);
    var ln = document.createElementNS('http://www.w3.org/2000/svg', 'line'); ln.setAttribute('stroke', t[6]); svg.appendChild(ln);
    return { c: t[1], el: el, ln: ln };
  });
  if (!showLabels) { labels.style.display = 'none'; svg.style.display = 'none'; }

  var W = 0, H = 0, dpr = 1;
  function resize() {
    var rect = stage.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = rect.width; H = rect.height; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  }
  resize(); window.addEventListener('resize', resize);

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var angle = 0.6, tilt = 0.32, last = 0, visible = true, dragging = false, dx0 = 0, a0 = 0;
  function project(p) {
    var ca = Math.cos(angle), sa = Math.sin(angle), x = ca * p[0] + sa * p[2], y = p[1], z = -sa * p[0] + ca * p[2];
    var ct = Math.cos(tilt), st = Math.sin(tilt), y2 = ct * y - st * z, z2 = st * y + ct * z, s = 3.4 / (3.4 - z2);
    var asp = W / H;
    return [W / 2 + (x * s * 0.64 / asp) * W / 2, H / 2 - (y2 * s * 0.64) * H / 2, z2];
  }
  function frame(ts) {
    if (!last) last = ts;
    var dt = Math.min(ts - last, 50); last = ts;
    if (!reduce && !dragging) angle += dt * 0.00011;
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(uA, angle); gl.uniform1f(uT, tilt); gl.uniform1f(uAsp, W / H);
    gl.uniform1f(uSz, (small ? 3.0 : 3.6) * dpr);
    gl.blendFunc(gl.ONE, gl.ONE); gl.uniform1f(uCr, 0); gl.drawArrays(gl.POINTS, 0, data.senStart);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(uCr, 1); gl.drawArrays(gl.POINTS, data.senStart, N - data.senStart);
    if (showLabels) {
      items.forEach(function (it) {
        var q = project(it.c), vx = q[0] - W / 2, vy = q[1] - H / 2, L = Math.hypot(vx, vy) || 1;
        var off = 26, lx = q[0] + vx / L * off, ly = q[1] + vy / L * off;
        var front = Math.max(0.25, Math.min(1, (q[2] + 1.1) / 1.6));
        it.el.style.transform = 'translate(' + lx.toFixed(1) + 'px,' + ly.toFixed(1) + 'px) translate(' + (vx < 0 ? '-100%' : '0') + ',-50%)';
        it.el.style.opacity = front.toFixed(2);
        it.ln.setAttribute('x1', (q[0] + vx / L * 6).toFixed(1)); it.ln.setAttribute('y1', (q[1] + vy / L * 6).toFixed(1));
        it.ln.setAttribute('x2', (lx - vx / L * 3).toFixed(1)); it.ln.setAttribute('y2', (ly - vy / L * 3).toFixed(1));
        it.ln.setAttribute('opacity', (front * 0.7).toFixed(2));
      });
    }
    if (visible && !reduce) requestAnimationFrame(frame);
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (e) {
      var v = e[0].isIntersecting; if (v && !visible) { visible = true; last = 0; requestAnimationFrame(frame); } else visible = v;
    }).observe(stage);
  }
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && visible && !reduce) { last = 0; requestAnimationFrame(frame); }
  });
  stage.addEventListener('pointerdown', function (e) { dragging = true; dx0 = e.clientX; a0 = angle; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', function (e) { if (dragging) { angle = a0 + (e.clientX - dx0) * 0.008; if (reduce) requestAnimationFrame(frame); } });
  stage.addEventListener('pointerup', function () { dragging = false; });
  stage.addEventListener('pointercancel', function () { dragging = false; });
  requestAnimationFrame(frame);
})();
