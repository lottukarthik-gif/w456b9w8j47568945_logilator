(function () {
  var C = window.LOGILATOR || {};
  document.querySelectorAll('[data-buy]').forEach(function (a) {
    if (!C.buyUrl) return;
    a.href = C.buyUrl;
    if (/^https?:/.test(C.buyUrl)) { a.target = '_blank'; a.rel = 'noopener'; }
  });
  var pa = document.getElementById('priceAmt'), pn = document.getElementById('priceNote');
  if (pa && C.price) pa.textContent = C.price;
  if (pn && C.priceNote) pn.textContent = C.priceNote;
  if (C.version) document.querySelectorAll('[data-version]').forEach(function (e) { e.textContent = 'v' + C.version; });

  // ---- payment page ----
  var card = document.getElementById('payCard');
  if (card) {
    var ok = /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(C.wallet || '') && /^\d+(\.\d+)?$/.test(C.payAmount || '');
    var ready = document.getElementById('payReady'), wait = document.getElementById('payWait');
    if (C.deliveryTime) document.querySelectorAll('[data-deliver]').forEach(function (e) { e.textContent = C.deliveryTime; });
    if (ok) {
      ready.hidden = false; wait.hidden = true;
      document.getElementById('payAmount').textContent = C.payAmount;
      document.getElementById('payAddr').textContent = C.wallet;
      if (C.network) document.getElementById('payNet').textContent = C.network;
      var ref = '';
      try { ref = sessionStorage.getItem('lgRef') || ''; } catch (e) {}
      if (!ref) {
        var a = new Uint8Array(4); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach(function (_, i) { a[i] = Math.random() * 256; });
        ref = 'LGL-' + Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('').toUpperCase();
        try { sessionStorage.setItem('lgRef', ref); } catch (e) {}
      }
      document.getElementById('payRef').textContent = ref;
      var mb2 = document.getElementById('mailBtn');
      mb2.href = 'mailto:' + mb2.getAttribute('href').replace('mailto:', '') + '?subject=' + encodeURIComponent('Logilator payment proof ' + ref) +
        '&body=' + encodeURIComponent('Reference: ' + ref + '\nAmount sent: ' + C.payAmount + ' USDT (TRC20)\nTransaction ID (TXID): \nEmail for delivery: \n');
      var cb = document.getElementById('copyBtn');
      cb.addEventListener('click', function () {
        var done = function () { cb.textContent = 'Copied'; setTimeout(function () { cb.textContent = 'Copy address'; }, 1800); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(C.wallet).then(done, function () { selectAddr(); });
        else selectAddr();
      });
      function selectAddr() { var r = document.createRange(); r.selectNodeContents(document.getElementById('payAddr')); var s = getSelection(); s.removeAllRanges(); s.addRange(r); cb.textContent = 'Press Ctrl+C'; }
    }
  }

  // ---- image viewer (click a screenshot to enlarge) ----
  var allShots = Array.prototype.slice.call(document.querySelectorAll('.frame img, .shot img'));
  var shots = allShots.slice();
  if (shots.length) {
    var lb = document.createElement('div');
    lb.className = 'lb'; lb.hidden = true; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Image viewer');
    lb.innerHTML = '<div class="lb-bar"><span class="lb-cap" id="lbCap"></span><div class="lb-tools">' +
      '<button type="button" id="lbOut" aria-label="Zoom out">−</button><button type="button" id="lbFit" aria-label="Reset zoom">Fit</button><button type="button" id="lbIn" aria-label="Zoom in">+</button>' +
      '<button type="button" id="lbX" aria-label="Close">✕</button></div></div>' +
      '<button type="button" class="lb-nav prev" id="lbPrev" aria-label="Previous image">‹</button>' +
      '<button type="button" class="lb-nav next" id="lbNext" aria-label="Next image">›</button>' +
      '<div class="lb-stage" id="lbStage"><img id="lbImg" alt="" draggable="false"></div><div class="lb-hint">Scroll to zoom, drag to move, double-click to zoom in. Esc to close.</div>';
    document.body.appendChild(lb);
    var stage = lb.querySelector('#lbStage'), big = lb.querySelector('#lbImg'), cap = lb.querySelector('#lbCap'), fitBtn = lb.querySelector('#lbFit');
    var idx = 0, s = 1, tx = 0, ty = 0, last = null, MAX = 4, reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
    var EASE = reduce ? 'none' : 'transform .28s cubic-bezier(.22,.8,.24,1)';
    var big2x = function (img) {
      var ss = img.getAttribute('srcset'); if (!ss) return img.currentSrc || img.src;
      var parts = ss.split(',').map(function (x) { return x.trim().split(/\s+/); });
      parts.sort(function (p, q) { return parseInt(q[1], 10) - parseInt(p[1], 10); });
      return parts[0][0];
    };
    var clamp = function () {
      var w = big.offsetWidth * s, h = big.offsetHeight * s, sw = stage.clientWidth, sh = stage.clientHeight;
      var mx = Math.max(0, (w - sw) / 2), my = Math.max(0, (h - sh) / 2);
      tx = Math.max(-mx, Math.min(mx, tx)); ty = Math.max(-my, Math.min(my, ty));
    };
    var paint = function (anim) {
      big.style.transition = anim ? anim : 'none';
      big.style.transform = 'translate3d(' + tx + 'px,' + ty + 'px,0) scale(' + s + ')';
      stage.classList.toggle('zoomed', s > 1.001);
      fitBtn.textContent = s <= 1.001 ? 'Fit' : Math.round(s * 100) + '%';
    };
    // zoom to ns keeping the point (cx, cy), measured from the stage centre, under the cursor
    var zoomAt = function (ns, cx, cy, anim) {
      ns = Math.max(1, Math.min(MAX, ns));
      var k = ns / s; tx = cx - (cx - tx) * k; ty = cy - (cy - ty) * k; s = ns;
      if (s <= 1.001) { s = 1; tx = 0; ty = 0; } else clamp();
      paint(anim);
    };
    var centre = function (e) { var r = stage.getBoundingClientRect(); return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2]; };
    var show = function (i) {
      idx = (i + shots.length) % shots.length; s = 1; tx = 0; ty = 0; paint();
      var im = shots[idx]; big.src = big2x(im); big.alt = im.alt || ''; cap.textContent = im.alt || '';
      var many = shots.length > 1; lb.querySelector('#lbPrev').hidden = !many; lb.querySelector('#lbNext').hidden = !many;
    };
    var open = function (el) { shots = allShots.filter(function (x) { return x.offsetParent !== null; }); var i = Math.max(0, shots.indexOf(el)); last = document.activeElement; show(i); lb.hidden = false; document.documentElement.classList.add('lb-open'); lb.querySelector('#lbX').focus(); };
    var close = function () { lb.hidden = true; document.documentElement.classList.remove('lb-open'); if (last && last.focus) last.focus(); };
    allShots.forEach(function (im) {
      im.classList.add('zoomable'); im.setAttribute('tabindex', '0'); im.setAttribute('role', 'button'); im.setAttribute('aria-label', 'Enlarge image: ' + (im.alt || 'screenshot'));
      im.addEventListener('click', function () { open(im); });
      im.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(im); } });
    });
    lb.querySelector('#lbX').addEventListener('click', close);
    lb.querySelector('#lbIn').addEventListener('click', function () { zoomAt(s * 1.5, 0, 0, EASE); });
    lb.querySelector('#lbOut').addEventListener('click', function () { zoomAt(s / 1.5, 0, 0, EASE); });
    fitBtn.addEventListener('click', function () { zoomAt(1, 0, 0, EASE); });
    lb.querySelector('#lbPrev').addEventListener('click', function () { show(idx - 1); });
    lb.querySelector('#lbNext').addEventListener('click', function () { show(idx + 1); });

    // wheel / trackpad pinch: smooth, centred on the cursor
    stage.addEventListener('wheel', function (e) {
      e.preventDefault();
      var c = centre(e), d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      var f = Math.exp(-d * (e.ctrlKey ? 0.012 : 0.0022));
      zoomAt(s * f, c[0], c[1], reduce ? 'none' : 'transform .12s ease-out');
    }, { passive: false });

    // drag to pan, two fingers to pinch, double click/tap to zoom
    var ptr = {}, drag = null, pinch = null, moved = false, lastTap = 0, downOn = null;
    var count = function () { return Object.keys(ptr).length; };
    stage.addEventListener('pointerdown', function (e) {
      ptr[e.pointerId] = { x: e.clientX, y: e.clientY }; downOn = e.target; moved = false;
      if (s > 1 || count() === 2) { try { stage.setPointerCapture(e.pointerId); } catch (err) {} }
      if (count() === 2) {
        var k = Object.keys(ptr).map(function (id) { return ptr[id]; });
        pinch = { d: Math.hypot(k[0].x - k[1].x, k[0].y - k[1].y), s: s }; drag = null;
      } else if (s > 1) drag = { x: e.clientX, y: e.clientY, tx: tx, ty: ty };
    });
    stage.addEventListener('pointermove', function (e) {
      if (!ptr[e.pointerId]) return; ptr[e.pointerId] = { x: e.clientX, y: e.clientY };
      if (pinch && count() === 2) {
        var k = Object.keys(ptr).map(function (id) { return ptr[id]; });
        var r = stage.getBoundingClientRect();
        var mx = (k[0].x + k[1].x) / 2 - r.left - r.width / 2, my = (k[0].y + k[1].y) / 2 - r.top - r.height / 2;
        zoomAt(pinch.s * Math.hypot(k[0].x - k[1].x, k[0].y - k[1].y) / pinch.d, mx, my, 'none'); moved = true;
      } else if (drag) {
        var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
        tx = drag.tx + dx; ty = drag.ty + dy; clamp(); paint();
      }
    });
    var up = function (e) {
      delete ptr[e.pointerId]; pinch = null; drag = null;
      if (count() === 1 && s > 1) { var id = Object.keys(ptr)[0]; drag = { x: ptr[id].x, y: ptr[id].y, tx: tx, ty: ty }; }
    };
    stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
    stage.addEventListener('click', function (e) {
      if (moved) { moved = false; return; }
      if (downOn !== big && e.target !== big) { close(); return; }
      var now = Date.now(), c = centre(e);
      if (now - lastTap < 320) { lastTap = 0; if (s > 1.001) zoomAt(1, 0, 0, EASE); else zoomAt(2.5, c[0], c[1], EASE); }
      else lastTap = now;
    });
    stage.addEventListener('dblclick', function (e) { e.preventDefault(); });
    addEventListener('resize', function () { if (!lb.hidden) { clamp(); paint(); } });
    addEventListener('keydown', function (e) {
      if (lb.hidden) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') { if (s > 1.001) { tx += 80; clamp(); paint(EASE); } else show(idx - 1); }
      else if (e.key === 'ArrowRight') { if (s > 1.001) { tx -= 80; clamp(); paint(EASE); } else show(idx + 1); }
      else if (e.key === 'ArrowUp' && s > 1.001) { ty += 80; clamp(); paint(EASE); }
      else if (e.key === 'ArrowDown' && s > 1.001) { ty -= 80; clamp(); paint(EASE); }
      else if (e.key === '+' || e.key === '=') zoomAt(s * 1.5, 0, 0, EASE);
      else if (e.key === '-') zoomAt(s / 1.5, 0, 0, EASE);
      else if (e.key === '0') zoomAt(1, 0, 0, EASE);
      else if (e.key === 'Tab') { var f = lb.querySelectorAll('button:not([hidden])'); var a = document.activeElement; if (e.shiftKey && a === f[0]) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus(); } }
    });
  }

  var dv = document.getElementById('demoVid');
  if (dv) {
    var srcs = dv.querySelectorAll('source'), fail = 0;
    var bad = function () { var e = document.getElementById('vidErr'); if (e) e.hidden = false; };
    srcs.forEach(function (s) { s.addEventListener('error', function () { if (++fail >= srcs.length) bad(); }); });
    dv.addEventListener('error', bad);
  }
  // ---- About page: live GitHub contributions (public data, drawn in the page) ----
  var ghEl = document.getElementById('gh');
  if (ghEl) {
    var user = ghEl.getAttribute('data-user'), grid = document.getElementById('ghGrid'), totalEl = document.getElementById('ghTotal'), errEl = document.getElementById('ghErr');
    var fail = function () { totalEl.textContent = 'Live graph unavailable'; errEl.hidden = false; };
    var ctl = window.AbortController ? new AbortController() : null, to = setTimeout(function () { if (ctl) ctl.abort(); }, 9000);
    fetch('https://github-contributions-api.jogruber.de/v4/' + encodeURIComponent(user) + '?y=last', ctl ? { signal: ctl.signal } : {})
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (d) {
        clearTimeout(to);
        var days = (d && d.contributions) || [];
        if (!days.length) throw new Error('empty');
        var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        var first = new Date(days[0].date + 'T00:00:00Z'), lead = first.getUTCDay();
        var cols = Math.ceil((lead + days.length) / 7), total = 0, i;
        var months = document.createElement('div'); months.className = 'gh-months'; months.style.gridTemplateColumns = 'repeat(' + cols + ',var(--gh))';
        var lastMon = -1;
        var frag = document.createDocumentFragment();
        for (i = 0; i < lead; i++) { var pad = document.createElement('i'); pad.className = 'c pad'; frag.appendChild(pad); }
        days.forEach(function (x, n) {
          total += x.count || 0;
          var dt = new Date(x.date + 'T00:00:00Z'), col = Math.floor((lead + n) / 7);
          if ((lead + n) % 7 === 0 && dt.getUTCMonth() !== lastMon && dt.getUTCDate() <= 7) {
            lastMon = dt.getUTCMonth();
            var m = document.createElement('span'); m.textContent = MON[lastMon]; m.style.gridColumn = (col + 1) + ' / span 3'; months.appendChild(m);
          }
          var c = document.createElement('i'); c.className = 'c l' + Math.max(0, Math.min(4, x.level | 0));
          c.title = (x.count || 0) + (x.count === 1 ? ' contribution' : ' contributions') + ' on ' + MON[dt.getUTCMonth()] + ' ' + dt.getUTCDate() + ', ' + dt.getUTCFullYear();
          frag.appendChild(c);
        });
        grid.style.gridTemplateRows = 'repeat(7,var(--gh))';
        grid.appendChild(frag);
        grid.parentNode.insertBefore(months, grid);
        var t = (d.total && (d.total.lastYear != null ? d.total.lastYear : null));
        totalEl.textContent = (t != null ? t : total).toLocaleString('en-US') + ' contributions in the last year';
        var sc = grid.parentNode, gh = sc.closest('.gh');
        var fit = function () { var w = sc.clientWidth; if (w >= 640) gh.style.setProperty('--gh', Math.max(8, Math.min(18, Math.floor((w - 3 * (cols - 1)) / cols))) + 'px'); else gh.style.removeProperty('--gh'); sc.scrollLeft = sc.scrollWidth; };
        fit(); addEventListener('resize', fit);
      })
      .catch(function () { clearTimeout(to); fail(); });
  }

  var mb = document.getElementById('menuBtn'), nav = document.getElementById('mainNav');
  if (mb && nav) {
    mb.addEventListener('click', function () { var o = nav.classList.toggle('open'); mb.setAttribute('aria-expanded', String(o)); });
    nav.addEventListener('click', function (e) { if (e.target.tagName === 'A') { nav.classList.remove('open'); mb.setAttribute('aria-expanded', 'false'); } });
    addEventListener('keydown', function (e) { if (e.key === 'Escape') { nav.classList.remove('open'); mb.setAttribute('aria-expanded', 'false'); } });
  }

  var rv = document.querySelectorAll('.rv');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { threshold: .1, rootMargin: '0px 0px -6% 0px' });
    rv.forEach(function (el) { io.observe(el); });
  } else rv.forEach(function (el) { el.classList.add('in'); });


  // ---- scroll experience ----
  var RM = matchMedia('(prefers-reduced-motion:reduce)').matches;
  var root = document.documentElement;
  var bar = document.createElement('div'); bar.className = 'prog'; document.body.appendChild(bar);
  var mani = document.getElementById('mani');
  if (mani) {
    var words = mani.textContent.trim().split(/\s+/);
    mani.innerHTML = words.map(function (w) { return '<span class="w">' + w + '</span>'; }).join(' ');
    mani.w = mani.querySelectorAll('.w');
  }
  var hp = document.getElementById('heroPic');
  var tick = false;
  function frame() {
    tick = false;
    var h = root.scrollHeight - innerHeight, y = scrollY;
    bar.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, y / h) : 0) + ')';
    reelFrame();
    if (mani && mani.w) {
      var r = mani.getBoundingClientRect(), p = (innerHeight * .85 - r.top) / (innerHeight * .55 + r.height * .5);
      p = RM ? 1 : Math.max(0, Math.min(1, p));
      var n = Math.round(p * mani.w.length);
      for (var i = 0; i < mani.w.length; i++) mani.w[i].classList.toggle('lit', i < n);
    }
  }
  var reel = document.getElementById('reel'), rt = document.getElementById('reelTrack'), rb = document.getElementById('reelBar');
  function reelFrame() {
    if (!reel || innerWidth <= 940) { if (rt) rt.style.transform = ''; return; }
    var r = reel.getBoundingClientRect(), span = r.height - innerHeight;
    var p = Math.max(0, Math.min(1, -r.top / span));
    var dist = Math.max(0, rt.scrollWidth - innerWidth);
    rt.style.transform = 'translate3d(' + (-p * dist).toFixed(1) + 'px,0,0)';
    if (rb) rb.style.transform = 'scaleX(' + p.toFixed(3) + ')';
    var cards = rt.children, c = innerWidth * .5;
    for (var i = 0; i < cards.length; i++) {
      var b = cards[i].getBoundingClientRect(), d = Math.abs((b.left + b.width / 2) - c) / innerWidth;
      var k = Math.max(0, 1 - d * 1.5);
      cards[i].style.setProperty('--s', RM ? 1 : (.9 + .1 * k).toFixed(3));
      cards[i].style.setProperty('--o', RM ? 1 : (.45 + .55 * k).toFixed(3));
      cards[i].style.setProperty('--w', Math.round(k * 100) + '%');
    }
  }
  function req() { if (!tick) { tick = true; requestAnimationFrame(frame); } }
  addEventListener('scroll', req, { passive: true }); addEventListener('resize', req); frame();

  // hero picture reveal once decoded
  if (hp) { var him = hp.querySelector('img'); var go = function () { requestAnimationFrame(function () { hp.classList.add('go'); }); };
    if (him.complete) go(); else { him.addEventListener('load', go); him.addEventListener('error', go); } }

  // product tour: screenshots follow the text
  var steps = document.querySelectorAll('.tstep'), tls = document.querySelectorAll('.tl'), segs = document.querySelectorAll('#tvNav .segs button');
  if (steps.length && 'IntersectionObserver' in window) {
    var tvTop = document.querySelector('#tv .ts'), tvN = document.getElementById('tvN'), tvT = document.getElementById('tvT');
    var setStep = function (k) {
      steps.forEach(function (s, i) { s.classList.toggle('on', i === k); });
      tls.forEach(function (s, i) { s.classList.toggle('on', i === k); s.classList.toggle('past', i < k); });
      segs.forEach(function (s, i) { s.classList.toggle('on', i <= k); });
      var t = steps[k].getAttribute('data-t'); if (tvTop) tvTop.textContent = t; if (tvT) tvT.textContent = t; if (tvN) tvN.textContent = '0' + (k + 1);
    };
    var tio = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) setStep(Array.prototype.indexOf.call(steps, e.target)); });
    }, { rootMargin: '-42% 0px -48% 0px' });
    steps.forEach(function (s) { tio.observe(s); });
    segs.forEach(function (b, i) { b.addEventListener('click', function () { steps[i].scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'center' }); }); });
    setStep(0);
  }

  // ---- candle chart background ----
  (function () {
    var cv = document.createElement('canvas'); cv.id = 'bgc'; cv.setAttribute('aria-hidden', 'true');
    document.body.insertBefore(cv, document.body.firstChild);
    var cx = cv.getContext('2d'), W = 0, H = 0, dpr = 1, ORANGE = '#f5661c';
    var STEP, BW, N, candles = [], price = 100, drift = 0, shockLeft = 0, shockDir = 1, acc = 0, last = performance.now(), hot = -1, mx = -1, mxr = 0, my = -1, lo = 90, hi = 110, vis = true;
    function resize() {
      dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
      cv.width = W * dpr; cv.height = H * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
      STEP = W < 700 ? 20 : 30; BW = Math.round(STEP * .56); N = Math.ceil(W / STEP) + 3;
      while (candles.length < N) candles.unshift(make(candles.length ? candles[0].o : price));
    }
    function make(o) {
      var vol = shockLeft > 0 ? 2.6 : 1, bias = shockLeft > 0 ? shockDir * .9 : drift;
      var ch = (Math.random() - .5 + bias * .35) * 2.2 * vol, c = o + ch;
      var hi_ = Math.max(o, c) + Math.random() * 1.1 * vol, lo_ = Math.min(o, c) - Math.random() * 1.1 * vol;
      return { o: o, c: c, h: hi_, l: lo_ };
    }
    function push() {
      var lc = candles[candles.length - 1]; price = lc.c;
      if (Math.random() < .12) drift = (Math.random() - .5) * 1.1;
      if (shockLeft > 0) shockLeft--;
      candles.push(make(price)); candles.shift();
    }
    function Y(p) { return H * .14 + (1 - (p - lo) / (hi - lo)) * H * .72; }
    function draw(t) {
      cx.clearRect(0, 0, W, H);
      var tl = 0, th = 1e9, mn = 1e9, mx_ = -1e9, i, c;
      for (i = 0; i < candles.length; i++) { c = candles[i]; if (c.l < mn) mn = c.l; if (c.h > mx_) mx_ = c.h; }
      var pad = (mx_ - mn) * .08; lo += (mn - pad - lo) * .06; hi += (mx_ + pad - hi) * .06;
      // faint price grid
      cx.lineWidth = 1; cx.strokeStyle = 'rgba(255,255,255,.045)';
      for (i = 1; i < 6; i++) { var gy = Math.round(H * i / 6) + .5; cx.beginPath(); cx.moveTo(0, gy); cx.lineTo(W, gy); cx.stroke(); }
      var off = acc * STEP, n = candles.length;
      hot = -1;
      for (i = 0; i < n; i++) {
        c = candles[i];
        var x = W - (n - i) * STEP + STEP * .5 - off + STEP;
        if (i === n - 1) { var k = acc; c = { o: c.o, c: c.o + (c.c - c.o) * k, h: c.o + (c.h - c.o) * k, l: c.o + (c.l - c.o) * k }; }
        var up = c.c >= c.o, yo = Y(c.o), yc = Y(c.c), top = Math.min(yo, yc), hgt = Math.max(2, Math.abs(yo - yc));
        var isHot = false;
        if (isHot) hot = i;
        var col = up ? ORANGE : 'rgba(255,255,255,.82)';
        cx.lineWidth = isHot ? 2 : 1.3; cx.strokeStyle = col;
        cx.beginPath(); cx.moveTo(Math.round(x) + .5, Y(c.h)); cx.lineTo(Math.round(x) + .5, Y(c.l)); cx.stroke();
        if (isHot) { cx.shadowColor = up ? ORANGE : '#fff'; cx.shadowBlur = 18; }
        cx.fillStyle = up ? ORANGE : '#050505';
        cx.fillRect(x - BW / 2, top, BW, hgt); cx.strokeRect(x - BW / 2 + .5, top + .5, BW - 1, hgt - 1);
        cx.shadowBlur = 0;
        if (isHot) { cx._hc = c; cx._hx = x; }
      }
      // last price line
      var lc = candles[n - 1], lp = lc.o + (lc.c - lc.o) * acc, ly = Math.round(Y(lp)) + .5;
      cx.setLineDash([5, 6]); cx.strokeStyle = 'rgba(245,102,28,.55)'; cx.beginPath(); cx.moveTo(0, ly); cx.lineTo(W, ly); cx.stroke(); cx.setLineDash([]);
    }
    function loop(now) {
      requestAnimationFrame(loop);
      if (!vis) { last = now; return; }
      var dt = Math.min(now - last, 80); last = now;
      acc += dt / (shockLeft > 0 ? 260 : 900); // seconds per candle
      while (acc >= 1) { acc -= 1; push(); }
      draw(now);
    }
    // visibility: invisible in the hero, fades in once you scroll past it
    function fade() {
      var p = Math.max(0, Math.min(1, (scrollY - innerHeight * .35) / (innerHeight * .55)));
      cv.style.opacity = (p * .55).toFixed(3); cv.style.visibility = p > 0 ? 'visible' : 'hidden'; vis = p > 0 && !document.hidden;
    }
    var quiet = function (e) {
      var t = e.target;
      return !(t && t.closest && t.closest('a,button,input,select,textarea,summary,details,img,video,p,h1,h2,h3,h4,li,dt,dd,td,th,label,code,em,b,strong,figure,.frame,.ledger,.rc,.btn,.offer,.band,.label,.big,.num'));
    };
    addEventListener('mousemove', function (e) {
      var q = quiet(e); document.body.classList.toggle('bg-hot', q && cv.style.visibility === 'visible'); my = e.clientY;
    }, { passive: true });
    addEventListener('click', function (e) {
      if (!quiet(e) || cv.style.visibility !== 'visible') return;
      shockDir = my < H / 2 ? 1 : -1; shockLeft = 9; // click high = pump, click low = dump
    });
    var idle;
    addEventListener('scroll', function () { cv.classList.add('moving'); clearTimeout(idle); idle = setTimeout(function () { cv.classList.remove('moving'); }, 160); }, { passive: true });
    addEventListener('resize', resize); addEventListener('scroll', fade, { passive: true });
    document.addEventListener('visibilitychange', fade);
    resize(); for (var k = 0; k < N; k++) push(); fade();
    if (RM) { draw(0); } else requestAnimationFrame(loop);
  })();

  // ---- light scroll effects ----
  (function () {
    var rm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    var els = document.querySelectorAll('.label');
    if ('IntersectionObserver' in window && !rm) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting) return;
          var t = e.target, sib = t.parentNode.classList.contains('reel-track') ? Array.prototype.indexOf.call(t.parentNode.children, t) : 0;
          if (sib) t.style.transitionDelay = (sib % 3) * 110 + 'ms';
          t.classList.add('in'); io.unobserve(t);
        });
      }, { threshold: .25 });
      els.forEach(function (e) { io.observe(e); });
    } else els.forEach(function (e) { e.classList.add('in'); });
    var fr = document.getElementById('heroPic');
    if (fr && !rm) {
      var tk = false;
      addEventListener('scroll', function () { if (tk) return; tk = true; requestAnimationFrame(function () { tk = false; if (scrollY < innerHeight) fr.style.setProperty('--py', (scrollY * .07).toFixed(1) + 'px'); }); }, { passive: true });
    }
  })();
})();
