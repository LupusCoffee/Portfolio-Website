/* Portfolio runtime: replaces the Squarespace scripts the pages relied on. */
(function () {
  'use strict';

  /* ---------- 1. Header: hide on scroll down, show on scroll up, mobile menu ---------- */
  var anchorHashes = ['#portfolio', '#skills'];
  var earlyHeader = document.getElementById('site-header-desktop');
  if (earlyHeader && anchorHashes.indexOf(window.location.hash) !== -1) earlyHeader.style.top = '-150px';

  function initHeader() {
    var MAX_Z = 2147483647;
    var header = document.getElementById('site-header-desktop');
    var menuToggle = document.getElementById('mobile-menu-toggle');
    var menuDropdown = document.getElementById('mobile-menu-dropdown');
    // Move the header out of its layout cell so it always sits above every section
    [header, menuDropdown, menuToggle].forEach(function (el) {
      if (el && el.parentElement !== document.body) document.body.insertBefore(el, document.body.firstChild);
    });
    if (header) header.style.zIndex = MAX_Z - 2;
    if (menuDropdown) menuDropdown.style.zIndex = MAX_Z - 1;
    if (menuToggle) { menuToggle.style.zIndex = MAX_Z; menuToggle.style.transition = 'top 0.3s ease'; }

    var lastY = window.pageYOffset, hidden = false, acc = 0, HIDE_THRESHOLD = 145;
    var isAnchorScrolling = false, anchorCheckY = null;

    function apply() {
      if (header) header.style.top = hidden ? '-150px' : '0px';
      if (menuToggle && !menuToggle.classList.contains('open')) menuToggle.style.top = hidden ? '-80px' : '20px';
    }

    setInterval(function () {
      var y = window.pageYOffset;
      if (isAnchorScrolling) {
        if (y === anchorCheckY) { isAnchorScrolling = false; acc = 0; lastY = y; } else { anchorCheckY = y; }
        return;
      }
      var d = y - lastY;
      if (y <= 10) { hidden = false; acc = 0; }
      else if (d > 0) { acc += d; if (acc > HIDE_THRESHOLD) hidden = true; }
      else if (d < 0) { hidden = false; acc = 0; }
      apply();
      lastY = y;
    }, 100);

    if (menuToggle && menuDropdown) {
      function setOpen(open) {
        menuToggle.classList.toggle('open', open);
        menuDropdown.classList.toggle('open', open);
        menuToggle.setAttribute('aria-expanded', open);
        document.body.classList.toggle('menu-open', open);
        if (open) menuToggle.style.top = '20px';
      }
      menuToggle.addEventListener('click', function () { setOpen(!menuToggle.classList.contains('open')); });
      menuToggle.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); menuToggle.click(); }
      });
      menuDropdown.querySelectorAll('a').forEach(function (a) {
        a.addEventListener('click', function () { setOpen(false); apply(); });
      });
    }

    // Jumping to #portfolio / #skills: hide the header so it does not cover the section title
    document.querySelectorAll('a.nav-link').forEach(function (a) {
      var href = a.getAttribute('href') || '';
      var hash = href.indexOf('#') !== -1 ? href.slice(href.indexOf('#')) : '';
      if (anchorHashes.indexOf(hash) === -1) return;
      a.addEventListener('click', function () {
        var url = new URL(href, window.location.href);
        if (url.pathname !== window.location.pathname) return;
        hidden = true; apply(); isAnchorScrolling = true; anchorCheckY = window.pageYOffset;
      });
    });
    if (anchorHashes.indexOf(window.location.hash) !== -1) {
      hidden = true; apply(); isAnchorScrolling = true; anchorCheckY = window.pageYOffset;
    }
  }

  /* ---------- 2. Scaled text: grow or shrink headline text to fill its block ---------- */
  function fitScaledText() {
    document.querySelectorAll('.sqsrte-scaled-text-container').forEach(function (container) {
      var span = container.querySelector('.sqsrte-scaled-text');
      var box = container.closest('.sqs-block');
      if (!span || !box) return;
      container.classList.add('loaded');
      var W = container.clientWidth, H = box.clientHeight;
      if (!W) return;
      span.style.fontSize = '100px';
      var r = span.getBoundingClientRect();
      if (!r.width) return;
      var size = 100 * W / r.width;
      if (H && r.height) size = Math.min(size, 100 * H / r.height);
      span.style.fontSize = (Math.floor(size * 10) / 10) + 'px';
    });
  }

  /* ---------- 3. Contact form ---------- */
  function initForms() {
    document.querySelectorAll('form.pf-contact-form').forEach(function (form) {
      form.addEventListener('submit', function (e) {
        var mode = form.getAttribute('data-pf-mode');
        var success = form.parentElement.querySelector('.pf-form-success');
        if (mode === 'service' && form.getAttribute('action')) {
          e.preventDefault();
          fetch(form.getAttribute('action'), { method: 'POST', body: new FormData(form), headers: { 'Accept': 'application/json' } })
            .then(function (r) {
              if (!r.ok) throw new Error('send failed');
              form.hidden = true; if (success) success.hidden = false;
            })
            .catch(function () { alertBox(form, 'Could not send the message. Please email me directly.'); });
          return;
        }
        e.preventDefault();
        var to = form.getAttribute('data-pf-email') || '';
        var fd = new FormData(form);
        var name = ((fd.get('fname') || '') + ' ' + (fd.get('lname') || '')).trim();
        var subject = 'Portfolio contact' + (name ? ' from ' + name : '');
        var body = (fd.get('message') || '') + '\n\n' + name + (fd.get('email') ? '\n' + fd.get('email') : '');
        window.location.href = 'mailto:' + to + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
        form.hidden = true; if (success) success.hidden = false;
      });
    });
  }
  function alertBox(form, text) {
    var p = form.querySelector('.pf-form-error');
    if (!p) { p = document.createElement('p'); p.className = 'pf-form-error'; form.appendChild(p); }
    p.textContent = text;
  }

  /* ---------- 4. Background and block videos: make sure muted autoplay starts ---------- */
  function startVideos() {
    document.querySelectorAll('video[autoplay]').forEach(function (v) {
      v.muted = true;
      var p = v.play && v.play();
      if (p && p.catch) p.catch(function () {});
    });
  }

  /* ---------- 5. YouTube section backgrounds (muted, looping, covering the section) ---------- */
  function initYouTubeBackgrounds() {
    var boxes = document.querySelectorAll('.sqs-video-background[data-config-url]');
    if (!boxes.length) return;
    var players = [];
    boxes.forEach(function (box) {
      var m = (box.getAttribute('data-config-url') || '').match(/(?:youtu\.be\/|v=|embed\/)([\w-]{11})/);
      if (!m) return;
      var filter = box.getAttribute('data-config-filter'), strength = box.getAttribute('data-config-filter-strength');
      if (filter === '6') box.style.filter = 'opacity(' + strength + '%)';
      box.style.position = 'absolute'; box.style.inset = '0'; box.style.overflow = 'hidden';
      var holder = box.querySelector('#player') || box.appendChild(document.createElement('div'));
      holder.removeAttribute('id');
      var mount = document.createElement('div');
      holder.appendChild(mount);
      holder.style.cssText = 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);pointer-events:none;';
      players.push({ box: box, holder: holder, mount: mount, id: m[1], speed: parseFloat(box.getAttribute('data-config-playback-speed') || '1') });
    });
    function size() {
      players.forEach(function (p) {
        var w = p.box.clientWidth, h = p.box.clientHeight;
        if (w / h > 16 / 9) { h = w * 9 / 16; } else { w = h * 16 / 9; }
        p.holder.style.width = Math.ceil(w) + 'px'; p.holder.style.height = Math.ceil(h) + 'px';
        var f = p.holder.querySelector('iframe');
        if (f) {
          ['position:absolute', 'left:0', 'top:0', 'width:100%', 'height:100%', 'margin:0', 'transform:none', 'opacity:1', 'visibility:visible'].forEach(function (d) {
            var kv = d.split(':'); f.style.setProperty(kv[0], kv[1], 'important');
          });
        }
      });
    }
    window.addEventListener('resize', size);
    var prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function () {
      if (prev) prev();
      players.forEach(function (p) {
        new YT.Player(p.mount, {
          videoId: p.id, width: '100%', height: '100%',
          playerVars: { autoplay: 1, mute: 1, controls: 0, loop: 1, playlist: p.id, playsinline: 1, rel: 0, modestbranding: 1, disablekb: 1, iv_load_policy: 3 },
          events: {
            onReady: function (e) { e.target.mute(); e.target.setPlaybackRate(p.speed); e.target.playVideo(); size(); },
            onStateChange: function (e) { if (e.data === 0) e.target.playVideo(); }
          }
        });
      });
      size();
    };
    var s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(s);
  }

  function ready(fn) { if (document.readyState !== 'loading') fn(); else document.addEventListener('DOMContentLoaded', fn); }
  ready(function () {
    initHeader();
    initForms();
    startVideos();
    initYouTubeBackgrounds();
    fitScaledText();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitScaledText);
    window.addEventListener('load', fitScaledText);
    var t; window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(fitScaledText, 120); });
  });
})();
