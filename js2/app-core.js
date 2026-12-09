'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var data = NavStore.load();
  function defaultDeskIcons() {
    return [
      { id: 'di_msg', title: '留言板', icon: '💬', iconUrl: '', action: 'msg', url: '', order: 1 }
    ];
  }
  if (!Array.isArray(data.desktopIcons)) data.desktopIcons = defaultDeskIcons();
  var startKeyword = '';

  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 1900);
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', data.settings.theme || 'light');
    $('btnTheme').textContent = data.settings.theme === 'dark' ? '☀️' : '🌙';
    var wp = data.settings.wallpaper || 'blue';
    var cssBg = NavStore.cssUrl(data.settings.wallpaperUrl);
    $('desktop').setAttribute('data-wp', wp);
    if (wp === 'custom' && cssBg) $('desktop').style.setProperty('--custom-wp', cssBg);
    else $('desktop').style.removeProperty('--custom-wp');
  }

  var WALLPAPERS = [
    { id: 'blue', name: '经典蓝', bg: 'linear-gradient(135deg,#0a5cae,#6d4fc4)' },
    { id: 'purple', name: '星云紫', bg: 'linear-gradient(135deg,#4a2a8c,#e0759a)' },
    { id: 'green', name: '极光绿', bg: 'linear-gradient(135deg,#0d5c4a,#5ab9a0)' },
    { id: 'sunset', name: '日落橙', bg: 'linear-gradient(135deg,#8c3a4a,#f5b26c)' },
    { id: 'dark', name: '暗夜黑', bg: 'linear-gradient(135deg,#0b1020,#161c30)' },
    { id: 'custom', name: '自定义', bg: 'repeating-linear-gradient(45deg,#556 0 10px,#445 10px 20px)' }
  ];
  function renderWallpapers() {
    $('wpGrid').innerHTML = WALLPAPERS.map(function (w) {
      return '<button class="wp-item' + ((data.settings.wallpaper || 'blue') === w.id ? ' active' : '') + '" data-wp="' + w.id + '">' +
        '<div class="swatch" style="background:' + w.bg + '">🖼️</div><small>' + w.name + '</small></button>';
    }).join('');
    Array.prototype.forEach.call($('wpGrid').querySelectorAll('button'), function (b) {
      b.onclick = function () {
        Array.prototype.forEach.call($('wpGrid').querySelectorAll('button'), function (x) { x.classList.toggle('active', x === b); });
        $('wpUrl').style.display = b.dataset.wp === 'custom' ? 'block' : 'none';
      };
    });
    $('wpUrl').style.display = (data.settings.wallpaper || 'blue') === 'custom' ? 'block' : 'none';
    $('wpUrl').value = data.settings.wallpaperUrl || '';
  }

  function renderHead() {
    document.title = data.settings.siteTitle || '我的导航';
    $('startTitle').textContent = data.settings.siteTitle || '所有应用';
  }

  // 本机叠加：云端网址 + 本机随手添加，再剔除长按删除的（隐藏只在本机生效，不上传）
  function visibleLinks() {
    var hidden = NavStore.loadHidden();
    return data.links.concat(NavStore.loadLocalLinks()).filter(function (l) {
      return l && hidden.indexOf(l.id) < 0;
    }).sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
  }
  function sortedLinks() { return visibleLinks(); }

  // 图标显示：图片地址优先，否则 emoji
  function iconHtml(l) {
    var ic = (l.icon || '').trim(), url = (l.iconUrl || '').trim();
    if (/^https?:\/\//i.test(url)) return '<img src="' + NavStore.escapeHtml(url) + '" alt="" onerror="this.style.display=\'none\'">';
    return NavStore.escapeHtml(ic || '🌐');
  }

  // 通用窗口拖动 / 缩放（位置大小记忆）。fixed=true 时尺寸固定，不受旧记忆影响；mobileH 为窄屏（手机）专用高度
  function makeWindow(win, bar, handle, key, defW, defH, fixed, mobileH, mobileFit) {
    var s = null; try { s = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) {}
    var vw = window.innerWidth, vh = window.innerHeight;
    var isMobile = function (v) { return fixed && v <= 640; };
    // fit=[宽比例,高比例]：有比例就始终按屏幕贴合（桌面与手机一致，与浏览窗口同款）；否则用固定尺寸
    var fitW = function (v) { return (fixed && mobileFit) ? Math.round(v * mobileFit[0]) : defW; };
    var fitH = function (v) {
      if (fixed && mobileFit) return Math.round(window.innerHeight * mobileFit[1]);
      return (isMobile(v) && mobileH) ? mobileH : defH;
    };
    var w = (s && s.w > 200 && !fixed) ? s.w : fitW(vw);
    var h = (s && s.h > 200 && !fixed) ? s.h : fitH(vw);
    w = Math.min(w, vw - 16); h = Math.min(h, vh - 16);
    var x = (s && !fixed) ? s.x : Math.round((vw - w) / 2), y = (s && !fixed) ? s.y : Math.round((vh - h) / 2);
    x = Math.max(0, Math.min(x, vw - w)); y = Math.max(0, Math.min(y, vh - h));
    function apply() { win.style.left = x + 'px'; win.style.top = y + 'px'; win.style.width = w + 'px'; win.style.height = h + 'px'; }
    function save() { try { localStorage.setItem(key, JSON.stringify({ x: x, y: y, w: w, h: h })); } catch (e) {} }
    // 每次打开都按当前屏幕重新贴合：忽略旧的大尺寸，窗口绝不超出可视区域
    function reset() {
      vw = window.innerWidth; vh = window.innerHeight;
      if (fixed) { w = fitW(vw); h = fitH(vw); }
      w = Math.min(w, vw - 16); h = Math.min(h, vh - 16);
      if (fixed) { x = Math.round((vw - w) / 2); y = Math.round((vh - h) / 2); }
      x = Math.max(0, Math.min(x, vw - w)); y = Math.max(0, Math.min(y, vh - h));
      apply();
    }
    apply();
    bar.addEventListener('pointerdown', function (e) {
      if (e.target.tagName === 'BUTTON') return;
      e.preventDefault();
      var sx = e.clientX, sy = e.clientY, ox = x, oy = y;
      bar.setPointerCapture(e.pointerId);
      function move(ev) { x = Math.max(0, Math.min(ox + ev.clientX - sx, vw - w)); y = Math.max(0, Math.min(oy + ev.clientY - sy, vh - h)); apply(); }
      function up() { bar.removeEventListener('pointermove', move); bar.removeEventListener('pointerup', up); bar.removeEventListener('pointercancel', up); save(); }
      bar.addEventListener('pointermove', move); bar.addEventListener('pointerup', up); bar.addEventListener('pointercancel', up);
    });
    handle.addEventListener('pointerdown', function (e) {
      e.preventDefault(); e.stopPropagation();
      var sx = e.clientX, sy = e.clientY, ow = w, oh = h;
      handle.setPointerCapture(e.pointerId);
      function move(ev) { w = Math.max(260, Math.min(ow + ev.clientX - sx, vw - x)); h = Math.max(220, Math.min(oh + ev.clientY - sy, vh - y)); apply(); }
      function up() { handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', up); handle.removeEventListener('pointercancel', up); save(); }
      handle.addEventListener('pointermove', move); handle.addEventListener('pointerup', up); handle.addEventListener('pointercancel', up);
    });
    window.addEventListener('resize', reset);
    return reset;
  }
  // 打开窗口大小：后台「站点设置」里可改（winW/winH 百分比），留空默认 92/82
  // 留言板和打开网址的窗口都按这个比例贴合屏幕（桌面/手机一致）
  function winFit() {
    var s = data.settings || {};
    var w = parseInt(s.winW, 10), h = parseInt(s.winH, 10);
    return [(w >= 40 && w <= 100 ? w : 92) / 100, (h >= 40 && h <= 100 ? h : 82) / 100];
  }
  var resetMsgWin = makeWindow($('msgWin'), $('msgBar'), $('msgResize'), 'msg_win_v2', 420, 420, true, 620, winFit());
  var resetWebWin = makeWindow($('webWin'), $('webBar'), $('webResize'), 'web_win_v1', 420, 420, true, 620, winFit());
  makeWindow($('setWin'), $('setBar'), $('setResize'), 'set_win_v1',
    Math.min(460, Math.round(window.innerWidth * 0.88)), Math.min(560, Math.round(window.innerHeight * 0.78)));
  makeWindow($('wpWin'), $('wpBar'), $('wpResize'), 'wp_win_v1',
    Math.min(440, Math.round(window.innerWidth * 0.86)), Math.min(500, Math.round(window.innerHeight * 0.7)));
  makeWindow($('addWin'), $('addBar'), $('addResize'), 'add_win_v1',
    Math.min(420, Math.round(window.innerWidth * 0.9)), Math.min(360, Math.round(window.innerHeight * 0.6)));

  // 时钟
  function tick() {
    var d = new Date();
    $('clockTime').textContent = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    $('clockDate').textContent = (d.getMonth() + 1) + '/' + d.getDate();
  }
  tick(); setInterval(tick, 20000);
