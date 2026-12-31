/* 清除免费主机(3v.do/hkfree.work)在 </html> 后注入的底部广告横幅 */
(function () {
  function kill() {
    var ad = document.getElementById('three_v_ads');
    if (ad) { if (ad.parentNode) ad.parentNode.removeChild(ad); }
    if (document.body && document.body.style.paddingBottom === '54px') {
      document.body.style.paddingBottom = '';
    }
  }
  kill();
  try {
    var mo = new MutationObserver(kill);
    mo.observe(document.documentElement, { childList: true, subtree: true });
    window.addEventListener('load', kill);
    setTimeout(function () { kill(); mo.disconnect(); }, 8000);
  } catch (e) {
    var t = setInterval(kill, 100);
    setTimeout(function () { clearInterval(t); kill(); }, 8000);
  }
})();
