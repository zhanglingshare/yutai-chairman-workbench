/* 00 指挥中心 · UI 升级概念稿交互
   使用本地 ECharts / Motion / Lucide；不改生产页面、不写入任何真实数据。 */
(function(){
  'use strict';

  var $ = function(s, root){ return (root || document).querySelector(s); };
  var $$ = function(s, root){ return Array.prototype.slice.call((root || document).querySelectorAll(s)); };
  var prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var BASE = { total:91, online:80, offline:11, key:3, dq:7, devices:24, dc:5.09, pr:162.4, office:12.668 };
  var state = { filter:'all', selected:null, repaired:false, busy:false };

  var OFFLINE_SLOTS = [2,10,14,21,26,33,37,41,60,68,82];
  var OFFLINE_DEFS = [
    { type:'电容柜', id:'一层-配电-01', key:true,  age:'离线 6 小时', impact:'电容柜 · 影响一层配电统计口径', action:'建议：列入本次核查' },
    { type:'备用',   id:'一层-备用-01', key:false, age:'离线 · 待确认', impact:'备用回路 · 不纳入关键口径', action:'建议：常规排查' },
    { type:'未命名', id:'一层-未命名-01', key:false, age:'离线 · 待确认', impact:'未命名回路 · 待确认计量边界', action:'建议：补录回路名称' },
    { type:'备用',   id:'一层-备用-02', key:false, age:'离线 · 待确认', impact:'备用回路 · 不纳入关键口径', action:'建议：常规排查' },
    { type:'未命名', id:'一层-未命名-02', key:false, age:'离线 · 待确认', impact:'未命名回路 · 待确认计量边界', action:'建议：补录回路名称' },
    { type:'备用',   id:'一层-备用-03', key:false, age:'离线 · 待确认', impact:'备用回路 · 不纳入关键口径', action:'建议：常规排查' },
    { type:'未命名', id:'一层-未命名-03', key:true,  age:'离线 6 小时', impact:'未命名回路 · 影响一层配电统计口径', action:'建议：列入本次核查' },
    { type:'未命名', id:'一层-未命名-04', key:false, age:'离线 · 待确认', impact:'未命名回路 · 待确认计量边界', action:'建议：补录回路名称' },
    { type:'备用',   id:'一层-备用-04', key:false, age:'离线 · 待确认', impact:'备用回路 · 不纳入关键口径', action:'建议：常规排查' },
    { type:'电容柜', id:'一层-配电-02', key:false, age:'离线 · 待确认', impact:'电容柜 · 待确认计量边界', action:'建议：常规排查' },
    { type:'未命名', id:'一层-未命名-05', key:true,  age:'离线 6 小时', impact:'未命名回路 · 影响一层配电统计口径', action:'建议：列入本次核查' }
  ];

  var meters = [];
  var defaultMeter = null;
  var dots = [];

  function pad(n){ return String(n).padStart(2, '0'); }
  function fmt(n, d){ var v = Number(n); return isFinite(v) ? v.toFixed(d == null ? 2 : d) : '—'; }

  function clock(){
    var d = new Date();
    var el = $('#clock');
    if (el) el.textContent = d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate()) + ' · ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  var toastTimer = null;
  function toast(msg){
    var el = $('#toast'); if (!el) return;
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function(){ el.classList.remove('show'); }, 2600);
  }

  function countTo(el, target, decimals, duration, fromOverride){
    if (!el) return;
    var d = decimals == null ? 0 : decimals;
    var to = Number(target);
    if (prefersReduced || !window.Motion || !window.Motion.animate) { el.textContent = fmt(to, d); return; }
    var from = fromOverride != null ? Number(fromOverride) : Number(String(el.textContent).replace(/[^\d.-]/g, ''));
    if (!isFinite(from)) from = 0;
    Motion.animate(from, to, {
      duration: duration == null ? 0.85 : duration,
      easing: [0.2, 0.8, 0.2, 1],
      onUpdate: function(v){ el.textContent = fmt(v, d); }
    });
  }

  function buildMeters(){
    meters = [];
    var offMap = {};
    for (var j = 0; j < Math.min(BASE.offline, OFFLINE_DEFS.length); j++) offMap[OFFLINE_SLOTS[j]] = OFFLINE_DEFS[j];
    for (var i = 0; i < BASE.total; i++) {
      if (offMap[i]) {
        var d = offMap[i];
        meters.push({ i:i, online:false, key:!!d.key, type:d.type, id:d.id, age:d.age, impact:d.impact, action:d.action });
      } else {
        meters.push({ i:i, online:true, key:false, type:'配电表', id:'一层-表 ' + pad(i+1), age:'在线', impact:'正常采集 · 计入一层配电合计', action:'无需处理' });
      }
    }
    defaultMeter = meters.filter(function(m){ return !m.online && m.key; })[0] || meters.filter(function(m){ return !m.online; })[0] || meters[0];
    state.selected = defaultMeter ? defaultMeter.i : null;
    renderMatrix();
  }

  function isRepairedMeter(m){ return state.repaired && !m.online && m.key; }

  function renderMatrix(){
    var host = $('#matrix'); if (!host) return;
    if (!host.children.length) {
      host.innerHTML = meters.map(function(m){
        return '<button type="button" class="dot" data-i="' + m.i + '" aria-label="' + m.id + '"></button>';
      }).join('');
    }
    dots = $$('.dot', host);
    applyDotClasses();
  }

  function applyDotClasses(){
    dots.forEach(function(btn){
      var m = meters[Number(btn.dataset.i)];
      var repaired = isRepairedMeter(m);
      var offline = !m.online && !repaired;
      var dim = (state.filter === 'offline' && !offline) || (state.filter === 'key' && !(offline && m.key));
      btn.className = 'dot' +
        (offline ? ' off' : '') +
        (offline && m.key ? ' key' : '') +
        (repaired ? ' repaired' : '') +
        (dim ? ' dim' : '') +
        (state.selected === m.i ? ' selected' : '');
      btn.setAttribute('aria-label', m.id + ' · ' + (repaired ? '演示已恢复在线' : (m.online ? '在线' : m.age)));
    });
  }

  function currentNumbers(){
    if (!state.repaired) return { total:BASE.total, online:BASE.online, offline:BASE.offline, key:BASE.key, dq:BASE.dq };
    return { total:BASE.total, online:BASE.online + BASE.key, offline:BASE.offline - BASE.key, key:0, dq:BASE.dq - BASE.key };
  }

  function setText(sel, val){ var el = $(sel); if (el) el.textContent = String(val); }

  function updateNumbers(animate){
    var s = currentNumbers();
    var after = Math.max(0, s.dq - s.key);
    if (animate) {
      countTo($('#onlineBig'), s.online, 0, 0.9);
      countTo($('#meterOnlineWord'), s.online, 0, 0.8);
      countTo($('#legendOnline'), s.online, 0, 0.8);
      countTo($('#offlineN'), s.offline, 0, 0.8);
      countTo($('#legendOffline'), s.offline, 0, 0.8);
      countTo($('#keyN'), s.key, 0, 0.7);
      countTo($('#keyN2'), s.key, 0, 0.7);
      countTo($('#segOffline'), s.offline, 0, 0.8);
      countTo($('#segKey'), s.key, 0, 0.7);
      countTo($('#dqNow'), s.dq, 0, 0.9);
      countTo($('#dqAfter'), after, 0, 0.9);
      countTo($('#statDq'), s.dq, 0, 0.9);
    } else {
      setText('#onlineBig', s.online); setText('#meterOnlineWord', s.online); setText('#legendOnline', s.online);
      setText('#offlineN', s.offline); setText('#legendOffline', s.offline);
      setText('#keyN', s.key); setText('#keyN2', s.key);
      setText('#segOffline', s.offline); setText('#segKey', s.key);
      setText('#dqNow', s.dq); setText('#dqAfter', after);
      setText('#statDq', s.dq);
    }
    setText('#onlineTotal', '/ ' + s.total);
    setText('#subDq', s.dq + ' 处');
    var desc = $('.meter-desc');
    if (desc) {
      if (state.repaired) {
        desc.innerHTML = '演示：关键 3 只已恢复在线。共 <b>' + s.offline + '</b> 只离线，待核项降至 <b>' + s.dq + '</b>。';
      } else {
        desc.innerHTML = '共 <b>' + s.offline + '</b> 只离线，其中 <b>' + s.key + '</b> 只影响配电统计口径。<br>修好这 <b>' + s.key + '</b> 只，待核项 <b><span id="dqNow">' + s.dq + '</span> → <span id="dqAfter">' + after + '</span></b>。';
      }
    }
    var title = $('#metersTitle');
    if (title) {
      title.innerHTML = '<i data-lucide="layout-grid"></i><span><span id="meterTotal">' + s.total + '</span> 只电表，<span id="meterOnlineWord">' + s.online + '</span> 只在说真话</span>';
    }
    applyDotClasses();
    if (window.lucide) lucide.createIcons();
  }

  function showMeter(m, opts){
    if (!m) return;
    var repaired = isRepairedMeter(m);
    var title = $('#infoTitle'), badge = $('#infoBadge'), desc = $('#infoDesc'), action = $('#infoAction'), info = $('#meterInfo');
    if (!title) return;
    var statusText = repaired ? '演示已恢复' : (m.online ? '在线' : m.age);
    title.textContent = m.id + ' · ' + statusText;
    badge.className = 'tag' + (m.online || repaired ? ' ok' : (m.key ? '' : ' red'));
    badge.textContent = repaired ? '已修复' : (m.online ? '正常' : (m.key ? '关键离线' : '离线'));
    desc.textContent = repaired ? '演示：已恢复采集 · 计入一层配电合计' : (m.online ? '正常采集 · 计入一层配电合计' : m.impact);
    action.textContent = repaired ? '演示动作 · 不写入任何系统' : (m.online ? '无需处理' : m.action);
    action.style.color = repaired ? '#8fe6b0' : (m.online ? '#8f9eaa' : (m.key ? '#ffcf8b' : '#98a7b3'));
    if (info) info.style.borderColor = (m.key || repaired) ? 'rgba(255,193,114,.24)' : 'rgba(255,255,255,.09)';
    if (opts && opts.pulse && !prefersReduced && window.Motion) {
      Motion.animate(info, { opacity:[0.55,1], transform:['translateX(-3px)','translateX(0px)'] }, { duration:0.22 });
    }
  }

  function selectMeter(i){
    state.selected = i;
    showMeter(meters[i], { pulse:true });
    applyDotClasses();
  }

  function handleHover(e){
    var btn = e.target.closest('.dot'); if (!btn) return;
    showMeter(meters[Number(btn.dataset.i)]);
  }
  function handleLeave(){
    if (state.selected != null) showMeter(meters[state.selected]);
  }

  // ---------- ECharts ----------
  var scopeChart = null, alarmChart = null;
  var scopeData = [
    { name:'8层微模块', value:5.09, display:'5.09', color:'#57c8ee', desc:'8层微模块 · 不间断电源与机房负载 · 5.09 千瓦 · 只覆盖机房，不含一层配电' },
    { name:'1层配电房', value:162.4, display:'162.4', color:'#f0b467', desc:'1层配电房 · 一路进线 · 162.4 千瓦 · 进线实时值，波动大' },
    { name:'甲栋8层办公', value:12.67, display:'12.67', color:'#63cf9a', desc:'甲栋8层办公 · 五块分表 · 12.67 千瓦 · 办公分表合计，已做单位修正' }
  ];
  var alarmData = [
    { name:'历史告警', value:500, label:'500 条', color:'#63c6e6' },
    { name:'同一规则重复触发', value:162, label:'162 条', color:'#7ea9d8' },
    { name:'同一分钟同一原因', value:19, label:'19 条', color:'#8fa3b8' },
    { name:'待确认（疑似规则异常）', value:1, label:'1 条', color:'#f0b467' }
  ];

  function initCharts(){
    if (!window.echarts) return;
    var font = '"Segoe UI","Microsoft YaHei","Noto Sans SC",sans-serif';

    var scopeEl = $('#scopeChart');
    if (scopeEl) {
      scopeChart = echarts.init(scopeEl, null, { renderer:'canvas' });
      scopeChart.setOption({
        backgroundColor:'transparent',
        animationDuration: 1000,
        animationEasing: 'cubicOut',
        animationDelay: function(idx){ return idx * 90; },
        grid:{ left:98, right:86, top:6, bottom:6, containLabel:false },
        tooltip:{
          trigger:'item', confine:true, backgroundColor:'rgba(16,21,26,.96)', borderColor:'rgba(255,255,255,.14)', borderWidth:1,
          padding:[10,12], textStyle:{ color:'#eaf4fa', fontSize:12, fontFamily:font, lineHeight:19 },
          formatter:function(p){
            var d = p.data;
            return '<b style="color:#fff">' + d.name + '</b><br>' + d.display + ' 千瓦<br><span style="color:#9db0be">' + d.desc + '</span>';
          }
        },
        xAxis:{ type:'value', max:180, show:false },
        yAxis:{
          type:'category', inverse:true, data:scopeData.map(function(d){ return d.name; }),
          axisLine:{ show:false }, axisTick:{ show:false },
          axisLabel:{ color:'#bdc9d3', fontSize:12, margin:12, fontFamily:font }
        },
        series:[{
          type:'bar', barWidth:14, barMinHeight:4,
          data:scopeData.map(function(d){
            return { value:d.value, name:d.name, display:d.display, desc:d.desc, itemStyle:{ color:d.color, borderRadius:7 } };
          }),
          itemStyle:{ borderRadius:7 },
          label:{
            show:true, position:'right', distance:10, color:'#e8f2f7', fontSize:12, fontFamily:font, fontWeight:600,
            formatter:function(p){ return p.data.display + ' 千瓦'; }
          },
          emphasis:{ itemStyle:{ shadowBlur:16, shadowColor:'rgba(103,210,244,.38)' } }
        }]
      });

      scopeChart.on('click', function(p){
        var d = scopeData[p.dataIndex]; if (!d) return;
        var detail = $('#scopeDetail');
        if (detail) {
          detail.innerHTML = '<i data-lucide="info"></i><span>' + d.desc + '</span>';
          if (window.lucide) lucide.createIcons();
          if (!prefersReduced && window.Motion) Motion.animate(detail, { opacity:[0.45,1], transform:['translateX(-4px)','translateX(0px)'] }, { duration:0.26 });
        }
      });
    }

    var alarmEl = $('#alarmChart');
    if (alarmEl) {
      alarmChart = echarts.init(alarmEl, null, { renderer:'canvas' });
      alarmChart.setOption({
        backgroundColor:'transparent',
        animationDuration: 900,
        animationEasing: 'cubicOut',
        animationDelay: function(idx){ return idx * 80; },
        grid:{ left:122, right:62, top:4, bottom:4, containLabel:false },
        tooltip:{
          trigger:'item', confine:true, backgroundColor:'rgba(16,21,26,.96)', borderColor:'rgba(255,255,255,.14)', borderWidth:1,
          padding:[9,11], textStyle:{ color:'#eaf4fa', fontSize:12, fontFamily:font, lineHeight:18 },
          formatter:function(p){
            var d = p.data;
            var share = (d.value / 500 * 100).toFixed(1);
            return '<b style="color:#fff">' + d.name + '</b><br>' + d.value + ' 条 · 占历史告警 ' + share + '%';
          }
        },
        xAxis:{ type:'log', logBase:10, min:1, max:600, show:false },
        yAxis:{
          type:'category', inverse:true, data:alarmData.map(function(d){ return d.name; }),
          axisLine:{ show:false }, axisTick:{ show:false },
          axisLabel:{ color:'#b8c5cf', fontSize:12, margin:12, fontFamily:font }
        },
        series:[{
          type:'bar', barWidth:12, barMinHeight:4,
          data:alarmData.map(function(d){ return { value:d.value, name:d.name, label:d.label, itemStyle:{ color:d.color, borderRadius:6 } }; }),
          itemStyle:{ borderRadius:6 },
          label:{
            show:true, position:'right', distance:10, color:'#e8f2f7', fontSize:11.5, fontFamily:font, fontWeight:600,
            formatter:function(p){ return p.data.label; }
          },
          emphasis:{ itemStyle:{ shadowBlur:14, shadowColor:'rgba(240,180,103,.34)' } }
        }]
      });
    }

    window.addEventListener('resize', function(){
      if (scopeChart) scopeChart.resize();
      if (alarmChart) alarmChart.resize();
    });
  }

  // ---------- interactions ----------
  function initMeters(){
    buildMeters();
    var host = $('#matrix');
    if (!host) return;
    host.addEventListener('mouseover', handleHover);
    host.addEventListener('mouseleave', handleLeave);
    host.addEventListener('focusin', handleHover);
    host.addEventListener('click', function(e){
      var btn = e.target.closest('.dot'); if (!btn) return;
      selectMeter(Number(btn.dataset.i));
    });
    $$('.seg button').forEach(function(btn){
      btn.addEventListener('click', function(){
        $$('.seg button').forEach(function(b){ b.classList.remove('active'); });
        this.classList.add('active');
        state.filter = this.dataset.filter || 'all';
        applyDotClasses();
        if (!prefersReduced && window.Motion) {
          Motion.animate(host, { opacity:[0.72,1] }, { duration:0.22 });
        }
      });
    });

    var demo = $('#demoRepair');
    if (demo) demo.addEventListener('click', runDemoRepair);
  }

  function runDemoRepair(){
    if (state.busy) return;
    state.busy = true;
    var btn = $('#demoRepair');
    var label = btn ? $('span', btn) : null;
    if (btn) btn.disabled = true;
    if (label) label.textContent = '正在演示…';

    var keyDots = dots.filter(function(el){ return meters[Number(el.dataset.i)].key && !meters[Number(el.dataset.i)].online; });
    if (!prefersReduced && window.Motion) {
      keyDots.forEach(function(dot, i){
        Motion.animate(dot, { scale:[1, 1.45, 1], filter:['brightness(1)','brightness(1.6)','brightness(1)'] }, { duration:0.55, delay:i * 0.06, easing:[0.2,0.8,0.2,1] });
      });
    }

    setTimeout(function(){
      state.repaired = true;
      updateNumbers(true);
      var focusMeter = keyDots.length ? meters[Number(keyDots[0].dataset.i)] : defaultMeter;
      if (focusMeter) showMeter(focusMeter, { pulse:true });
      toast('演示：关键 3 只恢复在线，待核项 7 → 4；本次演示不写入任何系统');
      setTimeout(function(){
        state.repaired = false;
        updateNumbers(true);
        if (state.selected != null) showMeter(meters[state.selected]);
        if (btn) btn.disabled = false;
        if (label) label.textContent = '演示：关键 3 只恢复在线';
        state.busy = false;
        toast('演示结束：已回到初始快照');
      }, 1850);
    }, 240);
  }

  function initActions(){
    var primary = $('#primaryBtn');
    if (primary) primary.addEventListener('click', function(e){
      if (!prefersReduced && window.Motion) { e.preventDefault(); Motion.animate(primary, { scale:[1, .97, 1] }, { duration:0.22 }); setTimeout(function(){ window.location.href = 'decision.html'; }, 140); }
    });
    var snooze = $('#snoozeBtn');
    if (snooze) snooze.addEventListener('click', function(){
      var pressed = this.getAttribute('aria-pressed') === 'true';
      this.setAttribute('aria-pressed', String(!pressed));
      this.textContent = pressed ? '搁置' : '已搁置';
      toast(pressed ? '已取消搁置' : '已记下搁置；只在本机留痕，不自动改任何状态');
      if (!prefersReduced && window.Motion) Motion.animate(this, { scale:[1, .96, 1] }, { duration:0.2 });
    });
    $$('.q-row[href^="#"]').forEach(function(a){
      a.addEventListener('click', function(e){
        var t = document.querySelector(this.getAttribute('href')); if (!t) return;
        e.preventDefault();
        t.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block:'center' });
        t.style.boxShadow = '0 0 0 1px rgba(103,210,244,.5),0 16px 38px rgba(0,0,0,.24)';
        setTimeout(function(){ t.style.boxShadow = ''; }, 1500);
      });
    });
  }

  function entranceAnimation(){
    if (prefersReduced || !window.Motion) return;
    $$('.cc-head, .card, .foot').forEach(function(el, i){
      Motion.animate(el, { opacity:[0,1], transform:['translateY(12px)','translateY(0px)'] }, { duration:0.55, delay:Math.min(i,7) * 0.055, easing:[0.2,0.8,0.2,1] });
    });
    countTo($('#onlineBig'), BASE.online, 0, 0.95, 0);
    countTo($('#meterOnlineWord'), BASE.online, 0, 0.85, 0);
    countTo($('#statDq'), BASE.dq, 0, 0.9, 0);
  }

  function centerMobileNav(){
    var mn=document.querySelector('.mobile-nav'); if(!mn) return;
    var act=mn.querySelector('a.active'); if(!act) return;
    var mr=mn.getBoundingClientRect(), ar=act.getBoundingClientRect();
    mn.scrollLeft += (ar.left - mr.left) - (mr.width - ar.width)/2;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function(){ setTimeout(centerMobileNav, 80); });
  else setTimeout(centerMobileNav, 80);
  window.addEventListener('load', function(){ setTimeout(centerMobileNav, 120); });
  document.addEventListener('DOMContentLoaded', function(){
    if (window.lucide) lucide.createIcons();
    clock(); setInterval(clock, 60000);
    initMeters();
    updateNumbers(false);
    if (state.selected != null) showMeter(meters[state.selected]);
    initCharts();
    initActions();
    entranceAnimation();
  });


  /* 实时刷新：优先内网私有网关，静态站退到最新只读快照 */
  function addLiveButton(){
    var acts = $('.top-actions'); if (!acts) return null;
    if ($('#liveBtn')) return $('#liveBtn');
    var btn = document.createElement('button');
    btn.type = 'button'; btn.id = 'liveBtn'; btn.className = 'live-btn';
    btn.title = '立即拉取最新园区只读数据';
    btn.innerHTML = '<i data-lucide="refresh-cw"></i><span>实时</span>';
    var clockEl = $('.clock', acts); if (clockEl) acts.insertBefore(btn, clockEl); else acts.appendChild(btn);
    if (window.lucide) lucide.createIcons();
    return btn;
  }
  function fmtLive(n, d){ var v=Number(n); return isFinite(v) ? v.toFixed(d==null?2:d) : '—'; }
  function applyLivePems(d){
    if (!d || !d.flow) return;
    var f=d.flow, pr=d.power_room||{}, sc=d.scenes||{}, al=d.alarms||{};
    BASE.online = pr.meters_online != null ? pr.meters_online : BASE.online;
    BASE.offline = pr.meters_offline != null ? pr.meters_offline : BASE.offline;
    BASE.total = pr.meters_total || BASE.total;
    BASE.key = 2; BASE.dq = 7; state.repaired=false; state.filter='all';
    $$('.seg button').forEach(function(b){ b.classList.toggle('active', b.dataset.filter==='all'); });
    buildMeters();
    updateNumbers(false);
    setTimeout(function(){ updateNumbers(false); if (state.selected != null) showMeter(meters[state.selected]); }, 1050);
    if (state.selected != null) showMeter(meters[state.selected]);
    var demo = $('#demoRepair span'); if (demo) demo.textContent = '演示：关键 2 只恢复在线';
    if (scopeData && scopeData.length) {
      scopeData[0].value = f.grid.power; scopeData[0].display = fmtLive(f.grid.power,2);
      scopeData[0].desc = '8层微模块 · 市电进线 · ' + fmtLive(f.grid.power,2) + ' 千瓦 · 只覆盖机房，不含一层配电';
      scopeData[1].value = pr.total_kw; scopeData[1].display = fmtLive(pr.total_kw,1);
      scopeData[1].desc = '1层配电房 · 一路进线 · ' + fmtLive(pr.total_kw,1) + ' 千瓦 · 进线实时值，波动大';
      var sd = $('#scopeDetail');
      if (sd) { sd.innerHTML = '<i data-lucide="info"></i><span>三条数据来自三个计量边界；条形按真实数值比例绘制。当前 8 层 ' + fmtLive(f.grid.power,2) + ' 千瓦，1 层 ' + fmtLive(pr.total_kw,1) + ' 千瓦。</span>'; if (window.lucide) lucide.createIcons(); }
      if (scopeChart) scopeChart.setOption({ yAxis:{ data: scopeData.map(function(x){return x.name;}) }, series:[{ data: scopeData.map(function(x){ return { value:x.value, name:x.name, display:x.display, desc:x.desc, itemStyle:{ color:x.color, borderRadius:7 } }; }) }] });
    }
    if (alarmData && alarmData.length) {
      alarmData[0].value = al.total || 500; alarmData[0].label = (al.total || 500) + ' 条';
      alarmData[3].value = al.pending != null ? al.pending : 2; alarmData[3].label = (al.pending != null ? al.pending : 2) + ' 条';
      var at = $('#alarmTotal'); if (at) at.textContent = String(al.total || 500);
      var af = $('.alarm-card .chart-foot span'); if (af) af.textContent = '同一规则重复触发；当前待确认 ' + (al.pending != null ? al.pending : 2) + ' 条，仍需先修规则。';
      if (alarmChart) alarmChart.setOption({ yAxis:{ data: alarmData.map(function(x){return x.name;}) }, series:[{ data: alarmData.map(function(x){ return { value:x.value, name:x.name, label:x.label, itemStyle:{ color:x.color, borderRadius:6 } }; }) }] });
    }
    var gold = $('.top-actions .pill.gold'); if (gold) gold.innerHTML = '<i></i>数据截至 ' + (d.captured_label || '最新');
    var peLive = $('.pems-entry .pe-live'); if (peLive) peLive.innerHTML = '<i></i>园区平台只读快照 · ' + (d.captured_label || '最新') + ' 已刷新';
    var peText = $('.pems-entry .pe-text'); if (peText) peText.innerHTML = '烟感 <b>0/2</b> 启用，' + (al.pending != null ? al.pending : 2) + ' 条待确认<em>均为规则误报</em>；部分数据口径待核';
    var freshHead = $('.fresh-head span'); if (freshHead) freshHead.textContent = (d.captured_label || '最新') + ' 快照';
    var tl = $('.timeline'); if (tl) tl.innerHTML = '<li class="live"><b>' + (d.captured_label || '最新') + '</b> 读取园区能源系统快照</li><li><b>' + BASE.total + ' 只表</b>在线 ' + BASE.online + '，离线 ' + BASE.offline + '</li><li><b>2 只关键离线</b>影响配电统计口径</li>';
    var cap = $('#capture'); if (cap) cap.textContent = '数据：宇泰园区平台只读快照 · ' + ((d.captured_at || '').slice(0,10).replace(/-/g,'-') + ' ' + (d.captured_label || ''));
    var clockEl = $('#clock'); if (clockEl) { var dd = new Date(); clockEl.textContent = dd.getFullYear() + '-' + pad(dd.getMonth()+1) + '-' + pad(dd.getDate()) + ' · ' + (d.captured_label || '最新'); }
    toast('已刷新：' + (d.captured_label || '最新') + ' 只读快照');
  }
  function fetchLive(btn){
    if (btn.dataset.busy === '1') return;
    btn.dataset.busy = '1'; btn.classList.add('is-loading'); btn.disabled = true;
    var span = btn.querySelector('span'); if (span) span.textContent = '刷新中';
    var cfg = window.YUTAI_RUNTIME || {}; var base = (cfg.apiBase || '').replace(/\/$/, '');
    var urls = [];
    if (base) urls.push(base + '/api/workbench/pems-live?fresh=1&ts=' + Date.now());
    urls.push((cfg.dataBase || 'data/') + 'pems-live.json?ts=' + Date.now());
    var i = 0;
    function next(){
      if (i >= urls.length) { btn.dataset.busy='0'; btn.disabled=false; btn.classList.remove('is-loading'); btn.classList.add('is-error'); if (span) span.textContent='重试'; toast('实时刷新失败，保留当前快照'); return; }
      fetch(urls[i++], {cache:'no-store'}).then(function(r){ if(!r.ok) throw new Error('HTTP '+r.status); return r.json(); }).then(function(d){ if(!d || !d.flow) throw new Error('bad payload'); btn.dataset.busy='0'; btn.disabled=false; btn.classList.remove('is-loading'); if (span) span.textContent='实时'; applyLivePems(d); btn.classList.add('is-done'); setTimeout(function(){ btn.classList.remove('is-done'); }, 2400); }).catch(next);
    }
    next();
  }

  window.YUTAI_APPLY_LIVE = applyLivePems;
  function applyStored00(){ try { var raw=localStorage.getItem('YUTAI_LIVE_SNAPSHOT_V1'); if(raw) applyLivePems(JSON.parse(raw)); } catch(e){} }
  document.addEventListener('DOMContentLoaded', function(){
    var btn = addLiveButton();
    if (btn) btn.addEventListener('click', function(){ fetchLive(btn); });
    setTimeout(applyStored00, 1300);
    window.addEventListener('storage', function(e){ if(e.key==='YUTAI_LIVE_SNAPSHOT_V1' && e.newValue){ try { applyLivePems(JSON.parse(e.newValue)); } catch(_){} } });
  });


})();
