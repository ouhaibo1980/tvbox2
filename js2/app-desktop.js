'use strict';
  // 桌面图标：后台配置的图标 + 全部网站，顺序跟后台一致
  function sortedDeskIcons() {
    var hidden = NavStore.loadHidden();
    return data.desktopIcons.filter(function (d) { return hidden.indexOf(d.id) < 0; })
      .sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
  }
  function renderDesktop() {
    var links = sortedLinks();
    var fixedIcons = sortedDeskIcons().map(function (d) {
      return '<button class="win-icon" data-di="' + NavStore.escapeHtml(d.id) + '" title="' + NavStore.escapeHtml(d.title) + '">' +
        '<div class="ic">' + iconHtml(d) + '</div><div class="tt">' + NavStore.escapeHtml(d.title) + '</div>' +
        '<span class="icon-del" title="点此删除">✕</span></button>';
    }).join('');
    if (!links.length) {
      $('icons').innerHTML = fixedIcons + '<div class="win-empty">点任务栏 ➕ 添加网址（仅本机）</div>';
      bindFixedIcons();
      return;
    }
    $('icons').innerHTML = fixedIcons + links.map(function (l) {
      return '<button class="win-icon"' + (l.local ? ' data-local="1"' : '') + ' data-id="' + NavStore.escapeHtml(l.id) + '" data-url="' + NavStore.escapeHtml(NavStore.safeUrl(l.url)) + '" data-title="' + NavStore.escapeHtml(l.title) + '" title="' + NavStore.escapeHtml(l.title) + '（长按删除）">' +
        '<div class="ic">' + iconHtml(l) + '</div>' +
        '<div class="tt">' + NavStore.escapeHtml(l.title) + '</div>' +
        '<span class="icon-del" title="点此删除">✕</span></button>';
    }).join('');
    Array.prototype.forEach.call($('icons').querySelectorAll('.win-icon[data-id]'), function (b) {
      bindLongPress(b, b.dataset.id, b.dataset.title, !!b.dataset.local);
      b.onclick = function () {
        if (b._pressFired) { b._pressFired = false; return; }
        if (b.classList.contains('del-mode')) { clearDelMarks(); return; }  // 删除模式下点图标 = 取消
        openLink(b.dataset.url, b.dataset.title, b.dataset.id, b);
      };
    });
    bindFixedIcons();
  }

  // 长按桌面图标 → 右上角出现小红叉，点叉才删除（仅本机隐藏，不上传服务器）
  function clearDelMarks() {
    Array.prototype.forEach.call($('icons').querySelectorAll('.win-icon.del-mode'), function (b) {
      b.classList.remove('del-mode');
    });
  }
  function bindLongPress(btn, id, title, isLocal) {
    var timer = null, fired = false, sx = 0, sy = 0;
    btn._pressFired = false;  // 每个图标独立标记，避免误吞别的图标点击
    function fire() {
      fired = true; btn._pressFired = true;
      if (navigator.vibrate) navigator.vibrate(30);
      clearDelMarks();
      btn.classList.add('del-mode');   // 显示小红叉，等用户点叉确认
    }
    function doDelete(e) {
      if (e) { e.preventDefault(); e.stopPropagation(); }
      if (isLocal) NavStore.removeLocalLink(id);
      else NavStore.hideIcon(id);
      clearDelMarks();
      renderDesktop(); renderStart();
      toast('已从本机删除');
    }
    var del = btn.querySelector('.icon-del');
    if (del) del.addEventListener('click', doDelete);
    btn.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;
      if (e.target.classList && e.target.classList.contains('icon-del')) return;  // 点叉不触发长按
      fired = false; btn._pressFired = false;
      sx = e.touches[0].clientX; sy = e.touches[0].clientY;
      clearTimeout(timer); timer = setTimeout(fire, 700);
    }, { passive: true });
    btn.addEventListener('touchmove', function (e) {
      var t = e.touches[0]; if (!t) return;
      if (Math.abs(t.clientX - sx) > 10 || Math.abs(t.clientY - sy) > 10) { clearTimeout(timer); fired = false; }
    }, { passive: true });
    function cancel() { clearTimeout(timer); }
    btn.addEventListener('touchend', cancel);
    btn.addEventListener('touchcancel', cancel);
    // 鼠标长按（电脑端）
    btn.addEventListener('mousedown', function (e) {
      if (e.target.classList && e.target.classList.contains('icon-del')) return;
      fired = false; btn._pressFired = false;
      clearTimeout(timer); timer = setTimeout(fire, 700);
    });
    btn.addEventListener('mouseup', cancel);
    btn.addEventListener('mouseleave', cancel);
  }

  function bindFixedIcons() {
    Array.prototype.forEach.call($('icons').querySelectorAll('.win-icon[data-di]'), function (b) {
      var d = data.desktopIcons.filter(function (x) { return x.id === b.dataset.di; })[0];
      if (d) bindLongPress(b, d.id, d.title, false);
      b.onclick = function () {
        if (b._pressFired) { b._pressFired = false; return; }  // 长按触发后吞掉这一次点击
        if (b.classList.contains('del-mode')) { clearDelMarks(); return; }  // 删除模式下点图标 = 取消
        var dd = data.desktopIcons.filter(function (x) { return x.id === b.dataset.di; })[0];
        if (!dd) return;
        var a = dd.action || 'msg';
        if (a === 'msg') openMsg();
        else if (a === 'settings') openMask();
        else if (a === 'admin') location.href = NavStore.isAdmin() ? 'admin.html' : 'admin.html#login';
        else if (a === 'link') openLink(NavStore.safeUrl(dd.url), dd.title, dd.id);
      };
    });
  }

  // 开始菜单：按分类列出应用
  function renderStart() {
    var kw = startKeyword.trim().toLowerCase();
    var links = sortedLinks().filter(function (l) {
      return !kw || (l.title + ' ' + (l.desc || '') + ' ' + l.url).toLowerCase().indexOf(kw) >= 0;
    });
    if (!links.length) {
      $('startBody').innerHTML = '<div class="empty" style="padding:30px 10px"><div class="big">🔎</div>没有找到应用</div>';
      return;
    }
    var cats = data.categories.slice().sort(function (a, b) { return a.order - b.order; });
    var html = '';
    function block(name, items) {
      if (!items.length) return;
      html += '<div class="win-start-cat">' + NavStore.escapeHtml(name) + '</div><div class="win-app-grid">';
      items.forEach(function (l) {
        html += '<button class="win-app" data-id="' + NavStore.escapeHtml(l.id) + '" data-url="' + NavStore.escapeHtml(NavStore.safeUrl(l.url)) + '" data-title="' + NavStore.escapeHtml(l.title) + '">' +
          '<div class="ic">' + iconHtml(l) + '</div><div class="tt">' + NavStore.escapeHtml(l.title) + '</div></button>';
      });
      html += '</div>';
    }
    if (kw) {
      block('搜索结果', links);
    } else {
      cats.forEach(function (c) {
        block(c.icon + ' ' + c.name, links.filter(function (l) { return l.categoryId === c.id; }));
      });
      block('其他', links.filter(function (l) { return !cats.some(function (c) { return c.id === l.categoryId; }); }));
    }
    $('startBody').innerHTML = html;
    Array.prototype.forEach.call($('startBody').querySelectorAll('.win-app'), function (b) {
      b.onclick = function () { openLink(b.dataset.url, b.dataset.title, b.dataset.id); closeStart(); };
    });
  }

  // 桌面内浏览窗口：在窗口里加载网址，能看见桌面、可拖动缩放、X 关闭
  var webFrame = $('webFrame'), webNote = $('webNote');
  var webLoaded = false, webFailed = false, webTimer = null, webCheckTimer = null;
  function webShowNote(icon, main, sub, canRetry) {
    $('webNoteIcon').textContent = icon;
    $('webNoteMain').textContent = main;
    $('webNoteSub').textContent = sub;
    $('webNoteRetry').style.display = canRetry ? '' : 'none';
    webNote.classList.add('show');
  }
  function webHideNote() { webNote.classList.remove('show'); }
  function webFailNote() {
    webFailed = true;
    try { webFrame.removeAttribute('src'); } catch (e) {}
    webShowNote('🚫', '网页暂时无法打开', '请检查网络后重试，或稍后再试', true);
  }
  function webPrecheck(target) {
    if (!window.fetch || !window.AbortController || webLoaded || webFailed) return;
    var ctrl = new AbortController();
    var t = setTimeout(function () { ctrl.abort(); }, 3500);
    fetch(target, { mode: 'no-cors', credentials: 'omit', signal: ctrl.signal })
      .then(function () { clearTimeout(t); })
      .catch(function (err) {
        clearTimeout(t);
        if (err && err.name === 'AbortError') return;  // 超时交给 iframe 自己判断
        if (!webLoaded && !webFailed) webFailNote();
      });
  }
  webFrame.onload = function () {
    if (webFailed) return;
    webLoaded = true;
    webHideNote();  // 加载完立即显示，不人为等待
  };
  function openLink(url, title, id, btn) {
    if (!url) { toast('网址无效，请到后台修改'); return; }
    var target = NavStore.safeUrl(url);
    if (!target) { toast('网址无效，请到后台修改'); return; }
    // https 页面里的 iframe 无法加载 http 网址（浏览器混合内容拦截，一直空白）
    // 这类网址改用新标签页打开：顶层导航不受该限制，能正常显示
    if (location.protocol === 'https:' && /^http:\/\//i.test(target)) {
      window.open(target, '_blank', 'noopener,noreferrer');
      closeStart();
      toast('已在新标签页打开（该网址仅支持 http）');
      return;
    }
    closeStart();
    if (resetWebWin) resetWebWin();
    clearTimeout(webTimer); clearTimeout(webCheckTimer);
    webLoaded = false; webFailed = false;
    $('webTitle').textContent = title || '浏览';
    webShowNote('⏳', '正在打开…', '请稍候', false);
    try { webFrame.src = target; } catch (e) { webFailNote(); return; }
    webTimer = setTimeout(function () { webPrecheck(target); }, 1200);
    webCheckTimer = setTimeout(function () {
      if (!webLoaded && !webFailed) webShowNote('🚫', '网页暂时无法打开', '可能网络较慢，或该网站不允许嵌入显示', true);
    }, 6000);
    $('webWin').classList.add('show');
  }
  function closeWeb() {
    $('webWin').classList.remove('show');
    clearTimeout(webTimer); clearTimeout(webCheckTimer);
    try { webFrame.removeAttribute('src'); } catch (e) {}  // 停止加载，释放资源
    webLoaded = false; webFailed = false;
  }

  function openStart() { $('startMenu').classList.add('open'); $('btnStart').classList.add('active'); }
  function closeStart() { $('startMenu').classList.remove('open'); $('btnStart').classList.remove('active'); }
  function openMask() { closeStart(); $('setWin').classList.add('show'); }
  function closeMask() { $('setWin').classList.remove('show'); }
