/* "Cite" buttons: build a BibTeX entry from what's already on the page, show it, and copy it. */
(function () {
  function key(au, yr, title) {
    var first = (au.split(',')[0] || 'ref').trim().split(/\s+/)[0].toLowerCase().replace(/[^a-z]/g, '');
    var word = (title.match(/[A-Za-z]{4,}/) || ['paper'])[0].toLowerCase();
    return first + yr + word;
  }
  function authors(txt) {
    var parts = txt.replace(/…/g, '').split(',').map(function (s) { return s.trim(); }).filter(Boolean), out = [], more = false;
    parts.forEach(function (p) {
      if (/et al/i.test(p)) { more = true; return; }
      var m = p.match(/^(.+?)\s+([A-Z]{1,3})$/); out.push(m ? m[1] + ', ' + m[2].split('').join('. ') + '.' : p);
    });
    if (more || /…/.test(txt)) out.push('others');
    return out.join(' and ');
  }
  function bib(o) {
    var pre = /biorxiv|medrxiv/i.test(o.journal);
    var lines = ['@' + (pre ? 'misc' : 'article') + '{' + key(o.au, o.year, o.title) + ',', '  title   = {' + o.title + '},', '  author  = {' + authors(o.au) + '},'];
    lines.push(pre ? '  note    = {' + o.journal + ' preprint},' : '  journal = {' + o.journal + '},');
    lines.push('  year    = {' + o.year + '},');
    if (o.url) { var d = o.url.match(/doi\.org\/(.+)$/); lines.push(d ? '  doi     = {' + d[1] + '},' : '  url     = {' + o.url + '},'); }
    lines.push('}'); return lines.join('\n');
  }
  function attach(btnHost, panelHost, o) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'cite-btn'; b.textContent = 'Cite';
    var box = document.createElement('div'); box.className = 'cite-box'; box.hidden = true;
    var pre = document.createElement('pre'); pre.textContent = bib(o);
    var cp = document.createElement('button'); cp.type = 'button'; cp.className = 'cite-copy'; cp.textContent = 'Copy BibTeX';
    cp.addEventListener('click', function () {
      var t = pre.textContent;
      (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { cp.textContent = 'Copied'; setTimeout(function () { cp.textContent = 'Copy BibTeX'; }, 1600); }, function () {
        var r = document.createRange(); r.selectNodeContents(pre); var s = getSelection(); s.removeAllRanges(); s.addRange(r);
      });
    });
    box.appendChild(pre); box.appendChild(cp);
    b.addEventListener('click', function () { box.hidden = !box.hidden; b.classList.toggle('on', !box.hidden); });
    btnHost.appendChild(b); panelHost.appendChild(box);
  }
  // publications list
  [].slice.call(document.querySelectorAll('article.pub')).forEach(function (a) {
    var h = a.querySelector('h3'), au = a.querySelector('.au'), j = a.querySelector('.j'), yr = a.querySelector('.yr'), link = a.querySelector('.meta a[href]');
    if (!h || !au || !yr) return;
    var meta = a.querySelector('.meta') || h.parentNode;
    attach(meta, h.parentNode, { title: h.textContent.trim(), au: au.textContent.trim(), journal: j ? j.textContent.trim() : '', year: yr.textContent.trim(), url: link ? link.href : '' });
  });
  // project page hero
  var ph = document.querySelector('.phero');
  if (ph && ph.querySelector('h1') && ph.querySelector('.au')) {
    var eb = (ph.querySelector('.eyebrow') || {}).textContent || '', bits = eb.split('·').map(function (s) { return s.trim(); });
    var year = (eb.match(/(19|20)\d\d/) || [''])[0], link = ph.querySelector('.btns a[href*="doi.org"], .btns a[href*="biorxiv"], .btns a[href*="nature.com"], .btns a[href*="science.org"], .btns a[href*="cell.com"]');
    if (link) attach(ph.querySelector('.btns'), ph.querySelector('.wrap'), { title: ph.querySelector('h1').textContent.trim(), au: ph.querySelector('.au').textContent.trim(), journal: bits[0] || '', year: year, url: link.href });
  }
})();
