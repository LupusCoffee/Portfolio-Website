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
      // layout size, not the drawn size, so a block that is scaled down as a whole still fits its text the same way
      var r = { width: span.offsetWidth, height: span.offsetHeight };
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
  // Inside the manager's preview, videos stay still (first frame only) unless "Play videos" is ticked there.
  // Playing every background and card video while editing made the computer slow.
  function previewWantsStillVideos() {
    try {
      var frame = window.frameElement;
      if (!frame || frame.id !== 'preview') return false;
      var box = window.parent.document.getElementById('playVideos');
      return !(box && box.checked);
    } catch (e) { return false; }
  }
  function holdVideosStill() {
    function still(v) {
      v.removeAttribute('autoplay'); v.autoplay = false; v.preload = 'metadata';
      try { v.pause(); } catch (e) {}
    }
    document.querySelectorAll('video').forEach(still);
    // anything that tries to start a video later (hover effects, other scripts) is paused again
    document.addEventListener('play', function (e) { if (e.target && e.target.tagName === 'VIDEO') still(e.target); }, true);
  }

  // Silent looping videos (cards, banners) only play while on or near the screen, so pages with many videos stay fast.
  // Videos inside the shared media holders are handled by parts.js.
  function startVideos() {
    var vids = Array.prototype.filter.call(document.querySelectorAll('video[autoplay], video[data-pf-autoplay]'), function (v) { return !v.closest('.mg-box'); });
    function go(v) { v.muted = true; if (v.preload === 'none') v.preload = 'auto'; var p = v.play && v.play(); if (p && p.catch) p.catch(function () {}); }
    if (!('IntersectionObserver' in window)) { vids.forEach(go); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) go(e.target); else e.target.pause(); });
    }, { rootMargin: '300px 0px' });
    vids.forEach(function (v) { io.observe(v); });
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

  // Project cards that share a row: make their tag boxes start at the same height.
  // A title that wraps onto two lines makes its title bar taller, which pushed that card's tags lower
  // than its neighbour's. The card with the shorter title bar gets the missing space added above its tags.
  function levelCardRows() {
    var rows = {}, grids = [];
    Array.prototype.forEach.call(document.querySelectorAll('.fe-block [id^="proj-"] .card'), function (card) {
      var block = card.closest('.fe-block'), bar = card.querySelector('.titlebar'), tags = card.querySelector('.tags');
      if (!block || !bar || !tags) return;
      tags.style.marginTop = '';
      // same grid and same layout position = same row (layout position ignores entrance animations)
      var g = grids.indexOf(block.parentNode); if (g < 0) g = grids.push(block.parentNode) - 1;
      var key = g + ':' + block.offsetTop;
      (rows[key] = rows[key] || []).push({ card: card, bar: bar, tags: tags });
    });
    Object.keys(rows).forEach(function (key) {
      var row = rows[key];
      if (row.length < 2) return;
      var offsets = row.map(function (c) {
        var y = 0, el = c.tags;
        while (el && el !== c.card) { y += el.offsetTop; el = el.offsetParent; }
        return y;
      });
      var max = Math.max.apply(null, offsets);
      row.forEach(function (c, i) {
        var gap = max - offsets[i];
        if (gap > 0) c.tags.style.marginTop = ((parseFloat(getComputedStyle(c.tags).marginTop) || 0) + gap) + 'px';
      });
    });
  }

  // Section titles (.system-title) are one line of large text that may be wider than the block holding them.
  // Keep every title fully on screen at any window width: first shrink it if it is wider than the window,
  // then slide it sideways if part of it still sits past the left or right edge.
  function keepTitlesOnScreen() {
    var margin = 12, screenW = document.documentElement.clientWidth;
    Array.prototype.forEach.call(document.querySelectorAll('.system-title'), function (t) {
      t.style.fontSize = ''; t.style.transform = '';
      var range = document.createRange(); range.selectNodeContents(t);
      var r = range.getBoundingClientRect();
      if (!r.width) return;
      var room = screenW - margin * 2;
      if (r.width > room) {
        var size = parseFloat(getComputedStyle(t).fontSize) * room / r.width;
        t.style.setProperty('font-size', (Math.floor(size * 10) / 10) + 'px', 'important');
        r = range.getBoundingClientRect();
      }
      var shift = 0;
      if (r.left < margin) shift = margin - r.left;
      else if (r.right > screenW - margin) shift = (screenW - margin) - r.right;
      if (shift) t.style.transform = 'translateX(' + Math.round(shift) + 'px)';
    });
  }

  // On phones the menu button sits fixed in the top right corner. The page title in the first section is centred
  // up and down in that section, and the section grows when needed so the title always starts below the menu button.
  // The background still reaches the top of the screen because the space is made inside the section.
  function clearMenuButton() {
    var section = document.querySelector('.page-section');
    var wrapper = section && section.querySelector('.content-wrapper');
    if (!wrapper) return;
    if (wrapper.dataset.basePadBottom === undefined) wrapper.dataset.basePadBottom = wrapper.style.paddingBottom;
    wrapper.style.paddingBottom = wrapper.dataset.basePadBottom;
    wrapper.style.position = '';
    wrapper.style.top = '';
    var btn = document.getElementById('mobile-menu-toggle');
    if (!btn) return;
    var b = btn.getBoundingClientRect();
    if (!b.width || !b.height || getComputedStyle(btn).display === 'none') return;
    var content = visibleContentBounds(wrapper);
    if (!content) return;
    var s = section.getBoundingClientRect();
    var scroll = window.pageYOffset;
    var topGap = content.top - s.top, bottomGap = s.bottom - content.bottom;
    // the title starts as far below the menu button as the button is below the top of the section,
    // so the button sits exactly midway between the top edge and the title
    var buttonTop = b.top - (s.top + scroll);
    var needTop = b.bottom - (s.top + scroll) + Math.max(0, buttonTop);
    var gap = Math.max(needTop, (topGap + bottomGap) / 2);
    var extra = Math.max(0, Math.round(gap * 2 - topGap - bottomGap));
    var shift = Math.round(gap - topGap);
    // "important" so it also wins over the shared banner block's padding reset (parts.css)
    if (extra) wrapper.style.setProperty('padding-bottom', 'calc(' + (wrapper.dataset.basePadBottom || '0px') + ' + ' + extra + 'px)', 'important');
    if (shift) { wrapper.style.position = 'relative'; wrapper.style.top = shift + 'px'; }
  }

  // How much of a picture's height, from the top and from the bottom, is fully see-through (0 to 1). Remembered per picture.
  function seeThroughEdges(img) {
    if (img.dataset.edgeTop !== undefined) return { top: +img.dataset.edgeTop, bottom: +img.dataset.edgeBottom };
    var result = { top: 0, bottom: 0 };
    try {
      var w = Math.min(img.naturalWidth, 400), h = Math.round(img.naturalHeight * w / img.naturalWidth);
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      var data = ctx.getImageData(0, 0, w, h).data;
      var rowHasInk = function (y) { for (var x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 20) return true; return false; };
      var first = 0, last = h - 1;
      while (first < h && !rowHasInk(first)) first++;
      while (last > first && !rowHasInk(last)) last--;
      if (first < h) result = { top: first / h, bottom: (h - 1 - last) / h };
    } catch (err) { }
    img.dataset.edgeTop = result.top;
    img.dataset.edgeBottom = result.bottom;
    return result;
  }

  // Top of the highest and bottom of the lowest thing you can see in the section: the letters themselves
  // (not the text box around them), buttons and pictures. Background videos are left out.
  function visibleContentBounds(wrapper) {
    var canvas = visibleContentBounds.canvas || (visibleContentBounds.canvas = document.createElement('canvas'));
    var ctx = canvas.getContext('2d');
    var top = Infinity, bottom = -Infinity;
    Array.prototype.forEach.call(wrapper.querySelectorAll('.sqs-html-content p, .sqs-html-content h1, .sqs-html-content h2, .sqs-html-content h3, .sqs-html-content h4, .pf-banner__line'), function (t) {
      var text = t.textContent.trim();
      if (!text) return;
      var range = document.createRange(); range.selectNodeContents(t);
      var rects = range.getClientRects();
      if (!rects.length) return;
      var first = rects[0], last = rects[rects.length - 1];
      if (!first.width || !first.height) return;
      var cs = getComputedStyle(t);
      ctx.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
      var m = ctx.measureText(text);
      var insetTop = Math.max(0, (m.fontBoundingBoxAscent || 0) - (m.actualBoundingBoxAscent || 0));
      var insetBottom = Math.max(0, (m.fontBoundingBoxDescent || 0) - (m.actualBoundingBoxDescent || 0));
      top = Math.min(top, first.top + insetTop);
      bottom = Math.max(bottom, last.bottom - insetBottom);
    });
    Array.prototype.forEach.call(wrapper.querySelectorAll('a, button, img'), function (e) {
      var r = e.getBoundingClientRect();
      if (!r.width || !r.height || getComputedStyle(e).visibility === 'hidden') return;
      var rTop = r.top, rBottom = r.bottom;
      var fit = e.tagName === 'IMG' ? getComputedStyle(e).objectFit : '';
      if ((fit === 'contain' || fit === 'scale-down') && e.naturalWidth && e.naturalHeight) {
        var shown = Math.min(r.height, r.width * e.naturalHeight / e.naturalWidth);   // picture height inside its box
        rTop = r.top + (r.height - shown) / 2;
        rBottom = rTop + shown;
        var edges = seeThroughEdges(e);                                         // empty see-through rows in the picture
        rTop += shown * edges.top;
        rBottom -= shown * edges.bottom;
      }
      top = Math.min(top, rTop);
      bottom = Math.max(bottom, rBottom);
    });
    return top === Infinity ? null : { top: top, bottom: bottom };
  }

  // The row of link icons (GitHub, itch.io and so on) always sits a small fixed gap under the tag boxes above it,
  // whatever the window width. The grid rows would otherwise leave a gap that grows and shrinks with the width.
  var ICONS_BELOW_TAGS_GAP = 24;
  var ICON_LINE_GAP = 16;
  // The part of a picture you can actually see: fitted inside its box, without fully see-through edges.
  function shownPictureRect(img) {
    var r = img.getBoundingClientRect();
    var top = r.top, bottom = r.bottom;
    var fit = getComputedStyle(img).objectFit;
    if ((fit === 'contain' || fit === 'scale-down') && img.naturalWidth && img.naturalHeight) {
      var shown = Math.min(r.height, r.width * img.naturalHeight / img.naturalWidth);
      top = r.top + (r.height - shown) / 2;
      bottom = top + shown;
    }
    if (img.naturalWidth) {
      var edges = seeThroughEdges(img), h = bottom - top;
      top += h * edges.top;
      bottom -= h * edges.bottom;
    }
    return { top: top, bottom: bottom, left: r.left, right: r.right, width: r.width, height: bottom - top };
  }

  // Tag boxes: a code block of elements named "tag", or a short framed text block like "C++".
  function looksLikeTags(block) {
    if (!block) return false;
    if (block.querySelector('[class*="tag"]')) return true;
    if (block.querySelector('[data-definition-name="website.components.imageFluid"]')) return true;   // tags drawn as one picture
    return !!block.querySelector('.sqs-background-enabled') && block.textContent.trim().length > 0 && block.textContent.trim().length <= 40;
  }

  function keepIconsUnderTags() {
    Array.prototype.forEach.call(document.querySelectorAll('.icon-wrap'), function (icons) {
      icons.style.transform = '';
      icons.style.clipPath = '';
      var section = icons.closest('.page-section');
      var block = icons.closest('.fe-block');
      if (!section || !block) return;
      var iconRect = icons.getBoundingClientRect();
      if (!iconRect.height) return;
      var tagsBottom = -Infinity, nearest = null;
      // Anything visible above the icons counts: tag boxes made in one code block, tag boxes made as separate
      // text blocks with a background, pictures and videos. Decorative shapes are left out.
      Array.prototype.forEach.call(section.querySelectorAll('.fe-block'), function (other) {
        if (other === block || other.contains(block) || block.contains(other)) return;
        if (other.querySelector('[data-definition-name="website.components.shape"]')) return;
        if (!looksLikeTags(other)) return;                                    // side text boxes and videos do not count
        var boxes = [];
        var framed = other.querySelector('.sqs-background-enabled');
        if (framed) boxes.push(framed);
        Array.prototype.forEach.call(other.querySelectorAll('*'), function (e) {
          if (/^(STYLE|SCRIPT|LINK|BR)$/.test(e.tagName)) return;
          if (!e.children.length || /^(IMG|VIDEO|IFRAME)$/.test(e.tagName)) boxes.push(e);
        });
        boxes.forEach(function (e) {
          var r = e.tagName === 'IMG' ? shownPictureRect(e) : e.getBoundingClientRect();
          if (!r.height || !r.width) return;
          var cs = getComputedStyle(e);
          if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return;
          var isMedia = /^(IMG|VIDEO|IFRAME)$/.test(e.tagName);
          var paints = parseFloat(cs.borderBottomWidth) > 0 || !/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor);
          if (!isMedia && e !== framed && !e.textContent.trim() && !paints) return;   // empty helper boxes you cannot see
          var sideBySide = r.right > iconRect.left && r.left < iconRect.right;
          var above = r.top < iconRect.top && r.bottom < iconRect.bottom;
          if (sideBySide && above && r.bottom > tagsBottom) { tagsBottom = r.bottom; nearest = other; }
        });
      });
      if (tagsBottom === -Infinity) return;
      // text sitting between the tags (or picture) and the icons: the icons belong under that text, leave them
      var textBetween = Array.prototype.some.call(section.querySelectorAll('.sqs-html-content'), function (t) {
        if (block.contains(t)) return false;
        var r = t.getBoundingClientRect();
        return r.height && r.top >= tagsBottom - 2 && r.bottom <= iconRect.top + 2 && r.right > iconRect.left && r.left < iconRect.right;
      });
      if (textBetween) return;
      var shift = Math.round(tagsBottom + ICONS_BELOW_TAGS_GAP - iconRect.top);
      if (shift) icons.style.transform = 'translateY(' + shift + 'px)';
      // The icon lines stop a little before any text box they would run into, instead of crossing the text.
      var moved = icons.getBoundingClientRect(), middle = (moved.left + moved.right) / 2, cutLeft = 0, cutRight = 0;
      Array.prototype.forEach.call(section.querySelectorAll('.fe-block'), function (other) {
        if (other === block || other.contains(block) || block.contains(other)) return;
        if (other.querySelector('[data-definition-name="website.components.shape"]')) return;
        var box = other.querySelector('.sqs-background-enabled');
        if (!box || looksLikeTags(other)) return;
        var r = box.getBoundingClientRect();
        if (!(r.right > moved.left && r.left < moved.right && r.bottom > moved.top && r.top < moved.bottom)) return;
        if (r.right <= middle) cutLeft = Math.max(cutLeft, r.right + ICON_LINE_GAP - moved.left);
        else if (r.left >= middle) cutRight = Math.max(cutRight, moved.right - (r.left - ICON_LINE_GAP));
      });
      icons.style.clipPath = (cutLeft || cutRight) ? 'inset(-20px ' + Math.ceil(cutRight) + 'px -20px ' + Math.ceil(cutLeft) + 'px)' : '';
    });
  }

  // Titles such as ABOUT, INFO and VIDEO are capital letters drawn over a separate dark bar block. The line box
  // leaves room for letters that hang below the line, so the capitals sat high in the bar. This measures the
  // real top and bottom of the capitals and moves the title so they sit in the vertical middle of the bar.
  function centreTitlesOnBars() {
    var canvas = document.createElement('canvas').getContext('2d');
    var blocks = Array.prototype.slice.call(document.querySelectorAll('.fe-block'));
    var bars = blocks.filter(function (b) {
      // a bar is a shape block, or a custom code block (House of How pages), with no text of its own
      if (b.innerText.trim() || !b.querySelector('[data-sqsp-block="shape"], [data-sqsp-block="code"]')) return false;
      if (b.querySelector('img, video, iframe')) return false;
      var r = b.getBoundingClientRect();
      return r.height > 10 && r.height < 200;
    });
    function barUnder(strong) {
      var t = strong.getBoundingClientRect();
      if (!t.height) return null;
      // some titles (House of How pages) paint the dark bar as their own block background
      var own = strong.closest('.sqs-block');
      var bg = own ? getComputedStyle(own).backgroundColor : '';
      var alpha = /rgba/.test(bg) ? parseFloat(bg.split(',')[3]) : (/rgb\(/.test(bg) ? 1 : 0);
      if (alpha > 0.5) return own.getBoundingClientRect();
      var mid = (t.top + t.bottom) / 2, bar = null, barArea = Infinity;
      bars.forEach(function (b) {
        var r = b.getBoundingClientRect();
        if (r.left > t.left + 1 || r.right < t.right - 1 || mid < r.top || mid > r.bottom) return;
        if (r.width * r.height < barArea) { barArea = r.width * r.height; bar = r; }
      });
      return bar;
    }
    var titles = [];
    Array.prototype.forEach.call(document.querySelectorAll('.sqsrte-scaled-text'), function (span) {
      span.style.transform = '';
      var text = span.innerText.trim();
      if (!text || text !== text.toUpperCase() || /\n/.test(text)) return;
      var strong = span.querySelector('strong') || span.querySelector('p') || span;
      var bar = barUnder(strong);
      var t = strong.getBoundingClientRect();
      // remember where the title sat across, so resizing it never moves it sideways
      if (bar) titles.push({ span: span, strong: strong, text: text, bar: bar, section: span.closest('section'), midX: (t.left + t.right) / 2 });
    });
    // Titles sharing a section (ABOUT, VIDEO or TAGS, INFO) get one font size: the largest size at which every one
    // of them fits its own bar, with the capitals filling TITLE_CAPS_SHARE of the bar height. The share is the
    // "Title size" setting in the manager (Pages tab), written into every page by the builder.
    var TITLE_CAPS_SHARE = (window.PF_TITLE_SIZE || 45) / 100, TITLE_WIDTH_SHARE = 0.85;
    var groups = [];
    titles.forEach(function (it) {
      var g = groups.filter(function (x) { return x.section === it.section; })[0];
      if (!g) { g = { section: it.section, items: [] }; groups.push(g); }
      g.items.push(it);
    });
    groups.forEach(function (g) {
      if (g.items.length < 2) return;
      var size = Infinity;
      g.items.forEach(function (it) {
        var cs = getComputedStyle(it.strong), current = parseFloat(cs.fontSize);
        canvas.font = cs.fontWeight + ' 100px ' + cs.fontFamily;
        var m = canvas.measureText(it.text);
        var capsPer100 = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
        var widthPer100 = it.strong.getBoundingClientRect().width * 100 / current;
        size = Math.min(size, 100 * TITLE_CAPS_SHARE * it.bar.height / capsPer100, 100 * TITLE_WIDTH_SHARE * it.bar.width / widthPer100);
      });
      if (!isFinite(size)) return;
      g.items.forEach(function (it) {
        it.span.style.fontSize = (Math.floor(size * 10) / 10) + 'px';
        it.span.style.whiteSpace = 'nowrap';
      });
    });
    titles.forEach(function (it) {
      var span = it.span, strong = it.strong, text = it.text, bar = it.bar;
      var cs = getComputedStyle(strong);
      canvas.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
      var m = canvas.measureText(text);
      var marker = document.createElement('span');
      marker.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline;';
      strong.appendChild(marker);
      var baseline = marker.getBoundingClientRect().bottom;
      strong.removeChild(marker);
      var capsMid = baseline + (m.actualBoundingBoxDescent - m.actualBoundingBoxAscent) / 2;
      var shift = Math.round((bar.top + bar.bottom) / 2 - capsMid);
      var t = strong.getBoundingClientRect();
      var shiftX = Math.round(it.midX - (t.left + t.right) / 2);
      if (shift || shiftX) span.style.transform = 'translate(' + shiftX + 'px, ' + shift + 'px)';
    });
  }

  // The closing "LIKE WHAT YOU SEE?" section: the title, the white line and the "let's connect" button move
  // together so they sit in the vertical middle between the section's top edge and its bottom red line.
  // The title counts from the top of its capital letters, so the space looks even, not just measures even.
  function centreClosingSection() {
    var canvas = document.createElement('canvas').getContext('2d');
    Array.prototype.forEach.call(document.querySelectorAll('.cta-btn'), function (button) {
      var section = button.closest('section');
      if (!section) return;
      var blocks = Array.prototype.filter.call(section.querySelectorAll('.fe-block'), function (b) {
        return b.querySelector('.cta-btn, hr, .sqsrte-scaled-text');
      });
      blocks.forEach(function (b) { b.style.translate = ''; });
      var strong = section.querySelector('.sqsrte-scaled-text strong');
      var rule = section.querySelector('hr');
      if (!strong) return;
      var text = strong.innerText.trim();
      var cs = getComputedStyle(strong);
      canvas.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
      var m = canvas.measureText(text);
      var marker = document.createElement('span');
      marker.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline;';
      strong.appendChild(marker);
      var baseline = marker.getBoundingClientRect().bottom;
      strong.removeChild(marker);
      var top = baseline - m.actualBoundingBoxAscent;
      var bottom = button.getBoundingClientRect().bottom;
      if (rule) top = Math.min(top, rule.getBoundingClientRect().top);
      var s = section.getBoundingClientRect();
      var lineY = s.bottom - (parseFloat(getComputedStyle(section).paddingBottom) || 0);
      var shift = Math.round((s.top + lineY) / 2 - (top + bottom) / 2);
      if (shift) blocks.forEach(function (b) { b.style.translate = '0 ' + shift + 'px'; });
    });
  }

  // Shared banner block (parts.css): every title line is sized so it fills the title width, like the
  // Squarespace scaled titles did. Short lines get big, long lines get smaller.
  // On phones the about and info boxes sit under each other, so the grid cannot match their heights.
  // Both get the height of the taller one, whatever text they hold. (On wider screens the grid does it.)
  function equalIntroBoxes() {
    Array.prototype.forEach.call(document.querySelectorAll('.pf-intro__grid'), function (grid) {
      var boxes = grid.querySelectorAll('.pf-col--about .pf-box, .pf-col--info .pf-box');
      Array.prototype.forEach.call(boxes, function (b) { b.style.minHeight = ''; });
      if (window.innerWidth >= 768 || boxes.length < 2) return;
      var tallest = 0;
      Array.prototype.forEach.call(boxes, function (b) { tallest = Math.max(tallest, b.getBoundingClientRect().height); });
      Array.prototype.forEach.call(boxes, function (b) { b.style.minHeight = Math.ceil(tallest) + 'px'; });
    });
  }

  var BANNER_LINE_MAX = 160;
  function fitBannerTitles() {
    Array.prototype.forEach.call(document.querySelectorAll('.pf-banner__title'), function (title) {
      var room = title.clientWidth;
      if (!room) return;
      Array.prototype.forEach.call(title.querySelectorAll('.pf-fit'), function (line) {
        line.style.fontSize = '100px';
        var w = line.getBoundingClientRect().width;
        if (!w) return;
        line.style.fontSize = (Math.floor(Math.min(BANNER_LINE_MAX, 100 * room / w) * 10) / 10) + 'px';
      });
    });
  }

  function ready(fn) { if (document.readyState !== 'loading') fn(); else document.addEventListener('DOMContentLoaded', fn); }
  ready(function () {
    initHeader();
    initForms();
    if (previewWantsStillVideos()) holdVideosStill();
    else { startVideos(); initYouTubeBackgrounds(); }
    function layoutPass() { fitBannerTitles(); equalIntroBoxes(); fitScaledText(); levelCardRows(); keepTitlesOnScreen(); clearMenuButton(); keepIconsUnderTags(); centreTitlesOnBars(); centreClosingSection(); }
    layoutPass();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layoutPass);
    window.addEventListener('load', layoutPass);
    var t; window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(layoutPass, 120); });
  });
})();
