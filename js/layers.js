(function () {
  var rows = [].slice.call(document.querySelectorAll('.lm-row')), dets = [].slice.call(document.querySelectorAll('.lm-d'));
  function pick(k) {
    rows.forEach(function (r) { var on = r.dataset.k === k; r.classList.toggle('sel', on); r.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    dets.forEach(function (d) { d.hidden = d.dataset.k !== k; });
  }
  rows.forEach(function (r) {
    r.addEventListener('click', function () { pick(r.dataset.k); if (window.innerWidth <= 980) { var d = document.querySelector('.lm-detail'); var y = d.getBoundingClientRect().top; if (y > window.innerHeight * 0.75 || y < 60) d.scrollIntoView({ behavior: 'smooth', block: 'start' }); } });
    if (window.matchMedia('(hover:hover)').matches) r.addEventListener('mouseenter', function () { pick(r.dataset.k); });
  });
})();
(function () {
  var fb = [].slice.call(document.querySelectorAll('.lm-filter button')), rows = [].slice.call(document.querySelectorAll('.lm-row'));
  fb.forEach(function (b) {
    b.addEventListener('click', function () {
      var f = b.dataset.f;
      fb.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      rows.forEach(function (r) { r.hidden = f !== 'all' && r.dataset.sp !== f; });
      var sel = document.querySelector('.lm-row.sel');
      if (sel && sel.hidden) { var first = rows.filter(function (r) { return !r.hidden; })[0]; if (first) first.click(); }
    });
  });
})();
