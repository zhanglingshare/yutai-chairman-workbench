/* Shared Win11 NavigationView + mobile tab behavior. Reads page from filename. */
(function(){
  'use strict';
  var path = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  if (!path || path === '') path = 'index.html';
  var page = 'index';
  if (path.indexOf('brief') === 0) page = 'brief';
  else if (path.indexOf('observe') === 0) page = 'observe';
  else if (path.indexOf('yanpan') === 0) page = 'yanpan';
  else if (path.indexOf('ai-test') === 0) page = 'ai-test';
  else if (path.indexOf('strategy') === 0) page = 'strategy';
  else if (path.indexOf('talent') === 0) page = 'talent';
  else if (path.indexOf('decision') === 0) page = 'decision';
  else if (path.indexOf('profile') === 0) page = 'profile';
  document.documentElement.classList.add('w11');
  document.body.classList.add('w11-page');
  document.body.setAttribute('data-page', page);
  if (page === 'index' || page === 'profile') return;

  var legacy = page === 'yanpan';
  var items = legacy ? [
    ['00 指挥中心','index.html','home','main'],
    ['01 晨报','brief.html','brief','main'],
    ['02 观察台','observe.html','observe','main'],
    ['03 研判室','yanpan.html','bars','main'],
    ['04 AI测试','ai-test.html','ai','main'],
    ['05 战略决策','strategy.html','trend','main'],
    ['08 未来战略需要什么人','talent.html','trend','main'],
    ['06 决策建议','decision.html','check','main'],
    ['07 园区实况','07.html','factory','main']
  ] : [
    ['00 今日结论','index.html','home','main'],
    ['01 晨报','brief.html','brief','main'],
    ['06 今日拍板','decision.html','check','main'],
    ['07 园区证据','07.html','factory','main'],
    ['02 技术观察','observe.html','observe','pro'],
    ['03 研判室','yanpan.html','bars','pro'],
    ['04 AI能力验收','ai-test.html','ai','pro'],
    ['05 战略研究','strategy.html','trend','pro'],
    ['08 未来战略需要什么人','talent.html','trend','pro']
  ];
  var icons = {
    home:'<path d="M4 10.6 12 4l8 6.6V20H4v-9.4Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M9.5 20v-6h5v6" stroke="currentColor" stroke-width="1.6"/>',
    brief:'<rect x="4" y="5" width="16" height="15" rx="2" stroke="currentColor" stroke-width="1.6"/><path d="M8 9h8M8 13h8M8 17h5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    observe:'<rect x="3.5" y="4.5" width="17" height="15" rx="2" stroke="currentColor" stroke-width="1.6"/><path d="M6.5 15.5 9.5 12l2.5 2 3-4 2.5 3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
    bars:'<path d="M5 18V9M12 18V5M19 18v-7" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M3.5 19.5h17" stroke="currentColor" stroke-width="1.4" opacity=".55"/>',
    ai:'<rect x="5" y="6" width="14" height="12" rx="2" stroke="currentColor" stroke-width="1.6"/><path d="M9 10h6M9 14h4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M12 4v2M8 4v2M16 4v2" stroke="currentColor" stroke-width="1.4" opacity=".55"/>',
    trend:'<path d="M4 19 9 9l3.4 6L15 8l5 11" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
    check:'<path d="M12 4.5 19 8v8l-7 3.5L5 16V8l7-3.5Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="m9 12 2.2 2.2L15.5 10" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
    factory:'<path d="M4 20V9l5 3V8l5 3V5l6 3v12H4Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M8 20v-4M12 20v-4M16 20v-4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    user:'<circle cx="12" cy="8.5" r="3.5" stroke="currentColor" stroke-width="1.6"/><path d="M5 20c.7-4 3.2-6 7-6s6.3 2 7 6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>'
  };
  function buildLinks(group, skipFirst){
    return items.filter(function(it){ return it[3] === group; }).slice(skipFirst ? 1 : 0).map(function(it){
      var active = (it[1] === path) || (page === 'ai-test' && it[1] === 'ai-test.html');
      if (page === 'ai-test' && path.indexOf('ai-test') === 0) active = it[1] === 'ai-test.html';
      if (legacy) return '<a class="w11-link'+(active?' active':'')+'" href="'+it[1]+'"><svg viewBox="0 0 24 24" fill="none">'+icons[it[2]]+'</svg>'+it[0]+(it[1]==='decision.html'?'<span class="w11-num">01</span>':it[1]==='07.html'?'<span class="w11-num">07</span>':'')+'</a>';
      return '<a class="w11-link'+(active?' active':'')+'" href="'+it[1]+'" title="'+it[0]+'"><svg viewBox="0 0 24 24" fill="none">'+icons[it[2]]+'</svg>'+it[0]+'</a>';
    }).join('');
  }
  var nav = document.createElement('aside');
  nav.className = 'w11-nav';
  nav.setAttribute('aria-label','工作台导航');
  nav.innerHTML =
    '<div class="w11-brand"><div class="w11-brandmark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M12 2.6 20 7.4v9.2L12 21.4 4 16.6V7.4L12 2.6Z" stroke="white" stroke-width="1.5" opacity=".9"/><path d="M8.2 8.4h2.1v7.2H8.2zM13.7 8.4h2.1v7.2h-2.1zM10.3 10.9h3.4v2.1h-3.4z" fill="white" opacity=".92"/></svg></div><div class="w11-brandtext"><b>宇泰高科云谷</b><span>董事长工作台 · 李国强</span></div></div>'+
    '<a class="w11-search" href="index.html"><svg width="14" height="14" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="6.5" stroke="currentColor" stroke-width="1.6"/><path d="m16 16 4.2 4.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg><span>搜索页面、证据</span><kbd>Ctrl K</kbd></a>'+
    (legacy
      ? '<div class="w11-navlabel">工作台</div><nav class="w11-links" aria-label="页面切换">'+buildLinks('main', false)+'</nav>'
      : '<div class="w11-navlabel">老板每天看</div><nav class="w11-links" aria-label="老板主线">'+buildLinks('main', false)+'</nav><div class="w11-navlabel" style="margin-top:4px">专业按需</div><nav class="w11-links" aria-label="专业工具">'+buildLinks('pro')+'</nav>')+
    '<div class="w11-navlabel" style="margin-top:4px">'+ (legacy ? '董事长' : '董事长') +'</div><nav class="w11-links" aria-label="人物画像"><a class="w11-link" href="profile.html"><svg viewBox="0 0 24 24" fill="none">'+icons.user+'</svg>李国强画像'+(legacy?'<span class="w11-num">002</span>':'')+'</a></nav>'+
    '<div class="w11-spacer"></div>'+
    '<div class="w11-status"><b><i></i>只读观察</b>不自动控制设备 · 不替代正式报警</div>'+
    '<div class="w11-profile"><div class="w11-avatar"><img src="assets/people/li-guoqiang-cutout.webp" alt="李国强"></div><div><b>李国强</b><span>董事长 · 宇泰高科</span></div></div>';
  document.body.insertBefore(nav, document.body.firstChild);

  function centerActive(){
    var el = document.querySelector('.tabs .tab.active');
    if (el && window.innerWidth <= 900 && el.scrollIntoView) {
      try { el.scrollIntoView({inline:'center', block:'nearest'}); } catch(e){}
    }
  }
  window.addEventListener('load', centerActive);
  window.addEventListener('resize', function(){ if(window.innerWidth<=900) centerActive(); });

  // Some pages used bespoke nav markup; inject the same mobile tab strip there.
  if (page === 'decision' || page === 'yanpan' || page === 'strategy') {
    var mobileTabs = document.createElement('nav');
    mobileTabs.className = 'w11-mobiletabs';
    mobileTabs.setAttribute('aria-label','手机页面切换');
    mobileTabs.innerHTML = items.map(function(it){
      var active = (it[1] === path) || (page === 'ai-test' && it[1] === 'ai-test.html');
      return '<a'+(active?' class="active"':'')+' href="'+it[1]+'">'+it[0]+'</a>';
    }).join('') + '<a'+(page === 'profile'?' class="active"':'')+' href="profile.html">'+(legacy?'李国强画像':'画像')+'</a>';
    if (page === 'decision') {
      var topbar = document.querySelector('.top');
      if (topbar) topbar.parentNode.insertBefore(mobileTabs, topbar.nextSibling);
    } else if (page === 'strategy') {
      var sTop = document.querySelector('.topbar');
      if (sTop) sTop.parentNode.insertBefore(mobileTabs, sTop.nextSibling);
    } else {
      var appTop = document.querySelector('#app .top');
      if (appTop) appTop.parentNode.insertBefore(mobileTabs, appTop.nextSibling);
    }
    var activeTab = mobileTabs.querySelector('.active');
    window.addEventListener('load', function(){ if(activeTab && window.innerWidth<=900){ try{ activeTab.scrollIntoView({inline:'center',block:'nearest'}); }catch(e){} } });
  }


  function markHScroll(){
    if (window.innerWidth > 900) return;
    var nodes = document.querySelectorAll('.heat-wrap,.table-wrap,.vtable,.data');
    Array.prototype.forEach.call(nodes, function(el){
      if (el.scrollWidth > el.clientWidth + 8 && !el.getAttribute('data-w11-hint')) {
        el.setAttribute('data-w11-hint','1');
        var d = document.createElement('div');
        d.className = 'w11-scrollhint';
        d.textContent = '左右滑动查看 →';
        el.parentNode.insertBefore(d, el);
      }
    });
  }
  window.addEventListener('load', function(){ setTimeout(markHScroll, 300); });
  window.addEventListener('resize', function(){ if(window.innerWidth<=900) setTimeout(markHScroll, 200); });

  if (page === 'yanpan') {
    var app = document.getElementById('app');
    if (app) {
      var sync = function(){ document.body.classList.toggle('w11-unlocked', !app.classList.contains('hidden')); };
      new MutationObserver(sync).observe(app,{attributes:true,attributeFilter:['class']});
      sync();
    }
  }
})();
