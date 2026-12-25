/* 00 指挥中心 · 只读数据装配
   真实来源：data/pems-live.json、data/ai-inspect.json、data/snapshot.json（数据质量底稿）
   页面只读展示，不控制设备、不替代正式告警。 */
(function(){
  'use strict';
  var $=function(s,r){return (r||document).querySelector(s);};
  var state={pems:null,ai:null,snapshot:null,audio:null};
  function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function txt(id,val){var el=$(id); if(el) el.textContent=String(val==null?'':val);}
  function num(v){var n=Number(v); return isFinite(n)?n:null;}
  function fmt(v,d){var n=num(v); return n==null?'—':n.toFixed(d==null?0:d);}
  function isoHM(iso){if(!iso) return '—'; var m=String(iso).match(/T(\d{2}:\d{2})/); return m?m[1]:String(iso);}
  function isoFull(iso){if(!iso) return '—'; var s=String(iso); var m=s.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/); return m?(m[1]+' '+m[2]):s;}
  function fetchJSON(url){
    return fetch(url,{cache:'no-store'}).then(function(r){if(!r.ok) throw new Error('HTTP '+r.status); return r.json();});
  }
  function relayDefaults(){ var d=window.YUTAI_RELAY_DEFAULT||{}; return {url:d.url||'',key:d.key||''}; }
  function relayRuntimeOn(cfg){
    cfg=cfg||window.YUTAI_RUNTIME||{}; var d=relayDefaults();
    return !!((cfg.relayUrl||d.url) && (cfg.relayClientKey||d.key));
  }

  function renderMatrix(room){
    var grid=$('#cmdMatrix'); if(!grid) return;
    var total=Math.max(0,Math.round(num(room.meters_total)||0));
    var offline=Math.max(0,Math.round(num(room.meters_offline)||0));
    var list=Array.isArray(room.offline)?room.offline:[];
    var frag=document.createDocumentFragment();
    for(var i=0;i<total;i++){
      var cell=document.createElement('i');
      if(i<offline){ cell.className='off'; cell.title=list[i]||('离线表 '+(i+1)); }
      else if(i===total-1){ cell.className='idle'; cell.title='状态位'; }
      frag.appendChild(cell);
    }
    grid.innerHTML=''; grid.appendChild(frag);
    var quad=$('#cmdQuadPower');
    if(quad && list.length){
      quad.title='1F 配电房离线表（PEMS 只读快照）：\n'+list.join('\n');
    }
    var spare=0,cap=0,other=0;
    list.forEach(function(n){ n=String(n||''); if(n.indexOf('备用')>=0) spare++; else if(n.indexOf('电容柜')>=0) cap++; else other++; });
    var parts=[];
    if(spare) parts.push('备用 '+spare);
    if(cap) parts.push('电容柜 '+cap);
    if(other) parts.push('其余 '+other);
    txt('#cmdOfflineMini', parts.length?('离线构成：'+parts.join(' · ')):('离线 '+offline+' 只'));
  }

  function renderPems(d){
    if(!d) return;
    state.pems=d;
    var f=d.flow||{}, pr=d.power_room||{}, al=d.alarms||{}, sc=d.scenes||{}, sec=d.security||{};
    var grid=num(f.grid&&f.grid.power), ups=num(f.ups&&f.ups.power), pdu=num(f.pdu&&f.pdu.power), it=num(f.it&&f.it.power);
    var pue=num(f.pue), gap=num(f.gap);

    var p8online=(f.device_online!=null?f.device_online:'—')+'/'+(f.device_total!=null?f.device_total:'—');
    txt('#cmd8Online', p8online);
    txt('#cmd8Grid', grid==null?'—':fmt(grid,2));
    txt('#cmd8Pue', pue==null?'—':fmt(pue,2));
    txt('#cmd8It', it==null?'—':fmt(it,2));
    txt('#cmd8FlowGrid', grid==null?'—':fmt(grid,2)+' kW');
    txt('#cmd8FlowUps', ups==null?'—':fmt(ups,2)+' kW');
    txt('#cmd8FlowPdu', pdu==null?'—':fmt(pdu,2)+' kW');
    txt('#cmd8FlowIt', it==null?'—':fmt(it,2)+' kW');
    txt('#cmd8Branch', (f.pdu&&f.pdu.branches)||'—');
    txt('#cmd8Smoke', (sec.smoke_enabled==null?'0':sec.smoke_enabled)+'/'+(sec.smoke_total==null?'2':sec.smoke_total));
    txt('#cmd8PueSub', pue==null?'PUE 口径待核':('PUE '+fmt(pue,2)+' · 差额 '+(gap==null?'—':fmt(gap,2))+' kW'));

    txt('#cmd1Online', (pr.meters_online==null?'—':pr.meters_online)+'/'+(pr.meters_total==null?'—':pr.meters_total));
    txt('#cmd1Kw', pr.total_kw==null?'—':fmt(pr.total_kw,1));
    txt('#cmd1Offline', pr.meters_offline==null?'—':pr.meters_offline);
    txt('#cmd1State', pr.meters_offline==null?'— 只离线':(Number(pr.meters_offline)===0?'全部在线':pr.meters_offline+' 只离线'));
    renderMatrix(pr);

    var alarmTotal=num(al.total), warning=num(al.warning), general=num(al.general), pending=num(al.pending);
    var at=alarmTotal&&alarmTotal>0?alarmTotal:1;
    txt('#cmdAlarmTotal', alarmTotal==null?'—':fmt(alarmTotal,0));
    txt('#cmdAlarmPending', pending==null?'—':fmt(pending,0));
    txt('#cmdAlarmPendingBar', pending==null?'—':fmt(pending,0));
    txt('#cmdAlarmWarn', warning==null?'—':fmt(warning,0));
    txt('#cmdAlarmGeneral', general==null?'—':fmt(general,0));
    var wf=$('#cmdAlarmWarnFill'), gf=$('#cmdAlarmGeneralFill'), pf=$('#cmdAlarmPendingFill');
    if(wf) wf.style.width=((warning||0)/at*100).toFixed(1)+'%';
    if(gf) gf.style.width=((general||0)/at*100).toFixed(1)+'%';
    if(pf) pf.style.width=(pending?Math.max(2,(pending||0)/at*100).toFixed(1):0)+'%';
    var rows=Array.isArray(al.rows)?al.rows:[];
    var pwr=rows.filter(function(x){return x&&x.code==='PWR-005';})[0]||rows[0];
    var sameCount=pwr&&pwr.count!=null?Number(pwr.count):null;
    txt('#cmdAlarmSame', sameCount==null?'—':fmt(sameCount,0));
    var sf=$('#cmdAlarmSameFill'); if(sf) sf.style.width=(sameCount?'100%':'0%');
    txt('#cmdAlarmRule', pwr&&pwr.code?pwr.code:'PWR-005');
    txt('#cmdAlarmRuleState', pwr&&pwr.text ? ((pwr.status==='active'?'当前 ':'最近 ')+pwr.text.replace(/^\[[^\]]+\]\s*/,'').slice(0,42)) : '规则待核');

    var swTotal=num(sc.switch_total), swOn=num(sc.switch_on);
    txt('#cmdSceneGate', (sc.gateways_online==null?'—':sc.gateways_online)+'/'+(sc.gateways_total==null?'—':sc.gateways_total));
    txt('#cmdSceneSwitch', (swOn==null?'—':swOn)+'/'+(swTotal==null?'—':swTotal));
    var alerts=(Array.isArray(sc.items)?sc.items:[]).filter(function(x){return x&&x.alert;}).length;
    txt('#cmdSceneAlerts', alerts);
    var sceneState=$('#cmdSceneState');
    if(sceneState){ sceneState.textContent=alerts?alerts+' 项异常':'全部正常'; sceneState.className='state'+(alerts?' red':''); }
    var sceneSub=$('#cmdSceneSub');
    if(sceneSub) sceneSub.innerHTML=(sc.sensors==null?'—':sc.sensors)+' 个传感器 · '+(sc.points==null?'—':sc.points)+' 个点位<br>'+(alerts?alerts+' 个场景触发关注，其余运行正常':'场景运行正常');
    var fish=sc.fish||{}, garden=sc.garden||{};
    txt('#cmdFishPh', fish.ph==null?'—':fish.ph);
    txt('#cmdGardenLevel', garden.level==null?'—':garden.level);

    var captured=isoFull(d.captured_at)||'—';
    txt('#cmdCapture', '数据截至 '+isoHM(d.captured_at));
    txt('#cmdAsOf', captured);
    txt('#clock', captured);
    var gold=document.querySelector('.top-actions .pill.gold'); if(gold) gold.innerHTML='<i></i>数据截至 '+isoHM(d.captured_at);
    txt('#cmdFootSource', '数据：PEMS 只读接口 · '+captured+' · 只读观察，不控制设备，不替代正式告警');
    txt('#cmdFeedPems', 'PEMS 只读快照已更新 · '+(pr.meters_total==null?'—':pr.meters_total)+' 表 / '+ (al.total==null?'—':al.total) +' 告警');
    txt('#cmdFeedPemsTime', isoHM(d.captured_at));

    // 给 AI 巡检卡补一句 8F 烟感/UPS 实况，避免页面只读摘要
    var smoke=sec.smoke_enabled!=null?sec.smoke_enabled:0, smokeTot=sec.smoke_total!=null?sec.smoke_total:2;
    txt('#cmdAiPemsNote', 'PEMS 实况：8F 烟感 '+smoke+'/'+smokeTot+' 启用 · UPS 负载率 '+(f.ups&&f.ups.load_rate!=null?f.ups.load_rate+'%':'—')+' · PUE '+(pue==null?'—':fmt(pue,2)));
  }

  function normalizeLevel(lv){
    lv=String(lv||'').toLowerCase();
    if(lv==='bad'||lv==='high'||lv==='紧急') return 'bad';
    if(lv==='good'||lv==='ok'||lv==='low'||lv==='正常') return 'good';
    return 'warn';
  }

  function renderAI(j){
    if(!j) return;
    state.ai=j;
    var fs=Array.isArray(j.findings)?j.findings:[];
    var counts={bad:0,warn:0,good:0};
    fs.forEach(function(x){counts[normalizeLevel(x.level)]++;});
    txt('#cmdAiBad', counts.bad);
    txt('#cmdAiWarn', counts.warn);
    txt('#cmdAiGood', counts.good);
    var total=fs.length||1;
    var segs=document.querySelectorAll('#cmdAiBar i');
    if(segs.length===3){
      segs[0].style.width=(counts.bad/total*100)+'%';
      segs[1].style.width=(counts.warn/total*100)+'%';
      segs[2].style.width=(counts.good/total*100)+'%';
    }
    txt('#cmdAiSummary', j.summary||'内网多模型已完成巡检，等待查看结论。');
    var order={bad:0,warn:1,good:2};
    var sorted=fs.slice().sort(function(a,b){return order[normalizeLevel(a.level)]-order[normalizeLevel(b.level)];});
    var top=$('#cmdAiList');
    if(top){
      top.innerHTML=sorted.slice(0,3).map(function(x){
        var lv=normalizeLevel(x.level);
        return '<div class="cmd-ai-item '+lv+'"><i></i><span>'+esc(x.title||'巡检结论')+'</span><em>'+esc(x.by||'')+'</em></div>';
      }).join('');
    }
    var roles=Array.isArray(j.roles)?j.roles:[];
    var active=roles.filter(function(r){return r&&r.state==='参与';});
    var roleText=active.map(function(r){return '<b>'+esc(r.name)+'</b> '+(r.role||'参与')+' ('+(r.count||0)+' 条)';}).join(' · ');
    var pool=roles.length;
    var rolesEl=$('#cmdAiRoles');
    if(rolesEl) rolesEl.innerHTML=(roleText||'内网多模型待命')+'<br>模型池 '+pool+' 个角色 · 只读巡检';
    var modelEl=$('#cmdAiModel');
    if(modelEl){ modelEl.textContent='内网多模型'; modelEl.title=j.model||''; }
    txt('#cmdAiTime', '生成 '+isoHM(j.generated_at)+' · 快照 '+isoHM(j.captured_at));
    txt('#cmdAiCount', fs.length+' 条');
    var cfgRt=window.YUTAI_RUNTIME||{}; var liveRuntime=!!(cfgRt.apiBase || relayRuntimeOn(cfgRt));
    var liveTag=((j.live||j._live) && liveRuntime)?'实时 ':'';
    txt('#cmdFeedAi', liveTag+'内网多模型巡检完成 · '+counts.bad+' 紧急 / '+counts.warn+' 关注 / '+counts.good+' 正常');
    txt('#cmdFeedAiTime', isoHM(j.generated_at));
    txt('#cmdAiFeedLine', counts.bad+' 紧急 / '+counts.warn+' 关注 / '+counts.good+' 正常');
    var voice=j.voice&&j.voice.src?j.voice.src:'data/ai-inspect-voice.wav';
    var audioBtn=$('#cmdVoiceBtn');
    if(audioBtn){
      if(audioBtn.dataset.src && audioBtn.dataset.src!==voice){
        audioBtn.classList.remove('playing');
        if(state.audio){ try{state.audio.pause();}catch(e){} state.audio=null; }
        var vlab=audioBtn.querySelector('span'); if(vlab && vlab.textContent==='停止播报') vlab.textContent='语音播报';
      }
      audioBtn.dataset.src=voice; audioBtn.dataset.fallbackTried='';
      if(audioBtn.title!==undefined) audioBtn.title=j.voice&&j.voice.text?j.voice.text:'';
    }
    var aiBtn=$('#cmdAiBtn');
    if(aiBtn) aiBtn.title='最近巡检：生成 '+isoFull(j.generated_at)+' · 快照 '+isoFull(j.captured_at);
  }

  function renderTrust(snapshot){
    if(!snapshot) return;
    state.snapshot=snapshot;
    var q=Array.isArray(snapshot.data_quality)?snapshot.data_quality:[];
    var box=$('#cmdTrustList'); if(!box) return;
    var p=state.pems||{}, f=p.flow||{}, pr=p.power_room||{}, al=p.alarms||{}, sec=p.security||{};
    var items=q.map(function(x){
      var id=x.id, sev=x.severity==='high'?'high':'medium';
      var title=x.title||'数据质量项', detail=x.detail||'';
      if(id==='unit_office_meter'){
        detail='接口标 kW，核算应为 W（底稿）；办公室电表读数需按 1/1000 口径复核。';
      }else if(id==='scope_datacenter_only'){
        detail='园区总览只覆盖 8F 微模块；1F 配电房 '+(pr.meters_total==null?'91':pr.meters_total)+' 块表另属一套系统（当前 '+(pr.total_kw==null?'—':fmt(pr.total_kw,1))+' kW）。';
      }else if(id==='pue_inconsistent'){
        detail='当前 PUE '+(f.pue==null?'—':fmt(f.pue,2))+'；UPS 损耗 '+(f.ups_loss==null?'—':fmt(f.ups_loss,1))+' kW、整流效率 '+(f.rectifier_efficiency==null?'—':fmt(f.rectifier_efficiency,1))+'%，与市电 '+(f.grid&&f.grid.power!=null?fmt(f.grid.power,2):'—')+' kW 不能互相解释。';
      }else if(id==='ups_backup_placeholder'){
        detail='当前显示 '+(f.ups&&f.ups.backup_min!=null?f.ups.backup_min:'—')+' 分钟，仍是满载估算占位，不能当真实后备时长。';
      }else if(id==='smoke_disabled'){
        var se=sec.smoke_enabled, st=sec.smoke_total, te=sec.temp_enabled, tt=sec.temp_total, le=sec.leak_enabled, lt=sec.leak_total;
        if(se!=null && st!=null && Number(se)>=Number(st)){
          sev='ok'; title='8F 烟感 '+se+'/'+st+' 已启用';
          detail='当前烟感 '+se+'/'+st+'、温感 '+(te==null?'—':te)+'/'+(tt==null?'—':tt)+'、漏水 '+(le==null?'—':le)+'/'+(lt==null?'—':lt)+' 启用；底稿烟感 0/2 已过时，仍需宇泰确认正式消防配置。';
        }else{
          title='8F 烟感 '+(se==null?'0':se)+'/'+(st==null?'2':st)+' 启用';
          detail='当前烟感 '+(se==null?'0':se)+'/'+(st==null?'2':st)+' 启用；需宇泰确认正式消防配置与替代覆盖。';
        }
      }else if(id==='office_no_light_circuit'){
        detail='只有 5 路备用 DO 和办公室环境传感器；无法判断“办公室是否关灯/是否有人”。';
      }else if(id==='alarm_rule_bug'){
        var r=(Array.isArray(al.rows)?al.rows:[]).filter(function(y){return y&&y.code==='PWR-005';})[0] || (Array.isArray(al.rows)?al.rows[0]:null);
        if(r && r.status==='active'){
          title='PWR-005 是 0.95 < 0.95 规则 Bug';
          detail='当前 PWR-005 active、'+(r.ack?'已确认':'未确认')+'、计数 '+(r.count||0)+'；文案“当前 0.95 < 0.95”仍是比较边界 Bug，非真实设备故障。';
        }else{
          sev='ok'; title='PWR-005 当前未激活';
          detail='最近记录：'+(r?((r.status||'—')+' · '+(r.time||'—')+' · 计数 '+(r.count||0)):'无')+'；历史规则 Bug 仍需修比较边界。';
        }
      }
      return {sev:sev,title:title,detail:detail};
    });
    var unresolved=items.filter(function(x){return x.sev!=='ok';}).length;
    txt('#cmdTrustCount', unresolved);
    txt('#cmdDq', unresolved+' 处');
    txt('#cmdStatDq', unresolved);
    txt('#cmdChainJudge', unresolved+' 处数字待核');
    box.innerHTML=items.map(function(x,idx){
      return '<button type="button" class="cmd-trust-chip '+x.sev+'" data-idx="'+idx+'" data-title="'+esc(x.title)+'" data-detail="'+esc(x.detail)+'" aria-label="'+esc(x.title+'：'+x.detail)+'" title="'+esc(x.detail)+'"><i></i><span>'+esc(x.title)+'</span></button>';
    }).join('');
    var detailEl=$('#cmdTrustDetail');
    if(detailEl) detailEl.innerHTML='<b>悬停或点击</b>任意一项，查看待核原因；口径已按最新 PEMS 实时快照刷新。';
    var chips=box.querySelectorAll('.cmd-trust-chip');
    Array.prototype.forEach.call(chips,function(btn){
      function show(){
        Array.prototype.forEach.call(chips,function(x){x.classList.remove('active');});
        btn.classList.add('active');
        if(detailEl) detailEl.innerHTML='<b>'+esc(btn.dataset.title)+'</b> · '+esc(btn.dataset.detail);
      }
      btn.addEventListener('mouseenter',show);
      btn.addEventListener('focus',show);
      btn.addEventListener('click',show);
    });
    var snapTime=(snapshot.meta&&(snapshot.meta.captured_at_iso||snapshot.meta.captured_at))||snapshot.captured_at||'';
    txt('#cmdTrustTime', '底稿 '+isoFull(snapTime)+' · '+items.length+' 项口径：'+unresolved+' 待核 / '+(items.length-unresolved)+' 已恢复');
  }

  function loadPemsJSON(){
    var cfg=window.YUTAI_RUNTIME||{}; var base=(cfg.apiBase||'').replace(/\/$/,'');
    var urls=[];
    if(base) urls.push(base+'/api/workbench/pems-live?fresh=1&ts='+Date.now());
    urls.push('data/pems-live.json?ts='+Date.now());
    function next(i){
      if(i>=urls.length) return Promise.resolve(null);
      return fetchJSON(urls[i]).then(function(d){ if(d&&d.flow) return d; return next(i+1); }).catch(function(){ return next(i+1); });
    }
    return next(0);
  }
  function loadAll(){
    return Promise.all([
      loadPemsJSON().catch(function(){return null;}),
      fetchJSON('data/ai-inspect.json?ts='+Date.now()).catch(function(){return null;}),
      fetchJSON('data/snapshot.json?ts='+Date.now()).catch(function(){return null;})
    ]).then(function(arr){ return {pems:arr[0],ai:arr[1],snapshot:arr[2]}; });
  }

  function init(){
    // 交互：刷新只读快照
    var liveBtn=$('#liveBtn');
    if(liveBtn){
      liveBtn.addEventListener('click',function(){
        if(liveBtn.disabled) return;
        liveBtn.classList.add('is-loading');
        liveBtn.disabled=true;
        var label=liveBtn.querySelector('span');
        function finish(ok){
          liveBtn.classList.remove('is-loading');
          liveBtn.disabled=false;
          if(label) label.textContent=ok?'已刷新':'刷新失败';
          setTimeout(function(){ if(label) label.textContent='刷新'; },1500);
        }
        var cfg=window.YUTAI_RUNTIME||{}; var rd=relayDefaults(); var relayReady=!cfg.apiBase && (cfg.relayUrl||rd.url) && (cfg.relayClientKey||rd.key) && typeof window.YUTAI_RELAY_RUN==='function';
        if(relayReady){
          if(label) label.textContent='刷新中…';
          window.YUTAI_RELAY_RUN('pems').then(function(out){
            var pems=out && out.result && out.result.pems;
            if(!pems||!pems.flow) throw new Error('本地电脑回传缺少 PEMS 数据');
            renderPems(pems);
            if(state.snapshot) renderTrust(state.snapshot);
            finish(true);
          }).catch(function(err){ console.warn('relay pems refresh failed',err); finish(false); });
          return;
        }
        loadAll().then(function(r){
          if(r.pems) renderPems(r.pems);
          if(r.ai) renderAI(r.ai);
          if(r.snapshot) renderTrust(r.snapshot);
          finish(true);
        }).catch(function(err){ console.warn('snapshot refresh failed',err); finish(false); });
      });
    }
    // 交互：点击 AI 巡检 → 本地直连（优先）或火山引擎中转指挥 HCY02 实时巡检
    var cfgRun=window.YUTAI_RUNTIME||{}; var relayRuntime=relayRuntimeOn(cfgRun);
    var isLiveRuntime=!!(cfgRun.apiBase || relayRuntime);
    var btnIdleLabel=isLiveRuntime?'实时 AI 巡检':'AI 巡检（快照）';
    var btnBusyLabel=isLiveRuntime?'实时巡检中…':'读取快照中…';
    var aiBtn=$('#cmdAiBtn');
    if(aiBtn){
      if(!isLiveRuntime){ var l0=$('#cmdAiBtnLabel')||aiBtn.querySelector('span'); if(l0) l0.textContent=btnIdleLabel; aiBtn.title='GitHub Pages 静态站：读取最新只读快照，非实时内网巡检'; }
      else if(!cfgRun.apiBase && relayRuntime){ var l1=$('#cmdAiBtnLabel')||aiBtn.querySelector('span'); if(l1) l1.textContent=btnIdleLabel; aiBtn.title='通过火山引擎中转指挥本地 HCY02：实时读取 PEMS 并调用内网 GLM-4.5-Air / Qwen3-Coder / Embed / TTS（只读巡检）'; }
      aiBtn.addEventListener('click',function(){
      if(aiBtn.disabled) return;
      var label=$('#cmdAiBtnLabel')||aiBtn.querySelector('span');
      if(label) label.textContent=btnBusyLabel;
      aiBtn.disabled=true; aiBtn.classList.add('is-loading');
      var run=window.YUTAI_AI_INSPECT_RUN;
      var p=(typeof run==='function')?run():Promise.resolve(null);
      function restore(){
        setTimeout(function(){
          aiBtn.disabled=false; aiBtn.classList.remove('is-loading');
          if(label) label.textContent=btnIdleLabel;
        },350);
      }
      Promise.resolve(p).then(restore,restore);
      });
    }
    // 交互：语音播报（实时巡检会更新 data-src；失败时回退到静态 wav）
    var voiceBtn=$('#cmdVoiceBtn');
    if(voiceBtn) voiceBtn.addEventListener('click',function(){
      var src=voiceBtn.dataset.src||'data/ai-inspect-voice.wav';
      if(!state.audio){ state.audio=new Audio(src); }
      else if(state.audio.src.indexOf(src)<0){ try{state.audio.pause();}catch(e){} state.audio=new Audio(src); }
      var a=state.audio;
      var label=voiceBtn.querySelector('span');
      function play(){
        a.play().then(function(){
          voiceBtn.classList.add('playing'); if(label) label.textContent='停止播报';
        }).catch(function(){
          if(label) label.textContent='语音不可用';
          setTimeout(function(){ if(label) label.textContent='语音播报'; },1800);
        });
      }
      if(a.paused){ play(); }
      else { a.pause(); voiceBtn.classList.remove('playing'); if(label) label.textContent='语音播报'; }
      a.onended=function(){voiceBtn.classList.remove('playing'); if(label) label.textContent='语音播报';};
      a.onerror=function(){
        if(voiceBtn.dataset.fallbackTried){
          voiceBtn.classList.remove('playing'); if(label) label.textContent='语音不可用';
          return;
        }
        voiceBtn.dataset.fallbackTried='1';
        try{ state.audio=new Audio('data/ai-inspect-voice.wav?ts='+Date.now()); }catch(e){ return; }
        var fb=state.audio; fb.onended=a.onended; fb.onerror=a.onerror;
        fb.play().then(function(){ voiceBtn.classList.add('playing'); if(label) label.textContent='停止播报'; }).catch(function(){ voiceBtn.classList.remove('playing'); if(label) label.textContent='语音不可用'; });
      };
    });
    // 交互：点击关系链节点时保持默认链接；这里只做轻微的键盘可访问性提示（无需额外 JS）

    loadAll().then(function(r){
      if(r.pems) renderPems(r.pems);
      if(r.ai) renderAI(r.ai);
      if(r.snapshot) renderTrust(r.snapshot);
    });
  }

  function newerOrEqual(a,b){
    if(!a||!a.captured_at) return false;
    if(!b||!b.captured_at) return true;
    var ta=Date.parse(a.captured_at), tb=Date.parse(b.captured_at);
    if(!isFinite(ta)||!isFinite(tb)) return true;
    return ta>=tb;
  }
  window.YUTAI_APPLY_LIVE=function(d){
    if(!d) return;
    if(state.pems && !newerOrEqual(d,state.pems)) return;
    renderPems(d);
    if(state.snapshot) renderTrust(state.snapshot);
  };
  window.YUTAI_APPLY_AI=function(result){
    if(!result) return;
    if(state.ai && !newerOrEqual(result,state.ai) && !result._relay) return;
    renderAI(result);
  };
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init); else init();
})();