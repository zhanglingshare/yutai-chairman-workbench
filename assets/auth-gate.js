/* 全站统一登录门 · 静态站前端入口 + 本地服务端会话配合 */
(function () {
  'use strict';
  var USER = 'allan';
  var HASH = 'ab881af957c1ec2efe0313324eceb0a7fa42ba2abc1be819f5b3c353cdeac010';
  var STORE = 'yutai_auth_v1';
  var MAX_AGE = 7 * 24 * 3600 * 1000;
  var root = document.documentElement;
  var isLoginPage = root.hasAttribute('data-auth-page');

  function readToken() {
    try {
      var t = JSON.parse(localStorage.getItem(STORE) || 'null');
      if (t && t.u === USER && t.sig === HASH && Number(t.exp) > Date.now()) return t;
    } catch (e) {}
    return null;
  }
  var authed = !!readToken();

  function hex(buf) {
    return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }
  function sha256(str) {
    if (window.crypto && crypto.subtle && window.TextEncoder) {
      return crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)).then(hex);
    }
    return Promise.reject(new Error('浏览器不支持安全校验'));
  }
  function verify(username, password) {
    var u = String(username == null ? '' : username).trim().toLowerCase();
    var p = String(password == null ? '' : password);
    if (!u || !p) return Promise.resolve(false);
    return sha256(u + ':' + p).then(function (h) { return h === HASH; }).catch(function () { return false; });
  }
  function saveToken() {
    try { localStorage.setItem(STORE, JSON.stringify({ u: USER, sig: HASH, exp: Date.now() + MAX_AGE })); } catch (e) {}
    authed = true;
  }
  function clearToken() {
    try { localStorage.removeItem(STORE); } catch (e) {}
    authed = false;
  }
  function logout() {
    clearToken();
    try {
      fetch('logout', { method: 'POST', credentials: 'same-origin' }).catch(function () {}).then(function () {
        location.href = 'login.html';
      });
    } catch (e) { location.href = 'login.html'; }
  }
  window.YUTAI_AUTH = { USER: USER, HASH: HASH, isAuthed: function () { return authed; }, verify: verify, loginLocal: saveToken, clearLocal: clearToken, logout: logout };

  if (isLoginPage) return;

  // 页面脚本执行前先藏住正文，避免登录框闪现前泄露内容
  root.classList.add('auth-checking');
  var style = document.createElement('style');
  style.id = 'authGateStyle';
  style.textContent =
    'html.auth-checking body{display:none!important}' +
    'html.auth-locked body{overflow:hidden!important}' +
    'html.auth-locked body > *:not(#authGateRoot){display:none!important}' +
    '#authGateRoot{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:24px;background:radial-gradient(1100px 620px at 50% -5%,rgba(35,98,136,.42),transparent 62%),radial-gradient(700px 420px at 85% 105%,rgba(240,180,103,.12),transparent 64%),linear-gradient(160deg,#07111a 0%,#0a1520 48%,#060d14 100%);color:#e8f3f8;font-family:"Segoe UI","Microsoft YaHei","Noto Sans SC",system-ui,sans-serif;box-sizing:border-box}' +
    '#authGateRoot *{box-sizing:border-box}' +
    '.ag-card{position:relative;width:min(408px,100%);padding:30px 30px 24px;border-radius:20px;border:1px solid rgba(103,210,244,.22);background:linear-gradient(158deg,rgba(16,32,46,.96),rgba(9,19,29,.97) 58%,rgba(7,15,23,.98));box-shadow:0 38px 110px rgba(0,0,0,.62),inset 0 1px 0 rgba(255,255,255,.07);overflow:hidden}' +
    '.ag-card:before{content:"";position:absolute;left:0;right:0;top:0;height:2px;background:linear-gradient(90deg,transparent,rgba(101,228,255,.75),rgba(255,193,114,.72),transparent)}' +
    '.ag-brand{display:flex;align-items:center;gap:11px;margin-bottom:24px}' +
    '.ag-logo{width:40px;height:40px;border-radius:12px;background:linear-gradient(150deg,#2a94c4,#166a99);display:flex;align-items:center;justify-content:center;box-shadow:0 8px 22px rgba(36,145,194,.3);flex:none}' +
    '.ag-logo svg{width:22px;height:22px}' +
    '.ag-brand b{display:block;font-size:14px;letter-spacing:.4px;color:#f2fbfe}' +
    '.ag-brand span{display:block;margin-top:2px;font-size:10.5px;color:#8299a9;letter-spacing:.4px}' +
    '.ag-kicker{display:inline-flex;align-items:center;gap:6px;padding:3px 9px;border-radius:999px;border:1px solid rgba(103,210,244,.26);background:rgba(103,210,244,.07);color:#9bdcf5;font-size:10px;font-weight:700;letter-spacing:.8px}' +
    '.ag-kicker i{width:5px;height:5px;border-radius:50%;background:#65e4ff;box-shadow:0 0 7px #65e4ff}' +
    '.ag-card h1{margin:13px 0 7px;font-size:24px;line-height:1.25;font-weight:800;letter-spacing:.4px;color:#f4fcff}' +
    '.ag-sub{margin:0 0 22px;font-size:12px;line-height:1.65;color:#8fa4b3}' +
    '.ag-field{display:block;margin-bottom:13px}' +
    '.ag-field span{display:block;margin-bottom:6px;font-size:11px;font-weight:650;color:#a9bcc9;letter-spacing:.3px}' +
    '.ag-input{width:100%;height:42px;padding:0 12px;border-radius:10px;border:1px solid rgba(255,255,255,.12);background:rgba(3,10,16,.66);color:#eff9fd;font:13px "Segoe UI","Microsoft YaHei",sans-serif;outline:none;transition:border-color .15s,box-shadow .15s}' +
    '.ag-input:focus{border-color:rgba(103,210,244,.62);box-shadow:0 0 0 3px rgba(103,210,244,.12)}' +
    '.ag-input::placeholder{color:#5e7180}' +
    '.ag-btn{width:100%;height:43px;margin-top:5px;border:0;border-radius:10px;background:linear-gradient(180deg,#ffd596,#f3b465);color:#241607;font:800 13px "Segoe UI","Microsoft YaHei",sans-serif;letter-spacing:.5px;cursor:pointer;transition:filter .15s,transform .15s}' +
    '.ag-btn:hover{filter:brightness(1.06)}' +
    '.ag-btn:active{transform:translateY(1px)}' +
    '.ag-btn:disabled{opacity:.62;cursor:wait}' +
    '.ag-err{min-height:18px;margin-top:10px;font-size:11.5px;color:#ff9b9b}' +
    '.ag-foot{margin-top:14px;padding-top:13px;border-top:1px solid rgba(255,255,255,.07);display:flex;justify-content:space-between;gap:10px;font-size:10px;color:#6d8292;line-height:1.5}' +
    '.ag-foot b{color:#9fb4c2;font-weight:600}' +
    '.ag-shake{animation:agShake .28s ease}' +
    '@keyframes agShake{0%,100%{transform:translateX(0)}25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}' +
    '@media(max-width:480px){#authGateRoot{padding:16px}.ag-card{padding:24px 20px 20px;border-radius:17px}.ag-card h1{font-size:21px}}';
  document.head.appendChild(style);

  var logoutBtn = null;
  function mountLogout() {
    if (logoutBtn || !authed || document.getElementById('yutaiLogoutBtn')) return;
    logoutBtn = document.createElement('button');
    logoutBtn.id = 'yutaiLogoutBtn';
    logoutBtn.type = 'button';
    logoutBtn.textContent = '退出登录';
    logoutBtn.title = '退出当前账号';
    logoutBtn.style.cssText = 'position:fixed;right:10px;bottom:8px;z-index:9997;padding:3px 8px;border-radius:999px;border:1px solid rgba(255,255,255,.12);background:rgba(7,17,26,.72);color:#8fa4b3;font:10px "Segoe UI","Microsoft YaHei",sans-serif;cursor:pointer;opacity:.42;transition:opacity .15s';
    logoutBtn.addEventListener('mouseenter', function () { logoutBtn.style.opacity = '1'; });
    logoutBtn.addEventListener('mouseleave', function () { logoutBtn.style.opacity = '.42'; });
    logoutBtn.addEventListener('click', logout);
    document.body.appendChild(logoutBtn);
  }

  function showGate() {
    if (document.getElementById('authGateRoot')) return;
    root.classList.remove('auth-checking');
    var wrap = document.createElement('div');
    wrap.id = 'authGateRoot';
    wrap.innerHTML =
      '<form class="ag-card" id="authGateForm" autocomplete="on" novalidate>' +
        '<div class="ag-brand"><span class="ag-logo"><svg viewBox="0 0 24 24" fill="none"><path d="M12 2.6 20 7.4v9.2L12 21.4 4 16.6V7.4L12 2.6Z" stroke="white" stroke-width="1.5" opacity=".92"/><path d="M8.2 8.4h2.1v7.2H8.2zM13.7 8.4h2.1v7.2h-2.1zM10.3 10.9h3.4v2.1h-3.4z" fill="white" opacity=".92"/></svg></span><div><b>宇泰高科云谷</b><span>董事长工作台 · 李国强</span></div></div>' +
        '<span class="ag-kicker"><i></i>安全入口</span>' +
        '<h1>登录李国强工作台</h1>' +
        '<p class="ag-sub">整个系统统一登录后访问。只读观察，不控制设备，不替代正式报警。</p>' +
        '<label class="ag-field"><span>账号</span><input class="ag-input" id="agUser" name="username" type="text" value="Allan" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="请输入账号" maxlength="40"></label>' +
        '<label class="ag-field"><span>密码</span><input class="ag-input" id="agPass" name="password" type="password" autocomplete="current-password" placeholder="请输入密码" maxlength="64"></label>' +
        '<button class="ag-btn" id="agSubmit" type="submit">进入工作台</button>' +
        '<div class="ag-err" id="agErr" role="alert"></div>' +
        '<div class="ag-foot"><span><b>只读观察</b> · 不控制设备</span><span>账号由管理员统一分配</span></div>' +
      '</form>';
    document.body.appendChild(wrap);
    root.classList.add('auth-locked');
    var form = document.getElementById('authGateForm');
    var user = document.getElementById('agUser');
    var pass = document.getElementById('agPass');
    var err = document.getElementById('agErr');
    var btn = document.getElementById('agSubmit');
    setTimeout(function () { if (pass) pass.focus(); }, 30);
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (btn.disabled) return;
      var u = user.value.trim(), p = pass.value;
      if (!u || !p) { err.textContent = '请输入账号和密码。'; return; }
      btn.disabled = true; btn.textContent = '正在验证…'; err.textContent = '';
      verify(u, p).then(function (ok) {
        if (ok) {
          saveToken();
          root.classList.remove('auth-locked');
          wrap.remove();
          location.reload();
        } else {
          btn.disabled = false; btn.textContent = '进入工作台';
          err.textContent = '账号或密码不正确，请重试。';
          var card = form;
          card.classList.remove('ag-shake'); void card.offsetWidth; card.classList.add('ag-shake');
          pass.value = ''; pass.focus();
        }
      });
    });
  }

  function init() {
    var q = location.search || '';
    if (/[?&]logout(=|&|$)/.test(q)) { clearToken(); }
    if (authed) {
      root.classList.remove('auth-checking');
      root.classList.remove('auth-locked');
      mountLogout();
    } else {
      showGate();
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();