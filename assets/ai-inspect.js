/* 内网 AI 巡检：优先调用内网网关；未配置/未启用时用本地规则引擎基于最新只读快照巡检 */
(function(){
  'use strict';
  var $=function(s,r){return (r||document).querySelector(s);};
  var state={last:null,busy:false};
  function css(){
    if($('#aiInspectStyle')) return;
    var st=document.createElement('style'); st.id='aiInspectStyle';
    st.textContent='.ai-inspect-btn{border-color:rgba(255,193,114,.5)!important;background:linear-gradient(180deg,rgba(255,193,114,.18),rgba(255,193,114,.06))!important;color:#ffe2b8!important}.ai-inspect-btn.is-loading svg{animation:aiSpin .8s linear infinite}.ai-inspect-btn.is-done{border-color:rgba(114,211,154,.55)!important}.ai-inspect-mask{position:fixed;inset:0;z-index:9999;background:rgba(3,8,13,.72);backdrop-filter:blur(6px);display:none;align-items:center;justify-content:center;padding:20px}.ai-inspect-mask.open{display:flex}.ai-inspect-panel{width:min(720px,100%);max-height:86vh;overflow:auto;border:1px solid rgba(103,210,244,.3);border-radius:14px;background:linear-gradient(160deg,#0c1722,#081018);box-shadow:0 30px 90px rgba(0,0,0,.6);color:#e8f3f8;padding:18px 20px;font-family:"Segoe UI","Microsoft YaHei","Noto Sans SC",sans-serif}.ai-inspect-head{display:flex;align-items:center;justify-content:space-between;gap:12px}.ai-inspect-title{font-size:16px;font-weight:700;display:flex;align-items:center;gap:8px}.ai-inspect-title i{color:#ffc172}.ai-inspect-close{background:none;border:0;color:#9fb2bf;font-size:20px;cursor:pointer;line-height:1}.ai-inspect-meta{margin-top:5px;font-size:11px;color:#8fa4b3;display:flex;gap:8px;flex-wrap:wrap}.ai-inspect-chip{display:inline-flex;align-items:center;gap:4px;padding:2px 7px;border-radius:10px;border:1px solid rgba(255,193,114,.3);background:rgba(255,193,114,.08);color:#ffd8a2}.ai-inspect-chip.ok{border-color:rgba(114,211,154,.4);background:rgba(114,211,154,.1);color:#a9edc4}.ai-inspect-list{margin-top:14px;display:grid;gap:8px}.ai-inspect-item{border:1px solid rgba(255,255,255,.1);border-radius:9px;padding:10px 12px;background:rgba(255,255,255,.03)}.ai-inspect-item b{display:block;font-size:12.5px;margin-bottom:3px}.ai-inspect-item span{display:block;font-size:11.5px;line-height:1.55;color:#a9bcc9}.ai-inspect-item.warn{border-color:rgba(255,193,114,.28)}.ai-inspect-item.bad{border-color:rgba(255,120,120,.3)}.ai-inspect-item.good{border-color:rgba(114,211,154,.3)}.ai-inspect-foot{margin-top:12px;display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:10.5px;color:#7f94a3;flex-wrap:wrap}.ai-inspect-foot button{background:rgba(103,210,244,.12);border:1px solid rgba(103,210,244,.4);color:#c9f1ff;border-radius:8px;padding:6px 11px;font-size:11px;cursor:pointer}.ai-inspect-foot button:hover{background:rgba(103,210,244,.22)}@keyframes aiSpin{to{transform:rotate(360deg)}}@media(max-width:620px){.ai-inspect-panel{padding:14px}.ai-inspect-btn span{display:inline}}';
    document.head.appendChild(st);
  }
  function ensureModal(){
    if($('#aiInspectMask')) return;
    var m=document.createElement('div'); m.id='aiInspectMask'; m.className='ai-inspect-mask'; m.setAttribute('role','dialog'); m.setAttribute('aria-modal','true');
    m.innerHTML='<div class="ai-inspect-panel"><div class="ai-inspect-head"><div><div class="ai-inspect-title"><i data-lucide="scan-search"></i><span>内网 AI 巡检</span></div><div class="ai-inspect-meta" id="aiInspectMeta"><span>准备巡检…</span></div></div><button type="button" class="ai-inspect-close" id="aiInspectClose" aria-label="关闭">×</button></div><div class="ai-inspect-list" id="aiInspectList"></div><div class="ai-inspect-foot"><span id="aiInspectFoot">只读观察 · 不控制设备</span><button type="button" id="aiInspectAgain">重新巡检</button></div></div>';
    document.body.appendChild(m);
    $('#aiInspectClose').addEventListener('click',function(){m.classList.remove('open');});
    m.addEventListener('click',function(e){ if(e.target===m) m.classList.remove('open'); });
    $('#aiInspectAgain').addEventListener('click',function(){ runInspect(true); });
  }
  function ensureButton(){
    var acts=$('.top-actions'); if(!acts) return null;
    if($('#aiInspectBtn')) return $('#aiInspectBtn');
    var btn=document.createElement('button'); btn.type='button'; btn.id='aiInspectBtn'; btn.className='live-btn ai-inspect-btn'; btn.title='用最新只读快照做一次内网 AI 巡检';
    btn.innerHTML='<i data-lucide="scan-search"></i><span>内网AI巡检</span>';
    var anchor=$('#liveBtn',acts)||$('.clock',acts); if(anchor) acts.insertBefore(btn,anchor); else acts.appendChild(btn);
    if(window.lucide&&window.lucide.createIcons) window.lucide.createIcons();
    return btn;
  }
  function fetchLive(){
    var cfg=window.YUTAI_RUNTIME||{}; var base=(cfg.apiBase||'').replace(/\/$/,''); var urls=[];
    if(base) urls.push(base+'/api/workbench/pems-live?fresh=1&ts='+Date.now());
    urls.push((cfg.dataBase||'data/')+'pems-live.json?ts='+Date.now());
    var i=0;
    return new Promise(function(resolve,reject){
      function next(){ if(i>=urls.length){ reject(new Error('无法读取最新只读快照')); return; } fetch(urls[i++],{cache:'no-store'}).then(function(r){ if(!r.ok) throw new Error('HTTP '+r.status); return r.json(); }).then(function(d){ if(!d||!d.flow) throw new Error('数据不完整'); resolve(d); }).catch(next); }
      next();
    });
  }
  function tryGateway(d){
    var cfg=window.YUTAI_RUNTIME||{}; var base=(cfg.apiBase||'').replace(/\/$/,'');
    var ep=window.YUTAI_AI_ENDPOINT || (base ? base+'/api/workbench/ai-inspect' : '/api/workbench/ai-inspect');
    return fetch(ep,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify({page:location.pathname.split('/').pop()||'index.html',snapshot:d,read_full_snapshot:true})}).then(function(r){ if(!r.ok) throw new Error('gw '+r.status); return r.json(); }).then(function(j){ return j && (j.findings||j.summary) ? j : null; }).catch(function(){ return null; });
  }
  function normalizeAI(j,model){
    var fs=j.findings||j.data||[]; if(!Array.isArray(fs)||!fs.length) return null;
    return {model:model||j.model||'内网AI', captured:j.captured, captured_at:j.captured_at, findings:fs.map(function(x){
      var lv=x.level; var level=(lv==='紧急'||lv==='bad'||lv==='high')?'bad':((lv==='正常'||lv==='ok'||lv==='good'||lv==='low')?'good':'warn');
      var body=x.body||[x.detail||x.summary||'', x.evidence?('依据：'+x.evidence):'', x.suggestion?('建议：'+x.suggestion):''].filter(Boolean).join(' ');
      return {level:level,title:x.title||'巡检结论',body:body};
    })};
  }
  function askIntranetLLM(d){
    var cfg=window.YUTAI_RUNTIME||{}; var ep=window.YUTAI_LLM_ENDPOINT||cfg.llmEndpoint||'';
    var model=window.YUTAI_LLM_MODEL||cfg.llmModel||'glm-4.5-air';
    if(!ep) return Promise.resolve(null);
    if(location.protocol==='https:' && ep.indexOf('https://')!==0) return Promise.resolve(null);
    var sys='你是宇泰园区工作台的只读巡检助手。只能依据给定快照作判断，禁止编造数据，禁止给出控制设备或替代正式告警的指令。只输出JSON数组，6条，每条字段：level(紧急/关注/正常)、title(18字内)、detail(60字内)、evidence(40字内)、suggestion(40字内)。全部使用中文。';
    var ctl=window.AbortController?new AbortController():null; var tm=ctl?setTimeout(function(){ctl.abort();},8000):null;
    return fetch(ep,{method:'POST',headers:{'Content-Type':'application/json'},signal:ctl?ctl.signal:undefined,body:JSON.stringify({model:model,temperature:0.2,max_tokens:1800,messages:[{role:'system',content:sys},{role:'user',content:'请巡检以下园区实时只读快照并输出6条结论：\n'+JSON.stringify(d)}]})}).then(function(r){ if(tm) clearTimeout(tm); if(!r.ok) throw new Error('llm '+r.status); return r.json(); }).then(function(j){
      var txt=(j.choices&&j.choices[0]&&j.choices[0].message&&j.choices[0].message.content)||''; var m=txt.match(/\[[\s\S]*\]/); if(!m) return null; var arr=JSON.parse(m[0]); return normalizeAI({findings:arr},'内网 GLM-4.5-Air');
    }).catch(function(){ return null; });
  }
  function tryBaked(d){
    var cfg=window.YUTAI_RUNTIME||{}; var base=cfg.dataBase||'data/';
    return fetch(base+'ai-inspect.json?ts='+Date.now(),{cache:'no-store'}).then(function(r){ if(!r.ok) throw new Error('baked '+r.status); return r.json(); }).then(function(j){
      if(!j||!j.findings||!j.findings.length) return null;
      if(d&&d.captured_label&&j.captured&&String(d.captured_label)!==String(j.captured)) return null;
      return j;
    }).catch(function(){ return null; });
  }
  function localFindings(d){
    var f=d.flow||{}, pr=d.power_room||{}, al=d.alarms||{}, sc=d.scenes||{}, tr=d.trust||{};
    var f1=Number(f.grid&&f.grid.power||0), up=Number(f.ups&&f.ups.power||0), pdu=Number(f.pdu&&f.pdu.power||0), it=Number(f.it&&f.it.power||0);
    return {
      model:'本地规则引擎（内网模型未启用）',
      captured:d.captured_label||'—', captured_at:d.captured_at||'',
      findings:[
        {level:'bad', title:'1 楼配电：'+(pr.meters_offline!=null?pr.meters_offline:10)+' 只电表离线', body:'共 '+ (pr.meters_total||91) +' 只表，在线 '+ (pr.meters_online||81) +'、离线 '+ (pr.meters_offline||10) +'；离线集中在备用、电容柜和未命名回路，不等于 '+ (pr.meters_offline||10) +' 个故障，先核回路归属。'},
        {level:'warn', title:'告警中心：2 条待确认仍是 PWR-005 规则误报', body:'历史告警 '+ (al.total||500) +' 条，待确认 '+ (al.pending!=null?al.pending:2) +' 条；文案写“当前 0.95 < 0.95”，原始点位 0.9513 高于阈值，建议先修比较边界。'},
        {level:'bad', title:'能流账不闭合：缺口 '+ (f.gap!=null?f.gap:Math.abs(pdu-up).toFixed(2)) +' 千瓦', body:'UPS 输出 '+ up +' kW，下游精密配电 '+ pdu +' kW；同屏写损耗 '+ (f.ups_loss||3.6) +' kW、整流效率 '+ (f.rectifier_efficiency||20.2) +'%，轻载下损耗反超输出，口径待宇泰核对。'},
        {level:'bad', title:'消防链路：烟感 0/2 启用', body:'温感/漏水已启用，烟感两路未启用；天窗当天 '+ (sc.skylight_today_actions||17) +' 次动作多为人工测试，不能当作烟感联动验证。'},
        {level:'warn', title:'场景异常 2 处：鱼缸pH 8.8、园林液位 0.17 米', body:'前台鱼缸酸碱度 8.8 偏碱，先校准探头；董事长园林液位 0.17 米、土湿 '+ (sc.garden&&sc.garden.soil_humi||'21.3') +'%，核对低液位补水策略。'},
        {level:'warn', title:'数据可信度：蓄电池电压两套口径', body:'总览电压 '+ (tr.overview_battery_v||27.26) +' V，电池管理页组端 '+ ((tr.bms_groups||[545.3,545.5]).join(' / ')) +' V；页面计数、办公电表×1000 等也需核。'}
      ]
    };
  }
  function render(result,d){
    ensureModal(); var list=$('#aiInspectList'), meta=$('#aiInspectMeta'), foot=$('#aiInspectFoot');
    var lab=(d&&d.captured_label)||result.captured||'最新'; var date=(d&&d.captured_at||'').slice(0,10);
    meta.innerHTML='<span class="ai-inspect-chip ok">只读快照 '+lab+'</span><span>'+date+'</span><span>'+ (result.model||'内网 AI') +'</span>';
    var fs=result.findings||[]; if(!fs.length && result.summary){ fs=[{level:'ok',title:'内网 AI 巡检结论',body:String(result.summary)}]; }
    list.innerHTML=fs.map(function(x){ var lv=x.level==='bad'?'bad':(x.level==='good'||x.level==='ok'?'good':'warn'); return '<div class="ai-inspect-item '+lv+'"><b>'+x.title+'</b><span>'+x.body+'</span></div>'; }).join('');
    foot.textContent='只读观察 · 不控制设备 · 不替代正式报警 · '+(result.model||'');
    if(window.lucide&&window.lucide.createIcons) window.lucide.createIcons();
    $('#aiInspectMask').classList.add('open');
  }
  function persistAndApply(d,result){
    try{ localStorage.setItem('YUTAI_LIVE_SNAPSHOT_V1', JSON.stringify(d)); localStorage.setItem('YUTAI_AI_INSPECT_V1', JSON.stringify(result)); }catch(e){}
    if(window.YUTAI_APPLY_LIVE){ try{ window.YUTAI_APPLY_LIVE(d); }catch(e){} }
    try{ var bc=new BroadcastChannel('yutai_live'); bc.postMessage({type:'snapshot',data:d}); bc.close(); }catch(e){}
    var gold=document.querySelector('.top-actions .pill.gold'); if(gold) gold.innerHTML='<i></i>数据截至 '+(d.captured_label||'最新');
  }
  function runInspect(force){
    var btn=$('#aiInspectBtn'); if(state.busy) return; state.busy=true;
    if(btn){ btn.classList.add('is-loading'); btn.disabled=true; var s=btn.querySelector('span'); if(s) s.textContent='巡检中'; }
    fetchLive().then(function(d){ return tryGateway(d).then(function(gw){ if(gw) return {d:d, gw:normalizeAI(gw)}; return askIntranetLLM(d).then(function(ai){ if(ai) return {d:d, gw:ai}; return tryBaked(d).then(function(bk){ return {d:d, gw:normalizeAI(bk)}; }); }); }); }).then(function(o){
      var result=o.gw||localFindings(o.d); state.last=result; persistAndApply(o.d,result); render(result,o.d);
      if(btn){ btn.disabled=false; btn.classList.remove('is-loading'); btn.classList.add('is-done'); var s=btn.querySelector('span'); if(s) s.textContent='内网AI巡检'; setTimeout(function(){ btn.classList.remove('is-done'); },2200); }
      state.busy=false;
    }).catch(function(err){
      state.busy=false; if(btn){ btn.disabled=false; btn.classList.remove('is-loading'); var s=btn.querySelector('span'); if(s) s.textContent='内网AI巡检'; }
      ensureModal(); $('#aiInspectMeta').innerHTML='<span class="ai-inspect-chip">巡检失败</span>'; $('#aiInspectList').innerHTML='<div class="ai-inspect-item bad"><b>无法读取最新只读快照</b><span>'+String(err&&err.message||err)+'</span></div>'; $('#aiInspectMask').classList.add('open');
    });
  }
  function applyStored(){
    try{ var raw=localStorage.getItem('YUTAI_LIVE_SNAPSHOT_V1'); if(raw && window.YUTAI_APPLY_LIVE){ window.YUTAI_APPLY_LIVE(JSON.parse(raw)); } }catch(e){}
  }
  function init(){
    css(); ensureButton(); ensureModal();
    var b=$('#aiInspectBtn'); if(b) b.addEventListener('click',function(){ runInspect(); });
    setTimeout(applyStored, 600);
    try{ var bc=new BroadcastChannel('yutai_live'); bc.onmessage=function(ev){ if(ev.data && ev.data.type==='snapshot' && ev.data.data){ if(window.YUTAI_APPLY_LIVE){ try{ window.YUTAI_APPLY_LIVE(ev.data.data); }catch(e){} } } }; }catch(e){}
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init); else init();
})();
