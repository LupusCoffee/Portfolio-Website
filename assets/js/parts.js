/* Zoomable diagram viewer and slide gallery for shared page blocks (parts.py). One copy for every page. */

(function () {
  if (window.__diagramViewerInit) return;
  window.__diagramViewerInit = true;

  var state = { ov: null, img: null, x: 0, y: 0, s: 1, fitS: 1 };
  var pointers = new Map();

  function moveOverlays() {
    document.querySelectorAll('.diagram-fullscreen').forEach(function (ov) {
      if (ov.parentNode !== document.body) document.body.appendChild(ov);
    });
  }

  function apply() {
    if (!state.img) return;
    state.img.style.transform =
      'translate(' + state.x + 'px,' + state.y + 'px) scale(' + state.s + ')';
  }

  function fit() {
    var img = state.img, ov = state.ov;
    if (!img || !ov || !img.naturalWidth) return;
    var vw = ov.clientWidth, vh = ov.clientHeight;
    var nw = img.naturalWidth, nh = img.naturalHeight;
    state.s = state.fitS = Math.min((vw * 0.95) / nw, (vh * 0.95) / nh);
    state.x = (vw - nw * state.s) / 2;
    state.y = (vh - nh * state.s) / 2;
    apply();
    img.style.visibility = 'visible';
  }

  function zoomAt(cx, cy, factor) {
    var minS = state.fitS * 0.5;
    var maxS = Math.max(state.fitS * 20, 2);
    var ns = Math.min(maxS, Math.max(minS, state.s * factor));
    var k = ns / state.s;
    state.x = cx - (cx - state.x) * k;
    state.y = cy - (cy - state.y) * k;
    state.s = ns;
    apply();
  }

  function openViewer(id, trigger) {
    moveOverlays();
    var ov = document.getElementById(id);
    if (!ov) return;
    var thumb = trigger.querySelector('img');
    var big = ov.querySelector('img');

    state.ov = ov;
    state.img = big;
    big.style.visibility = 'hidden';

    ov.classList.add('is-open');
    ov.setAttribute('aria-hidden', 'false');
    document.body.classList.add('diagram-lock');

    var src = thumb ? (thumb.currentSrc || thumb.src) : '';
    if (big.getAttribute('src') !== src) {
      big.onload = fit;
      big.src = src;
    }
    if (big.complete && big.naturalWidth) fit();
  }

  function closeAll() {
    document.querySelectorAll('.diagram-fullscreen.is-open').forEach(function (ov) {
      ov.classList.remove('is-open', 'is-dragging');
      ov.setAttribute('aria-hidden', 'true');
    });
    document.body.classList.remove('diagram-lock');
    pointers.clear();
    state.ov = null;
    state.img = null;
  }

  /* open / close */
  document.addEventListener('click', function (e) {
    var trigger = e.target.closest('[data-diagram]');
    if (trigger) {
      e.preventDefault();
      e.stopPropagation();
      openViewer(trigger.getAttribute('data-diagram'), trigger);
      return;
    }
    if (e.target.closest('.diagram-close')) {
      e.preventDefault();
      closeAll();
    }
  }, true);

  /* scroll to zoom */
  document.addEventListener('wheel', function (e) {
    if (!state.ov) return;
    e.preventDefault();
    var delta = e.deltaY;
    if (e.deltaMode === 1) delta *= 16;
    zoomAt(e.clientX, e.clientY, Math.exp(-delta * 0.0015));
  }, { passive: false });

  /* drag to move, pinch to zoom */
  document.addEventListener('pointerdown', function (e) {
    if (!state.ov || !state.ov.contains(e.target)) return;
    if (e.target.closest('.diagram-close')) return;
    e.preventDefault();
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    state.ov.classList.add('is-dragging');
  });

  window.addEventListener('pointermove', function (e) {
    if (!state.ov || !pointers.has(e.pointerId)) return;
    var prev = pointers.get(e.pointerId);

    if (pointers.size === 1) {
      state.x += e.clientX - prev.x;
      state.y += e.clientY - prev.y;
      apply();
    } else {
      var other = null;
      pointers.forEach(function (p, id) { if (id !== e.pointerId && !other) other = p; });
      var oldDist = Math.hypot(prev.x - other.x, prev.y - other.y);
      var newDist = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      var oldMidX = (prev.x + other.x) / 2, oldMidY = (prev.y + other.y) / 2;
      var newMidX = (e.clientX + other.x) / 2, newMidY = (e.clientY + other.y) / 2;
      state.x += newMidX - oldMidX;
      state.y += newMidY - oldMidY;
      if (oldDist > 0) zoomAt(newMidX, newMidY, newDist / oldDist);
      else apply();
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });

  function endPointer(e) {
    pointers.delete(e.pointerId);
    if (pointers.size === 0 && state.ov) state.ov.classList.remove('is-dragging');
  }
  window.addEventListener('pointerup', endPointer);
  window.addEventListener('pointercancel', endPointer);

  /* double-click to reset */
  document.addEventListener('dblclick', function (e) {
    if (!state.ov || !state.ov.contains(e.target)) return;
    if (e.target.closest('.diagram-close')) return;
    e.preventDefault();
    fit();
  });

  /* keyboard: Esc close, + / - zoom, 0 reset */
  document.addEventListener('keydown', function (e) {
    if (!state.ov) return;
    var cx = window.innerWidth / 2, cy = window.innerHeight / 2;
    if (e.key === 'Escape') closeAll();
    else if (e.key === '+' || e.key === '=') zoomAt(cx, cy, 1.25);
    else if (e.key === '-' || e.key === '_') zoomAt(cx, cy, 0.8);
    else if (e.key === '0') fit();
  });

  window.addEventListener('resize', function () {
    if (state.ov) fit();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', moveOverlays);
  } else {
    moveOverlays();
  }
})();


(function () {
  if (window.__mediaGalleryV1) return;
  window.__mediaGalleryV1 = true;

  var IMAGE_MS = 3000;

  var state = { ov: null, media: null, box: null, index: 0, x: 0, y: 0, s: 1, fitS: 1 };
  var pointers = new Map();
  var swipe = null;

  function moveOverlays() {
    document.querySelectorAll('.mg-fullscreen').forEach(function (ov) {
      if (ov.parentNode !== document.body) document.body.appendChild(ov);
    });
  }

  function slidesOf(box) { return box.querySelectorAll('.mg-slide'); }
  function getIndex(box) { return parseInt(box.getAttribute('data-index') || '0', 10); }
  function fmt(t) {
    t = Math.max(0, Math.floor(t || 0));
    return Math.floor(t / 60) + ':' + ('0' + (t % 60)).slice(-2);
  }

  /* ---------- box slides ---------- */
  function setBoxIndex(box, i) {
    var slides = slidesOf(box);
    var n = slides.length;
    if (!n) return 0;
    i = ((i % n) + n) % n;
    box.setAttribute('data-index', i);
    box.__lastChange = Date.now();

    var track = box.querySelector('.mg-track');
    if (track) track.style.transform = 'translateX(' + (-100 * i) + '%)';

    slides.forEach(function (s, k) {
      var v = s.querySelector('video');
      if (!v) return;
      if (k === i) {
        try { v.currentTime = 0; } catch (err) {}
        if (box.__pfInView) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }   // only plays while on screen
      } else {
        v.pause();
      }
    });

    var slide = slides[i];
    var title = box.querySelector('.mg-caption-title');
    var tag = box.querySelector('.mg-caption-tag');
    if (title) title.textContent = slide.getAttribute('data-title') || '';
    if (tag) tag.textContent = slide.getAttribute('data-tag') || '';
    return i;
  }

  function initBoxes() {
    document.querySelectorAll('.mg-box').forEach(function (box) {
      if (box.__init) return;
      box.__init = true;
      box.__hover = false;
      box.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') box.__hover = true; });
      box.addEventListener('pointerleave', function (e) {
        if (e.pointerType === 'mouse') { box.__hover = false; box.__lastChange = Date.now(); }
      });
      /* a video slide moves on when the video ends, unless the box is hovered or open */
      slidesOf(box).forEach(function (s, k) {
        var v = s.querySelector('video');
        if (!v) return;
        v.addEventListener('ended', function () {
          if (getIndex(box) !== k) return;
          if (box.__hover || state.box === box) {
            v.currentTime = 0;
            var p = v.play(); if (p && p.catch) p.catch(function () {});
          } else {
            setBoxIndex(box, k + 1);
          }
        });
      });
      setBoxIndex(box, getIndex(box));
    });
  }

  /* ---------- autoplay for image slides ---------- */
  setInterval(function () {
    var now = Date.now();
    document.querySelectorAll('.mg-box').forEach(function (box) {
      if (!box.__init) return;
      if (box.__hover || state.box === box || document.hidden) return;
      var slide = slidesOf(box)[getIndex(box)];
      if (!slide || slide.querySelector('video')) return;
      if (now - (box.__lastChange || 0) >= IMAGE_MS) setBoxIndex(box, getIndex(box) + 1);
    });
  }, 200);

  /* ---------- fullscreen zoom ---------- */
  function apply() {
    if (!state.media) return;
    state.media.style.transform =
      'translate(' + state.x + 'px,' + state.y + 'px) scale(' + state.s + ')';
  }

  function fit() {
    var m = state.media, ov = state.ov;
    if (!m || !ov) return;
    var nw = m.naturalWidth || m.videoWidth, nh = m.naturalHeight || m.videoHeight;
    if (!nw || !nh) return;
    var vw = ov.clientWidth, vh = ov.clientHeight;
    state.s = state.fitS = Math.min((vw * 0.95) / nw, (vh * 0.95) / nh);
    state.x = (vw - nw * state.s) / 2;
    state.y = (vh - nh * state.s) / 2;
    apply();
    m.style.visibility = 'visible';
  }

  function zoomAt(cx, cy, factor) {
    var minS = state.fitS * 0.5;
    var maxS = Math.max(state.fitS * 20, 2);
    var ns = Math.min(maxS, Math.max(minS, state.s * factor));
    var k = ns / state.s;
    state.x = cx - (cx - state.x) * k;
    state.y = cy - (cy - state.y) * k;
    state.s = ns;
    apply();
  }

  /* ---------- video controls ---------- */
  function updateControls() {
    var ov = state.ov;
    if (!ov) return;
    var v = ov.querySelector('.mg-fs-video');
    var seek = ov.querySelector('.mg-fs-seek');
    var time = ov.querySelector('.mg-fs-time');
    var play = ov.querySelector('.mg-fs-play');
    if (v.duration && !seek.__dragging) seek.value = Math.round((v.currentTime / v.duration) * 1000);
    time.textContent = fmt(v.currentTime) + ' / ' + fmt(v.duration);
    play.textContent = v.paused ? '▶' : '❚❚';
  }

  function togglePlay() {
    if (!state.ov || !state.ov.classList.contains('is-video')) return;
    var v = state.ov.querySelector('.mg-fs-video');
    if (v.paused) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } else v.pause();
    updateControls();
  }

  function initOverlay(ov) {
    if (ov.__init) return;
    ov.__init = true;
    var v = ov.querySelector('.mg-fs-video');
    var seek = ov.querySelector('.mg-fs-seek');
    v.addEventListener('timeupdate', updateControls);
    v.addEventListener('play', updateControls);
    v.addEventListener('pause', updateControls);
    v.addEventListener('loadedmetadata', function () { if (state.media === v) fit(); updateControls(); });
    seek.addEventListener('input', function () {
      seek.__dragging = true;
      if (v.duration) v.currentTime = (seek.value / 1000) * v.duration;
      updateControls();
    });
    seek.addEventListener('change', function () { seek.__dragging = false; });
    ov.querySelector('.mg-fs-play').addEventListener('click', function (e) { e.preventDefault(); togglePlay(); });
    var bar = ov.querySelector('.mg-fs-controls');
    ['pointerdown', 'mousedown', 'touchstart', 'dblclick'].forEach(function (t) {
      bar.addEventListener(t, function (e) { e.stopPropagation(); });
    });
  }

  function showSlide(i) {
    var box = state.box, ov = state.ov;
    if (!box || !ov) return;
    var slides = slidesOf(box);
    i = setBoxIndex(box, i);
    state.index = i;
    var slide = slides[i];

    var title = ov.querySelector('.mg-fs-title');
    var tag = ov.querySelector('.mg-fs-tag');
    var counter = ov.querySelector('.mg-fs-counter');
    if (title) title.textContent = slide.getAttribute('data-title') || '';
    if (tag) tag.textContent = slide.getAttribute('data-tag') || '';
    if (counter) counter.textContent = (i + 1) + ' / ' + slides.length;

    var bigImg = ov.querySelector('.mg-fs-img');
    var bigVid = ov.querySelector('.mg-fs-video');
    var thumbVid = slide.querySelector('video');
    var thumbImg = slide.querySelector('img');

    bigImg.style.visibility = 'hidden';
    bigVid.style.visibility = 'hidden';

    if (thumbVid) {
      ov.classList.add('is-video');
      bigImg.style.display = 'none';
      bigVid.style.display = 'block';
      state.media = bigVid;
      var url = thumbVid.currentSrc || thumbVid.src;
      if (bigVid.getAttribute('src') !== url) bigVid.src = url;
      try { bigVid.currentTime = 0; } catch (err) {}
      bigVid.muted = false;
      var p = bigVid.play(); if (p && p.catch) p.catch(function () {});
      if (bigVid.videoWidth) fit();
      updateControls();
    } else {
      ov.classList.remove('is-video');
      bigVid.pause();
      bigVid.style.display = 'none';
      bigImg.style.display = 'block';
      state.media = bigImg;
      bigImg.alt = thumbImg ? thumbImg.alt : '';
      var src = thumbImg ? (thumbImg.currentSrc || thumbImg.src) : '';
      bigImg.onload = fit;
      if (bigImg.getAttribute('src') !== src) bigImg.src = src;
      if (bigImg.complete && bigImg.naturalWidth) fit();
    }
  }

  function openViewer(box) {
    moveOverlays();
    var ov = document.getElementById(box.getAttribute('data-mg'));
    if (!ov) return;
    initOverlay(ov);
    state.ov = ov;
    state.box = box;
    ov.classList.add('is-open');
    ov.setAttribute('aria-hidden', 'false');
    document.body.classList.add('mg-lock');
    showSlide(getIndex(box));
  }

  function closeAll() {
    document.querySelectorAll('.mg-fullscreen.is-open').forEach(function (ov) {
      ov.classList.remove('is-open', 'is-dragging', 'is-video');
      ov.setAttribute('aria-hidden', 'true');
      var v = ov.querySelector('.mg-fs-video');
      if (v) v.pause();
    });
    document.body.classList.remove('mg-lock');
    pointers.clear();
    if (state.box) state.box.__lastChange = Date.now();
    state.ov = null;
    state.media = null;
    state.box = null;
  }

  /* ---------- clicks ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target;

    var arrow = t.closest('.mg-arrow');
    if (arrow) {
      var aBox = arrow.closest('.mg-box');
      if (aBox) {
        e.preventDefault();
        e.stopPropagation();
        setBoxIndex(aBox, getIndex(aBox) + (arrow.classList.contains('mg-next') ? 1 : -1));
      }
      return;
    }

    var fsArrow = t.closest('.mg-fs-arrow');
    if (fsArrow && state.ov) {
      e.preventDefault();
      showSlide(state.index + (fsArrow.classList.contains('mg-fs-next') ? 1 : -1));
      return;
    }

    if (t.closest('.mg-fs-close')) {
      e.preventDefault();
      closeAll();
      return;
    }

    var box = t.closest('.mg-box');
    if (box) {
      e.preventDefault();
      if (box.__swiped) { box.__swiped = false; return; }
      openViewer(box);
    }
  }, true);

  /* ---------- scroll to zoom ---------- */
  document.addEventListener('wheel', function (e) {
    if (!state.ov) return;
    e.preventDefault();
    var delta = e.deltaY;
    if (e.deltaMode === 1) delta *= 16;
    zoomAt(e.clientX, e.clientY, Math.exp(-delta * 0.0015));
  }, { passive: false });

  /* ---------- swipe on box, drag/pinch in fullscreen ---------- */
  document.addEventListener('pointerdown', function (e) {
    if (state.ov && state.ov.contains(e.target)) {
      if (e.target.closest('button') || e.target.closest('.mg-fs-controls')) return;
      e.preventDefault();
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      state.ov.classList.add('is-dragging');
      return;
    }
    var box = e.target.closest('.mg-box');
    if (box && !e.target.closest('.mg-arrow')) {
      swipe = { box: box, x: e.clientX, y: e.clientY, id: e.pointerId };
    }
  });

  window.addEventListener('pointermove', function (e) {
    if (!state.ov || !pointers.has(e.pointerId)) return;
    var prev = pointers.get(e.pointerId);
    if (pointers.size === 1) {
      state.x += e.clientX - prev.x;
      state.y += e.clientY - prev.y;
      apply();
    } else {
      var other = null;
      pointers.forEach(function (p, id) { if (id !== e.pointerId && !other) other = p; });
      var oldDist = Math.hypot(prev.x - other.x, prev.y - other.y);
      var newDist = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      var oldMidX = (prev.x + other.x) / 2, oldMidY = (prev.y + other.y) / 2;
      var newMidX = (e.clientX + other.x) / 2, newMidY = (e.clientY + other.y) / 2;
      state.x += newMidX - oldMidX;
      state.y += newMidY - oldMidY;
      if (oldDist > 0) zoomAt(newMidX, newMidY, newDist / oldDist);
      else apply();
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });

  function endPointer(e) {
    if (swipe && swipe.id === e.pointerId) {
      var dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
        var sBox = swipe.box;
        setBoxIndex(sBox, getIndex(sBox) + (dx < 0 ? 1 : -1));
        sBox.__swiped = true;
        setTimeout(function () { sBox.__swiped = false; }, 400);
      }
      swipe = null;
    }
    pointers.delete(e.pointerId);
    if (pointers.size === 0 && state.ov) state.ov.classList.remove('is-dragging');
  }
  window.addEventListener('pointerup', endPointer);
  window.addEventListener('pointercancel', endPointer);

  /* ---------- double-click to reset ---------- */
  document.addEventListener('dblclick', function (e) {
    if (!state.ov || !state.ov.contains(e.target)) return;
    if (e.target.closest('button')) return;
    e.preventDefault();
    fit();
  });

  /* ---------- keyboard ---------- */
  document.addEventListener('keydown', function (e) {
    if (state.ov) {
      var cx = window.innerWidth / 2, cy = window.innerHeight / 2;
      if (e.key === 'Escape') closeAll();
      else if (e.key === 'ArrowLeft') showSlide(state.index - 1);
      else if (e.key === 'ArrowRight') showSlide(state.index + 1);
      else if (e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); togglePlay(); }
      else if (e.key === '+' || e.key === '=') zoomAt(cx, cy, 1.25);
      else if (e.key === '-' || e.key === '_') zoomAt(cx, cy, 0.8);
      else if (e.key === '0') fit();
      return;
    }
    var box = document.activeElement;
    if (!box || !box.classList || !box.classList.contains('mg-box')) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openViewer(box); }
    else if (e.key === 'ArrowLeft') setBoxIndex(box, getIndex(box) - 1);
    else if (e.key === 'ArrowRight') setBoxIndex(box, getIndex(box) + 1);
  });

  window.addEventListener('resize', function () { if (state.ov) fit(); });

  function boot() { moveOverlays(); initBoxes(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

/* Sound and controls for single videos. Each video has ONE sound setting (box.__sound), shared by the page and
   full screen: turning the sound on in either place turns it on in both, and closing full screen keeps it.
   Only one video is heard at a time. Runs on window, before the gallery, so the buttons never open full screen by accident. */
(function () {
  function fmt(t) { t = Math.max(0, Math.floor(t || 0)); return Math.floor(t / 60) + ':' + ('0' + (t % 60)).slice(-2); }
  function boxOf(ov) { return document.querySelector('.mg-box[data-mg="' + ov.id + '"]'); }
  function pageVideo(box) {   // the video of the slide that is showing
    if (!box) return null;
    var s = box.querySelectorAll('.mg-slide')[parseInt(box.getAttribute('data-index') || '0', 10)];
    return s && s.querySelector('video');
  }
  function fsVideo(ov) { return ov && ov.querySelector('.mg-fs-video'); }
  function viewerOf(box) { return box && document.getElementById(box.getAttribute('data-mg')); }
  function isOpen(ov) { return ov && ov.classList.contains('is-open'); }
  function play(v) { if (!v) return; var p = v.play(); if (p && p.catch) p.catch(function () {}); }

  // show the sound setting of one video everywhere it appears
  function apply(box) {
    var on = !!box.__sound, ov = viewerOf(box), pv = pageVideo(box), fv = fsVideo(ov);
    if (isOpen(ov)) { if (pv) pv.muted = true; if (fv) fv.muted = !on; }    // while full screen is open only it is heard
    else if (pv) pv.muted = !on;
    box.querySelectorAll('.mg-slide video').forEach(function (o) { if (o !== pv) o.muted = true; });   // slides that are not showing stay silent
    var label = on ? 'SOUND OFF' : 'SOUND ON';
    box.querySelectorAll('.pf-vbar__sound').forEach(function (b) { b.textContent = label; });
    if (ov) {
      ov.querySelectorAll('.pf-fs-sound').forEach(function (b) { b.textContent = label; });
      ov.classList.toggle('pf-muted', !on);
    }
    if (on) { if (isOpen(ov)) play(fv); else play(pv); }
  }
  function setSound(box, on) {
    if (on) document.querySelectorAll('.mg-box').forEach(function (b) { if (b !== box && b.__sound) { b.__sound = false; apply(b); } });
    if (on) document.querySelectorAll('.pf-player__audio').forEach(function (a) { a.pause(); });   // a video with sound pauses the music player
    box.__sound = on;
    apply(box);
  }

  // control bar on the page
  function refresh(box) {
    var bar = box.querySelector('.pf-vbar'), v = pageVideo(box);
    if (bar) { bar.style.display = v ? '' : 'none'; box.classList.toggle('pf-on-picture', !v); }   // pictures have nothing to play
    if (!bar || !v) return;
    var d = v.duration || 0;
    if (!bar.__dragging) bar.querySelector('.pf-vbar__seek').value = d ? Math.round(1000 * v.currentTime / d) : 0;
    bar.querySelector('.pf-vbar__time').textContent = fmt(v.currentTime) + ' / ' + fmt(d);
    bar.querySelector('.pf-vbar__play').textContent = v.paused ? '▶' : '❚❚';
  }
  function hook() {
    document.querySelectorAll('.pf-vbar').forEach(function (bar) {
      var box = bar.closest('.mg-box');
      if (!pageVideo(box) || bar.__pfBar) return;
      bar.__pfBar = true;
      box.querySelectorAll('.mg-slide video').forEach(function (v) {
        ['timeupdate', 'play', 'pause', 'loadedmetadata', 'durationchange'].forEach(function (t) { v.addEventListener(t, function () { if (v === pageVideo(box)) refresh(box); }); });
      });
      var seek = bar.querySelector('.pf-vbar__seek');
      seek.addEventListener('input', function () { var v = pageVideo(box); bar.__dragging = true; if (v && v.duration) v.currentTime = v.duration * seek.value / 1000; refresh(box); });
      seek.addEventListener('change', function () { bar.__dragging = false; });
      // switching to another video: the bar and the sound setting follow it
      new MutationObserver(function () { apply(box); refresh(box); }).observe(box, { attributes: true, attributeFilter: ['data-index'] });
      refresh(box);
    });
    // when full screen closes: the page video continues from the same moment, with the same sound setting
    document.querySelectorAll('.mg-fullscreen').forEach(function (ov) {
      if (ov.__pfWatch) return;
      ov.__pfWatch = true;
      var wasOpen = false;
      new MutationObserver(function () {
        var open = isOpen(ov), box = boxOf(ov);
        if (!box) return;
        if (wasOpen && !open) {
          var pv = pageVideo(box), fv = fsVideo(ov);
          if (pv && fv && fv.currentTime) { try { pv.currentTime = fv.currentTime; } catch (e) {} }
          apply(box); play(pv);
        }
        wasOpen = open;
      }).observe(ov, { attributes: true, attributeFilter: ['class'] });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hook); else hook();
  window.addEventListener('load', hook);

  // opening full screen (clicking the video or the FULL SCREEN button): same moment, same sound setting
  document.addEventListener('click', function (e) {
    var box = e.target.closest('.mg-box');
    if (!box) return;
    var ov = viewerOf(box);
    if (!ov) return;
    var startAt = box.__startAt || 0; box.__startAt = 0;     // the gallery rewinds the page video, so the moment is passed in
    setTimeout(function () {
      var fv = fsVideo(ov);
      if (fv && startAt) {
        var jump = function () { try { if (Math.abs(fv.currentTime - startAt) > 0.3) fv.currentTime = startAt; } catch (err) {} };
        if (fv.readyState >= 1) jump();
        fv.addEventListener('loadedmetadata', jump, { once: true });
        fv.addEventListener('canplay', jump, { once: true });
      }
      apply(box);
    }, 0);
  });

  function stopper(e) { if (e.target.closest && e.target.closest('.pf-vbar, .mg-fullscreen .pf-unmute, .pf-fs-sound')) e.stopPropagation(); }
  ['pointerdown', 'mousedown', 'touchstart', 'dblclick'].forEach(function (t) { window.addEventListener(t, stopper, true); });
  window.addEventListener('click', function (e) {
    var t = e.target;
    // full screen: big SOUND ON button and the SOUND button in the controls
    var fsBtn = t.closest && t.closest('.mg-fullscreen .pf-unmute, .pf-fs-sound');
    if (fsBtn) {
      e.preventDefault(); e.stopPropagation();
      var box = boxOf(fsBtn.closest('.mg-fullscreen'));
      if (box) setSound(box, fsBtn.classList.contains('pf-unmute') ? true : !box.__sound);
      return;
    }
    var bar = t.closest && t.closest('.pf-vbar');
    if (!bar) return;
    e.stopPropagation();
    var btn = t.closest('.pf-vbar__btn');
    if (!btn) return;
    e.preventDefault();
    var box2 = bar.closest('.mg-box'), v = pageVideo(box2);
    if (btn.classList.contains('pf-vbar__play')) { if (v.paused) play(v); else v.pause(); }
    else if (btn.classList.contains('pf-vbar__sound')) setSound(box2, !box2.__sound);
    else if (btn.classList.contains('pf-vbar__full')) { box2.__startAt = v.currentTime; box2.click(); }
    refresh(box2);
  }, true);

  // the music player calls this when it starts playing
  window.pfMuteAllOnPage = function () { document.querySelectorAll('.mg-box').forEach(function (b) { if (b.__sound) { b.__sound = false; apply(b); } }); };
})();

/* Videos only play (and download) while they are on or near the screen; they pause when scrolled away.
   Keeps pages with many videos fast. A video paused with its own play button stays paused. */
(function () {
  if (!('IntersectionObserver' in window)) return;
  function current(box) { var i = parseInt(box.getAttribute('data-index') || '0', 10); var s = box.querySelectorAll('.mg-slide')[i]; return s && s.querySelector('video'); }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      var box = e.target, v = current(box);
      box.__pfInView = e.isIntersecting;
      if (!v) return;
      if (e.isIntersecting) { if (!v.__pfUserPaused) { if (v.preload === 'none') v.preload = 'auto'; var p = v.play(); if (p && p.catch) p.catch(function () {}); } }
      else v.pause();
    });
  }, { rootMargin: '300px 0px' });
  function watch() { document.querySelectorAll('.mg-box').forEach(function (b) { if (!b.__pfIo) { b.__pfIo = true; io.observe(b); } }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
  window.addEventListener('load', watch);
  // remember a pause pressed on the control bar
  window.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.pf-vbar__play'); if (!b) return;
    var bx = b.closest('.mg-box'), v = current(bx);
    if (v) setTimeout(function () { v.__pfUserPaused = v.paused; }, 0);
  }, true);
})();

