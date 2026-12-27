/* 01 晨报 · 三条简报，每条三句话
   数据：data/live-brief.json（由 HCY02 本地 brief_live.py 生成；本页只读）
   实时刷新：仅走本机内网直连 /api/workbench/live-brief?fresh=1。 */
(function(){
  'use strict';

  var $ = function(s, r){ return (r || document).querySelector(s); };
  var $$ = function(s, r){ return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var state = {
    brief: null, freshThisSession: false, voiceMap: {}, audio: null, playing: null,
    busy: false, tallyTotal: 8, progressTimer: null, elapsedTimer: null,
    progressStart: 0, stepIndex: 0, relayNote: '', inspectObserver: null
  };
  var DEPT = { energy: '设备运维', power: '配电运维', alarms: '信息部' };
  var NEXT_SHORT = {
    energy: '核对整流模块与计量口径',
    power: '核对离线表与采集链路',
    alarms: '修 PWR-005 阈值并收敛告警'
  };
  var STEPS = [
    '读取 PEMS 实时只读快照（8F 微模块 / 1F 配电房 / 告警 / 消防）',
    '在同一份 PEMS 快照上跑内网 8 条巡检（GLM + Qwen3-Coder 并发）',
    '内网 GLM-4.5-Air 归并 8 条巡检 → 3 条晨报，逐条写三句话',
    '本地数字白名单回查 + Qwen3-Coder 口径复核 + Qwen3-Embed 归类',
    '内网 TTS 合成开场与三条分段语音，写入快照'
  ];

  function esc(s){
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){
      return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c];
    });
  }
  /* 仅排版：在中文与编号/单位/缩写/数字之间补空格，不改数字、不改语义；用于模型生成的展示文案 */
  function polish(s){
    s = String(s == null ? '' : s);
    s = s.replace(/(\d)\s*(kW|kWh|kVA)\b/g, '$1 $2').replace(/(kW|kWh|kVA)(?=[\u4e00-\u9fa5])/g, '$1 ');
    s = s.replace(/(^|[^\dA-Za-z])((?:8|1|2)F)(?=[\u4e00-\u9fa5])/g, '$1$2 ');
    s = s.replace(/([\u4e00-\u9fa5])(?=(?:UPS|PDU|PUE|IT|BMS|PWR-005|8F|1F|2F)\b)/g, '$1 ');
    s = s.replace(/(UPS|PDU|PUE|IT|BMS|PWR-005)(?=[\u4e00-\u9fa5])/g, '$1 ');
    s = s.replace(/\s*<\s*/g, ' < ').replace(/\s*>\s*/g, ' > ');
    s = s.replace(/([\u4e00-\u9fa5])(?=\d)/g, '$1 ');
    s = s.replace(/(\d)(?=[\u4e00-\u9fa5])/g, '$1 ');
    s = s.replace(/[ \t]{2,}/g, ' ').trim();
    return s;
  }
  function n(v){
    if(v === null || v === undefined || v === '') return null;
    var x = Number(v);
    return isFinite(x) ? x : null;
  }
  function fmt(v, d){
    var x = n(v);
    if(x === null) return '—';
    return x.toFixed(d == null ? 1 : d);
  }
  function clamp(v, a, b){ return Math.max(a, Math.min(b, v)); }
  function ratio(a, b){
    a = n(a); b = n(b);
    if(a === null || !b) return 0;
    return clamp(a / b * 100, 0, 100);
  }
  function pad2(v){ var x = parseInt(v, 10); if(!isFinite(x)) return '00'; return (x < 10 ? '0' : '') + x; }
  function reducedMotion(){
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function refreshIcons(){
    try{ if(window.lucide && window.lucide.createIcons) window.lucide.createIcons(); }catch(e){}
  }
  function runtime(){ return window.YUTAI_RUNTIME || {}; }
  function isDirect(){ return !!String(runtime().apiBase || '').replace(/\/$/, ''); }

  /* ---------- 北京时间 ---------- */
  function bjParts(date){
    var o = {};
    try{
      var f = new Intl.DateTimeFormat('zh-CN', {
        timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', weekday: 'long'
      }).formatToParts(date);
      f.forEach(function(p){ o[p.type] = p.value; });
    }catch(e){
      o.year = String(date.getFullYear()); o.month = pad2(date.getMonth() + 1); o.day = pad2(date.getDate());
      o.hour = pad2(date.getHours()); o.minute = pad2(date.getMinutes()); o.second = pad2(date.getSeconds());
      o.weekday = '';
    }
    if(o.hour === '24') o.hour = '00';
    return o;
  }
  function parseTime(v){ var d = v ? new Date(v) : null; return (d && !isNaN(d.getTime())) ? d : null; }
  function timeHM(v){ var d = parseTime(v); if(!d) return '--:--'; var p = bjParts(d); return p.hour + ':' + p.minute; }
  function dateCN(v){
    var d = parseTime(v); if(!d) return '';
    var p = bjParts(d);
    var wk = p.weekday ? ' · ' + p.weekday.replace('星期', '周') : '';
    return p.year + '年' + parseInt(p.month, 10) + '月' + parseInt(p.day, 10) + '日' + wk;
  }
  function updateTopClock(){
    var el = $('#clock'); if(!el) return;
    var p = bjParts(new Date());
    el.textContent = p.year + '-' + p.month + '-' + p.day + ' · ' + p.hour + ':' + p.minute;
  }
  function toast(msg){
    var el = $('#toast'); if(!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function(){ el.classList.remove('show'); }, 5600);
  }

  /* ---------- 顶部 / 摘要 ---------- */
  function renderChips(brief){
    var models = brief.models || [];
    var out = ['<span class="b1-chip"><i data-lucide="database"></i>PEMS 实时只读</span>'];
    if(models.indexOf('GLM-4.5-Air') >= 0) out.push('<span class="b1-chip"><i data-lucide="sparkles"></i>GLM-4.5-Air 主编</span>');
    if(models.indexOf('Qwen3-Coder') >= 0) out.push('<span class="b1-chip"><i data-lucide="shield-check"></i>Qwen3-Coder 校验</span>');
    if(models.indexOf('Qwen3-Embed') >= 0) out.push('<span class="b1-chip"><i data-lucide="list-tree"></i>Qwen3-Embed 归类</span>');
    if(models.indexOf('内网语音服务') >= 0) out.push('<span class="b1-chip"><i data-lucide="audio-lines"></i>内网 TTS 语音</span>');
    else out.push('<span class="b1-chip"><i data-lucide="audio-lines"></i>语音待命</span>');
    if(models.indexOf('GLM-4.5-Air') < 0) out.push('<span class="b1-chip is-template"><i data-lucide="file-text"></i>模板兜底 · 只读快照</span>');
    $('#b1Chips').innerHTML = out.join('');
  }

  function renderTopHeader(brief, liveMode){
    var label = brief.captured_label || '—';
    $('#b1Captured').textContent = label;
    $('#b1Date').textContent = dateCN(brief.captured_at);
    var gen = brief.generation || {};
    var sec = gen.elapsed_ms ? Math.round(gen.elapsed_ms / 1000) : null;
    $('#b1CapturedAt').textContent = '生成于 ' + timeHM(brief.generated_at) + (sec ? ' · 用时 ' + sec + 's' : '') + ' · 只读，不控制设备';
    $('#b1TimeKicker').textContent = (liveMode ? '实时' : '只读快照') + ' · ' + label;
    var pill = $('#topLivePill');
    if(pill){
      pill.className = 'pill ' + (liveMode ? 'cyan' : 'gold');
      pill.innerHTML = '<i></i>数据截至 ' + esc(label);
    }
    var tag = $('#b1SummaryTag');
    if(tag){
      tag.className = 'b1-summary-tag ' + (liveMode ? 'is-live' : 'is-snap');
      tag.textContent = liveMode ? '实时生成' : '只读快照';
    }
    $('#b1NowMeta').textContent = 'PEMS 字段原值 · 快照 ' + label + ' · 不画趋势';
    $('#b1FootNote').textContent = '来源：PEMS 实时只读 + 内网多模型；快照 ' + label + ' · 生成于 ' + timeHM(brief.generated_at) + '；只读，不控制设备。';
  }

  function renderSummary(brief){
    $('#b1Headline').textContent = brief.headline ? polish(brief.headline) : '（摘要缺失，请点击实时刷新晨报）';
    var t = brief.tally || {};
    var total = n(t.total); if(total === null) total = (n(t.bad) || 0) + (n(t.warn) || 0) + (n(t.good) || 0);
    state.tallyTotal = total || 0;
    $('#b1Tally').innerHTML =
      '<div class="b1-tally-item"><b>' + esc(total) + '</b><span><i></i>条巡检结论</span></div>' +
      '<div class="b1-tally-item bad"><b>' + esc(t.bad || 0) + '</b><span><i></i>紧急</span></div>' +
      '<div class="b1-tally-item warn"><b>' + esc(t.warn || 0) + '</b><span><i></i>关注</span></div>' +
      '<div class="b1-tally-item good"><b>' + esc(t.good || 0) + '</b><span><i></i>正常</span></div>';
  }

  /* ---------- 此刻园区 ---------- */
  function renderNow(brief){
    var p = brief.pems || {}, f = p.flow || {}, pr = p.power_room || {}, al = p.alarms || {}, sec = p.security || {};
    var devOn = n(f.device_online), devTotal = n(f.device_total);
    var devPct = ratio(devOn, devTotal);
    var mOn = n(pr.meters_online), mTotal = n(pr.meters_total), mOff = n(pr.meters_offline);
    var mPct = ratio(mOn, mTotal);
    var pending = n(al.pending), alTotal = n(al.total);
    var warn = n(al.warning) || 0, general = n(al.general) || 0, info = n(al.info) || 0;
    var alSum = warn + general + info || alTotal || 1;
    var smokeOn = n(sec.smoke_enabled), smokeTotal = n(sec.smoke_total);
    var tempOn = n(sec.temp_enabled), tempTotal = n(sec.temp_total);
    var leakOn = n(sec.leak_enabled), leakTotal = n(sec.leak_total);
    var allSec = smokeOn !== null && smokeOn === smokeTotal && tempOn === tempTotal && leakOn === leakTotal;
    var secPct = (ratio(smokeOn, smokeTotal) + ratio(tempOn, tempTotal) + ratio(leakOn, leakTotal)) / 3;
    var pwrActive = al.pwr005_active === true;

    function card(iconName, name, stateTxt, valueHtml, sub, tone, pct, bottom){
      return '<div class="b1-now-card" data-tone="' + tone + '">' +
        '<div class="b1-now-top"><span class="b1-now-name"><i data-lucide="' + iconName + '"></i>' + esc(name) + '</span><span class="b1-now-state">' + esc(stateTxt) + '</span></div>' +
        '<div class="b1-now-mid"><div class="b1-now-value">' + valueHtml + '</div><div class="b1-now-sub">' + esc(sub) + '</div></div>' +
        (bottom || '<div class="b1-now-track"><i style="width:' + pct.toFixed(1) + '%"></i></div>') +
      '</div>';
    }

    var collectors = Object.keys(pr.offline_by_collector || {}).length;
    var cards = [
      card('server', '8F 设备在线', devOn === devTotal && devOn !== null ? '在线' : '有离线',
        '<span>' + esc(devOn === null ? '—' : devOn) + '</span><small>/ ' + esc(devTotal === null ? '—' : devTotal) + '</small>',
        '微模块设备在线', devOn === devTotal && devOn !== null ? 'good' : 'warn', devPct),
      card('gauge', '1F 表计在线', mOff === null ? '—' : (mOff ? '需核对' : '全部在线'),
        '<span>' + esc(mOn === null ? '—' : mOn) + '</span><small>/ ' + esc(mTotal === null ? '—' : mTotal) + '</small>',
        (mOff === null ? '—' : mOff) + ' 只离线 · ' + collectors + ' 路采集器', mOff ? 'warn' : 'good', mPct),
      card('bell-ring', '待确认告警', pwrActive ? 'PWR-005 活跃' : (pending ? '待确认' : '无待确认'),
        '<span>' + esc(pending === null ? '—' : pending) + '</span>',
        '历史 ' + esc(alTotal === null ? '—' : alTotal) + ' 条 · 警告/一般', pending ? 'warn' : 'good', 0,
        '<div class="b1-now-strip" aria-hidden="true">' +
          '<i style="flex:' + Math.max(warn, 0.01) + ';background:rgba(255,193,114,.78)"></i>' +
          '<i style="flex:' + Math.max(general, 0.01) + ';background:rgba(143,199,255,.62)"></i>' +
          '<i style="flex:' + Math.max(info, 0.01) + ';background:rgba(125,143,160,.5)"></i>' +
        '</div>'),
      card('shield-check', '消防启用', allSec ? '全部启用' : '未闭环',
        '<span>' + esc(smokeOn === null ? '—' : smokeOn) + '</span><small>/ ' + esc(smokeTotal === null ? '—' : smokeTotal) + '</small>',
        '烟感 · 温感 ' + (tempOn === null ? '—' : tempOn) + '/' + (tempTotal === null ? '—' : tempTotal) + ' · 漏水 ' + (leakOn === null ? '—' : leakOn) + '/' + (leakTotal === null ? '—' : leakTotal),
        allSec ? 'good' : 'bad', secPct)
    ];
    $('#b1NowGrid').innerHTML = cards.join('');
  }

  /* ---------- 三条简报 ---------- */
  function fieldsFor(sid, p){
    p = p || {};
    var f = p.flow || {}, pr = p.power_room || {}, al = p.alarms || {};
    if(sid === 'energy'){
      return [
        ['flow.grid.power', fmt(f.grid_kw, 2) + ' kW'],
        ['flow.pue', fmt(f.pue, 2)],
        ['flow.ups.power', fmt(f.ups_kw, 2) + ' kW'],
        ['flow.rectifier_efficiency', fmt(f.rectifier_efficiency, 1) + '%'],
        ['flow.gap', fmt(f.gap, 2) + ' kW']
      ];
    }
    if(sid === 'power'){
      return [
        ['power_room.meters_online', pr.meters_online == null ? '—' : String(pr.meters_online)],
        ['power_room.meters_offline', pr.meters_offline == null ? '—' : String(pr.meters_offline)],
        ['power_room.total_kw', fmt(pr.total_kw, 1) + ' kW'],
        ['power_room.pf', fmt(pr.pf, 2)]
      ];
    }
    return [
      ['alarms.total', al.total == null ? '—' : String(al.total)],
      ['alarms.pending', al.pending == null ? '—' : String(al.pending)],
      ['PWR-005 最近累计', (al.pwr005_count == null ? '—' : al.pwr005_count) + ' 次'],
      ['PWR-005 status', al.pwr005_active ? '活跃' : '未见活跃']
    ];
  }

  function vizEnergy(p){
    var f = (p || {}).flow || {};
    var grid = n(f.grid_kw), ups = n(f.ups_kw), pdu = n(f.pdu_kw), it = n(f.it_kw);
    var maxV = Math.max(grid || 0, ups || 0, pdu || 0, it || 0, 0.01);
    var rows = [
      { name: '市电进线', sub: '进线电压 ' + fmt(f.grid_v, 1) + ' V', val: grid, cls: '' },
      { name: 'UPS 输出', sub: '负载率 ' + fmt(f.ups_load_rate, 1) + '%', val: ups, cls: (n(f.gap) && n(f.gap) > 0) ? 'is-warn' : '' },
      { name: 'PDU 输出', sub: '配电输出至负载', val: pdu, cls: '' },
      { name: 'IT 负载', sub: 'IT 设备负载', val: it, cls: '' }
    ];
    var html = '<div class="b1-flowlist">';
    rows.forEach(function(r){
      var w = r.val === null ? 0 : clamp(r.val / maxV * 100, 3, 100);
      html += '<div class="b1-flowrow ' + r.cls + '">' +
        '<div class="b1-flow-name"><b>' + r.name + '</b><span>' + r.sub + '</span></div>' +
        '<div class="b1-flow-track"><i style="width:' + w.toFixed(1) + '%"></i></div>' +
        '<div class="b1-flow-val">' + fmt(r.val, 2) + '<small>kW</small></div>' +
      '</div>';
      if(r.name === 'UPS 输出'){
        html += '<div class="b1-loss"><span>UPS 损耗 ' + fmt(f.ups_loss, 1) + ' kW · 能流缺口 ' + fmt(f.gap, 2) + ' kW</span></div>';
      }
    });
    html += '</div>';

    var pue = n(f.pue), rect = n(f.rectifier_efficiency), load = n(f.ups_load_rate);
    var pueCls = pue === null ? '' : (pue > 1.6 ? 'is-warn' : 'is-good');
    var rectCls = rect === null ? '' : (rect < 50 ? 'is-bad' : (rect >= 90 ? 'is-good' : 'is-warn'));
    var loadCls = load === null ? '' : (load < 20 ? 'is-warn' : (load > 90 ? 'is-bad' : 'is-good'));
    html += '<div class="b1-viz-stats">' +
      '<div class="b1-stat ' + pueCls + '"><span>PUE</span><b>' + fmt(pue, 2) + '</b><em><i style="width:' + (pue === null ? 0 : clamp(pue / 2.5 * 100, 0, 100)).toFixed(1) + '%"></i></em></div>' +
      '<div class="b1-stat ' + rectCls + '"><span>整流效率</span><b>' + fmt(rect, 1) + '<small>%</small></b><em><i style="width:' + (rect === null ? 0 : clamp(rect, 0, 100)).toFixed(1) + '%"></i></em></div>' +
      '<div class="b1-stat ' + loadCls + '"><span>UPS 负载率</span><b>' + fmt(load, 1) + '<small>%</small></b><em><i style="width:' + (load === null ? 0 : clamp(load, 0, 100)).toFixed(1) + '%"></i></em></div>' +
    '</div>';
    var cold = f.cold_temp, hum = f.humidity;
    html += '<div class="b1-viz-foot"><span>flow.grid → flow.ups → flow.pdu → flow.it</span><span>冷通道 ' + fmt(cold, 1) + '°C · 湿度 ' + fmt(hum, 1) + '%</span></div>';
    return html;
  }

  function vizPower(p){
    var pr = (p || {}).power_room || {};
    var total = n(pr.meters_total), online = n(pr.meters_online), offline = n(pr.meters_offline);
    var count = total === null ? 0 : Math.max(0, Math.min(130, Math.round(total)));
    var off = offline === null ? 0 : Math.max(0, Math.min(count, Math.round(offline)));
    var dots = '';
    for(var i = 0; i < count; i++) dots += '<i class="' + (i < off ? 'off' : '') + '"></i>';
    var dotLabel = (total === null ? '—' : total) + ' 只电表：在线 ' + (online === null ? '—' : online) + '，离线 ' + (offline === null ? '—' : offline) + '；为便于辨识，离线点排在前';
    var col = pr.offline_by_collector || {};
    var keys = Object.keys(col).sort();
    var maxC = 1;
    keys.forEach(function(k){ maxC = Math.max(maxC, n(col[k]) || 0); });
    var colHtml = '';
    if(keys.length){
      colHtml = '<div class="b1-collectors">' + keys.map(function(k){
        var c = n(col[k]) || 0;
        return '<div class="b1-colrow"><span>' + esc(k) + '</span><div class="b1-colbar"><i style="width:' + clamp(c / maxC * 100, 4, 100).toFixed(1) + '%"></i></div><b>' + esc(c) + ' 只</b></div>';
      }).join('') + '</div>';
    } else {
      colHtml = '<div class="b1-pr-note">本次快照未返回采集器归因分布。</div>';
    }
    var html = '<div class="b1-pr-top">' +
      '<div class="b1-pr-big"><span>1F 总进线</span><b>' + fmt(pr.total_kw, 1) + '<small>kW</small></b></div>' +
      '<div class="b1-pr-meta">' + esc(pr.updated_at || '—') + '<br>PF ' + fmt(pr.pf, 2) + ' · ' + fmt(pr.freq, 1) + ' Hz</div>' +
    '</div>';
    if(count){
      html += '<div class="b1-dotgrid" role="img" aria-label="' + esc(dotLabel) + '" title="' + esc(dotLabel) + '">' + dots + '</div>' +
        '<div class="b1-dotlegend"><span><i></i>在线 ' + esc(online === null ? '—' : online) + '</span><span><i class="off"></i>离线 ' + esc(offline === null ? '—' : offline) + '</span><span>共 ' + esc(total === null ? '—' : total) + ' 只</span></div>';
    } else {
      html += '<div class="b1-pr-note">本次快照未返回表计总数。</div>';
    }
    html += colHtml +
      '<div class="b1-viz-foot"><span>power_room.meters_* · offline_by_collector</span><span>' + esc(pr.updated_at ? '采样 ' + pr.updated_at : '只读快照') + '</span></div>';
    return html;
  }

  function shortTime(t){
    var s = String(t || '');
    var m = s.match(/(\d{2}:\d{2})(?::\d{2})?$/);
    return m ? m[1] : s.slice(0, 5);
  }
  function shortDev(dev){
    return String(dev || '').replace(/\s*[（(].*$/, '').trim() || String(dev || '—');
  }

  function vizAlarms(p){
    var al = (p || {}).alarms || {};
    var total = n(al.total) || 0, warning = n(al.warning) || 0, general = n(al.general) || 0, info = n(al.info) || 0;
    var pending = n(al.pending);
    var rows = (al.rows || []).filter(function(r){ return String(r.code || '').toUpperCase() === 'PWR-005'; });
    var pwrActive = al.pwr005_active;
    if(pwrActive === null || pwrActive === undefined) pwrActive = rows.some(function(r){ return r.status === 'active'; });
    var pwrCount = al.pwr005_count;
    if(pwrCount === null || pwrCount === undefined){
      if(rows.length){ pwrCount = rows.reduce(function(a, r){ return a + (n(r.count) || 0); }, 0); }
    }
    var r = 43, C = 2 * Math.PI * r, off = 0;
    var segs = [
      { v: warning, color: '#ffc172' },
      { v: general, color: '#8fc7ff' },
      { v: info, color: '#6f8495' }
    ];
    var arcs = segs.map(function(s){
      var v = s.v;
      if(!total || !v) return '';
      var len = v / total * C;
      var draw = Math.max(len - 2, 1);
      var el = '<circle cx="60" cy="60" r="' + r + '" fill="none" stroke="' + s.color + '" stroke-width="11" stroke-dasharray="' + draw.toFixed(2) + ' ' + (C - draw).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 60 60)"/>';
      off += len;
      return el;
    }).join('');
    var donut = '<svg class="b1-donut" viewBox="0 0 120 120" role="img" aria-label="告警等级构成：警告 ' + warning + ' 条，一般 ' + general + ' 条，提示 ' + info + ' 条，共 ' + total + ' 条">' +
      '<circle cx="60" cy="60" r="' + r + '" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="11"/>' + arcs +
      '<text class="dg-num" x="60" y="58" text-anchor="middle">' + esc(total) + '</text>' +
      '<text class="dg-lab" x="60" y="74" text-anchor="middle">历史告警</text>' +
    '</svg>';
    function legendRow(label, val, color){
      var pctTxt = total ? (val / total * 100).toFixed(1) + '%' : '—';
      return '<div class="b1-al-row"><i style="background:' + color + '"></i><span>' + label + '</span><b>' + esc(val) + '</b><em>' + pctTxt + '</em></div>';
    }
    var legend = '<div class="b1-al-legend">' +
      legendRow('警告', warning, '#ffc172') + legendRow('一般', general, '#8fc7ff') + legendRow('提示', info, '#6f8495') +
    '</div>';
    var pwrRows = rows.map(function(rw){
      var active = rw.status === 'active';
      return '<div class="b1-pwr-row">' +
        '<span class="t" title="' + esc(rw.time || '') + '">' + esc(shortTime(rw.time)) + '</span>' +
        '<span class="d" title="' + esc(rw.text || '') + '">' + esc(shortDev(rw.dev)) + '</span>' +
        '<span class="n">×' + esc(rw.count == null ? '—' : rw.count) + '</span>' +
        '<span class="s"><span class="b1-badge ' + (active ? 'is-active' : 'is-recovered') + '">' + (active ? '活跃' : '恢复') + '</span></span>' +
      '</div>';
    }).join('');
    var pwrHtml = '<div class="b1-pwr">' +
      '<div class="b1-pwr-head"><div class="b1-pwr-title">PWR-005 最近记录累计 <b>' + esc(pwrCount == null ? '—' : pwrCount) + ' 次</b>' +
        '<span class="b1-badge ' + (pwrActive ? 'is-active' : 'is-recovered') + '">' + (pwrActive ? '当前仍活跃' : '未见活跃') + '</span></div>' +
        '<span class="b1-viz-time">0.95 &lt; 0.95</span></div>' +
      '<div class="b1-pwr-rows">' + (pwrRows || '<div class="b1-pr-note">最近记录中未见 PWR-005。</div>') + '</div>' +
    '</div>';
    return '<div class="b1-al-top">' + donut + legend + '</div>' +
      '<div class="b1-al-pending"><span>待确认告警 · 处理状态，不计入等级构成</span><b>' + esc(pending === null ? '—' : pending) + ' 条</b></div>' +
      pwrHtml +
      '<div class="b1-viz-foot"><span>alarms.rows[PWR-005] · 仅最近记录</span><span>不等于当前故障总数</span></div>';
  }

  function lineRow(cls, label, text){
    return '<div class="b1-line ' + cls + '"><div class="b1-line-label"><i></i>' + label + '</div><p>' + esc(text || '—') + '</p></div>';
  }

  function renderStories(brief){
    var p = brief.pems || {};
    var stories = brief.stories || [];
    $('#b1Stories').innerHTML = stories.map(function(st){
      var sid = st.id;
      var lvl = (st.level === 'bad' || st.level === 'warn') ? st.level : 'good';
      var lvlMap = { bad: '紧急', warn: '关注', good: '正常' };
      var model = st.model || 'PEMS 模板';
      var isTpl = !/GLM/i.test(model);
      var rejected = /退回/.test(model);
      var checkTxt = rejected ? 'Qwen3-Coder 退回 · 降级模板' : (st.checked_by || 'Qwen3-Coder 校验');
      var fields = fieldsFor(st.id, p);
      var fhtml = fields.map(function(f){
        return '<span class="b1-fchip" title="' + esc(f[0] + ' = ' + f[1]) + '">' + esc(f[0]) + ' <b>' + esc(f[1]) + '</b></span>';
      }).join('');
      var pages = (st.evidence_pages || []).map(function(pg){
        return '<a href="' + esc(pg[1]) + '">' + esc(pg[0]) + '</a>';
      }).join('');
      var viz = st.id === 'energy' ? vizEnergy(p) : (st.id === 'power' ? vizPower(p) : vizAlarms(p));
      var idx = st.index || (stories.indexOf(st) + 1);
      return '<article class="b1-story" data-story="' + esc(sid) + '" data-sid="' + esc(sid) + '" data-level="' + lvl + '" tabindex="0" aria-label="第 ' + idx + ' 条简报：' + esc(st.area) + '，' + lvlMap[lvl] + '，' + esc(st.title) + '">' +
        '<div class="b1-story-main">' +
          '<div class="b1-story-top">' +
            '<span class="b1-index">' + pad2(idx) + '</span>' +
            '<span class="b1-area">' + esc(st.area || '') + '</span>' +
            '<span class="b1-speaking-flag"><span class="b1-eq"><i></i><i></i><i></i><i></i></span>正在播报</span>' +
            '<span class="b1-level ' + lvl + '"><i></i>' + lvlMap[lvl] + '</span>' +
          '</div>' +
          '<h3>' + esc(polish(st.title || '')) + '</h3>' +
          '<div class="b1-lines">' +
            lineRow('fact', '事实', polish(st.fact)) +
            lineRow('uncertain', '还不能信', polish(st.uncertain)) +
            lineRow('next', '下一步找谁', polish(st.next)) +
          '</div>' +
          '<div class="b1-ev">' +
            '<div class="b1-ev-fields"><span class="b1-ev-tag">PEMS 字段</span>' + (fhtml || '<span class="b1-fchip">本次快照未返回字段</span>') + '</div>' +
            '<div class="b1-ev-chain">' +
              '<span class="b1-ev-model' + (isTpl ? ' is-template' : '') + '">' + esc(model) + '</span>' +
              '<span class="b1-ev-arrow">→</span>' +
              '<span class="b1-ev-check' + (rejected ? ' is-fail' : '') + '">✓ ' + esc(checkTxt) + '</span>' +
              '<span class="b1-ev-arrow">→</span>' +
              '<span class="b1-ev-dept">' + esc(DEPT[sid] || '责任部门') + '</span>' +
              (pages ? '<span class="b1-ev-pages">' + pages + '</span>' : '') +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="b1-viz" data-viz="' + esc(sid) + '">' +
          '<div class="b1-viz-head"><span class="b1-viz-kicker">证据驾驶舱 · ' + esc(st.area || '') + '</span><span class="b1-viz-time">' + esc(brief.captured_label || '') + ' · 只读</span></div>' +
          '<div class="b1-viz-body">' + viz + '</div>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  /* ---------- 相比上一份快照 ---------- */
  function deltaTone(d){
    var ch = n(d.change) || 0;
    if(ch === 0) return 'flat';
    if(d.key === 'pending') return ch < 0 ? 'good' : 'warn';
    if(d.key === 'pue') return ch > 0 ? 'warn' : 'good';
    return 'neutral';
  }
  function renderDelta(brief){
    var deltas = brief.deltas || [];
    var base = brief.baseline || null;
    var meta = $('#b1DeltaMeta');
    var grid = $('#b1DeltaGrid');
    if(base && base.label){
      meta.textContent = '基线：' + base.label + ' 只读快照 → 本次 ' + (brief.captured_label || '—') + ' · 仅列有明确基线的 ' + deltas.length + ' 项';
    } else {
      meta.textContent = '首期晨报 · 暂无对比基线';
    }
    if(!deltas.length){
      grid.innerHTML = '<div class="b1-delta-empty">' + (base ? '上一份快照没有可对比的字段；本页不画趋势、不补造变化。' : '这是第一份带基线的晨报；下一份实时晨报会显示 PUE、进线、表计与待确认告警的变化。') + '</div>';
      return;
    }
    grid.innerHTML = deltas.map(function(d){
      var dg = d.digits == null ? 1 : Number(d.digits);
      if(!isFinite(dg)) dg = 1;
      var a = n(d.from), b = n(d.to), ch = n(d.change);
      if(a === null || b === null || ch === null) return '';
      var tone = deltaTone(d);
      var dirCls = ch > 0 ? 'up' : (ch < 0 ? 'down' : 'flat');
      var arrow = ch > 0 ? '↑' : (ch < 0 ? '↓' : '→');
      var sign = ch > 0 ? '+' : '';
      var badgeCls = 'b1-delta-badge ' + dirCls + (tone === 'neutral' ? ' is-neutral' : '');
      var unit = d.unit || '';
      var span = Math.abs(b - a);
      var p1 = 50, p2 = 50;
      if(span > 1e-9){
        var lo = Math.min(a, b);
        p1 = 12 + (a - lo) / span * 76;
        p2 = 12 + (b - lo) / span * 76;
      }
      return '<div class="b1-delta-item tone-' + tone + '">' +
        '<div class="b1-delta-top"><span class="b1-delta-label">' + esc(d.label || d.key) + '</span><span class="' + badgeCls + '">' + arrow + ' ' + sign + fmt(ch, dg) + (unit ? ' ' + esc(unit) : '') + '</span></div>' +
        '<div class="b1-delta-val"><b>' + fmt(b, dg) + '</b><small>' + esc(unit) + '</small></div>' +
        '<div class="b1-delta-from">基线 ' + fmt(a, dg) + (unit ? ' ' + esc(unit) : '') + ' → 本次 ' + fmt(b, dg) + (unit ? ' ' + esc(unit) : '') + '</div>' +
        '<div class="b1-delta-track" aria-hidden="true"><i class="from" style="left:' + clamp(p1, 6, 94).toFixed(1) + '%"></i><i class="to" style="left:' + clamp(p2, 6, 94).toFixed(1) + '%"></i></div>' +
      '</div>';
    }).join('');
  }

  /* ---------- 证据链关系图 ---------- */
  function pipeSvg(brief){
    var p = brief.pems || {}, f = p.flow || {}, pr = p.power_room || {}, al = p.alarms || {}, sec = p.security || {};
    var tally = brief.tally || {};
    var bad = n(tally.bad) || 0, warn = n(tally.warn) || 0, good = n(tally.good) || 0;
    var total = bad + warn + good || n(tally.total) || 0;
    var dots = '';
    if(total > 0){
      var gapX = total > 12 ? 10 : 14;
      var start = 388 - ((total - 1) * gapX) / 2;
      var di = 0;
      function addDots(k, cls){
        for(var j = 0; j < k; j++){
          dots += '<circle class="' + cls + '" cx="' + (start + di * gapX).toFixed(1) + '" cy="151" r="' + (total > 12 ? 3 : 4) + '"/>';
          di++;
        }
      }
      addDots(bad, 'p-dot-bad'); addDots(warn, 'p-dot-warn'); addDots(good, 'p-dot-good');
    }
    var stories = brief.stories || [];
    var briefRows = '', destRows = '';
    stories.forEach(function(st, i){
      var lvl = (st.level === 'bad' || st.level === 'warn') ? st.level : 'good';
      var lvlTxt = { bad: '紧急', warn: '关注', good: '正常' }[lvl];
      var toneCls = lvl === 'bad' ? 'p-bad' : (lvl === 'warn' ? 'p-amber' : 'p-good');
      var y = 64 + i * 44;
      var sid = esc(st.id);
      var idx = pad2(st.index || (i + 1));
      briefRows += '<g class="p-link" data-link-sid="' + sid + '" tabindex="0" role="button" aria-label="定位到第 ' + (st.index || i + 1) + ' 条简报：' + esc(st.area) + '">' +
        '<rect class="p-row" x="548" y="' + y + '" width="188" height="36" rx="8"/>' +
        '<circle class="p-dot-' + lvl + '" cx="562" cy="' + (y + 18) + '" r="3.6"/>' +
        '<text class="p-rowtitle" x="574" y="' + (y + 22) + '">' + idx + ' ' + esc(st.area) + '</text>' +
        '<text class="' + toneCls + '" x="726" y="' + (y + 22) + '" text-anchor="end" font-size="10.5" font-weight="600">' + lvlTxt + '</text>' +
      '</g>';
      destRows += '<g class="p-link" data-link-sid="' + sid + '" tabindex="0" role="button" aria-label="定位到第 ' + (st.index || i + 1) + ' 条简报的责任去向：' + esc(DEPT[st.id] || '') + '">' +
        '<rect class="p-row" x="840" y="' + y + '" width="250" height="36" rx="8"/>' +
        '<text class="p-cyan" x="852" y="' + (y + 16) + '" font-size="11" font-weight="650">' + idx + '</text>' +
        '<text class="p-rowtitle" x="874" y="' + (y + 16) + '">' + esc(DEPT[st.id] || '责任部门') + '</text>' +
        '<text class="p-rowsmall" x="1078" y="' + (y + 16) + '" text-anchor="end">02 · 07 证据</text>' +
        '<text class="p-rowsmall" x="874" y="' + (y + 30) + '">' + esc(NEXT_SHORT[st.id] || '按晨报下一步执行') + '</text>' +
      '</g>';
    });
    var audit = brief.audit || {};
    var rejected = (audit.rejected || []).length;
    var auditTxt = rejected ? ('退回 ' + rejected + ' 条并降级') : (audit.ran ? '校验通过' : '本地数字回查');
    var auditCls = rejected ? 'p-amber' : 'p-good';
    var cap = esc(brief.captured_label || '—');
    var devTxt = (f.device_online == null ? '—' : f.device_online) + '/' + (f.device_total == null ? '—' : f.device_total) + ' 在线';
    var mTxt = (pr.meters_online == null ? '—' : pr.meters_online) + '/' + (pr.meters_total == null ? '—' : pr.meters_total) + ' 在线';
    var alTxt = (al.total == null ? '—' : al.total) + ' 条 · 待确认 ' + (al.pending == null ? '—' : al.pending);
    var secTxt = (sec.smoke_enabled == null ? '—' : sec.smoke_enabled) + '/' + (sec.smoke_total == null ? '—' : sec.smoke_total) + ' 烟感';

    return '<svg class="b1-pipe" viewBox="0 0 1120 294" role="img" aria-label="晨报生成链路：PEMS 实时只读，经内网 ' + total + ' 条巡检结论归并为 3 条简报，再由 Qwen3-Embed 归类到责任去向；Qwen3-Coder 逐数字回查，内网 TTS 生成语音">' +
      '<defs>' +
        '<marker id="b1Arrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M1 1 L9 5 L1 9" fill="none" stroke="#67d2f4" stroke-opacity=".8" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></marker>' +
      '</defs>' +

      /* 1 PEMS */
      '<rect class="p-node" x="18" y="34" width="214" height="186" rx="13"/>' +
      '<text class="p-title" x="34" y="60">PEMS 实时只读</text>' +
      '<text class="p-small" x="34" y="77">快照 ' + cap + ' · 只读接口</text>' +
      '<line x1="34" y1="87" x2="216" y2="87" stroke="rgba(255,255,255,.08)"/>' +
      '<text class="p-sub" x="34" y="108">8F 微模块</text><text class="p-cyan" x="216" y="108" text-anchor="end" font-size="11">' + esc(devTxt) + '</text>' +
      '<text class="p-sub" x="34" y="131">1F 配电房</text><text class="p-cyan" x="216" y="131" text-anchor="end" font-size="11">' + esc(mTxt) + '</text>' +
      '<text class="p-sub" x="34" y="154">告警中心</text><text class="p-cyan" x="216" y="154" text-anchor="end" font-size="11">' + esc(alTxt) + '</text>' +
      '<text class="p-sub" x="34" y="177">消防启用</text><text class="p-cyan" x="216" y="177" text-anchor="end" font-size="11">' + esc(secTxt) + '</text>' +
      '<line x1="34" y1="190" x2="216" y2="190" stroke="rgba(255,255,255,.07)"/>' +
      '<text class="p-small" x="34" y="207">flow · power_room · alarms · security</text>' +

      /* 2 巡检 */
      '<rect class="p-node" x="300" y="58" width="176" height="150" rx="13"/>' +
      '<text class="p-title" x="388" y="85" text-anchor="middle">内网巡检</text>' +
      '<text x="388" y="126" text-anchor="middle"><tspan class="p-num">' + esc(total) + '</tspan><tspan class="p-sub" dx="5">条结论</tspan></text>' +
      dots +
      '<text class="p-small" x="388" y="171" text-anchor="middle">紧急 ' + bad + ' · 关注 ' + warn + ' · 正常 ' + good + '</text>' +
      '<text class="p-small" x="388" y="191" text-anchor="middle">GLM + Qwen 并发产出</text>' +

      /* 3 三条简报 */
      '<rect class="p-node" x="536" y="24" width="212" height="218" rx="13"/>' +
      '<text class="p-title" x="552" y="50">三条简报</text>' +
      '<text class="p-small" x="732" y="50" text-anchor="end">GLM-4.5-Air 主编</text>' +
      briefRows +
      '<line x1="552" y1="202" x2="732" y2="202" stroke="rgba(255,255,255,.08)"/>' +
      '<text class="p-small" x="552" y="219">Qwen3-Coder 逐数字回查</text>' +
      '<text class="' + auditCls + '" x="732" y="219" text-anchor="end" font-size="10" font-weight="600">' + esc(auditTxt) + '</text>' +

      /* 4 去向 */
      '<rect class="p-node" x="828" y="24" width="274" height="218" rx="13"/>' +
      '<text class="p-title" x="844" y="50">责任去向</text>' +
      '<text class="p-small" x="1086" y="50" text-anchor="end">Qwen3-Embed 归类</text>' +
      destRows +
      '<line x1="844" y1="202" x2="1086" y2="202" stroke="rgba(255,255,255,.08)"/>' +
      '<text class="p-small" x="844" y="219">不自动派单 · 是否进 06 由董事长决定</text>' +

      /* TTS pill */
      '<line class="p-edge dashed" x1="642" y1="242" x2="642" y2="252"/>' +
      '<rect class="p-node-soft" x="536" y="252" width="212" height="30" rx="15"/>' +
      '<text class="p-cyan" x="642" y="271" text-anchor="middle" font-size="10.5">内网 TTS · 开场 + 三条分段语音</text>' +

      /* arrows */
      '<path class="p-edge" d="M236 133 H296" marker-end="url(#b1Arrow)"/>' +
      '<text class="p-small" x="266" y="123" text-anchor="middle">只读采集</text>' +
      '<path class="p-edge" d="M478 133 H531" marker-end="url(#b1Arrow)"/>' +
      '<text class="p-cyan" x="505" y="110" text-anchor="middle" font-size="10">GLM-4.5-Air</text>' +
      '<text class="p-small" x="505" y="123" text-anchor="middle">主编归并</text>' +
      '<path class="p-edge" d="M750 133 H823" marker-end="url(#b1Arrow)"/>' +
      '<text class="p-cyan" x="787" y="110" text-anchor="middle" font-size="10">Qwen3-Embed</text>' +
      '<text class="p-small" x="787" y="123" text-anchor="middle">归类路由</text>' +
    '</svg>';
  }

  function renderPipeline(brief){
    $('#b1PipeWrap').innerHTML = pipeSvg(brief);
    var pipe = brief.pipeline || [];
    var rolesHtml = '';
    if(pipe.length){
      rolesHtml = pipe.map(function(r){
        var st = String(r.state || '待命');
        var elapsed = (r.elapsed != null && isFinite(Number(r.elapsed))) ? ' · <em>' + Number(r.elapsed).toFixed(1) + 's</em>' : '';
        return '<div class="b1-role" data-state="' + esc(st) + '">' +
          '<span class="b1-role-dot"></span>' +
          '<div class="b1-role-main"><b>' + esc(r.label || r.key || '') + '</b><span>' + esc(r.detail || '') + elapsed + '</span></div>' +
        '</div>';
      }).join('');
    } else {
      rolesHtml = '<div class="b1-role" data-state="参与"><span class="b1-role-dot"></span><div class="b1-role-main"><b>PEMS 实时只读</b><span>字段原值，只读采集</span></div></div>';
    }
    $('#b1PipeRoles').innerHTML = rolesHtml;
    bindLinkage();
  }

  function bindLinkage(){
    var stories = $$('.b1-story[data-sid]');
    var links = $$('.b1-pipe [data-link-sid]');
    function highlight(sid){
      stories.forEach(function(s){
        var on = s.getAttribute('data-sid') === sid;
        s.classList.toggle('is-hot', on);
        s.classList.toggle('is-dim', !on);
      });
      links.forEach(function(el){
        var on = el.getAttribute('data-link-sid') === sid;
        el.classList.toggle('is-link', on);
        el.classList.toggle('is-dim', !on);
      });
    }
    function clear(){
      stories.forEach(function(s){ s.classList.remove('is-hot', 'is-dim'); });
      links.forEach(function(el){ el.classList.remove('is-link', 'is-dim'); });
    }
    stories.forEach(function(s){
      var sid = s.getAttribute('data-sid');
      s.addEventListener('mouseenter', function(){ highlight(sid); });
      s.addEventListener('mouseleave', clear);
      s.addEventListener('focusin', function(){ highlight(sid); });
      s.addEventListener('focusout', function(e){
        if(!e.relatedTarget || !s.contains(e.relatedTarget)) clear();
      });
    });
    links.forEach(function(el){
      var sid = el.getAttribute('data-link-sid');
      el.addEventListener('mouseenter', function(){ highlight(sid); });
      el.addEventListener('mouseleave', clear);
      el.addEventListener('focus', function(){ highlight(sid); });
      el.addEventListener('blur', clear);
      function jump(){
        var target = document.querySelector('.b1-story[data-sid="' + sid + '"]');
        if(!target) return;
        try{ target.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'center' }); }catch(e){ target.scrollIntoView(); }
        highlight(sid);
      }
      el.addEventListener('click', jump);
      el.addEventListener('keydown', function(e){
        if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); jump(); }
      });
    });
  }

  /* ---------- 分段语音 ---------- */
  function voiceSegments(brief){
    var v = (brief && brief.voice) || {};
    return (v.segments || []).filter(function(s){ return s && s.id && !s.fallback; });
  }
  function resolveVoiceSrc(seg){
    if(!seg) return '';
    if(state.voiceMap && state.voiceMap[seg.id]) return 'data:audio/wav;base64,' + state.voiceMap[seg.id];
    return seg.src || '';
  }
  function playableSegments(){
    if(!state.brief) return [];
    return voiceSegments(state.brief).filter(function(s){ return !!resolveVoiceSrc(s); });
  }
  function ensureAudio(){
    if(!state.audio){
      state.audio = new Audio();
      state.audio.preload = 'auto';
    }
    return state.audio;
  }
  function renderVoice(brief){
    var bar = $('#b1VoiceBar'); if(!bar) return;
    var segs = voiceSegments(brief);
    if(!segs.length){
      bar.innerHTML = '<span class="b1-voice-wait">本份晨报暂无语音（内网 TTS 待命）；点击「实时刷新晨报」可重新合成。</span>';
      return;
    }
    var html = '<button class="b1-vbtn is-all" type="button" data-voice="all" title="按顺序播放：开场 + 三条简报"><span class="b1-eq"><i></i><i></i><i></i><i></i></span>AI 播报 · 开场 + ' + Math.max(segs.length - 1, 0) + ' 条</button>';
    segs.forEach(function(seg){
      html += '<button class="b1-vbtn" type="button" data-voice="' + esc(seg.id) + '" title="' + esc(seg.text || seg.label || '') + '">' + esc(seg.label || seg.id) + '</button>';
    });
    html += '<span class="b1-voice-meta">内网 TTS · ' + segs.length + ' 段 · 播放时高亮对应卡片</span>';
    bar.innerHTML = html;
    $$('.b1-vbtn', bar).forEach(function(btn){
      btn.addEventListener('click', function(){
        var v = btn.getAttribute('data-voice');
        if(v === 'all'){
          if(state.playing && state.playing.mode === 'all'){ stopAudio(); return; }
          stopAudio();
          startVoicePlaylist(playableSegments().map(function(s){ return s.id; }), 0, 'all');
        } else {
          if(state.playing && state.playing.mode === 'single' && state.playing.sid === v){ stopAudio(); return; }
          stopAudio();
          startVoicePlaylist([v], 0, 'single');
        }
      });
    });
    // 重新绑定 head 按钮（静态按钮，仅更新行为函数）
  }
  function stopAudio(){
    if(state.audio){
      try{
        state.audio.onended = null; state.audio.onerror = null;
        state.audio.pause();
        state.audio.removeAttribute('src');
        state.audio.load();
      }catch(e){}
    }
    state.playing = null;
    updateVoiceUi();
  }
  function voiceById(sid){
    if(!state.brief) return null;
    var list = voiceSegments(state.brief);
    for(var i = 0; i < list.length; i++) if(list[i].id === sid) return list[i];
    return null;
  }
  function startVoicePlaylist(ids, idx, mode){
    if(idx >= ids.length){ stopAudio(); return; }
    var sid = ids[idx];
    var seg = voiceById(sid);
    var src = resolveVoiceSrc(seg);
    if(!seg || !src){ startVoicePlaylist(ids, idx + 1, mode); return; }
    var audio = ensureAudio();
    state.playing = { mode: mode, sid: sid, ids: ids, idx: idx };
    audio.onended = function(){
      if(state.playing && state.playing.mode === 'all') startVoicePlaylist(ids, idx + 1, mode);
      else stopAudio();
    };
    audio.onerror = function(){
      toast('语音播放失败：请检查 data/brief-voice-*.wav 是否存在，或重新实时刷新晨报');
      stopAudio();
    };
    audio.src = src;
    updateVoiceUi();
    var p = audio.play();
    if(p && p.catch){
      p.catch(function(){
        toast('浏览器未允许播放语音，请再点一次「AI 播报」');
        stopAudio();
      });
    }
  }
  function updateVoiceUi(){
    var p = state.playing;
    $$('#b1VoiceBar .b1-vbtn').forEach(function(b){
      var v = b.getAttribute('data-voice');
      var on = !!p && ((v === 'all' && p.mode === 'all') || (v !== 'all' && p.mode === 'single' && v === p.sid));
      b.classList.toggle('is-active', on);
    });
    var hb = $('#briefVoiceBtn');
    if(hb){
      hb.classList.toggle('is-playing', !!p);
      var sp = hb.querySelector('span');
      if(sp) sp.textContent = p ? (p.mode === 'all' ? '停止播报' : '停止重播') : 'AI 播报';
    }
    $$('.b1-story').forEach(function(s){
      s.classList.toggle('is-speaking', !!p && s.getAttribute('data-sid') === p.sid);
    });
  }
  function toggleAllVoice(){
    if(state.playing){ stopAudio(); return; }
    var list = playableSegments().map(function(s){ return s.id; });
    if(!list.length){ toast('本份晨报暂无可用语音，请先点击「实时刷新晨报」'); return; }
    startVoicePlaylist(list, 0, 'all');
  }

  /* ---------- 巡检入口 ---------- */
  function relabelInspectBtn(){
    var btn = $('#aiInspectBtn'); if(!btn) return;
    var apply = function(){
      if(btn.classList.contains('is-loading')) return;
      var span = btn.querySelector('span');
      var want = '看 ' + (state.tallyTotal || 8) + ' 条巡检结论';
      if(span && span.textContent !== want) span.textContent = want;
      btn.title = '打开内网 AI 巡检结论（' + (state.tallyTotal || 8) + ' 条）· 点击会实时读取 PEMS 并调用内网模型';
    };
    btn._b1ApplyLabel = apply;
    apply();
    if(!btn._b1Observed){
      btn._b1Observed = true;
      try{
        state.inspectObserver = new MutationObserver(function(){ apply(); });
        state.inspectObserver.observe(btn, { childList: true, subtree: true, characterData: true });
      }catch(e){
        setInterval(apply, 1000);
      }
    }
  }

  /* ---------- 主渲染 ---------- */
  function renderBrief(brief, wasFresh){
    if(!brief || brief.schema !== 'yutai-brief-v1' || !brief.stories || !brief.stories.length){
      renderLegacyOrInvalid(brief);
      return;
    }
    stopAudio();
    state.brief = brief;
    var liveMode = !!(wasFresh || isDirect());
    renderChips(brief);
    renderTopHeader(brief, liveMode);
    renderSummary(brief);
    renderNow(brief);
    renderStories(brief);
    renderDelta(brief);
    renderPipeline(brief);
    renderVoice(brief);
    relabelInspectBtn();
    refreshIcons();
  }

  function renderLegacyOrInvalid(brief){
    state.brief = null;
    $('#b1TimeKicker').textContent = '旧版只读快照';
    $('#b1Captured').textContent = brief && brief.generated_at ? timeHM(brief.generated_at) : '--:--';
    $('#b1Date').textContent = brief && brief.generated_at ? dateCN(brief.generated_at) : '北京时间';
    $('#b1CapturedAt').textContent = '当前文件不是新版晨报结构；请点击「实时刷新晨报」生成三条实时简报。';
    var pill = $('#topLivePill'); if(pill){ pill.className = 'pill gold'; pill.innerHTML = '<i></i>旧版快照'; }
    $('#b1Headline').textContent = '当前是旧版只读快照，尚未生成 PEMS 实时的三条简报。请点击「实时刷新晨报」。';
    var tag = $('#b1SummaryTag'); if(tag){ tag.className = 'b1-summary-tag'; tag.textContent = '旧版快照'; }
    $('#b1Tally').innerHTML = '';
    var vb = $('#b1VoiceBar'); if(vb) vb.innerHTML = '<span class="b1-voice-wait">刷新后可播放开场与三条分段语音。</span>';
    $('#b1NowGrid').innerHTML = '<div class="b1-delta-empty" style="grid-column:1/-1">旧版快照缺少结构化字段；实时刷新后显示 8F 在线、1F 表计、待确认告警与消防启用。</div>';
    $('#b1Stories').innerHTML = '<div class="b1-story" style="display:block;padding:24px"><h3 style="margin-top:0">尚未生成实时三条简报</h3><p style="margin:0;color:#9fb2c1;font-size:13px">请点击右上角「实时刷新晨报」，由本地 HCY02 读取 PEMS 并调用内网 GLM-4.5-Air / Qwen3-Coder / Embed / TTS 生成。</p></div>';
    $('#b1DeltaMeta').textContent = '等待实时晨报';
    $('#b1DeltaGrid').innerHTML = '<div class="b1-delta-empty">暂无新版基线数据。</div>';
    $('#b1PipeWrap').innerHTML = '<div class="b1-pipe-skel">等待实时晨报生成证据链…</div>';
    $('#b1PipeRoles').innerHTML = '';
    refreshIcons();
  }

  function renderLoadError(err){
    state.brief = null;
    var msg = (err && err.message) ? err.message : '快照不可用';
    $('#b1TimeKicker').textContent = '读取失败';
    $('#b1Captured').textContent = '--:--';
    $('#b1Date').textContent = '北京时间';
    $('#b1CapturedAt').textContent = '读取 data/live-brief.json 失败：' + msg.slice(0, 120);
    var pill = $('#topLivePill'); if(pill){ pill.className = 'pill gold'; pill.innerHTML = '<i></i>快照不可用'; }
    $('#b1Headline').textContent = '晨报快照暂不可用；请点击「实时刷新晨报」从本地 HCY02 生成。';
    var tag = $('#b1SummaryTag'); if(tag){ tag.className = 'b1-summary-tag'; tag.textContent = '未读取'; }
    $('#b1Tally').innerHTML = '';
    var vb = $('#b1VoiceBar'); if(vb) vb.innerHTML = '<span class="b1-voice-wait">读取快照后显示语音按钮。</span>';
    $('#b1NowGrid').innerHTML = '<div class="b1-delta-empty" style="grid-column:1/-1">此刻园区数据未读取。</div>';
    $('#b1Stories').innerHTML = '<div class="b1-story" style="display:block;padding:24px"><h3 style="margin-top:0">快照读取失败</h3><p style="margin:0;color:#9fb2c1;font-size:13px">' + esc(msg) + '。可点击「实时刷新晨报」重试。</p></div>';
    $('#b1DeltaMeta').textContent = '未读取';
    $('#b1DeltaGrid').innerHTML = '<div class="b1-delta-empty">未读取到快照。</div>';
    $('#b1PipeWrap').innerHTML = '<div class="b1-pipe-skel">未读取到证据链。</div>';
    $('#b1PipeRoles').innerHTML = '';
    refreshIcons();
  }

  /* ---------- 读取 / 刷新 ---------- */
  function loadInitial(){
    var base = String(runtime().dataBase || 'data/');
    if(!/\/$/.test(base)) base += '/';
    fetch(base + 'live-brief.json?ts=' + Date.now(), { cache: 'no-store', credentials: 'same-origin' })
      .then(function(r){ if(!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function(j){
        if(j && j.schema === 'yutai-brief-v1' && j.stories && j.stories.length){
          state.voiceMap = {};
          state.freshThisSession = false;
          renderBrief(j, false);
        } else {
          renderLegacyOrInvalid(j);
        }
      })
      .catch(function(err){ renderLoadError(err); });
  }

  function setProgressNote(text){
    var el = $('#b1ProgressNote'); if(el) el.textContent = String(text || '');
  }
  function startProgress(){
    state.busy = true;
    state.progressStart = Date.now();
    state.stepIndex = 0;
    state.relayNote = '';
    var box = $('#b1Progress'); if(box) box.hidden = false;
    var main = $('#b1Main'); if(main) main.classList.add('is-refreshing');
    var btn = $('#briefRefreshBtn');
    if(btn){ btn.disabled = true; var sp = btn.querySelector('span'); if(sp) sp.textContent = '正在生成…'; }
    $('#b1ProgressTitle').textContent = '正在生成实时晨报…';
    setProgressNote(STEPS[0]);
    var tm = $('#b1ProgressTime'); if(tm) tm.textContent = '0s';
    clearInterval(state.elapsedTimer);
    clearInterval(state.progressTimer);
    state.elapsedTimer = setInterval(function(){
      var el = $('#b1ProgressTime');
      if(el) el.textContent = Math.round((Date.now() - state.progressStart) / 1000) + 's';
    }, 1000);
    state.progressTimer = setInterval(function(){
      state.stepIndex = Math.min(state.stepIndex + 1, STEPS.length - 1);
      if(!state.relayNote) setProgressNote(STEPS[state.stepIndex]);
    }, 6000);
  }
  function finishProgress(){
    state.busy = false;
    clearInterval(state.elapsedTimer); clearInterval(state.progressTimer);
    var box = $('#b1Progress'); if(box) box.hidden = true;
    var main = $('#b1Main'); if(main) main.classList.remove('is-refreshing');
    var btn = $('#briefRefreshBtn');
    if(btn){ btn.disabled = false; var sp = btn.querySelector('span'); if(sp) sp.textContent = '实时刷新晨报'; }
  }
  function onRelayProgress(job){
    if(!job) return;
    var pg = job.progress || {};
    var note = pg.note || '';
    if(pg.stage === 'queued' || pg.stage === 'claimed') note = note || '已下发，等待 HCY02 本地电脑接单…';
    if(note){ state.relayNote = note; setProgressNote(note); }
    if(pg.stage === 'done') setProgressNote('结果已回传，正在更新页面并挂载语音…');
  }
  function fetchWithTimeout(url, opts, ms){
    var ctl = window.AbortController ? new AbortController() : null;
    if(ctl && opts){ opts.signal = ctl.signal; }
    var tm = ctl ? setTimeout(function(){ ctl.abort(); }, ms) : null;
    return fetch(url, opts).then(function(r){ if(tm) clearTimeout(tm); return r; }, function(e){ if(tm) clearTimeout(tm); throw e; });
  }
  function refreshBrief(){
    if(state.busy) return;
    startProgress();
    var rt = runtime();
    var directBase = String(rt.apiBase || '').replace(/\/$/, '');
    var promise;
    if(directBase){
      setProgressNote('本机直连 HCY02：读取 PEMS → 内网多模型 → 语音');
      promise = fetchWithTimeout(directBase + '/api/workbench/live-brief?fresh=1&ts=' + Date.now(), { cache: 'no-store', credentials: 'same-origin' }, 230000)
        .then(function(r){
          return r.text().then(function(t){
            var j = null; try{ j = JSON.parse(t); }catch(e){}
            if(!r.ok || !j || j.live === false || !j.stories) throw new Error((j && j.error) || ('本机服务返回 HTTP ' + r.status));
            return { brief: j, voices: null, via: 'direct' };
          });
        });
    } else if(window.YUTAI_RELAY_RUN){
      setProgressNote('请通过宇泰内网工作台打开本页，才能实时生成晨报…');
      promise = window.YUTAI_RELAY_RUN('brief', onRelayProgress).then(function(out){
        var res = (out && out.result) || {};
        var brief = res.brief || res;
        if(!brief || brief.live === false || !brief.stories || !brief.stories.length) throw new Error((res && res.error) || '本机未返回晨报结果');
        return { brief: brief, voices: res.voices_b64 || {}, via: 'relay' };
      });
    } else {
      promise = Promise.reject(new Error('当前页面未配置本机服务或中转'));
    }
    promise.then(function(res){
      stopAudio();
      state.voiceMap = res.voices || {};
      state.freshThisSession = true;
      renderBrief(res.brief, true);
      toast('实时晨报已更新 · 快照 ' + (res.brief.captured_label || '') + ' · ' + (res.via === 'relay' ? '本机内网直连 HCY02' : '本机直连 HCY02'));
    }).catch(function(err){
      var m = (err && err.message) ? err.message : '请稍后再试';
      if(err && err.name === 'AbortError') m = '请求超时';
      toast('实时生成未完成：' + m.slice(0, 90) + '；页面保留上一份只读快照，不冒充实时');
    }).then(finishProgress, finishProgress);
  }

  /* ---------- 绑定 ---------- */
  function bindStatic(){
    updateTopClock();
    setInterval(updateTopClock, 30000);
    var rb = $('#briefRefreshBtn'); if(rb) rb.addEventListener('click', refreshBrief);
    var hb = $('#briefVoiceBtn'); if(hb) hb.addEventListener('click', toggleAllVoice);
    // 巡检弹层的钩子：01 以晨报快照为准，不允许巡检原始快照悄悄改写正文；AI 巡检完成弹层由 ai-inspect.js 负责
    window.YUTAI_APPLY_LIVE = function(){};
    window.YUTAI_APPLY_AI = function(){};
    refreshIcons();
    relabelInspectBtn();
    loadInitial();
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindStatic);
  else bindStatic();
})();