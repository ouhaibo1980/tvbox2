(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var params = new URLSearchParams(location.search);
  var url = NavStore.safeUrl(params.get('u') || '');
  var title = params.get('t') || '浏览';
  var settings = NavStore.load().settings || {};
  document.documentElement.setAttribute('data-theme', settings.theme || 'light');
  $('ttl').textContent = title;
  document.title = title;

  // 背景沿用桌面壁纸
  var bg = $('bg');
  var wp = settings.wallpaper || 'blue';
  bg.setAttribute('data-wp', wp);
  var cssBg = NavStore.cssUrl(settings.wallpaperUrl);
  if (wp === 'custom' && cssBg) bg.style.setProperty('--custom-wp', cssBg);

  // 窗口位置/大小（记住上次调整）
  var WKEY = 'browser_win_v1';
  var state = null;
  try { state = JSON.parse(localStorage.getItem(WKEY) || 'null'); } catch (e) {}
  var vw = window.innerWidth, vh = window.innerHeight;
  var win = $('win');
  var w = (state && state.w > 200) ? state.w : Math.round(vw * 0.92);
  var h = (state && state.h > 200) ? state.h : Math.round(vh * 0.82);
  w = Math.min(w, vw - 16); h = Math.min(h, vh - 16);
  var x = state ? state.x : Math.round((vw - w) / 2);
  var y = state ? state.y : Math.round((vh - h) / 2);
  x = Math.max(0, Math.min(x, vw - w));
  y = Math.max(0, Math.min(y, vh - h));
  function applyWin() { win.style.left = x + 'px'; win.style.top = y + 'px'; win.style.width = w + 'px'; win.style.height = h + 'px'; }
  function saveWin() { try { localStorage.setItem(WKEY, JSON.stringify({ x: x, y: y, w: w, h: h })); } catch (e) {} }
  applyWin();

  // 拖动标题栏移动窗口
  var bar = $('winBar');
  bar.addEventListener('pointerdown', function (e) {
    if (e.target.tagName === 'BUTTON') return;
    e.preventDefault();
    var sx = e.clientX, sy = e.clientY, ox = x, oy = y;
    bar.setPointerCapture(e.pointerId);
    function move(ev) {
      x = Math.max(0, Math.min(ox + ev.clientX - sx, vw - w));
      y = Math.max(0, Math.min(oy + ev.clientY - sy, vh - h));
      applyWin();
    }
    function up() {
      bar.removeEventListener('pointermove', move);
      bar.removeEventListener('pointerup', up);
      bar.removeEventListener('pointercancel', up);
      saveWin();
    }
    bar.addEventListener('pointermove', move);
    bar.addEventListener('pointerup', up);
    bar.addEventListener('pointercancel', up);
  });

  // 拖右下角缩放窗口
  var handle = $('resizeHandle');
  handle.addEventListener('pointerdown', function (e) {
    e.preventDefault(); e.stopPropagation();
    var sx = e.clientX, sy = e.clientY, ow = w, oh = h;
    handle.setPointerCapture(e.pointerId);
    function move(ev) {
      w = Math.max(260, Math.min(ow + ev.clientX - sx, vw - x));
      h = Math.max(200, Math.min(oh + ev.clientY - sy, vh - y));
      applyWin();
    }
    function up() {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      handle.removeEventListener('pointercancel', up);
      saveWin();
    }
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
    handle.addEventListener('pointercancel', up);
  });
  window.addEventListener('resize', function () {
    vw = window.innerWidth; vh = window.innerHeight;
    w = Math.min(w, vw - 16); h = Math.min(h, vh - 16);
    x = Math.max(0, Math.min(x, vw - w)); y = Math.max(0, Math.min(y, vh - h));
    applyWin();
  });

  var frame = $('frame');
  var note = $('note');
  var loaded = false, failed = false;

  // 统一的自定义提示（不含任何网址，避免浏览器自带错误页泄露地址）
  function showNote(icon, main, sub, canRetry) {
    $('noteIcon').textContent = icon;
    $('noteMain').textContent = main;
    $('noteSub').textContent = sub;
    $('noteRetry').style.display = canRetry ? '' : 'none';
    note.classList.add('show');
  }
  function hideNote() { note.classList.remove('show'); }
  function failNote() {
    failed = true;
    try { frame.removeAttribute('src'); } catch (e) {}
    showNote('🚫', '网页暂时无法打开', '请检查网络后重试，或稍后再试', true);
  }

  // 预检服务器是否可达（no-cors，不读取跨域内容）。
  // 只在 iframe 迟迟没加载时才发：正常网站不再多这一次网络往返，避免拖慢打开速度。
  function precheck() {
    if (!window.fetch || !window.AbortController || loaded || failed) return;
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, 3500);
    fetch(url, { mode: 'no-cors', credentials: 'omit', signal: ctrl.signal })
      .then(function () { clearTimeout(timer); })
      .catch(function (err) {
        clearTimeout(timer);
        if (err && err.name === 'AbortError') return; // 超时无法确定，交给 iframe 自己判断
        if (!loaded && !failed) failNote();
      });
  }

  // Chrome/Edge 的浏览器错误页地址，识别出来继续用自定义提示，避免泄露网址
  function isBrowserErrorPage() {
    try {
      var href = frame.contentWindow && frame.contentWindow.location.href;
      return !!href && /^chrome-error:/i.test(href);
    } catch (e) { return false; }
  }

  frame.onload = function () {
    if (failed) return;
    if (isBrowserErrorPage()) { failNote(); return; }
    loaded = true;
    hideNote();   // 加载完立刻显示内容，不再人为等 350ms
  };

  $('back').onclick = function () { history.length > 1 ? history.back() : location.href = 'index.html'; };
  $('refresh').onclick = function () { location.reload(); };
  $('noteRetry').onclick = function () { location.reload(); };

  if (!url) {
    showNote('🚫', '网址无效', '请到后台检查该网站设置', true);
  } else {
    showNote('⏳', '正在打开…', '请稍候', false);
    frame.src = url;
    // 只有超过 1.2 秒还没加载完才做预检；正常网站省掉这一次请求
    setTimeout(function () { precheck(); }, 1200);
    setTimeout(function () {
      if (!loaded && !failed) showNote('🚫', '网页暂时无法打开', '可能网络较慢', true);
    }, 6000);
  }
})();