/* Text beside a video may be taller than the video. It is centred on the video and reaches past it; this adds space
   above or below a row only where that text would come closer than 24px to the title band, another row or the code. */
(function () {
  var CLEAR = 24;
  function fix() {
    document.querySelectorAll('.pf-sys__rows').forEach(function (list) {
      var rows = Array.prototype.filter.call(list.children, function (r) { return r.classList.contains('pf-row'); });
      rows.forEach(function (r) { r.style.marginTop = ''; r.style.marginBottom = ''; });
      if (window.innerWidth < 768) return;
      var prevBottom = null;                                   // lowest point used by the element above
      var head = list.parentElement.querySelector('.pf-sys__head');
      if (head) prevBottom = head.getBoundingClientRect().bottom;
      rows.forEach(function (r) {
        var t = r.querySelector('.pf-rich'); if (!t) return;
        var rr = r.getBoundingClientRect(), tr = t.getBoundingClientRect();
        var top = Math.min(rr.top, tr.top);
        if (prevBottom !== null && top - prevBottom < CLEAR) {
          var push = Math.ceil(CLEAR - (top - prevBottom));
          r.style.marginTop = push + 'px';
          rr = r.getBoundingClientRect(); tr = t.getBoundingClientRect();
        }
        prevBottom = Math.max(rr.bottom, tr.bottom);
      });
      var after = list.nextElementSibling;                     // code, buttons or cards under the rows
      if (after && rows.length && prevBottom !== null) {
        var gap = after.getBoundingClientRect().top - prevBottom;
        if (gap < CLEAR) rows[rows.length - 1].style.marginBottom = Math.ceil(CLEAR - gap) + 'px';
      }
    });
  }
  window.addEventListener('load', fix);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fix);
  var t; window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(fix, 150); });
})();

