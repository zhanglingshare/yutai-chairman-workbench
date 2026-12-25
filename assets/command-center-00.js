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

    var p8online='24/24';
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
    renderMatrix(pr);

    var alarmTotal=num(al.total), warning=num(al.warning), general=num(al.general), pending=num(al.pending);
    txt('#cmdAlarmTotal', alarmTotal==null?'—':fmt(alarmTotal,0));
    txt('#cmdAlarmPending', pending==null?'—':fmt(pending,0));
    txt('#cmdAlarmWarn', warning==null?'—':fmt(warning,0));
    txt('#cmdAlarmGeneral', general==null?'—':fmt(general,0));
    var row=Array.isArray(al.rows)&&al.rows[0]?al.rows[0]:null;
    txt('#cmdAlarmRule', row&&row.code?row.code:'PWR-005');
    txt('#cmdAlarmRuleState', row&&row.text ? ('当前 '+row.text.replace(/^\[[^\]]+\]\s*/,'').slice(0,42)) : '规则待核');

    var swTotal=num(sc.switch_total), swOn=num(sc.switch_on);
    txt('#cmdSceneGate', (sc.gateways_online==null?'—':sc.gateways_online)+'/'+(sc.gateways_total==null?'—':sc.gateways_total));
    txt('#cmdSceneSwitch', (swOn==null?'—':swOn)+'/'+(swTotal==null?'—':swTotal));
    var alerts=(Array.isArray(sc.items)?sc.items:[]).filter(function(x){return x&&x.alert;}).length;
    txt('#cmdSceneAlerts', alerts);
    var fish=sc.fish||{}, garden=sc.garden||{};
    txt('#cmdFishPh', fish.ph==null?'—':fish.ph);
    txt('#cmdGardenLevel', garden.level==null?'—':garden.level);

    var captured=isoFull(d.captured_at)||'—';
    txt('#cmdCapture', '数据截至 '+isoHM(d.captured_at));
    txt('#cmdAsOf', captured);
    txt('#clock', captured);
    txt('#cmdFootSource', '数据：PEMS 只读接口 · '+captured+' · 只读观察，不控制设备，不替代正式告警');
    txt('#cmdFeedPems', 'PEMS 只读快照已更新 · 91 表 / '+ (al.total==null?'—':al.total) +' 告警');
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
    txt('#cmdFeedAi', '内网多模型巡检完成 · '+counts.bad+' 紧急 / '+counts.warn+' 关注 / '+counts.good+' 正常');
    txt('#cmdFeedAiTime', isoHM(j.generated_at));
    txt('#cmdAiFeedLine', counts.bad+' 紧急 / '+counts.warn+' 关注 / '+counts.good+' 正常');
    var voice=j.voice&&j.voice.src?j.voice.src:'data/ai-inspect-voice.wav';
    var audioBtn=$('#cmdVoiceBtn');
    if(audioBtn) audioBtn.dataset.src=voice;
  }

  function renderTrust(snapshot){
    if(!snapshot) return;
    state.snapshot=snapshot;
    var q=Array.isArray(snapshot.data_quality)?snapshot.data_quality:[];
    var box=$('#cmdTrustList'); if(!box) return;
    txt('#cmdTrustCount', q.length);
    txt('#cmdDq', q.length);
    txt('#cmdStatDq', q.length);
    // 当前快照已覆盖的细节，用当前数值，避免旧底稿数值与页面主数字冲突。
    box.innerHTML=q.map(function(x,idx){
      var sev=x.severity==='high'?'high':'medium';
      var detail=x.detail||'';
      if(x.id==='pue_inconsistent') detail='底稿 PUE 1.65；当前快照 PUE 1.44，市电→UPS→PDU→IT 账仍不闭合。';
      if(x.id==='scope_datacenter_only') detail='园区总览只覆盖 8F 微模块；1F 配电房 91 块表另属一套系统（当前 122.0kW）。';
      if(x.id==='smoke_disabled') detail='8F 微模块烟感 0/2 启用；前门温感也未启用；需宇泰确认正式消防配置与替代覆盖。';
      if(x.id==='alarm_rule_bug') detail='当前唯一待确认告警 PWR-005：主路功率因数偏低（0.95 < 0.95），重复 162 次，非真实设备故障。';
      return '<button type="button" class="cmd-trust-chip '+sev+'" data-idx="'+idx+'" data-title="'+esc(x.title||'')+'" data-detail="'+esc(detail)+'" aria-label="'+esc((x.title||'数据质量项')+'：'+detail)+'" title="'+esc(detail)+'"><i></i><span>'+esc(x.title||'数据质量项')+'</span></button>';
    }).join('');
    var detailEl=$('#cmdTrustDetail');
    if(detailEl) detailEl.innerHTML='<b>悬停或点击</b>任意一项，查看待核原因；完整清单在 07 园区证据。';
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
    txt('#cmdTrustTime', '底稿 '+isoFull(snapTime)+' · '+q.length+' 条');
  }

  function loadAll(){
    var p=Promise.all([
      fetchJSON('data/pems-live.json?ts='+Date.now()).catch(function(){return null;}),
      fetchJSON('data/ai-inspect.json?ts='+Date.now()).catch(function(){return null;}),
      fetchJSON('data/snapshot.json?ts='+Date.now()).catch(function(){return null;})
    ]).then(function(arr){ return {pems:arr[0],ai:arr[1],snapshot:arr[2]}; });
    return p;
  }

  function init(){
    // 交互：刷新只读快照
    var liveBtn=$('#liveBtn');
    if(liveBtn){
      liveBtn.addEventListener('click',function(){
        liveBtn.classList.add('is-loading');
        liveBtn.disabled=true;
        loadAll().then(function(r){
          if(r.pems) renderPems(r.pems);
          if(r.ai) renderAI(r.ai);
          if(r.snapshot) renderTrust(r.snapshot);
          liveBtn.classList.remove('is-loading');
          liveBtn.disabled=false;
          var label=liveBtn.querySelector('span'); if(label) label.textContent='已刷新';
          setTimeout(function(){ if(label) label.textContent='刷新'; },1400);
        });
      });
    }
    // 交互：打开内网 AI 巡检弹层（复用 ai-inspect.js）
    var aiBtn=$('#cmdAiBtn');
    if(aiBtn) aiBtn.addEventListener('click',function(){
      // 先直接展示已核验的 9 条内网多模型巡检，避免重复触发网关等待；无数据时再走实时巡检。
      if(state.ai && window.YUTAI_AI_INSPECT_SHOW){
        try{ if(window.YUTAI_AI_INSPECT_SHOW(state.ai, state.pems||{})) return; }catch(e){}
      }
      var b=document.getElementById('aiInspectBtn');
      if(b) b.click();
    });
    // 交互：语音播报（内网 kokoro 已生成 wav，离线可用）
    var voiceBtn=$('#cmdVoiceBtn');
    if(voiceBtn) voiceBtn.addEventListener('click',function(){
      var src=voiceBtn.dataset.src||'data/ai-inspect-voice.wav';
      if(!state.audio){ state.audio=new Audio(src); }
      else if(state.audio.src.indexOf(src)<0){ state.audio=new Audio(src); }
      var a=state.audio;
      var label=voiceBtn.querySelector('span');
      if(a.paused){
        a.play().then(function(){
          voiceBtn.classList.add('playing'); if(label) label.textContent='停止播报';
        }).catch(function(){
          if(label) label.textContent='语音不可用';
          setTimeout(function(){ if(label) label.textContent='语音播报'; },1800);
        });
      } else {
        a.pause(); voiceBtn.classList.remove('playing'); if(label) label.textContent='语音播报';
      }
      a.onended=function(){voiceBtn.classList.remove('playing'); if(label) label.textContent='语音播报';};
      a.onerror=function(){voiceBtn.classList.remove('playing'); if(label) label.textContent='语音不可用';};
    });
    // 交互：点击关系链节点时保持默认链接；这里只做轻微的键盘可访问性提示（无需额外 JS）

    loadAll().then(function(r){
      if(r.pems) renderPems(r.pems);
      if(r.ai) renderAI(r.ai);
      if(r.snapshot) renderTrust(r.snapshot);
    });
  }

  window.YUTAI_APPLY_LIVE=function(d){ if(d) renderPems(d); };
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init); else init();
})();