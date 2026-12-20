/* Front page style switcher: a bar at the bottom flips between background styles. */
(function () {
  'use strict';
  if (!document.body.hasAttribute('data-pf-chooser')) return;
  var STYLES = [
    ['none', 'Original (no animation)'],
    ['code', 'Code rain'],
    ['grid', 'Moving grid floor'],
    ['pulse', 'Data lines'],
    ['parallax', 'Scroll parallax only']
  ];
  var q = new URLSearchParams(location.search).get('fx');
  var cur = q || 'code';
  var RED = '255,40,85';

  var bar = document.createElement('div');
  bar.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483647;display:flex;gap:6px;padding:8px;background:rgba(10,10,10,.92);border:1px solid #ff2855;font:13px "Source Code Pro",monospace;flex-wrap:wrap;justify-content:center;max-width:94vw';
  STYLES.forEach(function (s) {
    var b = document.createElement('button');
    b.textContent = s[1];
    b.style.cssText = 'cursor:pointer;padding:7px 12px;border:1px solid ' + (s[0] === cur ? '#ff2855' : '#333') + ';background:' + (s[0] === cur ? '#ff2855' : 'transparent') + ';color:#fff;font:inherit';
    b.onclick = function () { location.search = '?fx=' + s[0]; };
    bar.appendChild(b);
  });
  document.body.appendChild(bar);

  var secs = document.querySelectorAll('main section.page-section');
  function bgOf(i) { return secs[i] && secs[i].querySelector('.section-background'); }
  function addCanvas(i, opacity) {
    var bg = bgOf(i); if (!bg) return null;
    var c = document.createElement('canvas');
    c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;opacity:' + (opacity || 1);
    bg.appendChild(c); return c;
  }
  function fit(c) {
    var d = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight;
    if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
    var x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); return { x: x, w: w, h: h };
  }
  function run(c, frame) {
    var on = false, raf, last = performance.now();
    function tick(t) { var dt = Math.min(50, t - last); last = t; frame(dt, t); if (on) raf = requestAnimationFrame(tick); }
    new IntersectionObserver(function (e) {
      if (e[0].isIntersecting && !on) { on = true; last = performance.now(); raf = requestAnimationFrame(tick); }
      if (!e[0].isIntersecting && on) { on = false; cancelAnimationFrame(raf); }
    }).observe(c);
  }

  /* falling code characters */
  function codeRain(c, alpha) {
    var words = ['void', 'int', 'float', '{', '}', '();', '=>', '::', 'auto', 'const', '&', '*', 'if', 'for', '++', 'UFUNCTION', 'Tick', 'return', '0', '1', '<T>', '//'];
    var drops = [], size = 14;
    function seed() { var f = fit(c); drops = []; for (var x = 0; x < f.w; x += size * 2.2) drops.push({ x: x, y: Math.random() * f.h, v: .25 + Math.random() * .6, w: words[Math.floor(Math.random() * words.length)], a: .25 + Math.random() * .75 }); }
    seed(); addEventListener('resize', seed);
    run(c, function (dt) {
      var f = fit(c), x = f.x; x.clearRect(0, 0, f.w, f.h);
      x.font = size + 'px "Source Code Pro", monospace'; x.textBaseline = 'top';
      drops.forEach(function (d) {
        d.y += d.v * dt * .05;
        if (d.y > f.h + 40) { d.y = -40 - Math.random() * 200; d.w = words[Math.floor(Math.random() * words.length)]; }
        for (var k = 0; k < 6; k++) {
          x.fillStyle = 'rgba(' + RED + ',' + (alpha * d.a * (1 - k / 6)) + ')';
          x.fillText(k === 0 ? d.w : words[(k * 7 + Math.floor(d.x)) % words.length], d.x, d.y - k * size * 1.6);
        }
      });
    });
  }

  /* perspective grid moving toward the viewer */
  function gridFloor(c, alpha) {
    run(c, function (dt, t) {
      var f = fit(c), x = f.x, W = f.w, H = f.h; x.clearRect(0, 0, W, H);
      var horizon = H * .38, cx = W / 2, rows = 18, off = (t / 2200) % 1;
      var g = x.createLinearGradient(0, horizon, 0, H);
      g.addColorStop(0, 'rgba(' + RED + ',0)'); g.addColorStop(1, 'rgba(' + RED + ',' + alpha + ')');
      x.strokeStyle = g; x.lineWidth = 1;
      for (var i = 0; i < rows; i++) {
        var p = (i + off) / rows, y = horizon + Math.pow(p, 2.2) * (H - horizon);
        x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke();
      }
      for (var j = -20; j <= 20; j++) {
        x.beginPath(); x.moveTo(cx + j * 18, horizon); x.lineTo(cx + j * W * .16, H); x.stroke();
      }
      var glow = x.createLinearGradient(0, horizon - 40, 0, horizon + 40);
      glow.addColorStop(0, 'rgba(' + RED + ',0)'); glow.addColorStop(.5, 'rgba(' + RED + ',' + alpha * .6 + ')'); glow.addColorStop(1, 'rgba(' + RED + ',0)');
      x.fillStyle = glow; x.fillRect(0, horizon - 40, W, 80);
    });
  }

  /* thin lines on a grid with light pulses travelling along them */
  function dataLines(c, alpha) {
    var step = 64, pulses = [];
    function seed() { var f = fit(c); pulses = []; for (var i = 0; i < Math.max(8, f.w * f.h / 60000); i++) pulses.push(newPulse(f)); }
    function newPulse(f) {
      var hor = Math.random() < .5;
      return { hor: hor, line: Math.floor(Math.random() * ((hor ? f.h : f.w) / step)) * step + step / 2, pos: -200, v: .3 + Math.random() * .5, len: 80 + Math.random() * 160 };
    }
    seed(); addEventListener('resize', seed);
    run(c, function (dt) {
      var f = fit(c), x = f.x; x.clearRect(0, 0, f.w, f.h);
      x.strokeStyle = 'rgba(255,255,255,' + alpha * .05 + ')'; x.lineWidth = 1;
      for (var gx = step / 2; gx < f.w; gx += step) { x.beginPath(); x.moveTo(gx, 0); x.lineTo(gx, f.h); x.stroke(); }
      for (var gy = step / 2; gy < f.h; gy += step) { x.beginPath(); x.moveTo(0, gy); x.lineTo(f.w, gy); x.stroke(); }
      pulses.forEach(function (p, i) {
        p.pos += p.v * dt;
        var max = p.hor ? f.w : f.h;
        if (p.pos - p.len > max) { pulses[i] = newPulse(f); return; }
        var a = p.hor ? [p.pos - p.len, p.line, p.pos, p.line] : [p.line, p.pos - p.len, p.line, p.pos];
        var g = x.createLinearGradient(a[0], a[1], a[2], a[3]);
        g.addColorStop(0, 'rgba(' + RED + ',0)'); g.addColorStop(1, 'rgba(' + RED + ',' + alpha + ')');
        x.strokeStyle = g; x.lineWidth = 2; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(a[2], a[3]); x.stroke();
        x.fillStyle = 'rgba(' + RED + ',' + alpha + ')'; x.beginPath(); x.arc(a[2], a[3], 2.2, 0, 6.3); x.fill();
      });
    });
  }

  /* section backgrounds drift slower than the page while scrolling */
  function parallax() {
    var items = [];
    secs.forEach(function (s) {
      var bg = s.querySelector('.section-background'); if (!bg) return;
      bg.style.willChange = 'transform'; bg.style.transform = 'scale(1.15)';
      items.push({ s: s, bg: bg });
    });
    function upd() {
      items.forEach(function (o) {
        var r = o.s.getBoundingClientRect();
        var p = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
        o.bg.style.transform = 'translateY(' + (p * 60).toFixed(1) + 'px) scale(1.15)';
      });
    }
    addEventListener('scroll', upd, { passive: true }); upd();
  }

  if (cur === 'code') { codeRain(addCanvas(0), .18); codeRain(addCanvas(1), .09); codeRain(addCanvas(2), .14); }
  if (cur === 'grid') { gridFloor(addCanvas(0), .5); gridFloor(addCanvas(2), .35); }
  if (cur === 'pulse') { dataLines(addCanvas(0), .7); dataLines(addCanvas(1), .45); dataLines(addCanvas(2), .6); }
  if (cur === 'parallax') parallax();
})();
