'use strict';
  // 留言板（有接口走服务器，否则用本地）
  var msgPage = 1, MSG_PER_PAGE = 5, allMsgs = [], replyToId = '';
  function findMsg(id) {
    for (var i = 0; i < allMsgs.length; i++) {
      if (String(allMsgs[i].id || '') === String(id || '')) return allMsgs[i];
    }
    return null;
  }
  function msgBrief(m) {
    var chars = Array.from(String(m.text || ''));
    return chars.slice(0, 12).join('') + (chars.length > 12 ? '…' : '');
  }
  function msgItemHtml(m) {
    var text = String(m.text || ''), chars = Array.from(text), long = chars.length > 10;
    var body = long
      ? '<span class="msg-short">' + NavStore.escapeHtml(chars.slice(0, 10).join('') + '…') + '</span>' +
        '<span class="msg-full" style="display:none">' + NavStore.escapeHtml(text) + '</span>' +
        '<button type="button" class="msg-more">查看更多</button>'
      : NavStore.escapeHtml(text);
    return '<div class="list-item">' +
      '<div class="ic">👤</div><div class="meta">' +
      '<b>' + NavStore.escapeHtml(m.name || '匿名') + '<small style="margin-left:8px;font-weight:400">' + NavStore.escapeHtml(m.time || '') + '</small></b>' +
      '<div class="msg-text">' + body + '</div>' +
      '</div><button type="button" class="msg-reply-btn" data-reply="' + NavStore.escapeHtml(m.id || '') + '">回复</button></div>';
  }
  function threadHtml(m, children, depth) {
    if (depth > 4) return '';
    var kids = (children[String(m.id || '')] || []).slice().reverse();
    var inner = kids.map(function (c) { return threadHtml(c, children, depth + 1); }).join('');
    return '<div class="msg-thread">' + msgItemHtml(m) +
      (inner ? '<div class="msg-children">' + inner + '</div>' : '') + '</div>';
  }
  function clearReply() {
    replyToId = '';
    $('msgReplyTip').style.display = 'none';
  }
  // 公告：后台"站点设置"里可改，每次打开留言板都读最新配置（同浏览器改完即时生效）
  function renderNotice() {
    var s = (NavStore.load().settings || {}), t = String(s.msgNotice || '').trim();
    var box = $('msgNotice');
    if (!t) { box.style.display = 'none'; return; }
    box.style.display = '';
    $('msgNoticeText').textContent = t;
  }
  function openMsg() { closeStart(); if (resetMsgWin) resetMsgWin(); $('msgWin').classList.add('show'); renderNotice(); renderMessages(); }
  function closeMsg() { $('msgWin').classList.remove('show'); }
  function renderMessages(goFirst) {
    if (goFirst) msgPage = 1;
    if (NavStore.apiUrl()) {
      $('msgList').innerHTML = '<div class="hint">加载中...</div>';
      NavStore.apiGet('list', function (list, err) {
        if (err) { $('msgList').innerHTML = '<div class="empty" style="padding:24px 10px">加载失败：' + NavStore.escapeHtml(err) + '</div>'; $('msgPager').innerHTML = ''; return; }
        allMsgs = (Array.isArray(list) ? list : []).slice().reverse(); paintMessages();
      });
    } else {
      allMsgs = NavStore.loadMessages().slice().reverse(); paintMessages();
    }
  }
  function paintMessages() {
    var ids = {}, children = {};
    allMsgs.forEach(function (m) { ids[String(m.id || '')] = true; });
    allMsgs.forEach(function (m) {
      var p = String(m.replyTo || '');
      if (p && ids[p]) (children[p] = children[p] || []).push(m); // 回复挂在对应留言下
    });
    var roots = allMsgs.filter(function (m) { return !m.replyTo || !ids[String(m.replyTo)]; });
    var total = roots.length;
    if (!total) {
      $('msgList').innerHTML = '<div class="empty" style="padding:30px 10px"><div class="big">💬</div>还没有留言，来写第一条吧</div>';
      $('msgPager').innerHTML = ''; return;
    }
    var pages = Math.ceil(total / MSG_PER_PAGE);
    if (msgPage > pages) msgPage = pages;
    var start = (msgPage - 1) * MSG_PER_PAGE;
    var list = roots.slice(start, start + MSG_PER_PAGE);
    $('msgList').innerHTML = list.map(function (m) { return threadHtml(m, children, 0); }).join('');
    // 分页：上一页 / 1 2 3 4 5 / 下一页
    var html = '<button data-p="' + (msgPage - 1) + '"' + (msgPage === 1 ? ' disabled' : '') + '>‹</button>';
    for (var i = 1; i <= pages; i++) {
      html += '<button data-p="' + i + '"' + (i === msgPage ? ' class="active"' : '') + '>' + i + '</button>';
    }
    html += '<button data-p="' + (msgPage + 1) + '"' + (msgPage === pages ? ' disabled' : '') + '>›</button>';
    $('msgPager').innerHTML = html;
    Array.prototype.forEach.call($('msgPager').querySelectorAll('button[data-p]'), function (b) {
      b.onclick = function () {
        var p = parseInt(b.dataset.p, 10);
        if (p < 1 || p > pages || p === msgPage) return;
        msgPage = p; paintMessages();
        $('msgWin').querySelector('.msg-body').scrollTop = 0;
      };
    });
  }
  // 留言默认只显示 10 个字，点"查看更多"展开全文（再点收起）；点"回复"锁定目标留言
  $('msgList').addEventListener('click', function (e) {
    var r = e.target.closest ? e.target.closest('.msg-reply-btn') : null;
    if (r) {
      e.preventDefault();
      var target = findMsg(r.dataset.reply);
      if (!target) { clearReply(); toast('该留言已不存在'); return; }
      replyToId = String(target.id || '');
      $('msgReplyName').textContent = target.name || '匿名';
      $('msgReplyTip').style.display = '';
      $('msgText').focus();
      return;
    }
    var a = e.target.closest ? e.target.closest('.msg-more') : null;
    if (!a) return;
    e.preventDefault();
    var box = a.parentNode, s = box.querySelector('.msg-short'), f = box.querySelector('.msg-full');
    var open = f.style.display !== 'none';
    s.style.display = open ? '' : 'none';
    f.style.display = open ? 'none' : '';
    a.textContent = open ? '查看更多' : '收起';
  });
  $('btnCancelReply').onclick = clearReply;

  $('btnMsg').onclick = openMsg;
  $('closeMsgMask').onclick = closeMsg;

  // 点桌面空白处收起所有小红叉（图标自身的点击已在别处处理）
  $('icons').addEventListener('click', function (e) {
    if (!e.target.closest || !e.target.closest('.win-icon')) clearDelMarks();
  });

  // 本机添加网址（无需后台，不上传服务器）
  function openAdd() { closeStart(); $('addWin').classList.add('show'); $('addTitle').value = ''; $('addUrl').value = ''; }
  function closeAdd() { $('addWin').classList.remove('show'); }
  $('btnAdd').onclick = openAdd;
  $('closeAdd').onclick = closeAdd;
  $('btnAddLocal').onclick = function () {
    var title = $('addTitle').value.trim(), url = NavStore.safeUrl($('addUrl').value.trim());
    if (!title) { toast('请填写名称'); return; }
    if (!url) { toast('请填写正确的网址'); return; }
    if (!NavStore.addLocalLink(title, url)) { toast('保存失败：浏览器存储不可用'); return; }
    renderDesktop(); renderStart(); closeAdd(); toast('已添加到桌面（仅本机）');
  };
  $('closeWeb').onclick = closeWeb;
  $('webRefresh').onclick = function () { if (webFrame.src) webFrame.src = webFrame.src; };
  $('webNoteRetry').onclick = function () { if (webFrame.src) webFrame.src = webFrame.src; };
  $('btnSendMsg').onclick = function () {
    var text = $('msgText').value.trim();
    if (!text) { toast('请输入留言内容'); return; }
    var name = $('msgName').value.trim();
    if (NavStore.apiUrl()) {
      NavStore.apiPost('add', { name: name, text: text, replyTo: replyToId }, function (res, err) {
        if (err) { toast(err); return; }
        $('msgText').value = ''; clearReply(); renderMessages(true); toast('留言已发表');
      });
    } else {
      var d = new Date();
      var time = (d.getMonth() + 1) + '/' + d.getDate() + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
      var list = NavStore.loadMessages();
      list.push({ id: NavStore.uid(), name: name, text: text, time: time, replyTo: replyToId });
      NavStore.saveMessages(list);
      $('msgText').value = ''; clearReply(); renderMessages(); toast('留言已发表');
    }
  };

  // 接口收集：只提交，前台不展示任何已收集列表
  $('btnAddApi').onclick = function () {
    var url = $('apiUrlInput').value.trim();
    if (!/^https?:\/\//i.test(url)) { toast('请填写以 http(s):// 开头的接口网址'); return; }
    var btn = this; btn.disabled = true;
    NavStore.apiPost('add_api', { url: url }, function (res, err) {
      btn.disabled = false;
      if (!err) {
        $('apiUrlInput').value = '';
        // 通知同浏览器已打开的后台立即刷新接口列表
        try { localStorage.setItem('mobile_nav_api_ping', String(Date.now())); } catch (e) {}
        toast('接口已提交，谢谢分享'); return;
      }
      // 失败时显示真实原因（保留输入便于重试），本机暂存一份防止丢失
      var saved = NavStore.saveApiUrl(url);
      toast('提交失败：' + err + (saved ? '（已暂存本机）' : ''));
    });
  };

  // 交互
  $('btnStart').onclick = function () { $('startMenu').classList.contains('open') ? closeStart() : openStart(); };
  $('btnSearch').onclick = function () { openStart(); $('startSearch').focus(); };
  $('btnAdmin').onclick = function () { location.href = NavStore.isAdmin() ? 'admin.html' : 'admin.html#login'; };
  $('startSearch').oninput = function () { startKeyword = this.value; renderStart(); };
  $('btnTheme').onclick = function () {
    data.settings.theme = data.settings.theme === 'dark' ? 'light' : 'dark';
    NavStore.save(data); applyTheme();
  };
  function openWp() { closeStart(); $('wpWin').classList.add('show'); renderWallpapers(); }
  function closeWp() { $('wpWin').classList.remove('show'); }
  $('btnWallpaper').onclick = openWp;
  $('closeWpMask').onclick = closeWp;

  $('btnSaveWp').onclick = function () {
    var active = $('wpGrid').querySelector('.wp-item.active');
    if (!active) { toast('请选择一张背景'); return; }
    var wp = active.dataset.wp;
    var url = $('wpUrl').value.trim();
    if (wp === 'custom' && !url) { toast('请填写图片地址'); return; }
    if (url && !/^https?:\/\//i.test(url)) { toast('图片地址需以 http(s):// 开头'); return; }
    data.settings.wallpaper = wp;
    data.settings.wallpaperUrl = url;
    NavStore.save(data); applyTheme(); closeWp(); toast('背景已更换');
  };
  $('desktop').onclick = function (e) { if (e.target === $('desktop')) closeStart(); };
  $('setWallpaper').onclick = openWp;
  $('closeMask').onclick = closeMask;

  $('btnSave').onclick = function () {
    data.settings.siteTitle = $('setTitle').value.trim() || '我的导航';
    data.settings.siteDesc = $('setDesc').value.trim();
    data.settings.msgApiUrl = $('setMsgApi').value.trim();
    var msgToken = $('setMsgToken').value.trim();
    if (msgToken) data.settings.msgApiToken = msgToken;
    var pwd = $('setPwd').value;
    if (pwd) data.settings.passwordHash = NavStore.hashPwd(pwd);
    if (!NavStore.save(data)) { toast('保存失败：浏览器存储不可用，请检查隐私模式或存储权限'); return; }
    renderHead(); $('setPwd').value = '';
    closeMask();
    NavStore.syncToServer(data, function (ok, err) { toast(ok ? '设置已保存并同步到服务器' : '设置已保存到本机（云端同步：' + (err || '未配置') + '）'); });
  };
  $('btnReset').onclick = function () {
    if (!confirm('确定恢复默认数据？你添加的导航会被清空，此操作不可撤销。')) return;
    data = NavStore.reset(); startKeyword = ''; $('startSearch').value = '';
    applyTheme(); renderHead(); renderDesktop(); renderStart(); closeMask(); toast('已恢复默认数据');
  };
  $('btnExport').onclick = function () {
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var href = URL.createObjectURL(blob);
    var a = document.createElement('a'); a.href = href;
    a.download = '导航备份_' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
    // 延迟释放，立即 revoke 在部分浏览器会中断下载
    setTimeout(function () { URL.revokeObjectURL(href); }, 1000);
    closeMask(); toast('备份文件已下载');
  };
  $('btnImport').onclick = function () { $('fileInput').click(); };
  $('fileInput').onchange = function () {
    var f = this.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      try {
        var d = JSON.parse(r.result);
        if (!d || !Array.isArray(d.links) || !Array.isArray(d.categories)) throw new Error('格式错误');
        data = d;
        if (!data.settings) data.settings = { siteTitle: '我的导航', defaultMode: 'embed', theme: 'light', passwordHash: NavStore.hashPwd('5201314a') };
        if (!Array.isArray(data.desktopIcons)) data.desktopIcons = defaultDeskIcons();
        NavStore.save(data); applyTheme(); renderHead(); renderDesktop(); renderStart(); closeMask(); toast('导入成功');
      } catch (e) { toast('导入失败：文件格式不正确'); }
    };
    r.readAsText(f); this.value = '';
  };

  applyTheme(); renderHead(); renderDesktop(); renderStart(); renderWallpapers();
  // 云端同步：启动时拉取服务器配置（有数据才覆盖），让手机端也能看到后台改动
  NavStore.syncFromServer(function (changed) {
    if (!changed) return;
    data = NavStore.load(); applyTheme(); renderHead(); renderDesktop(); renderStart(); renderWallpapers();
    $('setTitle').value = data.settings.siteTitle || '';
    $('setDesc').value = data.settings.siteDesc || '';
    $('setMsgApi').value = data.settings.msgApiUrl || '';
  });
  $('setTitle').value = data.settings.siteTitle || '';
  $('setDesc').value = data.settings.siteDesc || '';
  $('setMsgApi').value = data.settings.msgApiUrl || '';
  $('setMsgToken').value = '';
