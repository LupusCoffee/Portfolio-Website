/* Optional page animations. Pages opt in through data-pf-effects on <body>
   and through effect elements placed in section backgrounds. */
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var effects = (document.body.getAttribute('data-pf-effects') || '').split(/\s+/);
  var has = function (n) { return effects.indexOf(n) !== -1; };
  var ACCENT = [255, 40, 85];

  /* ---------- helpers ---------- */
  function fitCanvas(c) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = c.clientWidth, h = c.clientHeight;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    }
    var ctx = c.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: w, h: h };
  }
  // Runs a frame loop only while the element is on screen
  function loopWhileVisible(el, frame) {
    var on = false, raf = 0, last = performance.now();
    function tick(t) { var dt = Math.min(50, t - last); last = t; frame(dt, t); if (on) raf = requestAnimationFrame(tick); }
    new IntersectionObserver(function (es) {
      var vis = es[0].isIntersecting;
      if (vis && !on) { on = true; last = performance.now(); raf = requestAnimationFrame(tick); }
      if (!vis && on) { on = false; cancelAnimationFrame(raf); }
    }, { rootMargin: '100px' }).observe(el);
  }
  function mouseIn(section) {
    var m = { x: -9999, y: -9999, inside: false };
    section.addEventListener('mousemove', function (e) { var r = section.getBoundingClientRect(); m.x = e.clientX - r.left; m.y = e.clientY - r.top; m.inside = true; });
    section.addEventListener('mouseleave', function () { m.inside = false; m.x = m.y = -9999; });
    return m;
  }

  /* ---------- node network: drifting points joined by lines, pulled toward the mouse ---------- */
  function network(c) {
    var section = c.closest('section') || c.parentElement;
    var mouse = mouseIn(section), pts = [], size = { w: 0, h: 0 };
    function seed() {
      var f = fitCanvas(c); size = f;
      var n = Math.round(Math.min(110, Math.max(28, f.w * f.h / 16000)));
      pts = [];
      for (var i = 0; i < n; i++) pts.push({ x: Math.random() * f.w, y: Math.random() * f.h, vx: (Math.random() - .5) * .25, vy: (Math.random() - .5) * .25, r: 1 + Math.random() * 1.6 });
    }
    seed();
    var t0; window.addEventListener('resize', function () { clearTimeout(t0); t0 = setTimeout(seed, 200); });
    loopWhileVisible(c, function (dt) {
      var f = fitCanvas(c), ctx = f.ctx, W = f.w, H = f.h, LINK = 150;
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        if (mouse.inside) {
          var dx = mouse.x - p.x, dy = mouse.y - p.y, d = Math.sqrt(dx * dx + dy * dy);
          if (d < 220 && d > 1) { p.vx += dx / d * .006; p.vy += dy / d * .006; }
        }
        p.vx *= .995; p.vy *= .995;
        var sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
        if (sp < .08) { p.vx += (Math.random() - .5) * .02; p.vy += (Math.random() - .5) * .02; }
        p.x += p.vx * dt * .06; p.y += p.vy * dt * .06;
        if (p.x < -20) p.x = W + 20; if (p.x > W + 20) p.x = -20;
        if (p.y < -20) p.y = H + 20; if (p.y > H + 20) p.y = -20;
      }
      ctx.lineWidth = 1;
      for (var a = 0; a < pts.length; a++) {
        for (var b = a + 1; b < pts.length; b++) {
          var ex = pts[a].x - pts[b].x, ey = pts[a].y - pts[b].y, dd = ex * ex + ey * ey;
          if (dd < LINK * LINK) {
            var al = (1 - Math.sqrt(dd) / LINK) * .22;
            ctx.strokeStyle = 'rgba(' + ACCENT + ',' + al + ')';
            ctx.beginPath(); ctx.moveTo(pts[a].x, pts[a].y); ctx.lineTo(pts[b].x, pts[b].y); ctx.stroke();
          }
        }
        if (mouse.inside) {
          var mx = pts[a].x - mouse.x, my = pts[a].y - mouse.y, md = Math.sqrt(mx * mx + my * my);
          if (md < 200) {
            ctx.strokeStyle = 'rgba(' + ACCENT + ',' + ((1 - md / 200) * .45) + ')';
            ctx.beginPath(); ctx.moveTo(pts[a].x, pts[a].y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
          }
        }
      }
      for (var k = 0; k < pts.length; k++) {
        ctx.fillStyle = 'rgba(' + ACCENT + ',.55)';
        ctx.beginPath(); ctx.arc(pts[k].x, pts[k].y, pts[k].r, 0, Math.PI * 2); ctx.fill();
      }
    });
  }

  /* ---------- bokeh: soft out-of-focus lights drifting upward ---------- */
  function bokeh(c) {
    var lights = [];
    function seed() {
      var f = fitCanvas(c); lights = [];
      var n = Math.round(Math.min(34, Math.max(12, f.w / 45)));
      for (var i = 0; i < n; i++) lights.push(make(f, true));
    }
    function make(f, anywhere) {
      var pal = [[255, 40, 85], [181, 45, 70], [255, 120, 140], [120, 20, 40]];
      return { x: Math.random() * f.w, y: anywhere ? Math.random() * f.h : f.h + 120, r: 18 + Math.random() * 90,
        vy: -(.05 + Math.random() * .18), vx: (Math.random() - .5) * .08, a: .05 + Math.random() * .16,
        ph: Math.random() * 6.28, col: pal[Math.floor(Math.random() * pal.length)] };
    }
    seed();
    var t0; window.addEventListener('resize', function () { clearTimeout(t0); t0 = setTimeout(seed, 200); });
    loopWhileVisible(c, function (dt, t) {
      var f = fitCanvas(c), ctx = f.ctx;
      ctx.clearRect(0, 0, f.w, f.h);
      ctx.globalCompositeOperation = 'lighter';
      for (var i = 0; i < lights.length; i++) {
        var L = lights[i];
        L.y += L.vy * dt * .06; L.x += L.vx * dt * .06 + Math.sin(t / 2400 + L.ph) * .08;
        if (L.y < -L.r * 2) lights[i] = L = make(f, false);
        var pulse = .75 + .25 * Math.sin(t / 1800 + L.ph);
        var g = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r);
        g.addColorStop(0, 'rgba(' + L.col + ',' + (L.a * pulse) + ')');
        g.addColorStop(.6, 'rgba(' + L.col + ',' + (L.a * pulse * .45) + ')');
        g.addColorStop(1, 'rgba(' + L.col + ',0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(L.x, L.y, L.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    });
  }

  /* ---------- radial gradient whose bright center drifts and follows the mouse ---------- */
  function followGradient(el) {
    var section = el.closest('section') || el.parentElement;
    var mouse = mouseIn(section), gx = 50, gy = 50;
    loopWhileVisible(el, function (dt, t) {
      var r = section.getBoundingClientRect();
      var tx = 50 + Math.sin(t / 5200) * 14, ty = 50 + Math.cos(t / 6100) * 10;
      if (mouse.inside) { tx = mouse.x / r.width * 100; ty = mouse.y / r.height * 100; }
      var k = Math.min(1, dt / 600);
      gx += (tx - gx) * k; gy += (ty - gy) * k;
      el.style.setProperty('--gx', gx.toFixed(2) + '%');
      el.style.setProperty('--gy', gy.toFixed(2) + '%');
      el.style.setProperty('--gs', (1 + Math.sin(t / 3000) * .06).toFixed(3));
    });
  }

  /* ---------- blocks slide in as they scroll into view ---------- */
  function reveal() {
    var sections = document.querySelectorAll('main section.page-section');
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('pf-in'); io.unobserve(e.target); } });
    }, { threshold: .12, rootMargin: '0px 0px -6% 0px' });
    sections.forEach(function (s, si) {
      if (si === 0) return;
      var blocks = Array.prototype.slice.call(s.querySelectorAll('.fluid-engine > .fe-block'));
      blocks.forEach(function (b) {
        if (b.querySelector('#site-header-desktop')) return;
        var r = b.getBoundingClientRect();
        if (r.top < window.innerHeight * .9 && r.bottom > 0) return; // already visible: leave as is
        b.classList.add('pf-reveal');
        b.style.transitionDelay = (Math.min(4, Math.floor((r.left / Math.max(1, window.innerWidth)) * 4)) * 90) + 'ms';
        io.observe(b);
      });
    });
  }

  /* ---------- dot grid spotlight that follows the mouse ---------- */
  function dots(el) {
    var section = el.closest('section') || el.parentElement;
    var mouse = mouseIn(section), x = 50, y = 20;
    loopWhileVisible(el, function (dt, t) {
      var r = section.getBoundingClientRect();
      var tx, ty;
      if (mouse.inside) { tx = mouse.x / r.width * 100; ty = mouse.y / r.height * 100; }
      else { tx = 50 + Math.sin(t / 4300) * 35; ty = Math.min(95, Math.max(5, (window.innerHeight / 2 - r.top) / r.height * 100)); }
      var k = Math.min(1, dt / 140);
      x += (tx - x) * k; y += (ty - y) * k;
      el.style.setProperty('--mx', x.toFixed(2) + '%'); el.style.setProperty('--my', y.toFixed(2) + '%');
    });
  }

  /* ---------- cards inside a section tilt toward the mouse ---------- */
  function tilt(section) {
    section.querySelectorAll('.skill-card').forEach(function (c) {
      c.addEventListener('mousemove', function (e) {
        var r = c.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        c.style.transform = 'perspective(700px) rotateX(' + ((.5 - py) * 12).toFixed(2) + 'deg) rotateY(' + ((px - .5) * 14).toFixed(2) + 'deg) translateY(-4px)';
        c.style.setProperty('--tx', (px * 100) + '%'); c.style.setProperty('--ty', (py * 100) + '%');
      });
      c.addEventListener('mouseleave', function () { c.style.transform = ''; });
    });
  }

  /* ---------- aurora: large soft red light clouds flowing slowly, reacting a little to the mouse ---------- */
  function aurora(c) {
    var section = c.closest('section') || c.parentElement;
    var mouse = mouseIn(section);
    var n = parseInt(c.getAttribute('data-blobs') || '5', 10);
    var alpha = parseFloat(c.getAttribute('data-alpha') || '.5');
    var pal = [[255, 40, 85], [181, 45, 70], [255, 92, 120], [120, 18, 42], [240, 53, 82]];
    var blobs = [];
    for (var i = 0; i < n; i++) blobs.push({ ax: .25 + Math.random() * .3, ay: .2 + Math.random() * .3, fx: .00004 + Math.random() * .00007,
      fy: .00005 + Math.random() * .00008, px: Math.random() * 6.28, py: Math.random() * 6.28, r: (parseFloat(c.getAttribute('data-size') || '.3')) * (.7 + Math.random() * .6), col: pal[i % pal.length] });
    var mx = .5, my = .5;
    loopWhileVisible(c, function (dt, t) {
      var f = fitCanvas(c), ctx = f.ctx, W = f.w, H = f.h, R = Math.max(W, H);
      var tx = mouse.inside ? mouse.x / W : .5, ty = mouse.inside ? mouse.y / H : .5;
      mx += (tx - mx) * Math.min(1, dt / 900); my += (ty - my) * Math.min(1, dt / 900);
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      for (var i = 0; i < blobs.length; i++) {
        var b = blobs[i];
        var x = (.5 + Math.sin(t * b.fx + b.px) * b.ax + (mx - .5) * .18) * W;
        var y = (.5 + Math.cos(t * b.fy + b.py) * b.ay + (my - .5) * .18) * H;
        var r = b.r * R * (1 + Math.sin(t * .0003 + i) * .12);
        var g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(' + b.col + ',' + alpha + ')');
        g.addColorStop(.45, 'rgba(' + b.col + ',' + (alpha * .38) + ')');
        g.addColorStop(1, 'rgba(' + b.col + ',0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      }
      ctx.globalCompositeOperation = 'source-over';
    });
  }

  /* ---------- polish: gentle load-in, scroll reveal, header shadow ---------- */
  function polish() {
    document.body.classList.add('pf-polish');
    var hero = document.querySelector('main section.page-section');
    if (hero) {
      var blocks = hero.querySelectorAll('.fluid-engine > .fe-block');
      var i = 0;
      blocks.forEach(function (b) {
        if (b.querySelector('#site-header-desktop')) return;
        if (b.querySelector('hr')) { b.classList.add('pf-hero-line'); return; }
        b.classList.add('pf-hero-in'); b.style.animationDelay = (0.1 + i++ * 0.12) + 's';
      });
    }
    reveal();
    var onScroll = function () { document.body.classList.toggle('pf-scrolled', scrollY > 20); };
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
  }

  function init() {
    if (reduce) { document.documentElement.classList.add('pf-reduce-motion'); return; }
    document.querySelectorAll('canvas.pf-fx-network').forEach(network);
    document.querySelectorAll('canvas.pf-fx-bokeh').forEach(bokeh);
    document.querySelectorAll('.pf-fx-follow').forEach(followGradient);
    if (has('reveal')) reveal();
    if (has('glitch')) document.body.classList.add('pf-glitch-on');
    if (has('heroIntro')) document.body.classList.add('pf-hero-intro');
    if (has('polish')) polish();
    document.querySelectorAll('.pf-fx-dots').forEach(dots);
    document.querySelectorAll('canvas.pf-fx-aurora').forEach(aurora);
    document.querySelectorAll('.pf-tilt').forEach(tilt);
  }
  if (document.readyState !== 'loading') init(); else document.addEventListener('DOMContentLoaded', init);
})();