/* Music player (.pf-player): track list, waveform and timeline, picture or video and description of the chosen track. */
(function () {
  var PLAYED = '#ff2d55', REST = '#4a4a50';
  function fmt(t) {
    if (!isFinite(t) || t < 0) t = 0;
    var m = Math.floor(t / 60), s = Math.floor(t % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  function init(p) {
    var audio = p.querySelector('.pf-player__audio'), tracks = Array.prototype.slice.call(p.querySelectorAll('.pf-player__track'));
    var wave = p.querySelector('.pf-player__wave'), seek = p.querySelector('.pf-player__seek'), play = p.querySelector('.pf-player__play');
    var now = p.querySelector('.pf-player__time--now'), end = p.querySelector('.pf-player__time--end');
    var media = p.querySelector('.pf-player__media'), text = p.querySelector('.pf-player__text'), title = p.querySelector('.pf-player__title');
    var cur = -1, peaks = null, cache = {}, seen = false;
    if (!tracks.length) return;

    function progress() { return audio.duration ? audio.currentTime / audio.duration : 0; }
    function draw() {
      var w = wave.clientWidth, h = wave.clientHeight, r = window.devicePixelRatio || 1;
      if (!w || !h) return;
      if (wave.width !== Math.round(w * r) || wave.height !== Math.round(h * r)) { wave.width = Math.round(w * r); wave.height = Math.round(h * r); }
      var c = wave.getContext('2d'); c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, h);
      var bars = Math.max(1, Math.floor(w / 4)), done = progress();
      for (var i = 0; i < bars; i++) {
        var a = peaks ? peaks[Math.floor(i / bars * peaks.length)] : 0;
        var bh = Math.max(2, a * h);
        c.fillStyle = i / bars < done ? PLAYED : REST;
        c.fillRect(i * 4, (h - bh) / 2, 2.5, bh);
      }
    }
    function loadPeaks(src, i) {
      peaks = cache[src] || null; draw();
      if (!src || cache[src] || !window.fetch) return;
      var Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!Ctx) return;
      fetch(src).then(function (r) { return r.arrayBuffer(); }).then(function (b) {
        return new Promise(function (ok, no) { new Ctx(1, 1, 44100).decodeAudioData(b, ok, no); });
      }).then(function (buf) {
        var d = buf.getChannelData(0), n = 600, step = Math.max(1, Math.floor(d.length / n)), out = [], top = 0;
        for (var k = 0; k < n; k++) {
          var m = 0;
          for (var j = k * step, e = Math.min(d.length, j + step); j < e; j += 8) { var v = Math.abs(d[j]); if (v > m) m = v; }
          out.push(m); if (m > top) top = m;
        }
        cache[src] = out.map(function (v) { return top ? v / top : 0; });
        if (cur === i) { peaks = cache[src]; draw(); }
      }).catch(function () {});   // file on another site without sharing rights: the timeline still works
    }
    function showMedia(t) {
      var src = t.getAttribute('data-media'), kind = t.getAttribute('data-kind');
      media.classList.toggle('pf-player__media--whole', /^contain/.test(t.getAttribute('data-fit') || ''));
      media.classList.toggle('pf-player__media--smooth', t.getAttribute('data-fit') === 'contain-smooth');   // whole picture, not cropped to the box
      if (kind === 'image') media.innerHTML = '<img alt="" src="' + src + '"/>';
      else if (kind === 'video') media.innerHTML = '<video muted loop playsinline preload="metadata" src="' + src + '"></video>';
      else media.innerHTML = '<div class="pf-player__empty">picture or video: choose a file in the manager</div>';
    }
    function syncVideo() {
      var v = media.querySelector('video'); if (!v) return;
      if (audio.paused) v.pause(); else { var q = v.play(); if (q && q.catch) q.catch(function () {}); }
    }
    function select(i, start) {
      var t = tracks[i]; if (!t) return;
      cur = i;
      tracks.forEach(function (x, k) { x.classList.toggle('is-current', k === i); });
      var src = t.getAttribute('data-src') || '';
      audio.pause();
      if (src) audio.src = src; else audio.removeAttribute('src');
      p.classList.toggle('is-silent', !src);
      title.textContent = t.querySelector('.pf-player__name').textContent;
      var tpl = t.querySelector('template');
      if (text) { text.innerHTML = tpl ? tpl.innerHTML : ''; text.style.display = text.textContent.trim() ? '' : 'none'; }   // a track without a description shows no box
      showMedia(t);
      seek.value = 0; now.textContent = '0:00'; end.textContent = '0:00';
      if (seen || start) loadPeaks(src, i); else { peaks = null; draw(); }
      if (start && src) { var q = audio.play(); if (q && q.catch) q.catch(function () {}); }
    }
    function toggle() {
      if (!audio.getAttribute('src')) return;
      if (audio.paused) { var q = audio.play(); if (q && q.catch) q.catch(function () {}); } else audio.pause();
    }

    tracks.forEach(function (t, i) { t.addEventListener('click', function () { if (i === cur) toggle(); else select(i, true); }); });
    play.addEventListener('click', toggle);
    // the mouse wheel over the track list only ever moves the list, never the page (also at its top and bottom)
    var list = p.querySelector('.pf-player__list');
    list.addEventListener('wheel', function (e) {
      if (e.ctrlKey) return;   // zooming the page still works
      e.preventDefault();
      list.scrollTop += e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * list.clientHeight : e.deltaY;
    }, { passive: false });
    audio.addEventListener('play', function () { if (window.pfMuteAllOnPage) window.pfMuteAllOnPage(); });   // music and video sound are never heard together
    audio.addEventListener('play', function () { play.textContent = '❚❚'; p.classList.add('is-playing'); syncVideo(); });
    audio.addEventListener('pause', function () { play.textContent = '▶'; p.classList.remove('is-playing'); syncVideo(); });
    audio.addEventListener('loadedmetadata', function () { end.textContent = fmt(audio.duration); });
    audio.addEventListener('timeupdate', function () {
      now.textContent = fmt(audio.currentTime);
      if (!seek.__dragging) seek.value = Math.round(progress() * 1000);
      draw();
    });
    audio.addEventListener('ended', function () { if (cur + 1 < tracks.length) select(cur + 1, true); else { audio.currentTime = 0; draw(); } });
    seek.addEventListener('input', function () { seek.__dragging = true; if (audio.duration) audio.currentTime = seek.value / 1000 * audio.duration; });
    seek.addEventListener('change', function () { seek.__dragging = false; });
    wave.addEventListener('click', function (e) {
      if (!audio.duration) return;
      var r = wave.getBoundingClientRect(); audio.currentTime = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * audio.duration;
    });
    var t; window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(draw, 100); });

    select(0, false);
    // the waveform of the first track is only fetched once the player is on screen
    if (window.IntersectionObserver) {
      var io = new IntersectionObserver(function (en) {
        if (en[0].isIntersecting) { seen = true; io.disconnect(); loadPeaks(tracks[cur].getAttribute('data-src') || '', cur); }
      }, { rootMargin: '200px' });
      io.observe(p);
    } else { seen = true; loadPeaks(tracks[cur].getAttribute('data-src') || '', cur); }
  }
  function start() { document.querySelectorAll('.pf-player').forEach(init); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
