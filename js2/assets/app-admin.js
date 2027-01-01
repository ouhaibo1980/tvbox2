(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var data = NavStore.load();
  function defaultDeskIcons() {
    return [
      { id: 'di_msg', title: '留言板', icon: '💬', iconUrl: '', action: 'msg', url: '', order: 1 }
    ];
  }
  if (!Array.isArray(data.desktopIcons)) { data.desktopIcons = defaultDeskIcons(); NavStore.save(data); }
  var curTab = 'links', editLinkId = null, editCatId = null, editDeskId = null;

  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 1800);
  }
  function esc(s) { return NavStore.escapeHtml(s); }
  function iconHtml(l) {
    var url = (l.iconUrl || '').trim();
    if (/^https?:\/\//i.test(url)) return '<img src="' + esc(url) + '" alt="" onerror="this.style.display=\'none\'">';
    return esc(l.icon || '🌐');
  }

  // 电脑桌面风格图标：后台点选即用（系统图标 + 常用图标）
  var QUICK_ICONS = ['🖥️','💻','📁','🗑️','🌐','💽','📀','⚙️','🔧','📄','📚','🎵','🎬','🖼️','🎮','📦','💬','🔍','☁️','🛒','💰','📰','📱','🧰','📷','⭐','❤️','🔥','🚀','⚽','✈️','💡','🛠️','📺'];
  function buildQuick(boxId, inputId, afterPick) {
    var box = $(boxId); if (!box) return;
    box.innerHTML = QUICK_ICONS.map(function (x) {
      return '<button type="button" data-ic="' + esc(x) + '">' + x + '</button>';
    }).join('');
    Array.prototype.forEach.call(box.querySelectorAll('button'), function (b) {
      b.onclick = function () {
        $(inputId).value = b.dataset.ic;
        if (inputId === 'fIcon') $('fIconUrl').value = '';
        if (inputId === 'dIcon') $('dIconUrl').value = '';
        Array.prototype.forEach.call(box.querySelectorAll('button'), function (x) { x.classList.toggle('sel', x === b); });
        if (afterPick) afterPick();
      };
    });
  }
  function markQuick(boxId, icon) {
    var box = $(boxId); if (!box) return;
    Array.prototype.forEach.call(box.querySelectorAll('button'), function (x) { x.classList.toggle('sel', x.dataset.ic === icon); });
  }
  // 桌面图标预览：跟手机端桌面显示一致（图片优先，否则 emoji）
  function updateLinkPreview() {
    $('fIconPreview').innerHTML = iconHtml({ icon: $('fIcon').value, iconUrl: $('fIconUrl').value });
    $('fIconPreviewName').textContent = $('fTitle').value.trim() || '网站名称';
  }
  function updateDeskPreview() {
    $('dIconPreview').innerHTML = iconHtml({ icon: $('dIcon').value, iconUrl: $('dIconUrl').value });
    $('dIconPreviewName').textContent = $('dTitle').value.trim() || '图标名称';
  }
  buildQuick('fIconQuick', 'fIcon', updateLinkPreview);
  buildQuick('cIconQuick', 'cIcon', null);
  buildQuick('dIconQuick', 'dIcon', updateDeskPreview);
  ['fTitle', 'fIcon', 'fIconUrl'].forEach(function (id) { $(id).addEventListener('input', updateLinkPreview); });
  ['dTitle', 'dIcon', 'dIconUrl'].forEach(function (id) { $(id).addEventListener('input', updateDeskPreview); });
  $('dAction').onchange = function () { $('dUrlField').style.display = this.value === 'link' ? 'block' : 'none'; };

  function showAdmin() {
    $('loginView').style.display = 'none';
    $('adminView').style.display = 'block';
    document.body.classList.remove('login-page');
    document.documentElement.setAttribute('data-theme', data.settings.theme || 'light');
    Array.prototype.forEach.call($('adminTabs').querySelectorAll('button'), function (b) {
      b.classList.toggle('active', b.dataset.tab === curTab);
    });
    renderAll(true); // 先显示本地数据，不推送
    // 云端同步：拉取服务器配置覆盖本地，再把最终结果推上去（首台设备初始化）
    NavStore.syncFromServer(function (changed) {
      if (changed) { data = NavStore.load(); document.documentElement.setAttribute('data-theme', data.settings.theme || 'light'); renderAll(true); }
      NavStore.syncToServer(data, function () {});
    });
  }
  function showLogin() {
    $('adminView').style.display = 'none';
    $('loginView').style.display = 'block';
    document.body.classList.add('login-page');
  }

  $('loginBtn').onclick = function () {
    if (NavStore.checkPwd($('pwd').value)) { NavStore.setAdmin(true); $('pwd').value = ''; showAdmin(); }
    else { toast('密码不正确'); $('pwd').select(); }
  };
  $('pwd').onkeydown = function (e) { if (e.key === 'Enter') $('loginBtn').click(); };

  function renderAll(skipSync) {
    renderLinks(); renderCats(); renderDesk(); renderAdminMsgs(); renderSettings();
    $('headDesc').textContent = data.links.length + ' 个网站 · ' + data.categories.length + ' 个分类';
    if (!skipSync) NavStore.syncToServer(data, function () {}); // 任何改动后自动推到服务器
  }

  function renderAdminMsgs() {
    function paint(list) {
      if (!Array.isArray(list) || !list.length) { $('adminMsgList').innerHTML = '<div class="empty"><div class="big">💬</div>暂无留言</div>'; return; }
      var byId = {}, children = {};
      list.forEach(function (x) { byId[String(x.id || '')] = x; });
      list.forEach(function (x) {
        var p = String(x.replyTo || '');
        if (p && byId[p]) (children[p] = children[p] || []).push(x);
      });
      function itemHtml(m) {
        var text = String(m.text || ''), chars = Array.from(text), long = chars.length > 10;
        var body = long
          ? '<span class="msg-short">' + esc(chars.slice(0, 10).join('') + '…') + '</span>' +
            '<span class="msg-full" style="display:none">' + esc(text) + '</span>' +
            '<button type="button" class="msg-more">查看更多</button>'
          : esc(text);
        return '<div class="list-item">' +
          '<div class="ic">👤</div><div class="meta">' +
          '<b>' + esc(m.name || '匿名') + '<small style="margin-left:8px;font-weight:400">' + esc(m.time || '') + '</small></b>' +
          '<div class="msg-text">' + body + '</div>' +
          '</div><button class="btn danger sm" data-msg="' + esc(m.id) + '">删除</button></div>';
      }
      function threadHtml(m, depth) {
        if (depth > 4) return '';
        var kids = children[String(m.id || '')] || [];
        var inner = kids.map(function (c) { return threadHtml(c, depth + 1); }).join('');
        return '<div class="msg-thread">' + itemHtml(m) +
          (inner ? '<div class="msg-children">' + inner + '</div>' : '') + '</div>';
      }
      var roots = list.filter(function (m) { return !m.replyTo || !byId[String(m.replyTo)]; });
      $('adminMsgList').innerHTML = roots.slice().reverse().map(function (m) { return threadHtml(m, 0); }).join('');
      Array.prototype.forEach.call($('adminMsgList').querySelectorAll('button[data-msg]'), function (b) {
        b.onclick = function () { removeMsg(b.dataset.msg); };
      });
    }
    if (NavStore.apiUrl()) {
      $('adminMsgList').innerHTML = '<div class="hint">加载中...</div>';
      NavStore.apiGet('list', function (list, err) {
        if (err) { $('adminMsgList').innerHTML = '<div class="empty">加载失败：' + esc(err) + '</div>'; return; }
        paint(Array.isArray(list) ? list : []);
      });
    } else {
      paint(NavStore.loadMessages());
    }
  }
  // 留言默认只显示 10 个字，点"查看更多"展开全文（再点收起）
  $('adminMsgList').addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('.msg-more') : null;
    if (!a) return;
    e.preventDefault();
    var box = a.parentNode, s = box.querySelector('.msg-short'), f = box.querySelector('.msg-full');
    var open = f.style.display !== 'none';
    s.style.display = open ? '' : 'none';
    f.style.display = open ? 'none' : '';
    a.textContent = open ? '查看更多' : '收起';
  });

  // 接口收集：后台单独查看（需管理密钥；前台只提交、看不到列表）
  function renderAdminApis() {
    var box = $('adminApiList');
    box.innerHTML = '<div class="hint">加载中...</div>';
    function paint(list, note) {
      var seen = {}, merged = [];
      list.concat(NavStore.loadApis()).forEach(function (a) {
        var u = String((a && a.url) || '');
        if (u && !seen[u]) { seen[u] = 1; merged.push(a); }
      });
      var body = merged.length
        ? merged.slice().reverse().map(function (a) {
            return '<div class="list-item">' +
              '<div class="ic">🔗</div><div class="meta">' +
              '<b>接口网址 <small style="margin-left:8px;font-weight:400">' + esc(a.time || '') + '</small></b>' +
              '<div style="font-size:12px;word-break:break-all;margin-top:3px">' + esc(a.url || '') + '</div>' +
              '</div><button class="btn danger sm" data-api="' + esc(a.url || '') + '">删除</button></div>';
          }).join('')
        : '<div class="empty"><div class="big">🔗</div>暂无收集的接口</div>';
      box.innerHTML = body + '<p class="hint" style="margin-top:10px">' + esc(note || ('共 ' + merged.length + ' 条 · 已同步云端（点「刷新」可重新读取）')) + '</p>';
    }
    function failNote(err) {
      return '⚠️ 云端读取失败：' + err + '（请核对管理密钥，并确认服务器上的 message_api.php 是最新版）。当前仅显示本机暂存的数据。';
    }
    var token = (data.settings.msgApiToken || '').trim();
    NavStore.apiPost('list_apis', { token: token }, function (list, err) {
      if (!err && Array.isArray(list)) { paint(list); return; }
      var def = NavStore.defaultToken();
      if (token === def) { paint([], failNote(err)); return; }
      NavStore.apiPost('list_apis', { token: def }, function (list2, err2) {
        if (!err2 && Array.isArray(list2)) { data.settings.msgApiToken = def; NavStore.save(data); paint(list2); }
        else paint([], failNote(err2 || err));
      });
    });
  }
  $('refreshApis').onclick = renderAdminApis;
  // 切回后台/切到该标签页时自动重读，避免提交后列表一直停在旧状态
  function autoRefreshApis() { if (curTab === 'apis') renderAdminApis(); }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) autoRefreshApis(); });
  window.addEventListener('focus', autoRefreshApis);
  window.addEventListener('storage', function (e) { if (e.key === 'mobile_nav_api_ping') autoRefreshApis(); });
  // 删除收集的接口：云端和本机按网址一起删，避免刷新后又出现
  $('adminApiList').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('button[data-api]') : null;
    if (!b) return;
    var url = b.dataset.api;
    if (!confirm('删除这个接口网址？')) return;
    var local = NavStore.removeApiUrl(url);
    apiDelete('delete_api', { url: url }, function (ok, err) {
      renderAdminApis();
      toast(ok ? '已删除' : (local ? '已从本机删除（云端未同步）' : (err || '删除失败') + '（请核对管理密钥）'));
    });
  });

  // 用给定密钥删留言，失败则用服务端默认密钥重试一次（兼容旧设备空/错密钥）
  function apiDelete(action, payload, done) {
    var token = (data.settings.msgApiToken || '').trim();
    function body(t) { var o = {}; for (var k in payload) o[k] = payload[k]; o.token = t; return o; }
    NavStore.apiPost(action, body(token), function (res, err) {
      if (!err) { done(true); return; }
      var def = NavStore.defaultToken();
      if (token === def) { done(false, err); return; }
      NavStore.apiPost(action, body(def), function (res2, err2) {
        if (!err2) {
          data.settings.msgApiToken = def; NavStore.save(data);
          done(true);
        } else done(false, err2);
      });
    });
  }
  function removeMsg(id) {
    if (!confirm('删除这条留言？')) return;
    if (NavStore.apiUrl()) {
      apiDelete('delete', { id: id }, function (ok, err) {
        if (!ok) { toast((err || '删除失败') + '（请核对管理密钥）'); return; }
        renderAdminMsgs(); toast('已删除');
      });
    } else {
      NavStore.saveMessages(NavStore.loadMessages().filter(function (m) { return m.id !== id; }));
      renderAdminMsgs(); toast('已删除');
    }
  }

  // 上移 / 下移按钮（第一项禁上移，最后一项禁下移）
  function sortBtns(id, i, n) {
    return '<button class="sort-btn" data-act="up" data-id="' + esc(id) + '"' + (i === 0 ? ' disabled' : '') + ' title="上移">↑</button>' +
      '<button class="sort-btn" data-act="down" data-id="' + esc(id) + '"' + (i === n - 1 ? ' disabled' : '') + ' title="下移">↓</button>';
  }
  // 交换相邻项并重排 order，桌面/开始菜单顺序会跟着变
  function moveItem(type, id, dir) {
    var arr = type === 'link' ? data.links : type === 'cat' ? data.categories : data.desktopIcons;
    arr.sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
    var i = -1;
    for (var k = 0; k < arr.length; k++) { if (arr[k].id === id) { i = k; break; } }
    var j = i + dir;
    if (i < 0 || j < 0 || j >= arr.length) { toast(dir < 0 ? '已经在最上面了' : '已经在最下面了'); return; }
    var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    arr.forEach(function (x, n) { x.order = n; });
    NavStore.save(data); renderAll(); toast(dir < 0 ? '已上移' : '已下移');
  }

  function renderLinks() {
    var catName = {};
    data.categories.forEach(function (c) { catName[c.id] = c.name; });
    var links = data.links.slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
    if (!links.length) { $('linkList').innerHTML = '<div class="empty"><div class="big">📭</div>还没有网站，点右上角添加</div>'; return; }
    var html = '';
    links.forEach(function (l, i) {
      html += '<div class="list-item">' +
        '<div class="ic">' + iconHtml(l) + '</div>' +
        '<div class="meta"><b>' + esc(l.title) + '</b><small>' + esc(catName[l.categoryId] || '未分类') + ' · ' + esc(l.url) + '</small></div>' +
        '<div class="ops">' + sortBtns(l.id, i, links.length) +
        '<button class="btn ghost sm" data-act="edit" data-id="' + esc(l.id) + '">改</button>' +
        '<button class="btn danger sm" data-act="del" data-id="' + esc(l.id) + '">删</button></div></div>';
    });
    $('linkList').innerHTML = html;
    bindOps($('linkList'), 'link');
  }

  function renderCats() {
    if (!data.categories.length) { $('catList').innerHTML = '<div class="empty"><div class="big">📂</div>还没有分类</div>'; return; }
    var count = {};
    data.links.forEach(function (l) { count[l.categoryId] = (count[l.categoryId] || 0) + 1; });
    var cats = data.categories.slice().sort(function (a, b) { return a.order - b.order; });
    $('catList').innerHTML = cats.map(function (c, i) {
      return '<div class="list-item"><div class="ic">' + esc(c.icon || '📁') + '</div>' +
        '<div class="meta"><b>' + esc(c.name) + '</b><small>' + (count[c.id] || 0) + ' 个网站</small></div>' +
        '<div class="ops">' + sortBtns(c.id, i, cats.length) +
        '<button class="btn ghost sm" data-act="edit" data-id="' + esc(c.id) + '">改</button>' +
        '<button class="btn danger sm" data-act="del" data-id="' + esc(c.id) + '">删</button></div></div>';
    }).join('');
    bindOps($('catList'), 'cat');
  }

  var ACTION_TXT = { msg: '留言板', settings: '设置', admin: '后台管理', link: '打开网址' };
  function renderDesk() {
    var arr = data.desktopIcons.slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
    if (!arr.length) { $('deskList').innerHTML = '<div class="empty"><div class="big">🖥️</div>还没有桌面图标，点右上角添加</div>'; return; }
    $('deskList').innerHTML = arr.map(function (d, i) {
      var sub = ACTION_TXT[d.action] || '打开网址';
      if (d.action === 'link' && d.url) sub += ' · ' + d.url;
      return '<div class="list-item"><div class="ic">' + iconHtml(d) + '</div>' +
        '<div class="meta"><b>' + esc(d.title) + '</b><small>' + esc(sub) + '</small></div>' +
        '<div class="ops">' + sortBtns(d.id, i, arr.length) +
        '<button class="btn ghost sm" data-act="edit" data-id="' + esc(d.id) + '">改</button>' +
        '<button class="btn danger sm" data-act="del" data-id="' + esc(d.id) + '">删</button></div></div>';
    }).join('');
    bindOps($('deskList'), 'desk');
  }

  function bindOps(container, type) {
    Array.prototype.forEach.call(container.querySelectorAll('button[data-act]'), function (b) {
      b.onclick = function () {
        var id = b.dataset.id, act = b.dataset.act;
        if (act === 'up' || act === 'down') { moveItem(type, id, act === 'up' ? -1 : 1); return; }
        if (act === 'del') {
          if (!confirm('确定删除？此操作不可撤销。')) return;
          if (type === 'link') data.links = data.links.filter(function (x) { return x.id !== id; });
          else if (type === 'cat') {
            data.categories = data.categories.filter(function (x) { return x.id !== id; });
            data.links.forEach(function (l) { if (l.categoryId === id) l.categoryId = ''; });
          } else data.desktopIcons = data.desktopIcons.filter(function (x) { return x.id !== id; });
          NavStore.save(data); renderAll(); toast('已删除');
        } else {
          if (type === 'link') openLinkForm(id);
          else if (type === 'cat') openCatForm(id);
          else openDeskForm(id);
        }
      };
    });
  }

  function renderSettings() {
    $('sTitle').value = data.settings.siteTitle || '';
    $('sDesc').value = data.settings.siteDesc || '';
    $('sTheme').value = data.settings.theme || 'light';
    $('sMsgApi').value = data.settings.msgApiUrl || '';
    $('sMsgToken').value = '';
    $('sWinW').value = data.settings.winW || '';
    $('sWinH').value = data.settings.winH || '';
    $('sMsgNotice').value = data.settings.msgNotice || '';
  }

  function openMask() { $('mask').classList.add('show'); }
  function closeMask() { $('mask').classList.remove('show'); }
  $('closeMask').onclick = closeMask;
  $('mask').onclick = function (e) { if (e.target === $('mask')) closeMask(); };

  function openLinkForm(id) {
    editLinkId = id;
    $('sheetTitle').firstChild.textContent = id ? '编辑网站 ' : '添加网站 ';
    $('linkForm').style.display = 'block'; $('catForm').style.display = 'none'; $('deskForm').style.display = 'none';
    var l = id ? data.links.filter(function (x) { return x.id === id; })[0] : null;
    $('fTitle').value = l ? l.title : '';
    $('fUrl').value = l ? l.url : '';
    $('fDesc').value = l ? (l.desc || '') : '';
    $('fIcon').value = l ? (l.icon || '') : '';
    markQuick('fIconQuick', $('fIcon').value);
    $('fIconUrl').value = l ? (l.iconUrl || '') : '';
    $('fCat').innerHTML = '<option value="">未分类</option>' + data.categories.slice().sort(function (a, b) { return a.order - b.order; }).map(function (c) {
      return '<option value="' + esc(c.id) + '">' + esc(c.icon + ' ' + c.name) + '</option>';
    }).join('');
    $('fCat').value = l ? (l.categoryId || '') : (data.categories[0] ? data.categories[0].id : '');
    updateLinkPreview();
    openMask();
  }

  function openCatForm(id) {
    editCatId = id;
    $('sheetTitle').firstChild.textContent = id ? '编辑分类 ' : '添加分类 ';
    $('linkForm').style.display = 'none'; $('catForm').style.display = 'block'; $('deskForm').style.display = 'none';
    var c = id ? data.categories.filter(function (x) { return x.id === id; })[0] : null;
    $('cName').value = c ? c.name : '';
    $('cIcon').value = c ? (c.icon || '') : '';
    markQuick('cIconQuick', $('cIcon').value);
    openMask();
  }

  function openDeskForm(id) {
    editDeskId = id;
    $('sheetTitle').firstChild.textContent = id ? '编辑桌面图标 ' : '添加桌面图标 ';
    $('linkForm').style.display = 'none'; $('catForm').style.display = 'none'; $('deskForm').style.display = 'block';
    var d = id ? data.desktopIcons.filter(function (x) { return x.id === id; })[0] : null;
    $('dTitle').value = d ? d.title : '';
    $('dIcon').value = d ? (d.icon || '') : '';
    markQuick('dIconQuick', $('dIcon').value);
    $('dIconUrl').value = d ? (d.iconUrl || '') : '';
    $('dAction').value = d ? (d.action || 'pc') : 'pc';
    $('dUrl').value = d ? (d.url || '') : '';
    $('dUrlField').style.display = $('dAction').value === 'link' ? 'block' : 'none';
    updateDeskPreview();
    openMask();
  }

  $('addLink').onclick = function () { openLinkForm(null); };
  $('addCat').onclick = function () { openCatForm(null); };
  $('addDesk').onclick = function () { openDeskForm(null); };

  $('saveLink').onclick = function () {
    var title = $('fTitle').value.trim();
    var url = NavStore.safeUrl($('fUrl').value);
    if (!title) { toast('请填写网站名称'); return; }
    if (!url) { toast('网址格式不正确'); return; }
    if (editLinkId) {
      data.links.forEach(function (l) {
        if (l.id === editLinkId) {
          l.title = title; l.url = url; l.desc = $('fDesc').value.trim();
          l.icon = $('fIcon').value.trim(); l.iconUrl = $('fIconUrl').value.trim(); l.categoryId = $('fCat').value; l.mode = 'embed';
        }
      });
    } else {
      data.links.push({ id: NavStore.uid(), title: title, url: url, desc: $('fDesc').value.trim(),
        icon: $('fIcon').value.trim(), iconUrl: $('fIconUrl').value.trim(), categoryId: $('fCat').value, mode: 'embed',
        order: data.links.length });
    }
    NavStore.save(data); closeMask(); renderAll(); toast('已保存');
  };

  $('saveCat').onclick = function () {
    var name = $('cName').value.trim();
    if (!name) { toast('请填写分类名称'); return; }
    if (editCatId) {
      data.categories.forEach(function (c) {
        if (c.id === editCatId) { c.name = name; c.icon = $('cIcon').value.trim(); }
      });
    } else {
      data.categories.push({ id: NavStore.uid(), name: name, icon: $('cIcon').value.trim(), order: data.categories.length });
    }
    NavStore.save(data); closeMask(); renderAll(); toast('已保存');
  };

  $('saveDesk').onclick = function () {
    var title = $('dTitle').value.trim();
    if (!title) { toast('请填写图标名称'); return; }
    var action = $('dAction').value;
    var url = action === 'link' ? NavStore.safeUrl($('dUrl').value) : '';
    if (action === 'link' && !url) { toast('网址格式不正确'); return; }
    var fields = { title: title, icon: $('dIcon').value.trim(), iconUrl: $('dIconUrl').value.trim(), action: action, url: url };
    if (editDeskId) {
      data.desktopIcons.forEach(function (d) {
        if (d.id === editDeskId) { for (var k in fields) d[k] = fields[k]; }
      });
    } else {
      var nd = { id: NavStore.uid(), order: data.desktopIcons.length };
      for (var k2 in fields) nd[k2] = fields[k2];
      data.desktopIcons.push(nd);
    }
    NavStore.save(data); closeMask(); renderAll(); toast('已保存');
  };

  Array.prototype.forEach.call($('adminTabs').querySelectorAll('button'), function (b) {
    b.onclick = function () {
      curTab = b.dataset.tab;
      Array.prototype.forEach.call($('adminTabs').querySelectorAll('button'), function (x) { x.classList.toggle('active', x === b); });
      ['links', 'cats', 'desk', 'msgs', 'apis', 'settings'].forEach(function (t) { $('tab-' + t).style.display = t === curTab ? 'block' : 'none'; });
      if (curTab === 'apis') renderAdminApis();
    };
  });

  $('saveSettings').onclick = function () {
    data.settings.siteTitle = $('sTitle').value.trim() || '我的导航';
    data.settings.siteDesc = $('sDesc').value.trim();
    data.settings.theme = $('sTheme').value;
    data.settings.msgApiUrl = $('sMsgApi').value.trim();
    data.settings.msgNotice = $('sMsgNotice').value.trim();
    var msgToken = $('sMsgToken').value.trim();
    if (msgToken) data.settings.msgApiToken = msgToken;
    var winW = parseInt($('sWinW').value, 10), winH = parseInt($('sWinH').value, 10);
    if (winW >= 40 && winW <= 100) data.settings.winW = winW;
    else delete data.settings.winW;
    if (winH >= 40 && winH <= 100) data.settings.winH = winH;
    else delete data.settings.winH;
    if (!NavStore.save(data)) { toast('保存失败：浏览器存储不可用'); return; }
    document.documentElement.setAttribute('data-theme', data.settings.theme);
    renderSettings();
    NavStore.syncToServer(data, function (ok, err) { toast(ok ? '设置已保存并同步到服务器' : '设置已保存到本机（云端同步：' + (err || '未配置') + '）'); });
  };

  $('btnChangePwd').onclick = function () {
    var oldPwd = $('pwdOld').value, newPwd = $('pwdNew').value.trim();
    if (!oldPwd) { toast('请输入当前密码'); return; }
    if (!NavStore.checkPwd(oldPwd)) { toast('当前密码不正确'); return; }
    if (!newPwd) { toast('请输入新密码'); return; }
    if (newPwd.length < 4) { toast('新密码至少 4 位'); return; }
    data.settings.passwordHash = NavStore.hashPwd(newPwd);
    NavStore.save(data);
    $('pwdOld').value = ''; $('pwdNew').value = '';
    NavStore.syncToServer(data, function () {});
    toast('密码已修改，下次登录请用新密码');
  };
  $('clearMsgs').onclick = function () {
    if (!confirm('确定清空全部留言？此操作不可撤销。')) return;
    if (NavStore.apiUrl()) {
      apiDelete('clear', {}, function (ok, err) {
        if (!ok) { toast((err || '清空失败') + '（请核对管理密钥）'); return; }
        renderAdminMsgs(); toast('留言已清空');
      });
    } else {
      NavStore.saveMessages([]); renderAdminMsgs(); toast('留言已清空');
    }
  };
  $('logoutBtn').onclick = function () { NavStore.setAdmin(false); showLogin(); };
  $('expBtn').onclick = function () {
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var href = URL.createObjectURL(blob);
    var a = document.createElement('a'); a.href = href;
    a.download = '导航备份_' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
    // 延迟释放，立即 revoke 在部分浏览器会中断下载
    setTimeout(function () { URL.revokeObjectURL(href); }, 1000);
    toast('备份已下载');
  };
  $('impBtn').onclick = function () { $('impFile').click(); };
  $('impFile').onchange = function () {
    var f = this.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      try {
        var d = JSON.parse(r.result);
        if (!d || !Array.isArray(d.links) || !Array.isArray(d.categories)) throw new Error('bad');
        data = d;
        if (!Array.isArray(data.desktopIcons)) data.desktopIcons = defaultDeskIcons();
        NavStore.save(data); renderAll(); toast('导入成功');
      } catch (e) { toast('导入失败：文件格式不正确'); }
    };
    r.readAsText(f); this.value = '';
  };
  $('resetBtn').onclick = function () {
    if (!confirm('确定恢复默认数据？所有网站和分类会被清空，此操作不可撤销。')) return;
    data = NavStore.reset(); renderAll(); toast('已恢复默认数据');
  };

  if (NavStore.isAdmin()) showAdmin();
  else { showLogin(); if (location.hash === '#login') $('pwd').focus(); }
})();
