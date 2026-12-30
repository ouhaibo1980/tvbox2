/*
 * MacCMS 后台「视频 → 添加」页 一键采集 注入脚本（静态版，无 PHP / 无模板冲突）
 * ------------------------------------------------------------------
 * 部署：
 *   1. 把本文件 mac_collect.js 和 admin_vod_add.php 一起放到网站根目录
 *      （与 application/ 同级）。
 *   2. 编辑 application/admin/view/vod/info.html，
 *      在 </body> 前（或 <form ...> 内任意位置）加一行：
 *        <script src="/mac_collect.js"></script>
 *   3. 清 MacCMS 缓存：删除 runtime/ 目录下的缓存文件，再刷新后台。
 *   4. 进 后台 → 视频 → 添加，右上角出现「🎯 一键采集」。
 *
 * 如 admin_vod_add.php 不在网站根目录，把下面 BASE 改成实际地址即可，例如：
 *   var BASE = 'https://你的域名/子目录/admin_vod_add.php';
 */
(function () {
  if (window.__macCollectLoaded) return;
  window.__macCollectLoaded = true;

  // BASE 自动按当前域名拼，默认文件在网站根目录
  var BASE = location.protocol + '//' + location.host + '/admin_vod_add.php';

  // 搜索源（与 admin_vod_add.php 的 SOURCES 对应，只用于显示名字）
  var SRC = [
    { k: 'ogKK',  n: '欧歌' },
    { k: 'mihdr', n: '小米' },
    { k: 'wogg',  n: '玩偶' },
    { k: 'yyds',  n: '多多' }
  ];

  console.log('[MacCollect] loaded, BASE =', BASE);

  var css =
    '#macCollectBtn{position:fixed;right:18px;top:70px;z-index:99999;background:#1e9fff;color:#fff;' +
    'padding:9px 14px;border-radius:6px;cursor:pointer;font-size:13px;box-shadow:0 2px 8px rgba(0,0,0,.25);}' +
    '#macCollectPanel{position:fixed;right:18px;top:110px;z-index:99999;width:320px;background:#fff;' +
    'border:1px solid #dcdcdc;border-radius:8px;padding:12px;box-shadow:0 4px 16px rgba(0,0,0,.2);font-size:13px;}' +
    '#macCollectPanel h4{margin:0 0 8px;font-size:14px;}' +
    '#macCollectPanel input,#macCollectPanel select{width:100%;box-sizing:border-box;margin:4px 0;padding:6px;}' +
    '#macCollectPanel .go{background:#1e9fff;color:#fff;border:0;padding:7px;border-radius:5px;cursor:pointer;width:100%;margin-top:4px;}' +
    '#macCollectPanel .test{background:#eee;color:#333;border:0;padding:6px;border-radius:5px;cursor:pointer;width:100%;margin-top:4px;}' +
    '#macCollectPanel #mcMsg{margin-top:8px;color:#333;line-height:1.5;}';
  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  var btn = document.createElement('div');
  btn.id = 'macCollectBtn';
  btn.textContent = '🎯 一键采集';
  document.body.appendChild(btn);

  var panel = document.createElement('div');
  panel.id = 'macCollectPanel';
  panel.style.display = 'none';
  var opts = '';
  for (var i = 0; i < SRC.length; i++) {
    opts += '<option value="' + SRC[i].k + '">' + SRC[i].n + '</option>';
  }
  panel.innerHTML =
    '<h4>影视一键采集</h4>' +
    '<input id="mcName" placeholder="输入影视名称，如：她的涅槃日">' +
    '<select id="mcSrc"><option value="all">全部源</option>' + opts + '</select>' +
    '<button class="go" id="mcCollectGo">采集并填入</button>' +
    '<button class="test" id="mcTest">测试连接</button>' +
    '<div id="mcMsg"></div>';
  document.body.appendChild(panel);

  btn.onclick = function () {
    panel.style.display = (panel.style.display === 'none' ? 'block' : 'none');
  };

  function setMsg(txt, isErr) {
    var m = panel.querySelector('#mcMsg');
    m.style.whiteSpace = 'pre-wrap';
    m.style.color = isErr ? '#c00' : '#333';
    m.textContent = txt;
  }

  panel.querySelector('#mcTest').onclick = function () {
    var url = BASE + '?action=collect&wd=__ping__&src=all';
    setMsg('正在测试连接：\n' + url, false);
    fetch(url)
      .then(function (r) { return r.text(); })
      .then(function (t) {
        try {
          var j = JSON.parse(t);
          setMsg('✅ 连接成功！接口返回：' + (j.msg || JSON.stringify(j)), false);
        } catch (e) {
          setMsg('⚠️ 返回的不是 JSON，可能文件不对或路径错。\n实际返回前100字：\n' + t.slice(0, 100), true);
        }
      })
      .catch(function (e) {
        setMsg('❌ 无法连接：' + e + '\n请确认 admin_vod_add.php 在网站根目录，\n或修改本文件顶部的 BASE 变量。\n请求地址：' + url, true);
      });
  };

  panel.querySelector('#mcCollectGo').onclick = function () {
    var wd = panel.querySelector('#mcName').value.trim();
    var src = panel.querySelector('#mcSrc').value;
    if (!wd) { setMsg('请输入影视名称', true); return; }
    setMsg('采集中…', false);
    fetch(BASE + '?action=collect&wd=' + encodeURIComponent(wd) + '&src=' + encodeURIComponent(src))
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j.code !== 0) { setMsg('采集失败：' + j.msg, true); return; }
        var n = fillForm(j.fields || {});
        var tip = '✅ 已自动填入 ' + n + ' 个字段，请核对后点后台「保存」';
        if (j.detail) tip += '\n来源：' + j.detail;
        setMsg(tip, false);
      })
      .catch(function (e) {
        setMsg('请求出错：' + e + '\n（点「测试连接」排查接口地址）', true);
      });
  };

  function byName(n) { return document.querySelector('[name="' + n + '"]'); }
  function fillForm(fields) {
    var cnt = 0;
    for (var k in fields) {
      if (!Object.prototype.hasOwnProperty.call(fields, k)) continue;
      var v = fields[k];
      if (v == null || v === '') continue;
      var e = byName(k);
      if (!e) continue;
      if (k === 'vod_content' && window.UE && UE.getEditor && UE.getEditor('vod_content')) {
        try { UE.getEditor('vod_content').setContent(v, false); } catch (err) { e.value = v; }
      } else {
        e.value = v;
      }
      try {
        e.dispatchEvent(new Event('input', { bubbles: true }));
        e.dispatchEvent(new Event('change', { bubbles: true }));
      } catch (err) {}
      cnt++;
    }
    if (window.layui && layui.form) { try { layui.form.render(); } catch (err) {} }
    if (fields['vod_play_url']) {
      var pb = findParseBtn();
      if (pb) {
        try { pb.click(); } catch (err) {}
      } else {
        var m = panel.querySelector('#mcMsg');
        var d = document.createElement('div');
        d.style.cssText = 'color:#c00;margin-top:6px;';
        d.textContent = '⚠️ 播放地址已填入文本框，请点后台「解释/解析播放地址」按钮使其生效后再保存';
        m.appendChild(document.createElement('br'));
        m.appendChild(d);
      }
    }
    return cnt;
  }
  function findParseBtn() {
    var btns = document.querySelectorAll('button,input[type=button],a.btn');
    for (var i = 0; i < btns.length; i++) {
      var t = (btns[i].textContent || btns[i].value || '').replace(/\s/g, '');
      if (/解释|解析|展开播放|播放地址/.test(t)) return btns[i];
    }
    return null;
  }
})();
