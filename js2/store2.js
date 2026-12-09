/* 本地数据存储层 —— 所有导航数据保存在浏览器 localStorage */
(function (global) {
  'use strict';

  var KEY = 'mobile_nav_hub_v1';
  var MSG_KEY = 'mobile_nav_messages_v1';
  var API_KEY = 'mobile_nav_apis_v1';      // 接口收集：云端不可用时暂存本机
  var SESSION_KEY = 'mobile_nav_admin_session';
  var SYNC_KEY = 'mobile_nav_config_synced';   // 是否已从服务器拉取过配置
  var SYNC_SNAPSHOT_KEY = 'mobile_nav_config_synced_snapshot';  // 上次与服务器一致的数据快照（相同内容不再上传）
  // 本机随手添加/删除的桌面图标：独立存储，永不进 data、永不同步服务器
  var LOCAL_LINKS_KEY = 'mobile_nav_local_links_v1';
  var LOCAL_HIDDEN_KEY = 'mobile_nav_local_hidden_v1';
  var DEFAULT_MSG_API = 'https://xn--fiq4mo5s.nxog.top/zm/%E7%95%99%E8%A8%80/message_api.php';
  var DEFAULT_CFG_TOKEN = 'change_me_please';  // 配置/留言接口管理密钥（与服务端 $ADMIN_TOKEN 一致）

  function uid() {
    return 'id_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  // 已下线的"此电脑"图标：老数据或云端配置里若还留着，统一剔除
  function stripPcIcon(list) {
    return (Array.isArray(list) ? list : []).filter(function (d) {
      return d && d.id !== 'di_pc' && d.action !== 'pc';
    });
  }

  function defaultData() {
    return {
      settings: {
        siteTitle: '我的导航',
        siteDesc: '常用网站，一触即达',
        defaultMode: 'embed',   // embed | external
        theme: 'light',         // light | dark
        wallpaper: 'blue',      // 壁纸预设名或 custom
        wallpaperUrl: '',       // 自定义壁纸地址
        msgApiUrl: DEFAULT_MSG_API,  // 留言接口地址（默认云端，留言跨设备同步）
        msgApiToken: DEFAULT_CFG_TOKEN,  // 管理密钥（与服务端 $ADMIN_TOKEN 一致）
        msgNotice: '如果有好用的接口，收集采纳并发布到多仓',  // 留言板滚动公告（后台可改，留空则不显示）
        passwordHash: hashPwd('5201314a')  // 等于 h_c0cy5l
      },
      // 桌面左侧固定图标：由后台管理，可增删改、换图标、上下排序
      desktopIcons: [
        { id: 'di_msg', title: '留言板', icon: '💬', iconUrl: '', action: 'msg', url: '', order: 1 }
      ],
      categories: [
        { id: 'cat_daily', name: '常用', icon: '⭐', order: 0 }
      ],
      // 内置网址（恢复默认数据时写入，不依赖服务器配置）
      links: [
        { id: 'id_mxbzy83t_30ra0u', title: '接口解密', url: 'https://xn--fiq4mo5s.nxog.top/zm/%E7%95%99%E8%A8%80/api/jm/', desc: '', icon: '🗑️', iconUrl: '', categoryId: 'cat_daily', mode: 'embed', order: 0 },
        { id: 'id_mxbw97wc_a413ag', title: 'aes解密', url: 'https://xn--fiq4mo5s.nxog.top/zm/%E7%95%99%E8%A8%80/api/aes.html', desc: '搜索引擎', icon: '📁', iconUrl: '', categoryId: 'cat_daily', mode: 'embed', order: 1 },
        { id: 'id_mxbyqpbk_j343o4', title: '自己代理', url: 'https://ogkk.nxog.fun/og.php', desc: '', icon: '🌐', iconUrl: '', categoryId: 'cat_daily', mode: 'embed', order: 2 },
        { id: 'id_mxbz6lds_ife7ef', title: 'base64', url: 'https://xn--fiq4mo5s.nxog.top/zm/%E7%95%99%E8%A8%80/api/base64', desc: '', icon: '⚙️', iconUrl: '', categoryId: 'cat_daily', mode: 'embed', order: 3 },
        { id: 'id_mxbza8g8_8ruqvh', title: 'Gzip加解密', url: 'https://xn--fiq4mo5s.nxog.top/zm/%E7%95%99%E8%A8%80/api/Gzip%E5%8A%A0%E5%AF%86%E8%A7%A3%E5%AF%86', desc: '', icon: '🎮', iconUrl: '', categoryId: 'cat_daily', mode: 'embed', order: 4 },
        { id: 'id_mxbzn7a8_ntr4oy', title: '图标生成', url: 'https://xn--fiq4mo5s.nxog.top/zm/%E7%95%99%E8%A8%80/api/%E5%9B%BE%E6%A0%87', desc: '', icon: '🖼️', iconUrl: '', categoryId: 'cat_daily', mode: 'embed', order: 5 },
        { id: 'id_mxbzpc49_kbhokc', title: '在线TXT转M3U格式', url: 'https://xn--fiq4mo5s.nxog.top/zm/%E7%95%99%E8%A8%80/api/%E5%9C%A8%E7%BA%BFTXT%E8%BD%ACM3U%E6%A0%BC%E5%BC%8F.html', desc: '', icon: '🎬', iconUrl: '', categoryId: 'cat_daily', mode: 'embed', order: 6 },
        { id: 'id_mxbzq0zc_c1uw0t', title: '在线删除所有回车', url: 'https://xn--fiq4mo5s.nxog.top/zm/%E7%95%99%E8%A8%80/api/%E5%9C%A8%E7%BA%BF%E5%88%A0%E9%99%A4%E6%89%80%E6%9C%89%E5%9B%9E%E8%BD%A6.html', desc: '', icon: '🛠️', iconUrl: '', categoryId: 'cat_daily', mode: 'embed', order: 7 },
        { id: 'id_mxc04ai8_lq3o87', title: '高清壁纸', url: 'https://xn--fiq4mo5s.nxog.top/zm/%E7%95%99%E8%A8%80/api/%E5%A3%81%E7%BA%B8', desc: '', icon: '📚', iconUrl: '', categoryId: 'cat_daily', mode: 'embed', order: 8 }
      ]
    };
  }

  function hashPwd(str) {
    var h = 0;
    str = String(str || '');
    for (var i = 0; i < str.length; i++) {
      h = ((h << 5) - h + str.charCodeAt(i)) | 0;
    }
    return 'h_' + (h >>> 0).toString(36);
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) {
        var d = defaultData();
        save(d);
        return d;
      }
      var data = JSON.parse(raw);
      if (!data.settings) data.settings = defaultData().settings;
      // 老数据可能没有管理密钥，补默认值（否则删除留言会报"管理密钥不正确"）
      if (!data.settings.msgApiToken) data.settings.msgApiToken = DEFAULT_CFG_TOKEN;
      // 老数据没有公告字段时补默认文案；后台清空（''）则保持空，不显示
      if (data.settings.msgNotice === undefined) data.settings.msgNotice = defaultData().settings.msgNotice;
      if (!Array.isArray(data.categories)) data.categories = [];
      if (!Array.isArray(data.links)) data.links = [];
      // 老数据没有桌面图标时补上默认（留言板）；并剔除已下线的"此电脑"
      if (!Array.isArray(data.desktopIcons)) data.desktopIcons = defaultData().desktopIcons;
      data.desktopIcons = stripPcIcon(data.desktopIcons);
      return data;
    } catch (e) {
      return defaultData();
    }
  }

  function save(data) {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      return true;
    } catch (e) {
      return false;
    }
  }

  function reset() {
    var d = defaultData();
    save(d);
    return d;
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function safeUrl(u) {
    u = String(u || '').trim();
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    try {
      var parsed = new URL(u);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
      return parsed.href;
    } catch (e) {
      return '';
    }
  }

  // 自定义壁纸：只接受 http(s)；去掉引号/反斜杠/换行，并把括号编码，
  // 保证拼进 CSS url("") 后不会被截断成额外声明
  function cssUrl(u) {
    u = String(u || '').trim();
    if (!/^https?:\/\//i.test(u)) return '';
    u = u.replace(/["'\\\r\n]/g, '')
         .replace(/[()]/g, function (c) { return c === '(' ? '%28' : '%29'; });
    return 'url("' + u + '")';
  }

  function loadMessages() {
    try {
      var raw = localStorage.getItem(MSG_KEY);
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }

  function saveMessages(list) {
    try { localStorage.setItem(MSG_KEY, JSON.stringify(list)); return true; }
    catch (e) { return false; }
  }

  // 接口收集：云端接口不可用时暂存本机（后台同浏览器可查看）
  function loadApis() {
    try {
      var raw = localStorage.getItem(API_KEY);
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }
  function saveApiUrl(url) {
    var list = loadApis(), d = new Date();
    list.push({
      id: uid(), url: url,
      time: (d.getMonth() + 1) + '/' + d.getDate() + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2)
    });
    try { localStorage.setItem(API_KEY, JSON.stringify(list)); return true; }
    catch (e) { return false; }
  }

  function removeApiUrl(url) {
    var list = loadApis();
    var next = list.filter(function (a) { return String((a && a.url) || '') !== url; });
    if (next.length === list.length) return false;
    try { localStorage.setItem(API_KEY, JSON.stringify(next)); return true; }
    catch (e) { return false; }
  }

  // ===== 本机图标（随手添加/长按删除，均不上传服务器）=====
  function loadLocalLinks() {
    try {
      var raw = localStorage.getItem(LOCAL_LINKS_KEY);
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }
  function saveLocalLinks(list) {
    try { localStorage.setItem(LOCAL_LINKS_KEY, JSON.stringify(list)); return true; }
    catch (e) { return false; }
  }
  function addLocalLink(title, url) {
    var list = loadLocalLinks();
    var item = { id: uid(), title: title, url: url, icon: '🌐', iconUrl: '', order: Date.now(), local: true };
    list.push(item);
    return saveLocalLinks(list) ? item : null;
  }
  function removeLocalLink(id) {
    var list = loadLocalLinks();
    var next = list.filter(function (l) { return l.id !== id; });
    if (next.length === list.length) return false;
    return saveLocalLinks(next);
  }
  function loadHidden() {
    try {
      var raw = localStorage.getItem(LOCAL_HIDDEN_KEY);
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }
  function saveHidden(list) {
    try { localStorage.setItem(LOCAL_HIDDEN_KEY, JSON.stringify(list)); return true; }
    catch (e) { return false; }
  }
  function hideIcon(id) {
    var list = loadHidden();
    if (list.indexOf(id) < 0) list.push(id);
    return saveHidden(list);
  }

  function apiUrl() {
    var u = ((load().settings || {}).msgApiUrl || '').trim().replace(/\/+$/, '');
    return u || DEFAULT_MSG_API;
  }

  function apiGet(action, cb) {
    var url = apiUrl();
    if (!url) { cb(null, '未配置留言接口'); return; }
    fetch(url + '?action=' + encodeURIComponent(action), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (j && j.code === 0) cb(Array.isArray(j.data) ? j.data : []); else cb(null, (j && j.msg) || '接口返回异常'); })
      .catch(function () { cb(null, '连接服务器失败'); });
  }

  function apiPost(action, payload, cb) {
    var url = apiUrl();
    if (!url) { cb(null, '未配置留言接口'); return; }
    fetch(url + '?action=' + encodeURIComponent(action), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload || {})
    })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (j && j.code === 0) cb(j.data !== undefined ? j.data : true); else cb(null, (j && j.msg) || '接口返回异常'); })
      .catch(function () { cb(null, '连接服务器失败'); });
  }

  // ===== 配置云端同步（可选）=====
  // 稳定序列化：对象键排序，避免键顺序不同被误判为"有变化"
  function stableJson(v) {
    if (Array.isArray(v)) return '[' + v.map(stableJson).join(',') + ']';
    if (v && typeof v === 'object') {
      return '{' + Object.keys(v).sort().map(function (k) {
        return JSON.stringify(k) + ':' + stableJson(v[k]);
      }).join(',') + '}';
    }
    return JSON.stringify(v) === undefined ? 'null' : JSON.stringify(v);
  }
  function getSnapshot() { try { return localStorage.getItem(SYNC_SNAPSHOT_KEY) || ''; } catch (e) { return ''; } }
  function setSnapshot(s) { try { localStorage.setItem(SYNC_SNAPSHOT_KEY, s); } catch (e) {} }

  // 配置接口地址：从留言接口地址推导（同目录的 config_api.php），无需单独填写
  function cfgUrl() {
    var u = apiUrl();
    if (!u) return '';
    var v = u.replace(/message_api\.php\/?$/, 'config_api.php');
    if (v !== u) return v;
    // 自定义接口文件名时，按同目录推导 config_api.php
    return u.replace(/[^/]*\/?$/, 'config_api.php');
  }

  // 从服务器拉取配置，覆盖本地（服务器有数据才覆盖；空则不覆盖，避免清掉本地）
  // cb(true=已覆盖, false=未覆盖)
  function syncFromServer(cb) {
    var url = cfgUrl();
    if (!url) { cb && cb(false); return; }
    fetch(url + '?action=get', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var d = j && j.data;
        if (j && j.code === 0 && d && Array.isArray(d.links) && Array.isArray(d.categories) && d.links.length) {
          try {
            // 公开接口不返回管理密钥/密码哈希，合并时一律保留本机值，避免被云端空值冲掉
            var localSettings = (load().settings || {});
            if (!d.settings) d.settings = {};
            d.settings.passwordHash = localSettings.passwordHash || hashPwd('5201314a');
            d.settings.msgApiToken = localSettings.msgApiToken || DEFAULT_CFG_TOKEN;
            if (d.settings.msgNotice === undefined) d.settings.msgNotice = defaultData().settings.msgNotice;
            if (!Array.isArray(d.desktopIcons)) d.desktopIcons = defaultData().desktopIcons;
            d.desktopIcons = stripPcIcon(d.desktopIcons);
            // 服务器数据与本地完全一致时不覆盖、不触发重渲染，只记快照（省时且避免闪烁）
            var sig = stableJson(d);
            var same = sig === stableJson(load());
            setSnapshot(sig);
            try { sessionStorage.setItem(SYNC_KEY, '1'); } catch (e) {}
            if (same) { cb && cb(false); return; }
            localStorage.setItem(KEY, JSON.stringify(d));
            cb && cb(true);
          } catch (e) { cb && cb(false); }
        } else { cb && cb(false); }
      })
      .catch(function () { cb && cb(false); });
  }

  // 把本地配置推到服务器（需管理密钥 msgApiToken）
  // 与上次同步快照一致则直接跳过请求：服务器数据没变化就不上传，提高速度
  function syncToServer(data, cb) {
    var url = cfgUrl();
    var token = ((data.settings || {}).msgApiToken || '').trim() || DEFAULT_CFG_TOKEN;
    if (!url || !token) { cb && cb(false, '未配置接口或管理密钥'); return; }
    var sig = stableJson(data);
    // 快照可能来自"从服务器拉取"，两者内容一致即说明服务器已是这份数据
    if (sig === getSnapshot()) {
      try { sessionStorage.setItem(SYNC_KEY, '1'); } catch (e) {}
      if (cb) setTimeout(function () { cb(true); }, 0);  // 保持异步回调语义
      return;
    }
    fetch(url + '?action=save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: data, token: token })
    })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.code === 0) {
          setSnapshot(sig);   // 上传成功后记快照，下次相同内容直接跳过
          try { sessionStorage.setItem(SYNC_KEY, '1'); } catch (e) {}
          cb && cb(true);
        } else cb && cb(false, (j && j.msg) || '接口返回异常');
      })
      .catch(function () { cb && cb(false, '连接服务器失败'); });
  }

  global.NavStore = {
    KEY: KEY,
    MSG_KEY: MSG_KEY,
    SESSION_KEY: SESSION_KEY,
    uid: uid,
    hashPwd: hashPwd,
    load: load,
    save: save,
    reset: reset,
    loadMessages: loadMessages,
    saveMessages: saveMessages,
    loadApis: loadApis,
    saveApiUrl: saveApiUrl,
    removeApiUrl: removeApiUrl,
    loadLocalLinks: loadLocalLinks,
    saveLocalLinks: saveLocalLinks,
    addLocalLink: addLocalLink,
    removeLocalLink: removeLocalLink,
    loadHidden: loadHidden,
    saveHidden: saveHidden,
    hideIcon: hideIcon,
    apiUrl: apiUrl,
    apiGet: apiGet,
    apiPost: apiPost,
    cfgUrl: cfgUrl,
    defaultToken: function () { return DEFAULT_CFG_TOKEN; },
    syncFromServer: syncFromServer,
    syncToServer: syncToServer,
    escapeHtml: escapeHtml,
    safeUrl: safeUrl,
    cssUrl: cssUrl,
    isAdmin: function () { return sessionStorage.getItem(SESSION_KEY) === '1'; },
    setAdmin: function (v) {
      if (v) sessionStorage.setItem(SESSION_KEY, '1');
      else sessionStorage.removeItem(SESSION_KEY);
    },
    checkPwd: function (pwd) {
      return hashPwd(pwd) === load().settings.passwordHash;
    }
  };
})(window);
