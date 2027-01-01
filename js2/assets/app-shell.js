  // 手机端把 iframe 内容整体缩小：改这一个数即可，0.8 = 缩小 20%，1 = 原始大小
  var PHONE_SCALE = 0.8;
  var PHONE_MAX_W = 640;   // 屏宽不超过这个值才算手机

  function fitFrame() {
    var f = document.getElementById('mainFrame');
    if (window.innerWidth <= PHONE_MAX_W && PHONE_SCALE < 1) {
      // 内部按 1/缩放比 的虚拟宽度渲染，再等比缩回，视觉上正好铺满屏幕
      var pct = (100 / PHONE_SCALE) + '%';
      f.style.width = pct;
      f.style.height = pct;
      f.style.transform = 'scale(' + PHONE_SCALE + ')';
      f.style.transformOrigin = '0 0';
    } else {
      f.style.width = '100%';
      f.style.height = '100%';
      f.style.transform = 'none';
    }
  }

  fitFrame();
  window.addEventListener('resize', fitFrame);
