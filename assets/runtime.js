/* 一壳三态：仅做运行态标识与配置读取；权限、邀请码、限额必须由后端强制执行 */
(function () {
  'use strict';
  var cfg = window.YUTAI_RUNTIME || { mode: 'demo', label: 'DEMO · 示范数据' };
  var mode = String(cfg.mode || 'demo').toLowerCase();
  document.documentElement.setAttribute('data-runtime', mode);

  function text() {
    if (cfg.label) return cfg.label;
    if (mode === 'trial') {
      var days = cfg.trial && cfg.trial.days ? cfg.trial.days : null;
      return 'TRIAL · 试用' + (days ? ' · ' + days + ' 天' : '');
    }
    if (mode === 'live') return 'LIVE';
    return 'DEMO · 示范数据';
  }

  function mount() {
    if (document.querySelector('#modePill')) return; // 页面自带运行态徽标时由其自行渲染，避免出现两枚互相矛盾的徽标
    if (document.querySelector('.yt-runtime-badge')) return;
    var el = document.createElement('span');
    el.className = 'yt-runtime-badge yt-runtime-' + mode;
    el.setAttribute('role', 'status');
    el.title = '当前运行态：' + mode + '（只读，不控制设备）';
    el.innerHTML = '<i></i>' + text();
    var host = document.querySelector('.top-actions') || document.querySelector('.meta') || document.querySelector('.top-right') || document.querySelector('header');
    if (host) host.insertBefore(el, host.firstChild);
  }

  function style() {
    if (document.getElementById('yt-runtime-style')) return;
    var s = document.createElement('style');
    s.id = 'yt-runtime-style';
    s.textContent =
      '.yt-runtime-badge{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:20px;' +
      'font:700 10.5px/1.2 "PingFang SC","Microsoft YaHei",sans-serif;letter-spacing:.06em;white-space:nowrap;' +
      'border:1px solid rgba(127,200,255,.35);color:#a9e3ff;background:rgba(127,200,255,.08)}' +
      '.yt-runtime-badge i{width:5px;height:5px;border-radius:50%;background:currentColor;box-shadow:0 0 7px currentColor}' +
      '.yt-runtime-trial{border-color:rgba(255,179,92,.55);color:#ffcc8a;background:rgba(255,179,92,.12)}' +
      '.yt-runtime-live{border-color:rgba(95,242,194,.45);color:#8ff4d4;background:rgba(95,242,194,.08)}';
    document.head.appendChild(s);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { style(); mount(); });
  } else { style(); mount(); }
  window.YT_RUNTIME = cfg;
})();
