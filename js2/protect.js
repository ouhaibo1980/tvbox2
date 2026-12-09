/* 基础防护：禁用右键菜单、查看源码/调试快捷键、文本选择与图片拖动。
   注意：纯前端只能拦住普通访客；直接请求 .html 或抓包仍能拿到源码，
   这是静态站点的固有特性，前端脚本无法真正隐藏源代码。 */
(function () {
  'use strict';

  // 后台是管理员自己用，保留文字可选，方便复制网址/密钥
  var isAdmin = /admin\.html/i.test(location.href);

  // 表单元素放行：输入框需要正常的复制、粘贴、右键菜单
  function isForm(el) {
    while (el && el.nodeType === 1) {
      var t = el.tagName;
      if (t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT') return true;
      if (el.isContentEditable) return true;
      el = el.parentNode;
    }
    return false;
  }

  // 1) 注入样式：禁长按菜单/文字选中/图片拖动（输入框除外）
  var css = '';
  if (!isAdmin) {
    css += 'html,body{-webkit-touch-callout:none;-webkit-user-select:none;-khtml-user-select:none;-moz-user-select:none;-ms-user-select:none;user-select:none}';
    css += 'input,textarea,select,[contenteditable],[contenteditable="true"]{-webkit-touch-callout:default;-webkit-user-select:text;user-select:text}';
  }
  css += 'img,a{-webkit-user-drag:none;user-drag:none}';
  var style = document.createElement('style');
  style.type = 'text/css';
  if (style.styleSheet) { style.styleSheet.cssText = css; }
  else { style.appendChild(document.createTextNode(css)); }
  (document.head || document.documentElement).appendChild(style);

  // 2) 禁用右键菜单（输入框内放行）
  document.addEventListener('contextmenu', function (e) {
    if (isForm(e.target)) return;
    e.preventDefault();
    if (e.stopPropagation) e.stopPropagation();
    return false;
  }, false);

  // 3) 禁止选中文本、拖动图片（后台不限制选中）
  document.addEventListener('selectstart', function (e) {
    if (!isAdmin && !isForm(e.target)) e.preventDefault();
  });
  document.addEventListener('dragstart', function (e) {
    if (e.target && e.target.tagName === 'IMG') e.preventDefault();
  });

  // 4) 禁用查看源码 / 开发者工具快捷键
  document.addEventListener('keydown', function (e) {
    var k = (e.key || '').toLowerCase();
    var mod = e.ctrlKey || e.metaKey;
    var shift = e.shiftKey;
    var block = false;

    if (e.keyCode === 123 || k === 'f12') block = true;                          // F12
    if (mod && !e.altKey && !shift && (k === 'u' || k === 's')) block = true;    // Ctrl+U 查看源码 / Ctrl+S 保存网页
    if (mod && shift && !e.altKey) {
      if (k === 'i' || k === 'j' || k === 'c' || k === 'k' || k === 'u') block = true; // 检查元素 / 控制台
    }
    if (e.metaKey && e.altKey && (k === 'i' || k === 'j' || k === 'c' || k === 'u')) block = true; // Mac

    if (block && !isForm(e.target)) {
      e.preventDefault();
      if (e.stopPropagation) e.stopPropagation();
      return false;
    }
  }, false);
})();
