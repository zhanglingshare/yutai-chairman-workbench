(function(){
  if (window.lucide && window.lucide.createIcons) window.lucide.createIcons();

  /* 供电节点：点击切换口径说明 */
  var details = {
    grid: ['口径', '<b>市电进线 4.4 千瓦</b>来自 8 楼微模块总表；1 楼总进线 117.8 千瓦是另一块计量边界，不能与 8 楼相加。'],
    ups: ['待核', '<b>不间断电源输出 0.8 千瓦、负载率 4.1%</b>；总览同一字段却写 0.0，后备时间 999 分钟疑似占位。'],
    pdu: ['待核', '<b>两柜合计 3.38 千瓦</b>：1 号 1.77、2 号 1.61；2 号柜只有设备详情、没有独立页面，告警却来自它。'],
    it: ['待核', '<b>信息设备 3.05 千瓦</b>写成 24 机柜；同页剖面只有 12 个机柜位，机柜口径不一致。']
  };
  var flowDetail = document.getElementById('flowDetail');
  var flowNodes = document.querySelectorAll('.flow-node');
  flowNodes.forEach(function(btn){
    btn.addEventListener('click', function(){
      flowNodes.forEach(function(b){ b.classList.remove('selected'); b.setAttribute('aria-pressed','false'); });
      btn.classList.add('selected'); btn.setAttribute('aria-pressed','true');
      var d = details[btn.getAttribute('data-node')];
      if (d && flowDetail) {
        flowDetail.innerHTML = '<span class="fd-tag">' + d[0] + '</span><span>' + d[1] + '</span>';
      }
    });
  });

  /* 1楼离线清单展开 */
  var offBtn = document.getElementById('offlineToggle');
  var offDetail = document.getElementById('offlineDetail');
  if (offBtn && offDetail) {
    offBtn.addEventListener('click', function(){
      var open = !offDetail.hidden;
      offDetail.hidden = open;
      offBtn.setAttribute('aria-expanded', String(!open));
      var label = offBtn.querySelector('span');
      if (label) label.textContent = open ? '看 10 只离线' : '收起离线清单';
    });
  }

  /* 告警去噪三态 */
  var alarmTitle = document.getElementById('alarmTitleText');
  var alarmList = document.getElementById('alarmList');
  var alarmViews = {
    pending: {
      title: '500 条告警，压成 2 条规则误报',
      html: '<div class="alarm-row"><span class="ar-time">12-25 16:27</span><div class="ar-main"><b>精密配电 2 号 · 主路 2 功率因数偏低</b><span>文案写“当前 0.95 &lt; 0.95”；原始点位 0.9513，高于 0.95 阈值</span></div><span class="ar-state">待确认</span></div>' +
            '<div class="alarm-row"><span class="ar-time">12-25 14:49</span><div class="ar-main"><b>同一规则重复触发 · 16:15 已恢复</b><span>文案同样写“当前 0.95 &lt; 0.95”；恢复后未确认</span></div><span class="ar-state">待确认</span></div>' +
            '<div class="alarm-foot">两条都不是已核实的真异常；告警中心仍把 <b>500 条历史</b>压成<b>2 条待确认</b>，需要先修规则再谈告警可信。</div>'
    },
    'false': {
      title: '规则误报 2 条：比较前四舍五入或用了旧值',
      html: '<div class="alarm-row"><span class="ar-time">规则</span><div class="ar-main"><b>判定条件：功率因数低于 0.95 即告警</b><span>原始点位 0.9513 实际高于阈值，文案却显示 0.95，疑似四舍五入后比较</span></div><span class="ar-state">待修</span></div>' +
            '<div class="alarm-row"><span class="ar-time">影响</span><div class="ar-main"><b>市电总表功率因数 0.659，反而没有对应告警</b><span>需要确认是漏配规则，还是该表只做监测、不参与告警</span></div><span class="ar-state">待核</span></div>' +
            '<div class="alarm-foot">建议宇泰修正判定边界、清理两条误报，并把“已核实真告警”单独给老板看，不要靠人工一键确认掩盖。</div>'
    },
    smoke: {
      title: '1 类未启用：烟感两路，消防联动链不成立',
      html: '<div class="alarm-row"><span class="ar-time">消防</span><div class="ar-main"><b>烟雾告警 0/2 启用，页面自己标“未启用”</b><span>温感 2/2、漏水 2/2 已启用；联动策略写“烟感告警→天窗开启”</span></div><span class="ar-state">未使能</span></div>' +
            '<div class="alarm-row"><span class="ar-time">测试</span><div class="ar-main"><b>天窗当天 17 次动作，均为管理员手动测试</b><span>部分远程开启后 3 秒自动关闭，不能当作烟感联动验证</span></div><span class="ar-state">仅人工</span></div>' +
            '<div class="alarm-foot">这是消防链路的硬缺口；先确认是未接、被屏蔽还是待调试，恢复前要有书面替代措施。</div>'
    }
  };
  var alarmBtns = document.querySelectorAll('[data-alarm]');
  alarmBtns.forEach(function(btn){
    btn.addEventListener('click', function(){
      alarmBtns.forEach(function(b){ b.classList.remove('active'); });
      btn.classList.add('active');
      var v = alarmViews[btn.getAttribute('data-alarm')];
      if (!v) return;
      if (alarmTitle) alarmTitle.textContent = v.title;
      if (alarmList) alarmList.innerHTML = v.html;
    });
  });

  /* 场景：仅异常 / 全部 */
  var sceneBtns = document.querySelectorAll('[data-scene]');
  var sceneEx = document.getElementById('sceneEx');
  var sceneAll = document.getElementById('sceneAll');
  sceneBtns.forEach(function(btn){
    btn.addEventListener('click', function(){
      sceneBtns.forEach(function(b){ b.classList.remove('active'); });
      btn.classList.add('active');
      var all = btn.getAttribute('data-scene') === 'all';
      if (sceneEx) sceneEx.style.display = all ? 'none' : 'grid';
      if (sceneAll) sceneAll.style.display = all ? 'grid' : 'none';
    });
  });

  function centerMobileNav(){
    var mn=document.querySelector('.mobile-nav'); if(!mn) return;
    var act=mn.querySelector('a.active'); if(!act) return;
    var mr=mn.getBoundingClientRect(), ar=act.getBoundingClientRect();
    mn.scrollLeft += (ar.left - mr.left) - (mr.width - ar.width)/2;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function(){ setTimeout(centerMobileNav, 80); });
  else setTimeout(centerMobileNav, 80);
  window.addEventListener('load', function(){ setTimeout(centerMobileNav, 120); });
  /* 顶部时间保持当天，避免快照页显得过期 */
  var clock = document.getElementById('clock');
  if (clock) {
    var d = new Date();
    var p = function(n){ return n < 10 ? '0' + n : String(n); };
    clock.textContent = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' · ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }


  /* 实时刷新：优先走内网私有网关；静态演示站退到最新只读快照 */
  var liveBtn = document.getElementById('liveBtn');
  var liveState = { data: null, error: null, busy: false };
  function fmtNum(n, d){ if (n === null || n === undefined || isNaN(n)) return '—'; var x = Number(n); return d === 1 && Math.abs(x*10 - Math.round(x*10)) < 1e-9 ? x.toFixed(1) : String(Math.round(x*100)/100); }
  function statusText(msg, cls){
    var b = document.getElementById('viewMode'); if (b) b.textContent = msg;
    if (liveBtn) { liveBtn.classList.remove('is-loading','is-done','is-error'); if(cls) liveBtn.classList.add(cls); }
  }
  function applyLive(d){
    if (!d || !d.flow) return;
    liveState.data = d; liveState.error = null;
    try {
      var f=d.flow, pr=d.power_room||{}, sc=d.scenes||{}, al=d.alarms||{};
      var brief=document.getElementById('pemsBrief'); if (brief && d.brief_html) brief.innerHTML=d.brief_html;
      var ds=document.getElementById('dataStamp'); if (ds) ds.textContent='数据截至 '+(d.captured_label||'最新');
      var sw=document.getElementById('stampWindow'); if (sw) sw.textContent=d.captured_window||d.captured_label||'最新';
      var sd=document.getElementById('stampDate'); if (sd) sd.textContent='园区平台采样窗口 · '+((d.captured_at||'').slice(0,10)||'2026-12-25');
      var fw=document.getElementById('footerWindow'); if (fw) fw.textContent=d.captured_window||d.captured_label||'最新';
      function node(n){ return document.querySelector('.flow-node[data-node="'+n+'"]'); }
      if (node('grid')) { node('grid').querySelector('.fn-v').innerHTML=fmtNum(f.grid.power,2)+'<small>千瓦</small>'; node('grid').querySelector('.fn-d').textContent=fmtNum(f.grid.voltage,1)+' 伏 · '+fmtNum(f.grid.hz,1)+' 赫兹'; }
      if (node('ups')) { node('ups').querySelector('.fn-v').innerHTML=fmtNum(f.ups.power,1)+'<small>千瓦</small>'; node('ups').querySelector('.fn-d').textContent='负载率 '+fmtNum(f.ups.load_rate,1)+'% · 额定 '+fmtNum(f.ups.rated_kva,0)+' 千伏安'; }
      if (node('pdu')) { node('pdu').querySelector('.fn-v').innerHTML=fmtNum(f.pdu.power,2)+'<small>千瓦</small>'; node('pdu').querySelector('.fn-d').textContent=(f.pdu.branches||'24/48')+' 路分支 · 功率因数 '+fmtNum(f.pdu.pf,3); }
      if (node('it')) { node('it').querySelector('.fn-v').innerHTML=fmtNum(f.it.power,2)+'<small>千瓦</small>'; }
      var vd=document.querySelector('.flow-verdict div'); if (vd) vd.innerHTML='<b>账对不上：</b>不间断电源输出 '+fmtNum(f.ups.power,1)+' 千瓦，下游精密配电合计 '+fmtNum(f.pdu.power,2)+' 千瓦；同屏又写损耗 '+fmtNum(f.ups_loss,1)+' 千瓦、整流效率 '+fmtNum(f.rectifier_efficiency,1)+'%，轻载下损耗比输出还大。';
      var pt=document.getElementById('pwrTotal'); if (pt && pr.total_kw!==undefined) pt.textContent=fmtNum(pr.total_kw,1);
      var pm=document.getElementById('pwrMeters'); if (pm && pr.meters_total!==undefined) pm.innerHTML=pr.meters_total+' 只电表，<b>'+pr.meters_online+' 在线 / '+pr.meters_offline+' 离线</b>';
      var pu=document.getElementById('pwrUpdated'); if (pu && pr.updated_at) pu.textContent=(pr.updated_at.split(' ')[1]||pr.updated_at);
      var ol=document.getElementById('offlineList'); if (ol && pr.offline && pr.offline.length) ol.textContent=pr.offline.join('、')+'。';
      var ft=document.getElementById('fishOxygen'); if (ft && sc.fish) ft.textContent=sc.fish.oxygen;
      var ftp=document.getElementById('fishTemp'); if (ftp && sc.fish) ftp.textContent=sc.fish.temp+' ℃';
      var gs=document.getElementById('gardenSoil'); if (gs && sc.garden) gs.textContent=sc.garden.soil_humi;
      if (sc.items && sc.items.length) { var all=document.getElementById('sceneAll'); if (all) all.innerHTML=sc.items.slice(0,8).map(function(it){ return '<div class="sa '+(it.alert?'alert':'ok')+'"><b>'+it.name+'</b><span>'+it.detail+'</span></div>'; }).join(''); }
      if (al.rows && al.rows.length) {
        var act=al.rows.filter(function(r){return r.status==='active';})[0];
        var rec=al.rows.filter(function(r){return r.status==='recovered';})[0];
        var at=document.getElementById('alarmActiveTime'); if (at && act) at.textContent=(act.time||'').slice(0,11);
        alarmViews.pending = {
          title: (al.total||500)+' 条告警，压成 '+(al.pending||2)+' 条规则误报',
          html: (act?'<div class="alarm-row"><span class="ar-time">'+(act.time||'').slice(0,11)+'</span><div class="ar-main"><b>精密配电 2 号 · 主路 2 功率因数偏低</b><span>文案写“当前 0.95 &lt; 0.95”；原始点位 0.9513，高于 0.95 阈值</span></div><span class="ar-state">待确认</span></div>':'') +
                (rec?'<div class="alarm-row"><span class="ar-time">'+(rec.time||'').slice(0,11)+'</span><div class="ar-main"><b>同一规则重复触发 · '+(rec.time||'').slice(6,11)+' 已恢复</b><span>文案同样写“当前 0.95 &lt; 0.95”；恢复后未确认</span></div><span class="ar-state">待确认</span></div>':'') +
                '<div class="alarm-foot">两条都不是已核实的真异常；告警中心仍把 <b>'+(al.total||500)+' 条历史</b>压成<b>'+(al.pending||2)+' 条待确认</b>，需要先修规则再谈告警可信。</div>'
        };
        var pend=document.querySelector('[data-alarm="pending"]'); if (pend) pend.textContent='待确认 '+(al.pending||2);
        var activeAlarm=document.querySelector('[data-alarm].active'); if (activeAlarm && activeAlarm.getAttribute('data-alarm')==='pending') { if (alarmTitle) alarmTitle.textContent=alarmViews.pending.title; if (alarmList) alarmList.innerHTML=alarmViews.pending.html; }
      }
      details.grid[1]='<b>市电进线 '+fmtNum(f.grid.power,2)+' 千瓦</b>来自 8 楼微模块总表；1 楼总进线 '+fmtNum(pr.total_kw,1)+' 千瓦是另一块计量边界，不能与 8 楼相加。';
      details.ups[1]='<b>不间断电源输出 '+fmtNum(f.ups.power,1)+' 千瓦、负载率 '+fmtNum(f.ups.load_rate,1)+'%</b>；总览同一字段却写 0.0，后备时间 999 分钟疑似占位。';
      details.pdu[1]='<b>两柜合计 '+fmtNum(f.pdu.power,2)+' 千瓦</b>；2 号柜只有设备详情、没有独立页面，告警却来自它。';
      details.it[1]='<b>信息设备 '+fmtNum(f.it.power,2)+' 千瓦</b>写成 24 机柜；同页剖面只有 12 个机柜位，机柜口径不一致。';
      var sel=document.querySelector('.flow-node.selected'); if (sel) { var dd=details[sel.getAttribute('data-node')]; if (dd && flowDetail) flowDetail.innerHTML='<span class="fd-tag">'+dd[0]+'</span><span>'+dd[1]+'</span>'; }
      var gap=document.querySelector('.decide-item:nth-child(3)'); if (gap && f.gap!==undefined) { gap.querySelector(':scope > div > b').textContent='能流账为何差 '+fmtNum(Math.abs(f.gap),2)+' 千瓦'; gap.querySelector(':scope > div > span').textContent='输出 '+fmtNum(f.ups.power,1)+'，下游合计 '+fmtNum(f.pdu.power,2)+'；损耗反超输出'; }
      if (d.ai_summary) { var ai=document.getElementById('aiSummary'); if (ai) { ai.style.display='block'; ai.querySelector('span').textContent=d.ai_summary; } }
      statusText('实时只读 · 快照 '+(d.captured_label||'最新'), 'is-done');
    } catch(e) { liveState.error=String(e && e.message || e); statusText('刷新失败，请重试','is-error'); }
  }
  function fetchLive(){
    if (liveState.busy) return; liveState.busy=true;
    if (liveBtn) { liveBtn.classList.remove('is-done','is-error'); liveBtn.classList.add('is-loading'); liveBtn.disabled=true; liveBtn.querySelector('span').textContent='刷新中'; }
    statusText('正在拉取最新只读数据…','');
    var cfg=window.YUTAI_RUNTIME||{}; var base=(cfg.apiBase||'').replace(/\/$/,'');
    var urls=[];
    if (base) urls.push(base+'/api/workbench/pems-live?fresh=1&ts='+Date.now());
    urls.push((cfg.dataBase||'data/')+'pems-live.json?ts='+Date.now());
    var i=0;
    function next(){
      if (i>=urls.length) { liveState.busy=false; if (liveBtn) { liveBtn.disabled=false; liveBtn.classList.remove('is-loading'); liveBtn.classList.add('is-error'); liveBtn.querySelector('span').textContent='重试'; } statusText('实时刷新失败，保留当前快照','is-error'); return; }
      var u=urls[i++];
      fetch(u,{cache:'no-store',headers:{'Accept':'application/json'}}).then(function(r){ if(!r.ok) throw new Error('HTTP '+r.status); return r.json(); }).then(function(d){ if(!d || !d.flow) throw new Error('bad payload'); liveState.busy=false; if (liveBtn) { liveBtn.disabled=false; liveBtn.classList.remove('is-loading'); liveBtn.querySelector('span').textContent='实时'; } applyLive(d); liveBtn.classList.add('is-done'); setTimeout(function(){ if(liveBtn){ liveBtn.classList.remove('is-done'); } }, 2600); }).catch(function(){ next(); });
    }
    next();
  }
  if (liveBtn) liveBtn.addEventListener('click', fetchLive);
  window.YUTAI_APPLY_LIVE = applyLive;
  function applyStoredLive(){
    try { var raw = localStorage.getItem('YUTAI_LIVE_SNAPSHOT_V1'); if (raw) applyLive(JSON.parse(raw)); } catch(e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function(){ setTimeout(applyStoredLive, 120); });
  else setTimeout(applyStoredLive, 120);
  window.addEventListener('storage', function(e){ if (e.key === 'YUTAI_LIVE_SNAPSHOT_V1' && e.newValue) { try { applyLive(JSON.parse(e.newValue)); } catch(_) {} } });


})();
