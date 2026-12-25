/* 内网 AI 巡检：多模型协同；优先内网网关→直连内网模型→内网模型结果文件→本地规则兜底 */
(function(){
  'use strict';
  var $=function(s,r){return (r||document).querySelector(s);};
  var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s));};
  var state={last:null,busy:false};
  function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
  var PAGE_NAMES={'00 今日结论':'00 指挥中心','00 指挥中心':'00 指挥中心','01 晨报':'01 晨报','02 观察台':'02 技术观察','03 研判室':'03 报告研判','04 AI测试':'04 AI能力验收','04 AI 测试':'04 AI能力验收','05 战略决策':'05 战略研究','06 决策建议':'06 今日拍板','07 园区实况':'07 园区证据','李国强画像':'李国强画像'};
  function pageName(n){ var k=String(n==null?'':n).trim(); return PAGE_NAMES[k]||k; }
  // 火山引擎中转：GitHub Pages 无本机 apiBase 时，由云端中转把只读巡检任务下发给 HCY02 本地电脑。
  // 本机直连 apiBase 存在时始终优先本机直连，不走中转。
  // 公开中转配置兜底：即使 runtime-config.js 偶发加载失败，实时中转仍可用（不含任何内网凭据）。
  window.YUTAI_RELAY_DEFAULT=window.YUTAI_RELAY_DEFAULT||{url:'https://svbe9spn1dmdam37g1l48.apigateway-cn-beijing.volceapi.com',key:'ytc_4hGNFuauOGdQXxedBglo8jV-'};
  function relayCfg(){
    var cfg=window.YUTAI_RUNTIME||{}; var d=window.YUTAI_RELAY_DEFAULT||{};
    var url=String(cfg.relayUrl||d.url||'').replace(/\/$/,''); var key=cfg.relayClientKey||d.key||'';
    if(!url||!key) return null;
    return {url:url,key:key,direct:!!cfg.apiBase};
  }
  function relayActive(){ var rc=relayCfg(); return !!(rc && !rc.direct); }
  function relayJob(kind,onProgress){
    var rc=relayCfg(); if(!rc||rc.direct) return Promise.reject(new Error('中转未启用（本机直连优先）'));
    var ctl=window.AbortController?new AbortController():null; var tm=ctl?setTimeout(function(){ctl.abort();},210000):null;
    function finish(){ if(tm){ clearTimeout(tm); tm=null; } }
    var headers={'Content-Type':'application/json','X-Relay-Client':rc.key};
    return fetch(rc.url+'/api/relay/jobs',{method:'POST',headers:headers,signal:ctl?ctl.signal:undefined,body:JSON.stringify({kind:kind})}).then(function(r){
      return r.text().then(function(t){ var j=null; try{j=JSON.parse(t);}catch(e){} if(!r.ok||!j||!j.ok||!j.job_id){ throw new Error((j&&j.error)||('中转返回 HTTP '+r.status)); } return j.job_id; });
    }).then(function(jid){
      var started=Date.now();
      function poll(){
        if(Date.now()-started>200000){ finish(); throw new Error('本地电脑未在 200 秒内完成巡检（可能离线或内网模型繁忙）'); }
        return fetch(rc.url+'/api/relay/jobs/'+encodeURIComponent(jid),{cache:'no-store',signal:ctl?ctl.signal:undefined}).then(function(r){
          if(!r.ok) throw new Error('中转轮询 HTTP '+r.status);
          return r.json();
        }).then(function(o){
          var job=(o&&o.job)||{}; if(onProgress){ try{ onProgress(job); }catch(e){} }
          if(job.status==='done'){ finish(); return {job_id:jid,job:job,result:job.result||{}}; }
          if(job.status==='error'){ finish(); var er=new Error(job.error||'本地电脑巡检失败'); er.job=job; throw er; }
          return new Promise(function(res){ setTimeout(res,1200); }).then(poll);
        });
      }
      return poll();
    }).catch(function(e){
      finish(); if(e&&e.name==='AbortError') throw new Error('中转超时：本地电脑可能离线，请检查 HCY02 本地服务与连接器');
      throw e;
    });
  }
  window.YUTAI_RELAY_RUN=relayJob;
  function slimResult(result){
    try{
      return JSON.parse(JSON.stringify(result,function(k,v){
        if(k==='voice_b64'||k==='_d') return undefined;
        if(k==='src' && typeof v==='string' && v.indexOf('data:audio/')===0) return 'data/ai-inspect-voice.wav';
        return v;
      }));
    }catch(e){ return result; }
  }
  function css(){
    if($('#aiInspectStyle')) return;
    var st=document.createElement('style'); st.id='aiInspectStyle';
    st.textContent=`
.ai-inspect-btn{border-color:rgba(255,193,114,.5)!important;background:linear-gradient(180deg,rgba(255,193,114,.18),rgba(255,193,114,.06))!important;color:#ffe2b8!important}
.ai-inspect-btn.is-loading svg{animation:aiSpin .8s linear infinite}.ai-inspect-btn.is-done{border-color:rgba(114,211,154,.55)!important}
.ai-inspect-mask{position:fixed;inset:0;z-index:9999;background:radial-gradient(1200px 600px at 50% 0%,rgba(28,74,105,.35),rgba(3,8,13,.82) 70%);backdrop-filter:blur(8px);display:none;align-items:center;justify-content:center;padding:22px}
.ai-inspect-mask.open{display:flex;animation:aiFade .18s ease}
.ai-inspect-panel{width:min(900px,100%);max-height:90vh;overflow:auto;border:1px solid rgba(103,210,244,.28);border-radius:18px;background:linear-gradient(155deg,#0d1a27 0%,#0a131d 55%,#081018 100%);box-shadow:0 40px 120px rgba(0,0,0,.7),inset 0 1px 0 rgba(255,255,255,.06);color:#e8f3f8;padding:20px 22px;font-family:"Segoe UI","Microsoft YaHei","Noto Sans SC",sans-serif;animation:aiUp .24s cubic-bezier(.2,.8,.2,1)}
.ai-inspect-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14px}
.ai-inspect-title{display:flex;align-items:center;gap:12px}
.ai-orb{width:42px;height:42px;border-radius:13px;display:flex;align-items:center;justify-content:center;color:#ffd18a;background:radial-gradient(circle at 30% 25%,rgba(255,214,150,.35),rgba(255,193,114,.08) 70%);border:1px solid rgba(255,193,114,.4);box-shadow:0 0 24px rgba(255,193,114,.16);flex:none}
.ai-orb svg{width:20px;height:20px}
.ai-title-row{display:flex;align-items:center;gap:8px;font-size:18px;font-weight:800;letter-spacing:.3px}
.ai-readonly{font-style:normal;font-size:10.5px;font-weight:600;padding:2px 8px;border-radius:999px;border:1px solid rgba(114,211,154,.4);color:#9be7bb;background:rgba(114,211,154,.08)}
.ai-inspect-meta{margin-top:6px;font-size:11px;color:#8fa4b3;display:flex;gap:7px;flex-wrap:wrap;align-items:center}
.ai-inspect-chip{display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;border:1px solid rgba(255,193,114,.32);background:rgba(255,193,114,.08);color:#ffd8a2}
.ai-inspect-chip.ok{border-color:rgba(114,211,154,.4);background:rgba(114,211,154,.09);color:#a9edc4}
.ai-inspect-chip.info{border-color:rgba(103,210,244,.35);background:rgba(103,210,244,.08);color:#9bdcf5}
.ai-inspect-close{background:none;border:0;color:#8fa4b3;font-size:24px;cursor:pointer;line-height:1;padding:2px 4px;border-radius:8px}
.ai-inspect-close:hover{color:#fff;background:rgba(255,255,255,.08)}
.ai-hero{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:12px;margin-top:16px}
.ai-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:9px}
.ai-stat{position:relative;border:1px solid rgba(255,255,255,.09);border-radius:12px;padding:11px 12px;background:linear-gradient(180deg,rgba(255,255,255,.045),rgba(255,255,255,.015));overflow:hidden}
.ai-stat:before{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:#64748b}
.ai-stat b{display:block;font-size:26px;line-height:1.05;letter-spacing:-.5px;font-weight:800}
.ai-stat span{display:block;font-size:11px;color:#8fa4b3;margin-top:4px}
.ai-stat.bad b{color:#ff8b8b}.ai-stat.bad:before{background:#ff6b6b;box-shadow:0 0 14px rgba(255,107,107,.6)}
.ai-stat.warn b{color:#ffc172}.ai-stat.warn:before{background:#ffc172}
.ai-stat.good b{color:#7bdba4}.ai-stat.good:before{background:#7bdba4}
.ai-summary{border:1px solid rgba(103,210,244,.22);border-radius:12px;padding:11px 13px;background:linear-gradient(180deg,rgba(103,210,244,.09),rgba(103,210,244,.02));display:flex;flex-direction:column;justify-content:center}
.ai-summary b{font-size:11px;color:#9bdcf5;letter-spacing:.5px;margin-bottom:4px}
.ai-summary span{font-size:12px;line-height:1.55;color:#cfe1ec}
.ai-roles{margin-top:13px;border:1px solid rgba(255,255,255,.07);border-radius:12px;padding:10px 12px;background:rgba(255,255,255,.02)}
.ai-roles-title{font-size:10.5px;color:#7f94a3;letter-spacing:.6px;margin-bottom:8px;display:flex;justify-content:space-between}
.ai-roles-title em{font-style:normal;color:#9bdcf5}
.ai-role-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:7px}
.ai-role{display:flex;gap:8px;align-items:flex-start;padding:7px 9px;border-radius:9px;border:1px solid rgba(255,255,255,.07);background:rgba(255,255,255,.025)}
.ai-role.on{border-color:rgba(103,210,244,.3);background:rgba(103,210,244,.06)}
.ai-role i{width:6px;height:6px;border-radius:50%;margin-top:5px;flex:none;background:#5d6d7a}
.ai-role.on i{background:#67d2f4;box-shadow:0 0 8px rgba(103,210,244,.9)}
.ai-role strong{display:block;font-size:11.5px;color:#dfeef7;font-weight:650;line-height:1.3}
.ai-role span{display:block;font-size:10px;color:#8197a6;line-height:1.35;margin-top:1px}
.ai-role.on strong{color:#c9f1ff}
.ai-group{margin-top:14px}
.ai-group-head{display:flex;align-items:center;gap:8px;font-size:11px;font-weight:700;letter-spacing:.8px;color:#8fa4b3;margin-bottom:7px}
.ai-group-head:after{content:"";flex:1;height:1px;background:rgba(255,255,255,.07)}
.ai-group-head.bad{color:#ff9d9d}.ai-group-head.warn{color:#ffd18a}.ai-group-head.good{color:#9be7bb}
.ai-inspect-list{display:grid;gap:8px}
.ai-inspect-item{position:relative;border:1px solid rgba(255,255,255,.09);border-radius:11px;padding:10px 12px 10px 14px;background:rgba(255,255,255,.028);overflow:hidden}
.ai-inspect-item:before{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:#64748b}
.ai-inspect-item.bad{border-color:rgba(255,120,120,.32);background:rgba(255,107,107,.055)}.ai-inspect-item.bad:before{background:#ff6b6b}
.ai-inspect-item.warn{border-color:rgba(255,193,114,.26);background:rgba(255,193,114,.04)}.ai-inspect-item.warn:before{background:#ffc172}
.ai-inspect-item.good{border-color:rgba(114,211,154,.24);background:rgba(114,211,154,.03)}.ai-inspect-item.good:before{background:#7bdba4}
.ai-inspect-item .ai-row{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin-bottom:4px}
.ai-inspect-item b{font-size:13px;font-weight:700;color:#eef7fc}
.ai-sev{font-size:9.5px;font-weight:700;padding:1px 6px;border-radius:6px;letter-spacing:.5px}
.ai-sev.bad{color:#ffd0d0;background:rgba(255,107,107,.2);border:1px solid rgba(255,107,107,.45)}
.ai-sev.warn{color:#ffe2b8;background:rgba(255,193,114,.16);border:1px solid rgba(255,193,114,.4)}
.ai-sev.good{color:#b9f4d2;background:rgba(114,211,154,.14);border:1px solid rgba(114,211,154,.36)}
.ai-by{display:inline-block;margin-left:2px;font-style:normal;font-weight:600;font-size:9.5px;padding:1px 6px;border-radius:6px;border:1px solid rgba(103,210,244,.32);color:#9bdcf5;background:rgba(103,210,244,.07)}
.ai-pages{margin-left:auto;display:flex;gap:4px;flex-wrap:wrap}
.ai-page{font-size:9.5px;color:#8fa4b3;border:1px solid rgba(255,255,255,.12);border-radius:6px;padding:1px 5px;background:rgba(255,255,255,.03)}
.ai-inspect-item span.ai-body{display:block;font-size:11.5px;line-height:1.6;color:#a9bcc9}
.ai-empty{font-size:12px;color:#8197a6;padding:8px 0}
.ai-inspect-foot{margin-top:14px;display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:10.5px;color:#7f94a3;flex-wrap:wrap}
.ai-inspect-foot button{background:rgba(103,210,244,.12);border:1px solid rgba(103,210,244,.4);color:#c9f1ff;border-radius:8px;padding:7px 13px;font-size:11px;cursor:pointer;font-weight:600}
.ai-inspect-foot button:hover{background:rgba(103,210,244,.22)}
.ai-skel{display:grid;gap:8px;margin-top:14px}.ai-skel div{height:58px;border-radius:11px;background:linear-gradient(90deg,rgba(255,255,255,.03),rgba(255,255,255,.08),rgba(255,255,255,.03));background-size:200% 100%;animation:aiShimmer 1.2s infinite}
@keyframes aiShimmer{to{background-position:-200% 0}}@keyframes aiSpin{to{transform:rotate(360deg)}}@keyframes aiFade{from{opacity:0}to{opacity:1}}@keyframes aiUp{from{opacity:0;transform:translateY(10px) scale(.985)}to{opacity:1;transform:none}}
.ai-live-strip{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 14px;padding:10px 13px;border:1px solid rgba(255,193,114,.32);border-radius:11px;background:linear-gradient(180deg,rgba(255,193,114,.10),rgba(12,23,34,.68));color:#dbe9f1;font:12px/1.5 "Segoe UI","Microsoft YaHei","Noto Sans SC",sans-serif;box-shadow:inset 0 1px 0 rgba(255,255,255,.05)}
.ai-live-strip i{width:7px;height:7px;border-radius:50%;background:#ffc172;box-shadow:0 0 8px rgba(255,193,114,.8);flex:none}
.ai-live-strip b{color:#ffe2b8}.ai-live-strip .ai-live-main{flex:1;min-width:220px}
.ai-live-strip .ai-live-headline{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
.ai-live-strip .ai-schip{display:inline-block;margin:0 2px;padding:1px 6px;border-radius:6px;font-size:10px;font-weight:700}
.ai-live-strip .ai-schip.bad{color:#ffd0d0;background:rgba(255,107,107,.18);border:1px solid rgba(255,107,107,.4)}
.ai-live-strip .ai-schip.warn{color:#ffe2b8;background:rgba(255,193,114,.14);border:1px solid rgba(255,193,114,.35)}
.ai-live-strip .ai-schip.good{color:#b9f4d2;background:rgba(114,211,154,.12);border:1px solid rgba(114,211,154,.32)}
.ai-live-strip .ai-live-count{color:#a9bcc9;margin-top:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ai-strip-chart{display:flex;align-items:center;gap:8px;margin-top:7px}
.ai-strip-bar{display:flex;flex:1;height:6px;min-width:100px;border-radius:99px;overflow:hidden;background:rgba(255,255,255,.08);box-shadow:inset 0 0 0 1px rgba(255,255,255,.05)}
.ai-strip-bar i{height:100%;min-width:2px;display:block;animation:aiGrow .6s ease forwards}
.ai-strip-note{font-size:9.5px;color:#7f94a3;white-space:nowrap}
.ai-live-strip button{background:rgba(103,210,244,.12);border:1px solid rgba(103,210,244,.4);color:#c9f1ff;border-radius:8px;padding:5px 10px;font-size:11px;cursor:pointer;flex:none;font-weight:600}
.ai-live-strip button:hover{background:rgba(103,210,244,.22)}

.ai-viz{display:grid;grid-template-columns:1.05fr 1fr 1.25fr;gap:9px;margin-top:13px}
.ai-viz-card{border:1px solid rgba(255,255,255,.08);border-radius:12px;padding:10px 12px;background:linear-gradient(180deg,rgba(255,255,255,.04),rgba(255,255,255,.015));min-width:0}
.ai-viz-title{font-size:10.5px;color:#8fa4b3;letter-spacing:.5px;margin-bottom:7px;display:flex;justify-content:space-between;gap:6px}
.ai-viz-title em{font-style:normal;color:#67d2f4}
.ai-donut-wrap{display:flex;align-items:center;gap:9px}
.ai-donut{width:78px;height:78px;flex:none}.ai-donut text{font-family:"Segoe UI","Microsoft YaHei",sans-serif}
.ai-legend{display:grid;gap:4px;font-size:10.5px;color:#a9bcc9;flex:1;min-width:0}
.ai-legend div{display:flex;align-items:center;gap:5px;justify-content:space-between}
.ai-legend i{width:6px;height:6px;border-radius:50%;display:inline-block;flex:none}
.ai-legend span{flex:1;color:#8fa4b3}.ai-legend b{color:#e8f3f8;font-weight:650}
.ai-bars{display:grid;gap:6px}
.ai-bar-row{display:grid;grid-template-columns:74px 1fr 18px;align-items:center;gap:6px;font-size:10.5px;color:#9fb2bf;white-space:nowrap}
.ai-bar-track{height:7px;border-radius:99px;background:rgba(255,255,255,.07);overflow:hidden}
.ai-bar-fill{height:100%;border-radius:99px;background:linear-gradient(90deg,#67d2f4,#4a9eff);width:0;animation:aiGrow .6s ease forwards}
.ai-bar-row b{color:#cfe1ec;text-align:right;font-weight:650}
.ai-flow{display:flex;align-items:center;justify-content:space-between;gap:3px;margin-top:2px}
.ai-flow-node{border:1px solid rgba(103,210,244,.25);border-radius:8px;padding:5px 4px;background:rgba(103,210,244,.05);text-align:center;flex:1;min-width:0}
.ai-flow-node span{display:block;font-size:9px;color:#8fa4b3;white-space:nowrap}
.ai-flow-node b{display:block;font-size:12.5px;color:#dff3fc;font-weight:750;line-height:1.25}.ai-flow-node b em{font-style:normal;font-size:8.5px;color:#8fa4b3;font-weight:500;margin-left:1px}
.ai-flow-arrow{color:#4a9eff;font-size:12px;flex:none;opacity:.8}
.ai-flow-meta{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px;font-size:10px;color:#9fb2bf}
.ai-flow-meta span{border:1px solid rgba(255,255,255,.1);border-radius:6px;padding:1px 5px;background:rgba(255,255,255,.025)}
.ai-flow-meta span.bad{border-color:rgba(255,107,107,.35);color:#ffb9b9;background:rgba(255,107,107,.08)}
.ai-flow-meta b{color:#e8f3f8}
.ai-foot-left{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
.ai-voice-btn{display:inline-flex;align-items:center;gap:5px;background:rgba(255,193,114,.12)!important;border:1px solid rgba(255,193,114,.42)!important;color:#ffe2b8!important}
.ai-voice-btn.playing{background:rgba(255,193,114,.24)!important;box-shadow:0 0 14px rgba(255,193,114,.25)}
.ai-voice-bars{display:inline-flex;align-items:center;gap:2px;height:10px}
.ai-voice-bars i{width:2px;height:4px;background:#ffc172;border-radius:1px;display:inline-block}
.ai-voice-btn.playing .ai-voice-bars i{animation:aiWave .7s ease-in-out infinite alternate}
.ai-voice-btn.playing .ai-voice-bars i:nth-child(2){animation-delay:.15s}.ai-voice-btn.playing .ai-voice-bars i:nth-child(3){animation-delay:.3s}
@keyframes aiWave{from{height:3px}to{height:10px}}@keyframes aiGrow{from{width:0}to{width:var(--w)}}
@media(max-width:820px){.ai-viz{grid-template-columns:1fr}}
@media(max-width:760px){.ai-hero{grid-template-columns:1fr}.ai-inspect-panel{padding:15px}.ai-stats{gap:7px}.ai-stat b{font-size:22px}}

`;
    document.head.appendChild(st);
  }
  function ensureModal(){
    if($('#aiInspectMask')) return;
    var m=document.createElement('div'); m.id='aiInspectMask'; m.className='ai-inspect-mask'; m.setAttribute('role','dialog'); m.setAttribute('aria-modal','true');
    m.innerHTML='<div class="ai-inspect-panel"><div class="ai-inspect-head"><div class="ai-inspect-title"><span class="ai-orb"><i data-lucide="scan-search"></i></span><div><div class="ai-title-row"><span>内网 AI 巡检</span><em class="ai-readonly">只读观察</em></div><div class="ai-inspect-meta" id="aiInspectMeta"><span>准备巡检…</span></div></div></div><button type="button" class="ai-inspect-close" id="aiInspectClose" aria-label="关闭">×</button></div><div class="ai-hero" id="aiInspectHero"></div><div class="ai-viz" id="aiInspectViz"></div><div class="ai-roles" id="aiInspectRoles"></div><div id="aiInspectList"></div><div class="ai-inspect-foot"><div class="ai-foot-left"><button type="button" class="ai-voice-btn" id="aiVoiceBtn"><span class="ai-voice-bars"><i></i><i></i><i></i></span>语音播报</button><span id="aiInspectFoot">只读观察 · 不控制设备 · 不替代正式报警</span></div><button type="button" id="aiInspectAgain">重新巡检</button></div></div>';
    document.body.appendChild(m);
    $('#aiInspectClose').addEventListener('click',function(){m.classList.remove('open'); if(audioEl){audioEl.pause();} try{var vb=$('#aiVoiceBtn'); if(vb) vb.classList.remove('playing');}catch(e){} });
    m.addEventListener('click',function(e){ if(e.target===m) m.classList.remove('open'); });
    $('#aiInspectAgain').addEventListener('click',function(){ runInspect(true); });
    $('#aiVoiceBtn').addEventListener('click',function(){ speak(state.last||{}); });
  }
  function ensureButton(){
    var acts=$('.top-actions'); if(!acts) return null;
    if($('#aiInspectBtn')) return $('#aiInspectBtn');
    var btn=document.createElement('button'); btn.type='button'; btn.id='aiInspectBtn'; btn.className='live-btn ai-inspect-btn';
    btn.title=relayActive()?'通过火山引擎中转指挥本地 HCY02：实时读取 PEMS，调用内网 GLM-4.5-Air / Qwen3-Coder / Embed / TTS':'用最新只读快照做一次内网多模型巡检';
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
  function normalizeAI(j,model){
    if(!j) return null;
    var fs=j.findings||j.data||[]; if(!Array.isArray(fs)||!fs.length) return null;
    return {model:model||j.model||'内网AI', models:j.models, model_pool:j.model_pool, roles:j.roles, summary:j.summary, captured:j.captured, captured_at:j.captured_at, generated_at:j.generated_at,
      _live:!!(j.live||j._live||j._relay), live:!!(j.live||j._live||j._relay), _relay:!!j._relay, voice:j.voice||null, source:j.source||'', read_mode:j.read_mode||'', server_meta:j.server_meta||null,
      findings:fs.map(function(x){
        var lv=x.level; var level=(lv==='紧急'||lv==='bad'||lv==='high'||lv==='critical')?'bad':((lv==='正常'||lv==='ok'||lv==='good'||lv==='low')?'good':'warn');
        var body=x.body||[x.detail||x.summary||'', x.evidence?('依据：'+x.evidence):'', x.suggestion?('建议：'+x.suggestion):''].filter(Boolean).join(' ');
        return {level:level,title:x.title||'巡检结论',body:body,by:x.by||'',pages:(x.pages||[]).map(pageName)};
      })};
  }
  function tryGateway(d){
    var cfg=window.YUTAI_RUNTIME||{}; var base=(cfg.apiBase||'').replace(/\/$/,''); var isLocal=!!base;
    var ep=window.YUTAI_AI_ENDPOINT || (base ? base+'/api/workbench/ai-inspect' : '/api/workbench/ai-inspect');
    // 静态站（无本机服务、未显式配置网关）不发送无意义的 POST，直接走只读快照回退
    if(!isLocal && !window.YUTAI_AI_ENDPOINT) return Promise.resolve(null);
    var ctl=window.AbortController?new AbortController():null; var tm=ctl?setTimeout(function(){ctl.abort();},240000):null;
    return fetch(ep,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},signal:ctl?ctl.signal:undefined,body:JSON.stringify({page:location.pathname.split('/').pop()||'index.html',read_full_snapshot:true,models:['glm-4.5-air','qwen3-coder','embed']})}).then(function(r){
      if(tm) clearTimeout(tm);
      if(r.status===404||r.status===405) return null;
      return r.text().then(function(txt){
        var j=null; try{ j=JSON.parse(txt); }catch(e){}
        if(!r.ok){
          // 静态托管（GitHub Pages 等）对未知接口常返回 HTML 错误页（404/405/501 等）：回退只读快照链路
          if(!isLocal && !j) return null;
          var msg=(j&&(j.error||j.message))||('HTTP '+r.status);
          var er=new Error(msg); er.isLive=true; throw er;
        }
        var res=normalizeAI(j);
        if(!res){ var er2=new Error('内网模型返回为空'); er2.isLive=true; throw er2; }
        return res;
      });
    }).catch(function(e){
      if(tm) clearTimeout(tm);
      if(e&&e.isLive) throw e;
      if(isLocal){ var ne=new Error('本地实时服务不可达：'+(e&&e.message||e)); ne.isLive=true; throw ne; }
      return null;
    });
  }
  function askLocalModels(d){
    var cfg=window.YUTAI_RUNTIME||{}; var ms=cfg.localModels||[];
    if(!ms.length||location.protocol==='https:') return Promise.resolve(null);
    var sys='你是宇泰园区工作台的只读巡检助手。只能依据给定快照作判断，禁止编造数据，禁止给出控制设备或替代正式告警的指令。只输出 JSON 数组，每条字段：level(紧急/关注/正常)、title(18字内)、detail(60字内)、evidence(40字内)、suggestion(40字内)。全部使用中文。';
    function ask(m){
      var ctl=window.AbortController?new AbortController():null; var tm=ctl?setTimeout(function(){ctl.abort();},70000):null;
      var payload={model:m.model,temperature:0.2,max_tokens:1400,chat_template_kwargs:{enable_thinking:false},messages:[{role:'system',content:sys+(m.focus||'')},{role:'user',content:'请巡检以下园区实时只读快照，输出3到4条不重复的巡检结论：\n'+JSON.stringify(d)}]};
      return fetch(m.endpoint,{method:'POST',headers:{'Content-Type':'application/json'},signal:ctl?ctl.signal:undefined,body:JSON.stringify(payload)}).then(function(r){ if(tm) clearTimeout(tm); if(!r.ok) throw new Error(m.name+' '+r.status); return r.json(); }).then(function(j){
        var txt=(j.choices&&j.choices[0]&&j.choices[0].message&&j.choices[0].message.content)||''; var mm=txt.match(/\[[\s\S]*\]/); if(!mm) return []; var arr=JSON.parse(mm[0]); if(!Array.isArray(arr)) return [];
        return arr.map(function(x){ var lv=x.level||x.severity||''; var level=(lv==='紧急'||lv==='bad'||lv==='high')?'bad':((lv==='正常'||lv==='ok'||lv==='good'||lv==='low')?'good':'warn'); var body=x.body||[x.detail||x.summary||'',x.evidence?('依据：'+x.evidence):'',x.suggestion?('建议：'+x.suggestion):''].filter(Boolean).join(' '); return {level:level,title:x.title||'巡检结论',body:body,by:m.name,pages:[]}; });
      }).catch(function(){ if(tm) clearTimeout(tm); return []; });
    }
    return Promise.all(ms.map(ask)).then(function(groups){
      var fs=[]; groups.forEach(function(g){ fs=fs.concat(g||[]); });
      if(!fs.length) return null;
      var seen={}; fs=fs.filter(function(x){ var k=String(x.title).replace(/\s+/g,''); if(!k||seen[k]) return false; seen[k]=1; return true; });
      var order={bad:0,warn:1,good:2}; fs.sort(function(a,b){ return order[a.level]-order[b.level]; });
      return assignPagesLocal(fs,cfg).then(function(fs2){
        var c=counts(fs2); var bads=fs2.filter(function(x){return x.level==='bad';}).map(function(x){return x.title;});
        var summary=c.bad+' 项紧急、'+c.warn+' 项关注、'+c.good+' 项正常；'+(bads.length?bads.slice(0,2).join('、')+' 需优先处理。':'暂无紧急事项。');
        var roles=ms.map(function(m){ return {name:m.name,role:m.role||'模型巡检',state:'参与',count:fs2.filter(function(x){return x.by===m.name;}).length}; });
        if(cfg.embed) roles.push({name:cfg.embed.name||'Qwen3-Embed',role:'页面影响归类',state:'参与',count:fs2.length});
        (cfg.modelPool||[]).forEach(function(n){ roles.push({name:n.name||n,role:n.role||'待命',state:'待命',count:0}); });
        return {model:'内网多模型 · '+ms.map(function(m){return m.name;}).join(' + '),models:ms.map(function(m){return m.name;}),roles:roles,summary:summary,captured:d.captured_label||'最新',captured_at:d.captured_at||'',generated_at:new Date().toISOString(),findings:fs2,_live:true};
      });
    }).catch(function(){ return null; });
  }
  function assignPagesLocal(fs,cfg){
    var e=cfg.embed; if(!e||!e.endpoint) return Promise.resolve(fs);
    var themes=[['00 今日结论','今日结论 园区总体运行态势 关键指标 能效 设备在线'],['01 晨报','每日晨报 值班摘要 重点风险'],['02 技术观察','技术观察 电表 告警 传感 数据质量 规则边界'],['06 今日拍板','今日拍板 需领导拍板 决策 风险 处置'],['07 园区证据','园区证据 能流 UPS 消防 场景 鱼缸 园林']];
    var items=fs.map(function(x){ return x.title+' '+x.body; }); var inputs=themes.map(function(t){return t[1];}).concat(items);
    var ctl=window.AbortController?new AbortController():null; var tm=ctl?setTimeout(function(){ctl.abort();},20000):null;
    return fetch(e.endpoint,{method:'POST',headers:{'Content-Type':'application/json'},signal:ctl?ctl.signal:undefined,body:JSON.stringify({model:e.model,input:inputs})}).then(function(r){ if(tm) clearTimeout(tm); if(!r.ok) throw new Error('embed '+r.status); return r.json(); }).then(function(j){
      var vecs=(j.data||[]).map(function(x){return x.embedding;}).filter(Boolean); if(vecs.length!==inputs.length) return fs;
      function cos(a,b){ var n=0,da=0,db=0; for(var i=0;i<a.length;i++){n+=a[i]*b[i];da+=a[i]*a[i];db+=b[i]*b[i];} return da&&db?n/Math.sqrt(da*db):0; }
      var tv=vecs.slice(0,themes.length);
      fs.forEach(function(x,idx){ var iv=vecs[themes.length+idx]; if(!iv) return; var arr=themes.map(function(t,i){return [t[0],cos(iv,tv[i])];}).sort(function(a,b){return b[1]-a[1];}); x.pages=arr.filter(function(a){return a[1]>=0.42;}).slice(0,3).map(function(a){return a[0];}); if(!x.pages.length) x.pages=[arr[0][0]]; });
      return fs;
    }).catch(function(){ if(tm) clearTimeout(tm); return fs; });
  }
  function askIntranetLLM(d){
    var cfg=window.YUTAI_RUNTIME||{}; var ep=window.YUTAI_LLM_ENDPOINT||cfg.llmEndpoint||'';
    var model=window.YUTAI_LLM_MODEL||cfg.llmModel||'glm-4.5-air';
    if(!ep) return Promise.resolve(null);
    if(location.protocol==='https:' && ep.indexOf('https://')!==0) return Promise.resolve(null);
    var sys='你是宇泰园区工作台的只读巡检助手。只能依据给定快照作判断，禁止编造数据，禁止给出控制设备或替代正式告警的指令。只输出JSON数组，每条字段：level(紧急/关注/正常)、title(18字内)、detail(60字内)、evidence(40字内)、suggestion(40字内)。全部使用中文。';
    var ctl=window.AbortController?new AbortController():null; var tm=ctl?setTimeout(function(){ctl.abort();},8000):null;
    return fetch(ep,{method:'POST',headers:{'Content-Type':'application/json'},signal:ctl?ctl.signal:undefined,body:JSON.stringify({model:model,temperature:0.2,max_tokens:1800,messages:[{role:'system',content:sys},{role:'user',content:'请巡检以下园区实时只读快照并输出6条结论：\n'+JSON.stringify(d)}]})}).then(function(r){ if(tm) clearTimeout(tm); if(!r.ok) throw new Error('llm '+r.status); return r.json(); }).then(function(j){
      var txt=(j.choices&&j.choices[0]&&j.choices[0].message&&j.choices[0].message.content)||''; var m=txt.match(/\[[\s\S]*\]/); if(!m) return null; var arr=JSON.parse(m[0]); return normalizeAI({findings:arr},'内网 GLM-4.5-Air');
    }).catch(function(){ if(tm) clearTimeout(tm); return null; });
  }
  function tryBaked(d){
    var cfg=window.YUTAI_RUNTIME||{}; var base=cfg.dataBase||'data/';
    return fetch(base+'ai-inspect.json?ts='+Date.now(),{cache:'no-store'}).then(function(r){ if(!r.ok) throw new Error('baked '+r.status); return r.json(); }).then(function(j){
      if(!j||!j.findings||!j.findings.length) return null;
      if(d&&d.captured_label&&j.captured&&String(d.captured_label)!==String(j.captured)) return null;
      var res=normalizeAI(j);
      // GitHub Pages 等静态站没有本机实时服务：显式去掉 live 标记，避免把落盘快照伪装成实时结果
      if(res && !cfg.apiBase){ res._live=false; res.live=false; res.source='GitHub Pages 只读快照'; }
      return res;
    }).catch(function(){ return null; });
  }
  function localFindings(d){
    var f=d.flow||{}, pr=d.power_room||{}, al=d.alarms||{}, sc=d.scenes||{}, tr=d.trust||{};
    var f1=Number(f.grid&&f.grid.power||0), up=Number(f.ups&&f.ups.power||0), pdu=Number(f.pdu&&f.pdu.power||0), it=Number(f.it&&f.it.power||0);
    return {
      model:'本地规则引擎（内网模型未启用）', models:['本地规则'], captured:d.captured_label||'—', captured_at:d.captured_at||'',
      summary:'内网模型未接通，当前为本地规则兜底结果。',
      roles:[{name:'本地规则引擎',role:'兜底规则',state:'参与',count:6}],
      findings:[
        {level:'bad', title:'1 楼配电：'+(pr.meters_offline!=null?pr.meters_offline:10)+' 只电表离线', body:'共 '+ (pr.meters_total||91) +' 只表，在线 '+ (pr.meters_online||81) +'、离线 '+ (pr.meters_offline||10) +'；离线集中在备用、电容柜和未命名回路，不等于 '+ (pr.meters_offline||10) +' 个故障，先核回路归属。',pages:['02 观察台','00 指挥中心']},
        {level:'warn', title:'告警中心：2 条待确认仍是 PWR-005 规则误报', body:'历史告警 '+ (al.total||500) +' 条，待确认 '+ (al.pending!=null?al.pending:2) +' 条；文案写“当前 0.95 < 0.95”，原始点位 0.9513 高于阈值，建议先修比较边界。',pages:['02 观察台','00 指挥中心']},
        {level:'bad', title:'能流账不闭合：缺口 '+ (f.gap!=null?f.gap:Math.abs(pdu-up).toFixed(2)) +' 千瓦', body:'UPS 输出 '+ up +' kW，下游精密配电 '+ pdu +' kW；同屏写损耗 '+ (f.ups_loss||3.6) +' kW、整流效率 '+ (f.rectifier_efficiency||20.2) +'%，轻载下损耗反超输出，口径待宇泰核对。',pages:['07 园区实况','02 观察台']},
        {level:'bad', title:'消防链路：烟感 0/2 启用', body:'温感/漏水已启用，烟感两路未启用；天窗当天 '+ (sc.skylight_today_actions||17) +' 次动作多为人工测试，不能当作烟感联动验证。',pages:['07 园区实况','02 观察台']},
        {level:'warn', title:'场景异常 2 处：鱼缸pH 8.8、园林液位 0.17 米', body:'前台鱼缸酸碱度 8.8 偏碱，先校准探头；董事长园林液位 0.17 米、土湿 '+ (sc.garden&&sc.garden.soil_humi||'21.3') +'%，核对低液位补水策略。',pages:['07 园区实况']},
        {level:'warn', title:'数据可信度：蓄电池电压两套口径', body:'总览电压 '+ (tr.overview_battery_v||27.26) +' V，电池管理页组端 '+ ((tr.bms_groups||[545.3,545.5]).join(' / ')) +' V；页面计数、办公电表×1000 等也需核。',pages:['02 观察台','00 指挥中心']}
      ]
    };
  }
  function counts(fs){ var c={bad:0,warn:0,good:0}; fs.forEach(function(x){ if(x.level==='bad')c.bad++; else if(x.level==='good')c.good++; else c.warn++; }); return c; }
  var audioEl=null;
  function renderViz(result,d){
    var fs=result.findings||[]; var c=counts(fs); var total=fs.length||1;
    var viz=$('#aiInspectViz'); if(!viz) return;
    var C=2*Math.PI*46; var segs=[['bad',c.bad,'#ff6b6b'],['warn',c.warn,'#ffc172'],['good',c.good,'#7bdba4']]; var off=0; var rings='';
    segs.forEach(function(s){ var len=C*(s[1]/total); if(len>0){ rings+='<circle cx="60" cy="60" r="46" fill="none" stroke="'+s[2]+'" stroke-width="13" stroke-linecap="butt" stroke-dasharray="'+len.toFixed(2)+' '+(C-len).toFixed(2)+'" stroke-dashoffset="'+(-off).toFixed(2)+'" transform="rotate(-90 60 60)"/>'; off+=len; } });
    var donut='<svg class="ai-donut" viewBox="0 0 120 120"><circle cx="60" cy="60" r="46" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="13"/><g>'+rings+'</g><text x="60" y="56" text-anchor="middle" fill="#e8f3f8" font-size="24" font-weight="800">'+fs.length+'</text><text x="60" y="73" text-anchor="middle" fill="#8fa4b3" font-size="9.5">条结论</text></svg>';
    var legend=segs.map(function(s){ return '<div><i style="background:'+s[2]+'"></i><span>'+({bad:'紧急',warn:'关注',good:'正常'})[s[0]]+'</span><b>'+s[1]+'</b></div>'; }).join('');
    var pc={}; fs.forEach(function(x){ (x.pages||[]).forEach(function(pg){ pc[pg]=(pc[pg]||0)+1; }); });
    var arr=Object.keys(pc).map(function(k){return [k,pc[k]];}).sort(function(a,b){return b[1]-a[1];}).slice(0,4); var mx=Math.max.apply(null,arr.map(function(x){return x[1];}).concat([1]));
    var bars=arr.length?arr.map(function(x){ var w=Math.round(x[1]/mx*100); return '<div class="ai-bar-row"><span>'+esc(x[0])+'</span><div class="ai-bar-track"><div class="ai-bar-fill" style="--w:'+w+'%;width:'+w+'%"></div></div><b>'+x[1]+'</b></div>'; }).join(''):'<div class="ai-empty">无页面影响数据</div>';
    var f=(d&&d.flow)||{}; function kv(o,k){ return o&&typeof o[k]==='number'?o[k]:0; }
    var grid=kv(f.grid,'power'), ups=kv(f.ups,'power'), pdu=kv(f.pdu,'power'), it=kv(f.it,'power'), gap=typeof f.gap==='number'?f.gap:Math.max(0,Math.abs(pdu-ups)); var pue=typeof f.pue==='number'?f.pue:0; var load=typeof f.ups.load_rate==='number'?f.ups.load_rate:(kv(f.ups,'load')||0);
    var nodes=[['电网',grid],['UPS',ups],['配电',pdu],['IT',it]];
    var flow='<div class="ai-flow">'+nodes.map(function(n,i){ return '<div class="ai-flow-node"><span>'+n[0]+'</span><b>'+n[1]+'<em>kW</em></b></div>'+(i<nodes.length-1?'<span class="ai-flow-arrow">›</span>':''); }).join('')+'</div>';
    var meta='<div class="ai-flow-meta"><span class="'+(gap>1?'bad':'')+'">能流缺口 <b>'+gap+' kW</b></span><span>PUE <b>'+pue+'</b></span><span>UPS 负载率 <b>'+load+'%</b></span></div>';
    viz.innerHTML='<div class="ai-viz-card"><div class="ai-viz-title"><span>结论构成</span><em>代码绘制</em></div><div class="ai-donut-wrap">'+donut+'<div class="ai-legend">'+legend+'</div></div></div><div class="ai-viz-card"><div class="ai-viz-title"><span>影响页面</span><em>向量归类</em></div><div class="ai-bars">'+bars+'</div></div><div class="ai-viz-card"><div class="ai-viz-title"><span>能流快照</span><em>实时只读</em></div>'+flow+meta+'</div>';
  }
  function speak(result){
    var btn=$('#aiVoiceBtn'); if(!btn) return;
    if(audioEl && !audioEl.paused){ audioEl.pause(); audioEl.currentTime=0; btn.classList.remove('playing'); return; }
    var cfg=window.YUTAI_RUNTIME||{}; var v=(result&&result.voice)||{}; var src=v.src||(cfg.dataBase||'data/')+'ai-inspect-voice.wav';
    function stop(){ btn.classList.remove('playing'); }
    btn.classList.add('playing');
    if(result&&result._live&&cfg.voiceEndpoint){
      var vt=(result.summary||'')+'。'; (result.findings||[]).slice(0,3).forEach(function(x){ vt+=x.title+'。'; });
      try{ if(audioEl){ audioEl.pause(); } fetch(cfg.voiceEndpoint,{method:'POST',headers:{'Content-Type':'text/plain; charset=utf-8'},body:vt}).then(function(r){ if(!r.ok) throw new Error('tts'); return r.blob(); }).then(function(bl){ audioEl=new Audio(URL.createObjectURL(bl)); audioEl.onended=stop; audioEl.play().catch(fallback); }).catch(fallback); return; }catch(e){}
    }
    try{ if(audioEl){ audioEl.pause(); } audioEl=new Audio(src); audioEl.onended=stop; audioEl.onerror=fallback; audioEl.play().catch(fallback); }catch(e){ fallback(); }
    function fallback(){ stop(); try{ if(!window.speechSynthesis) return; window.speechSynthesis.cancel(); var fs=(result&&result.findings)||[]; var txt=(result&&result.summary)||''; fs.slice(0,3).forEach(function(x){ txt+='。'+x.title+'。'+x.body; }); var u=new SpeechSynthesisUtterance(txt); u.lang='zh-CN'; u.rate=1.02; u.onstart=function(){btn.classList.add('playing');}; u.onend=stop; window.speechSynthesis.speak(u); }catch(err){} }
  }
  function render(result,d){
    ensureModal(); d=d||result._d||{};
    var resultN=normalizeAI(result,result&&result.model); if(resultN){ resultN.roles=result.roles||resultN.roles; resultN.summary=result.summary||resultN.summary; resultN.models=result.models||resultN.models; resultN.model_pool=result.model_pool||resultN.model_pool; result=resultN; }
    var fs=result.findings||[]; var c=counts(fs);
    var lab=result.captured||(d&&d.captured_label)||'最新'; var date=(result.captured_at||d&&d.captured_at||'').slice(0,10);
    var mlabel=result.model||'内网 AI'; if(result.models&&result.models.length) mlabel='内网多模型 · '+result.models.join(' + ');
    var isLive=!!(result._live||result.live);
    $('#aiInspectMeta').innerHTML='<span class="ai-inspect-chip ok">'+(isLive?'PEMS 实时快照 ':'只读快照 ')+esc(lab)+'</span><span>'+esc(date)+'</span><span class="ai-inspect-chip info">'+esc(mlabel)+'</span>'+(result._relay?'<span class="ai-inspect-chip info">中转 · 本地 HCY02 实跑</span>':'');
    $('#aiInspectHero').innerHTML='<div class="ai-stats"><div class="ai-stat bad"><b>'+c.bad+'</b><span>紧急</span></div><div class="ai-stat warn"><b>'+c.warn+'</b><span>关注</span></div><div class="ai-stat good"><b>'+c.good+'</b><span>正常</span></div></div><div class="ai-summary"><b>值班长摘要</b><span>'+esc(result.summary||('共巡检 '+fs.length+' 条，其中紧急 '+c.bad+' 条、关注 '+c.warn+' 条。'))+'</span></div>';
    try{ renderViz(result,d); }catch(e){ var vz=$('#aiInspectViz'); if(vz) vz.innerHTML=''; }
    var roles=result.roles||[]; if(roles.length){ $('#aiInspectRoles').style.display=''; $('#aiInspectRoles').innerHTML='<div class="ai-roles-title"><span>内网模型协同</span><em>本次参与 '+roles.filter(function(r){return r.state==='参与';}).length+' 个 · 待命 '+roles.filter(function(r){return r.state!=='参与';}).length+' 个</em></div><div class="ai-role-grid">'+roles.map(function(r){ return '<div class="ai-role '+(r.state==='参与'?'on':'')+'"><i></i><div><strong>'+esc(r.name)+'</strong><span>'+esc(r.role||'')+(r.count?(' · '+r.count+' 条'):'')+'</span></div></div>'; }).join('')+'</div>'; } else { $('#aiInspectRoles').style.display='none'; }
    var order=[['bad','紧急'],['warn','关注'],['good','正常']]; var html='';
    order.forEach(function(g){ var items=fs.filter(function(x){return x.level===g[0];}); if(!items.length) return; html+='<div class="ai-group"><div class="ai-group-head '+g[0]+'">'+g[1]+' · '+items.length+' 条</div><div class="ai-inspect-list">'+items.map(function(x){ var lv=x.level==='bad'?'bad':(x.level==='good'?'good':'warn'); var sv=x.level==='bad'?'紧急':(x.level==='good'?'正常':'关注'); return '<div class="ai-inspect-item '+lv+'"><div class="ai-row"><b>'+esc(x.title)+'</b><em class="ai-sev '+lv+'">'+sv+'</em>'+(x.by?'<em class="ai-by">'+esc(x.by)+'</em>':'')+(x.pages&&x.pages.length?'<span class="ai-pages">'+x.pages.map(function(p){return '<span class="ai-page">影响 '+esc(p)+'</span>';}).join('')+'</span>':'')+'</div><span class="ai-body">'+esc(x.body)+'</span></div>'; }).join('')+'</div></div>'; });
    if(!html) html='<div class="ai-empty">本次未返回巡检结论，请重新巡检。</div>';
    $('#aiInspectList').innerHTML=html;
    var gen=result.generated_at?(' · 生成 '+(result.generated_at||'').slice(11,16)):'';
    $('#aiInspectFoot').textContent='只读观察 · 不控制设备 · 不替代正式报警 · '+mlabel+gen;
    if(window.lucide&&window.lucide.createIcons) window.lucide.createIcons();
    $('#aiInspectMask').classList.add('open');
  }
  function ensureStrip(){
    if($('#aiLiveStrip')) return $('#aiLiveStrip');
    var main=$('main'); if(!main) return null;
    var bar=document.createElement('div'); bar.id='aiLiveStrip'; bar.className='ai-live-strip';
    if(main.classList.contains('shell')){
      bar.style.margin='14px 34px';
      var h=main.querySelector(':scope > .topbar');
      if(h&&h.nextSibling) main.insertBefore(bar,h.nextSibling); else if(h) main.appendChild(bar); else main.insertBefore(bar,main.firstChild);
      return bar;
    }
    bar.style.maxWidth='1120px'; bar.style.margin='14px auto'; bar.style.width='calc(100% - 32px)';
    var head=main.querySelector(':scope > .cc-head, :scope > .brief-hero, :scope > .pems-head, :scope > .pems-inbox, :scope > .page-head, :scope > .pf-hero');
    if(head&&head.nextSibling) main.insertBefore(bar,head.nextSibling); else main.insertBefore(bar,main.firstChild);
    return bar;
  }
  function renderStrip(d,result){
    var bar=ensureStrip(); if(!bar) return;
    var fs=result.findings||[]; if(!fs.length) return; var c=counts(fs); var tot=fs.length||1;
    var top=fs.find(function(x){return x.level==='bad';})||fs[0]||{};
    var lab=(result.captured||d&&d.captured_label||result.captured||'最新');
    var via=result._relay?'实时中转 · 本地 HCY02':('快照 '+lab);
    var models=(result.models&&result.models.length)?result.models.join(' + '):(result.model||'内网AI');
    var seg=[['bad',c.bad,'#ff6b6b'],['warn',c.warn,'#ffc172'],['good',c.good,'#7bdba4']].map(function(s){ return '<i style="width:'+(s[1]/tot*100).toFixed(1)+'%;background:'+s[2]+'" title="'+({bad:'紧急',warn:'关注',good:'正常'})[s[0]]+' '+s[1]+'"></i>'; }).join('');
    bar.innerHTML='<i></i><div class="ai-live-main"><div class="ai-live-headline"><b>内网AI巡检</b> · '+esc(via)+' · '+esc(models)+'<span class="ai-schip bad">紧急 '+c.bad+'</span><span class="ai-schip warn">关注 '+c.warn+'</span><span class="ai-schip good">正常 '+c.good+'</span></div><div class="ai-strip-chart"><div class="ai-strip-bar">'+seg+'</div><span class="ai-strip-note">代码绘制 · 只读</span></div><div class="ai-live-count">重点：'+esc(top.title||'')+'</div></div><button type="button" id="aiLiveOpen">查看巡检</button>';
    var ob=$('#aiLiveOpen'); if(ob) ob.addEventListener('click',function(){ if(state.last){ render(state.last, state.last._d||d||{}); } else { runInspect(); } });
  }
  function persistAndApply(d,result){
    try{ localStorage.setItem('YUTAI_LIVE_SNAPSHOT_V1', JSON.stringify(d)); localStorage.setItem('YUTAI_AI_INSPECT_V1', JSON.stringify(slimResult(result))); }catch(e){}
    if(window.YUTAI_APPLY_LIVE){ try{ window.YUTAI_APPLY_LIVE(d); }catch(e){} }
    if(window.YUTAI_APPLY_AI){ try{ window.YUTAI_APPLY_AI(result); }catch(e){} }
    try{ renderStrip(d,result); }catch(e){}
    try{ var bc=new BroadcastChannel('yutai_live'); bc.postMessage({type:'snapshot',data:d,ai:result}); bc.close(); }catch(e){}
    var gold=document.querySelector('.top-actions .pill.gold'); if(gold) gold.innerHTML='<i></i>数据截至 '+(d.captured_label||'最新');
  }
  function setBusy(btn,b){ if(!btn) return; btn.disabled=b; btn.classList.toggle('is-loading',b); var s=btn.querySelector('span'); if(s) s.textContent=b?'巡检中':'内网AI巡检'; }
  function showRunError(err,relayMode){
    state.busy=false;
    ensureModal();
    $('#aiInspectMeta').innerHTML='<span class="ai-inspect-chip">'+(relayMode?'中转实时巡检未完成':'实时巡检失败')+'</span><span>'+(relayMode?'本地电脑可能离线，当前保留只读快照':'页面保留上一次成功快照')+'</span>';
    $('#aiInspectHero').innerHTML=''; var vz=$('#aiInspectViz'); if(vz) vz.innerHTML=''; $('#aiInspectRoles').style.display='none';
    var hint=relayMode?'请确认 HCY02 本地工作台（127.0.0.1:8899）与中转连接器 local_bridge.py 正在运行，随后重试。':'';
    $('#aiInspectList').innerHTML='<div class="ai-inspect-item bad"><div class="ai-row"><b>'+(relayMode?'本地实时巡检未完成':'实时巡检未完成')+'</b><em class="ai-sev bad">失败</em></div><span class="ai-body">'+esc(String(err&&err.message||err))+(hint?'<br>'+esc(hint):'')+'</span></div>';
    $('#aiInspectMask').classList.add('open');
  }
  function runLocalInspect(){
    ensureModal(); $('#aiInspectMeta').innerHTML='<span class="ai-inspect-chip ok">PEMS 实时读取 + 内网多模型研判中…</span><span>约 20–40 秒</span>'; $('#aiInspectHero').innerHTML=''; var vz=$('#aiInspectViz'); if(vz) vz.innerHTML=''; $('#aiInspectRoles').style.display='none'; $('#aiInspectList').innerHTML='<div class="ai-skel"><div></div><div></div><div></div></div>'; $('#aiInspectMask').classList.add('open');
    return fetchLive().then(function(d){
      try{ if(window.YUTAI_APPLY_LIVE) window.YUTAI_APPLY_LIVE(d); }catch(e){}
      var meta=$('#aiInspectMeta'); if(meta) meta.innerHTML='<span class="ai-inspect-chip ok">PEMS 快照 '+esc(d.captured_label||'最新')+'</span><span class="ai-inspect-chip info">内网 GLM-4.5-Air + Qwen3-Coder + Embed 研判中…</span>';
      return tryGateway(d).then(function(gw){ if(gw) return {d:d,gw:gw}; return askLocalModels(d).then(function(lm){ if(lm) return {d:d,gw:lm}; return askIntranetLLM(d).then(function(ai){ if(ai) return {d:d,gw:ai}; return tryBaked(d).then(function(bk){ return {d:d,gw:bk}; }); }); }); });
    }).then(function(o){
      var result=o.gw||localFindings(o.d); state.last=result; result._d=o.d; persistAndApply(o.d,result); render(result,o.d);
      return result;
    });
  }
  function runViaRelay(){
    ensureModal();
    $('#aiInspectMeta').innerHTML='<span class="ai-inspect-chip ok">火山引擎中转 → 本地 HCY02</span><span class="ai-inspect-chip info" id="aiRelayProg">已下发，等待本地电脑接单…</span>';
    $('#aiInspectHero').innerHTML=''; var vz=$('#aiInspectViz'); if(vz) vz.innerHTML=''; $('#aiInspectRoles').style.display='none';
    $('#aiInspectList').innerHTML='<div class="ai-skel"><div></div><div></div><div></div></div>'; $('#aiInspectMask').classList.add('open');
    function onProgress(job){
      var p=job.progress||{}; var note=p.note||((job.status==='queued')?'已下发，等待本地电脑接单…':'本地 HCY02 正在执行…');
      var stageMap={queued:'已下发 · 等待接单',pems:'本地读取 PEMS',ai:'内网多模型研判中',voice:'整理语音与结果',done:'完成 · 刷新页面',error:'本地执行失败'};
      var el=$('#aiRelayProg'); if(el) el.textContent=(stageMap[p.stage]||'本地执行中')+' · '+note;
    }
    return relayJob('inspect',onProgress).then(function(out){
      var r=out.result||{}; var pems=r.pems||null; var ai=r.ai||null;
      if(!ai||!Array.isArray(ai.findings)||!ai.findings.length) throw new Error('本地电脑回传缺少巡检结论');
      var result=normalizeAI(ai,ai.model); if(!result) throw new Error('本地电脑回传巡检结论为空');
      result._relay=true; result._live=true; result.live=true; result.source='本地 HCY02 实时巡检（火山引擎中转）';
      if(r.voice_b64){ result.voice=result.voice||{}; result.voice.src='data:audio/wav;base64,'+r.voice_b64; result.voice.engine=result.voice.engine||'内网 TTS'; }
      state.last=result; result._d=pems||{};
      if(pems){
        persistAndApply(pems,result); render(result,pems);
      }else{
        try{ localStorage.setItem('YUTAI_AI_INSPECT_V1',JSON.stringify(slimResult(result))); }catch(e){}
        if(window.YUTAI_APPLY_AI){ try{ window.YUTAI_APPLY_AI(result); }catch(e){} }
        try{ renderStrip({},result); }catch(e){}
        render(result,{});
      }
      return result;
    });
  }
  function runInspect(){
    var btn=$('#aiInspectBtn'); if(state.busy) return Promise.resolve(null);
    state.busy=true; setBusy(btn,true);
    var viaRelay=relayActive();
    var p=viaRelay?runViaRelay():runLocalInspect();
    return p.then(function(result){
      state.busy=false;
      if(btn){ setBusy(btn,false); if(result){ btn.classList.add('is-done'); setTimeout(function(){ btn.classList.remove('is-done'); },2200); } }
      return result;
    },function(err){
      state.busy=false; if(btn) setBusy(btn,false);
      showRunError(err,viaRelay);
      return null;
    });
  }
  function applyStored(){
    var cfg=window.YUTAI_RUNTIME||{};
    // 本地实时版：不信任浏览器旧缓存，直接读取本机服务落盘的最新快照与巡检结果
    if(cfg.apiBase){
      var db=cfg.dataBase||'data/';
      Promise.all([
        fetch(db+'pems-live.json?ts='+Date.now(),{cache:'no-store'}).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;}),
        fetch(db+'ai-inspect.json?ts='+Date.now(),{cache:'no-store'}).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;})
      ]).then(function(arr){
        var d=arr[0], res=arr[1];
        if(d && window.YUTAI_APPLY_LIVE){ try{ window.YUTAI_APPLY_LIVE(d); }catch(e){} }
        if(res){
          var nr=normalizeAI(res); var result=nr||res; if(d) result._d=d;
          state.last=result;
          try{ if(d) renderStrip(d,result); }catch(e){}
          if(window.YUTAI_APPLY_AI){ try{ window.YUTAI_APPLY_AI(result); }catch(e){} }
        }
      });
      return;
    }
    try{ var raw=localStorage.getItem('YUTAI_LIVE_SNAPSHOT_V1'); var d=raw?JSON.parse(raw):null; if(d && window.YUTAI_APPLY_LIVE){ window.YUTAI_APPLY_LIVE(d); }
      var rr=localStorage.getItem('YUTAI_AI_INSPECT_V1'); if(rr && d){ var res=JSON.parse(rr); res._relay=false; res._live=false; res.live=false; if(res.source) res.source='浏览器缓存快照'; res._d=d; state.last=res; renderStrip(d,res); if(window.YUTAI_APPLY_AI){ try{ window.YUTAI_APPLY_AI(res); }catch(e){} } } }catch(e){}
  }
  function init(){
    css(); ensureButton(); ensureModal();
    var b=$('#aiInspectBtn'); if(b) b.addEventListener('click',function(){ runInspect(); });
    setTimeout(applyStored, 600);
    try{ var bc=new BroadcastChannel('yutai_live'); bc.onmessage=function(ev){ if(ev.data && ev.data.type==='snapshot' && ev.data.data){ if(window.YUTAI_APPLY_LIVE){ try{ window.YUTAI_APPLY_LIVE(ev.data.data); }catch(e){} } try{ var res=ev.data.ai||null; if(!res){ var rr=localStorage.getItem('YUTAI_AI_INSPECT_V1'); if(rr) res=JSON.parse(rr); } if(res){ res._d=ev.data.data; state.last=res; renderStrip(ev.data.data,res); if(window.YUTAI_APPLY_AI){ try{ window.YUTAI_APPLY_AI(res); }catch(e){} } } }catch(e){} } }; }catch(e){}
  }
  window.YUTAI_AI_INSPECT_SHOW=function(result,d){
    if(!result) return false;
    state.last=result;
    if(d) result._d=d;
    render(result,d||result._d||{});
    return true;
  };
  window.YUTAI_AI_INSPECT_RUN=runInspect;
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init); else init();
})();
