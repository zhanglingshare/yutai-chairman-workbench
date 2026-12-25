/* 信息架构收口：老板主线 / 专业按需 · 统一页面角色与命名 */
(function(){
  'use strict';
  var ORDER = ['index.html','brief.html','decision.html','07.html','observe.html','yanpan.html','ai-test.html','strategy.html','profile.html'];
  var LABELS = {
    'index.html': { main:'00 指挥中心', tab:'00 指挥中心' },
    'brief.html': { main:'01 晨报', tab:'01 晨报' },
    'observe.html': { main:'02 技术观察', tab:'02 技术观察' },
    'yanpan.html': { main:'03 报告研判', tab:'03 报告研判' },
    'ai-test.html': { main:'04 AI能力验收', tab:'04 AI验收' },
    'strategy.html': { main:'05 战略研究', tab:'05 战略研究' },
    'decision.html': { main:'06 今日拍板', tab:'06 今日拍板' },
    '07.html': { main:'07 园区证据', tab:'07 园区证据' },
    'profile.html': { main:'李国强画像', tab:'画像' }
  };
  var META = {
    'index.html': { group:'main', label:'00 指挥中心', desc:'只看今天 1 件待拍板、PEMS 四象限与 AI 值班线', next:[['decision.html','去 06 今日拍板'],['07.html','看 07 园区证据']] },
    'brief.html': { group:'main', label:'01 晨报', desc:'三条简报：一句事实 / 一句还不能信 / 下一步找谁', next:[['decision.html','去 06 今日拍板'],['07.html','看 07 园区证据']] },
    'decision.html': { group:'main', label:'06 今日拍板', desc:'全站唯一回话处：批准 / 暂缓 / 驳回都在这里', next:[['07.html','先看 07 证据']] },
    '07.html': { group:'main', label:'07 园区证据', desc:'所有数字的只读底稿；有疑问从这里下钻', next:[['decision.html','去 06 今日拍板']] },
    'observe.html': { group:'pro', label:'02 技术观察', desc:'解释规则、边界与四态输出，不参与拍板', next:[['07.html','回 07 园区证据'],['index.html','回 00 老板主线']] },
    'ai-test.html': { group:'pro', label:'04 AI能力验收', desc:'内网模型能干什么、缺什么、要花多少钱', next:[['index.html','回 00 老板主线']] },
    'strategy.html': { group:'pro', label:'05 战略研究', desc:'100 万怎么投、先做谁、何时停；不替代今日拍板', next:[['index.html','回 00 老板主线']] },
    'profile.html': { group:'pro', label:'李国强画像', desc:'记录关注方式、分工与工作台边界', next:[['index.html','回 00 老板主线']] }
  };

  function pageKey(){
    var p = (location.pathname.split('/').pop() || 'index.html');
    if (p.indexOf('ai-test') === 0) return 'ai-test.html';
    return p;
  }
  function hrefKey(a){
    var h = (a.getAttribute('href') || '').split('?')[0].split('#')[0].split('/').pop();
    return h;
  }
  function labelFor(k){ return LABELS[k] || null; }

  function setNavLabel(a, text){
    var wnum = a.querySelector('.w11-num');
    if (wnum && a.closest('.w11-links')) wnum.remove();
    var num = a.querySelector('.num,.w11-num');
    if (num) {
      var t = null;
      for (var n = a.firstChild; n; n = n.nextSibling) {
        if (n.nodeType === 3 && n.nodeValue && n.nodeValue.trim().length > 1) { t = n; break; }
      }
      if (t) { t.nodeValue = ' ' + text + ' '; return; }
    }
    var lead = a.querySelector(':scope > i, :scope > svg');
    if (lead) {
      Array.prototype.slice.call(a.childNodes).forEach(function(n){ if (n.nodeType === 3) n.nodeValue = ''; });
      a.appendChild(document.createTextNode(text));
    } else {
      a.textContent = text;
    }
  }

  function reorder(container){
    if (!container) return;
    var links = Array.prototype.filter.call(container.children, function(el){
      return el.tagName === 'A' && hrefKey(el).indexOf('.html') > 0;
    });
    if (links.length < 4) return;
    links.sort(function(a,b){
      var ia = ORDER.indexOf(hrefKey(a)), ib = ORDER.indexOf(hrefKey(b));
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
    links.forEach(function(a){ container.appendChild(a); });
  }

  function updateNavs(){
    var containers = document.querySelectorAll('.side .nav, .tabs, header .nav, .wb-nav .wrap, .w11-links, .mobile-nav');
    Array.prototype.forEach.call(containers, function(box){
      reorder(box);
      Array.prototype.forEach.call(box.querySelectorAll('a[href]'), function(a){
        var k = hrefKey(a), l = labelFor(k);
        if (!l) return;
        var isTab = a.classList.contains('tab') || a.closest('.tabs') || a.closest('.wb-nav') || a.closest('.mobile-nav') || (a.closest('header .nav') && !a.closest('.side'));
        setNavLabel(a, isTab ? l.tab : l.main);
        a.setAttribute('title', l.main);
      });
    });
  }

  function groupSidebar(){
    var side = document.querySelector('.side');
    if (!side) return;
    var nav = side.querySelector('.nav');
    if (!nav) return;
    var labels = side.querySelectorAll('.nav-label');
    if (labels.length < 2) return;
    var firstLabel = labels[0], profileLabel = labels[1];
    firstLabel.textContent = '老板每天看';
    var pro = Array.prototype.filter.call(nav.children, function(a){
      var k = hrefKey(a);
      return k === 'observe.html' || k === 'yanpan.html' || k === 'ai-test.html' || k === 'strategy.html';
    });
    if (pro.length) {
      var lab = document.createElement('div');
      lab.className = 'nav-label';
      lab.style.marginTop = '2px';
      lab.textContent = '专业按需';
      var nav2 = document.createElement('nav');
      nav2.className = 'nav';
      nav2.setAttribute('aria-label', '专业工具');
      pro.forEach(function(a){ nav2.appendChild(a); });
      side.insertBefore(lab, profileLabel);
      side.insertBefore(nav2, profileLabel);
    }
  }

  function injectCss(){
    if (document.getElementById('iaChromeStyle')) return;
    var st = document.createElement('style');
    st.id = 'iaChromeStyle';
    st.textContent = `
.ia-rolebar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;max-width:1120px;width:calc(100% - 32px);margin:12px auto 0;padding:6px 11px;border:1px solid rgba(103,210,244,.16);border-radius:9px;background:rgba(8,18,28,.55);font:11.5px/1.5 "Segoe UI","Microsoft YaHei","Noto Sans SC",sans-serif;color:#9fb4c2;box-sizing:border-box}
.ia-rolebar.ia-shell{margin:12px 34px 0;max-width:none;width:auto}
.ia-rolebar.ia-pf{margin:12px 0 0;max-width:none;width:auto}
.ia-rolebar b{color:#e6f2f8;font-weight:650}
.ia-role-tag{display:inline-flex;align-items:center;padding:1px 7px;border-radius:999px;border:1px solid rgba(255,193,114,.4);background:rgba(255,193,114,.1);color:#ffdb9e;font-size:10px;font-weight:700;letter-spacing:.4px;flex:none}
.ia-rolebar.ia-pro .ia-role-tag{border-color:rgba(103,210,244,.35);background:rgba(103,210,244,.09);color:#9bdcf5}
.ia-role-desc{flex:1;min-width:180px;color:#8fa4b3}
.ia-role-next{color:#7f94a3}
.ia-role-next a{color:#9bdcf5;text-decoration:none;border-bottom:1px dashed rgba(155,220,245,.35);margin:0 2px}
.ia-role-next a:hover{color:#fff;border-bottom-color:#fff}
@media(max-width:760px){.ia-rolebar.ia-shell{margin:10px 14px 0}.ia-rolebar{padding:6px 9px}}
`;
    document.head.appendChild(st);
  }

  function addRoleBar(){
    var key = pageKey(), m = META[key];
    if (!m || document.querySelector('.ia-rolebar')) return;
    var main = document.querySelector('main');
    if (!main) return;
    var bar = document.createElement('div');
    bar.className = 'ia-rolebar ' + (m.group === 'main' ? 'ia-main' : 'ia-pro');
    var links = (m.next || []).map(function(it){ return '<a href="' + it[0] + '">' + it[1] + '</a>'; }).join(' · ');
    bar.innerHTML = '<span class="ia-role-tag">' + (m.group === 'main' ? '老板主线' : '专业按需') + '</span><b>' + m.label + '</b><span class="ia-role-desc">' + m.desc + '</span>' + (links ? '<span class="ia-role-next">下一步：' + links + '</span>' : '');
    if (main.classList.contains('shell')) {
      bar.classList.add('ia-shell');
      var top = main.querySelector(':scope > .topbar');
      if (top && top.nextSibling) main.insertBefore(bar, top.nextSibling); else if (top) main.appendChild(bar); else main.insertBefore(bar, main.firstChild);
    } else if (main.classList.contains('pf-main')) {
      bar.classList.add('ia-pf');
      main.insertBefore(bar, main.firstChild);
    } else {
      main.insertBefore(bar, main.firstChild);
    }
  }

  function init(){
    injectCss();
    updateNavs();
    groupSidebar();
    addRoleBar();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();