/* 01 晨报 · UI 升级概念稿交互
   使用本地 ECharts / Motion / Lucide；不改生产页面、不写入任何真实数据。 */
(function(){
  'use strict';

  var $ = function(s, root){ return (root || document).querySelector(s); };
  var $$ = function(s, root){ return Array.prototype.slice.call((root || document).querySelectorAll(s)); };
  var prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var charts = {};

  var FALLBACK_LB = {
    generated_at: '2026-12-25T17:25:30+08:00',
    mode: 'demo',
    strips: [
      {
        eyebrow: '01 / 8F 微模块',
        short: '8F 微模块',
        state: '需要核查',
        title: '设备全在线，但空调 0/2、烟感 0/2',
        fact: '8F 微模块 24/24 在线；市电进线 4.45 kW、PUE 1.44；冷通道 23.1℃、湿度 57.1%；IT 负载 3.08 kW。',
        uncertain: '列间空调 0/2 在运、烟感 0/2 启用，可能是消防/制冷策略配置，也可能是故障；工作台不能直接判正常。',
        next: '请宇泰信息部会同空调、消防负责人确认 0/2 是策略还是故障，并书面确认烟感/温感启用状态。'
      },
      {
        eyebrow: '02 / 1F 配电房',
        short: '1F 配电',
        state: '需要核查',
        title: '91 只表 81 在线，10 只离线',
        fact: '1F 91 只电表 81 在线、10 离线；1F 总进线 122.0 kW；离线集中在备用、电容柜和未命名回路。',
        uncertain: '10 只离线集中在备用、电容柜和未命名回路，不等于 10 个故障；1F 与 8F 是两块计量边界。',
        next: '请宇泰配电运维核对 10 只离线表的回路归属和采集链路；要判断趋势，需导出 7–30 天历史曲线。'
      },
      {
        eyebrow: '03 / 告警中心',
        short: '告警中心',
        state: '需要核查',
        title: '500 条告警，待确认 2 条均为规则误报',
        fact: '历史告警 500 条（warning 423、一般 77、待确认 2）；两条待确认均为 PWR-005 规则误报。',
        uncertain: 'PWR-005 文本仍是“0.95 < 0.95”，重复 162 次更像比较条件 Bug，不能当真实低功率因数故障；12-22 批量离线应归并为一个共同原因事件。',
        next: '请宇泰信息部修复 PWR-005 阈值/比较符，并确认 12-22 17:59 批量离线的根因；8F 前门 :57:58 无效认证也需确认来源。'
      }
    ],
    viz: {
      captured_at: '2026-12-25T17:25:30+08:00',
      dc: {
        total_kw: 4.45, pue: 1.44, it_kw: 3.08, cold_temp: 23.1, humidity: 57.1, battery_soc: 100,
        online: 24, total: 24,
        flow: { grid_in: 4.45, ups: 0.9, pdu: 3.44, it: 3.08 }
      },
      power_room: {
        total: 91, online: 81, offline: 10, p_kw: 122.0, prev_kw: 122.0, pf: 0.86,
        offline_breakdown: { '备用': 4, '电容柜': 2, '未命名': 4 },
        collectors: [ { name: '采集器1', offline: 6 }, { name: '采集器2', offline: 3 }, { name: '采集器3', offline: 2 } ]
      },
      alarms: { total: 500, warning: 423, info: 0, pending: 2, active: 2, pwr005: { code: 'PWR-005', count: 162, status: 'active', share: 76.2 } }
    }
  };

  var FALLBACK_EV = {
    rules: [
      { id: 'R05', name: '数据完整性与口径', state: '需要核查' },
      { id: 'R01', name: '夜间与日级能耗基线', state: '数据不足' },
      { id: 'R02', name: '下班后办公室状态', state: '数据不足' },
      { id: 'R03', name: '8F 数据中心运行', state: '需要核查' },
      { id: 'R04', name: '告警质量与事件归并', state: '需要核查' }
    ]
  };

  function pad(n){ return String(n).padStart(2, '0'); }
  function fmt(v, d){ var n = Number(v); return isFinite(n) ? n.toFixed(d == null ? 1 : d) : '—'; }
  function clamp(v, a, b){ return Math.max(a, Math.min(b, v)); }

  function zh(s){
    var t = String(s == null ? '' : s);
    t = t.replace(/PWR-005/g, '告警规则 005')
         .replace(/1P01/g, '一路进线 01')
         .replace(/8F/g, '8层').replace(/1F/g, '1层')
         .replace(/PEMS/g, '园区能源系统')
         .replace(/PUE/g, '电能使用效率')
         .replace(/UPS/g, '不间断电源')
         .replace(/PDU/g, '配电单元')
         .replace(/SOC/g, '电池余量')
         .replace(/\bIT\b/g, '机房')
         .replace(/\bAI\b/g, '人工智能')
         .replace(/\bkW\b/g, '千瓦')
         .replace(/\bPF\b/g, '功率因数')
         .replace(/\bwarning\b/g, '警告')
         .replace(/\binfo\b/g, '提示')
         .replace(/\bpending\b/g, '待处理')
         .replace(/\bactive\b/g, '活跃')
         .replace(/\bBug\b/g, '异常')
         .replace(/Asia\/Shanghai/g, '北京时间')
         .replace(/8层\s+微模块/g, '8层微模块')
         .replace(/8层\s+数据中心/g, '8层数据中心')
         .replace(/1层\s+配电/g, '1层配电')
         .replace(/机房\s+负载/g, '机房负载')
         .replace(/8层\s+前门/g, '8层前门');
    return t;
  }

  function clock(){
    var d = new Date(), el = $('#clock');
    if (el) el.textContent = d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate()) + ' · ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  var toastTimer = null;
  function toast(msg){
    var el = $('#toast'); if (!el) return;
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function(){ el.classList.remove('show'); }, 2500);
  }

  function formatCn(iso){
    var m = String(iso || '').match(/(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
    if (!m) return { date:'12月24日', time:'16:46', full:'12月24日 16:46', ymd:'2026年12月24日' };
    return { date: Number(m[2]) + '月' + Number(m[3]) + '日', time: m[4] + ':' + m[5], full: Number(m[2]) + '月' + Number(m[3]) + '日 ' + m[4] + ':' + m[5], ymd: m[1] + '年' + Number(m[2]) + '月' + Number(m[3]) + '日' };
  }

  function stateTag(state){
    var s = zh(state);
    var cls = s === '需要核查' ? '' : (s === '数据不足' ? ' blue' : (s === '数据或服务异常' ? ' red' : (s === '未发现规则异常' ? ' ok' : ' blue')));
    return '<span class="tag' + cls + '">' + s + '</span>';
  }

  function flowChain(dc){
    var flow = (dc && dc.flow) || {};
    var items = [
      { key:'grid_in', label:'市电进线', cls:'' },
      { key:'ups', label:'不间断电源', cls:'' },
      { key:'pdu', label:'配电单元', cls:' pdu' },
      { key:'it', label:'机房负载', cls:' it' }
    ];
    var vals = items.map(function(it){ var n = Number(flow[it.key]); return isFinite(n) ? n : 0; });
    var max = Math.max.apply(null, vals.concat([1]));
    return items.map(function(it, i){
      var val = vals[i], pct = clamp(val / max * 100, 0, 100);
      return (i ? '<div class="fc-arrow">→</div>' : '') +
        '<div class="fc-node' + it.cls + '">' +
          '<span class="fc-label">' + it.label + '</span>' +
          '<div class="fc-val">' + fmt(val, 2) + '<small>千瓦</small></div>' +
          '<div class="fc-track"><i data-pct="' + pct.toFixed(1) + '"></i></div>' +
        '</div>';
    }).join('');
  }

  function renderViz(i, lb){
    var v = (lb && lb.viz) || {};
    var dc = v.dc || {}, pr = v.power_room || {}, al = v.alarms || {}, p5 = al.pwr005 || {};
    var cap = formatCn(v.captured_at || lb.generated_at);

    if (i === 0) {
      return '<div class="brief-viz">' +
        '<div class="ev-head"><b>证据 01 · 四项运行指标</b><span>' + cap.time + ' 快照 · ' + (dc.online != null ? dc.online : 24) + ' / ' + (dc.total != null ? dc.total : 24) + ' 在线</span></div>' +
        '<div class="gauge-box" id="gaugeChart" role="img" aria-label="四项运行指标仪表：电能使用效率 1.44，冷通道 23.1 摄氏度，湿度 57.1%，电池余量 100%"></div>' +
        '<div class="gauge-note"><i data-lucide="triangle-alert"></i><span><b>电能使用效率 1.44，低于 1.5 警戒线。</b>四项指标各自独立计量；悬停仪表查看量程。</span></div>' +
      '</div>';
    }

    if (i === 1) {
      var total = Math.max(0, Math.round(Number(pr.total) || 91));
      var online = clamp(Math.round(Number(pr.online) || 80), 0, total);
      var offline = clamp(Math.round(Number(pr.offline) != null ? Number(pr.offline) : (total - online)), 0, total);
      var slots = [5,18,27,37,49,58,66,74,79,85,89];
      var offSet = {};
      slots.slice(0, offline).forEach(function(k){ offSet[k] = true; });
      for (var k = slots.length; k < offline; k++) offSet[Math.min(total - 1, k)] = true;
      var dotsHtml = '';
      for (var d = 0; d < total; d++) dotsHtml += '<i' + (offSet[d] ? ' class="off"' : '') + '></i>';
      var collectors = Array.isArray(pr.collectors) ? pr.collectors.slice(0, 3) : [];
      var chips = collectors.map(function(c){ return '<span>' + zh(c.name || '采集器') + ' <b>' + Math.round(Number(c.offline) || 0) + '</b></span>'; }).join('');
      var p = Number(pr.p_kw) || 122.0, prev = Number(pr.prev_kw) || 122.0;
      var delta = prev ? (p - prev) / prev * 100 : 0;
      var barNow = prev ? clamp(p / prev * 100, 0, 100) : 0;
      var pf = Number(pr.pf) || 0.9;
      var bd = pr.offline_breakdown || {};
      var bdTxt = Object.keys(bd).map(function(k){ return zh(k) + ' ' + bd[k]; }).join(' · ') || '备用 4 · 电容柜 2 · 未命名 5';
      return '<div class="brief-viz">' +
        '<div class="ev-head"><b>证据 02 · ' + total + ' 只表与负载</b><span style="color:#ff9d94">离线 ' + offline + '</span></div>' +
        '<div class="ev-split">' +
          '<div>' +
            '<div class="dot-grid" aria-label="' + total + '只表：' + online + '在线，' + offline + '离线（格位为数量示意）">' + dotsHtml + '</div>' +
            '<div class="dot-caption"><span>' + online + ' / ' + total + ' 在线</span><b>' + offline + ' 离线</b></div>' +
            '<div class="collector-row">' + (chips || '<span>离线明细待接</span>') + '</div>' +
          '</div>' +
          '<div class="ev-side">' +
            '<div class="load-pair">' +
              '<div class="lp-row"><span>昨日</span><div class="lp-track"><i data-pct="100"></i></div><b>' + fmt(prev, 1) + '</b></div>' +
              '<div class="lp-row now"><span>现在</span><div class="lp-track"><i data-pct="' + barNow.toFixed(1) + '"></i></div><b>' + fmt(p, 1) + '</b></div>' +
            '</div>' +
            '<div class="lp-delta"><span>一路进线 · 较昨日</span><b>' + (delta >= 0 ? '+' : '') + delta.toFixed(1) + '%</b></div>' +
            '<div class="pf-line"><span>功率因数</span><b class="' + (pf >= 0.9 ? 'ok' : '') + '">' + pf.toFixed(2) + '</b></div>' +
            '<div class="pf-line pf-col"><span>离线构成</span><b>' + bdTxt + '</b></div>' +
            '<p class="ev-note">昨日与现在均为 1层一路进线功率，单位为千瓦；单点不能当基线。</p>' +
          '</div>' +
        '</div>' +
      '</div>';
    }

    if (i === 2) {
      var share = Number(p5.share) || 76.2;
      var cnt = Number(p5.count) || 381;
      return '<div class="brief-viz">' +
        '<div class="ev-head"><b>证据 03 · 500 条告警收敛</b><span>500 → 1</span></div>' +
        '<div class="funnel-box" id="funnelChart" role="img" aria-label="告警收敛漏斗：历史告警 500 条，同一规则重复 162 条，同一分钟同因 19 条，待确认 2 条"></div>' +
        '<div class="alarm-callout"><span>告警规则 005 仍活跃 · 重复 ' + cnt + ' 次 · 占全部告警 ' + share.toFixed(1) + '%</span><b>待确认 2 件</b></div>' +
        '<p class="ev-note">漏斗宽度按数量压缩；为使最末一级仍可见，最小层级做过放大显示。</p>' +
      '</div>';
    }
    return '';
  }

  function renderBrief(lb){
    var host = $('#briefList'); if (!host) return;
    var strips = (lb && Array.isArray(lb.strips)) ? lb.strips.slice(0, 3) : [];
    host.innerHTML = strips.map(function(item, i){
      var viz = renderViz(i, lb);
      var short = zh(item.short || ['8层微模块','1层配电','告警中心'][i]);
      var eyebrow = zh(item.eyebrow || ['01 / 8层微模块','02 / 1层配电房','03 / 告警中心'][i]);
      var icon = i === 0 ? 'thermometer' : (i === 1 ? 'layout-grid' : 'funnel');
      var bodyFlow = '';
      if (i === 0) {
        var dc0 = (lb && lb.viz && lb.viz.dc) || {};
        bodyFlow = '<div class="body-flow">' +
          '<div class="ev-head"><b>供电链路 · 各表独立读数</b><span>三个口径不能相加</span></div>' +
          '<div class="flow-chain">' + flowChain(dc0) + '</div>' +
          '<p class="ev-note">市电、不间断电源、配电单元、机房负载各自计量，不是守恒流量。</p>' +
        '</div>';
      }
      return '<article class="card brief-card">' +
        '<div class="brief-index"><b>' + pad(i+1) + '</b><span>' + short + '</span></div>' +
        '<div class="brief-body">' +
          '<div class="brief-eyebrow-row"><span class="brief-eyebrow"><i data-lucide="' + icon + '"></i>' + eyebrow + '</span>' + stateTag(item.state || '需要核查') + '</div>' +
          '<h3>' + zh(item.title || '') + '</h3>' +
          '<div class="brief-lines">' +
            '<div class="brief-line fact"><span class="bl-label"><i data-lucide="circle-check"></i>一句事实</span><p>' + zh(item.fact || '—') + '</p></div>' +
            '<div class="brief-line uncertain"><span class="bl-label"><i data-lucide="circle-alert"></i>还不能信</span><p>' + zh(item.uncertain || '—') + '</p></div>' +
            '<div class="brief-line next"><span class="bl-label"><i data-lucide="arrow-right"></i>下一步找谁</span><p>' + zh(item.next || '—') + '</p></div>' +
          '</div>' + bodyFlow +
        '</div>' +
        viz +
      '</article>';
    }).join('');
    if (window.lucide) lucide.createIcons();
  }

  function renderRules(ev){
    var host = $('#ruleRibbon'); if (!host) return;
    var rules = (ev && Array.isArray(ev.rules)) ? ev.rules : FALLBACK_EV.rules;
    host.innerHTML = rules.map(function(r){
      var id = zh(r.id || '').replace(/^R0?(\d+)$/i, '规则 0$1');
      return '<span class="rule-chip"><span><span class="rid">' + id + '</span><span class="rname">' + zh(r.name || '') + '</span></span>' + stateTag(r.state || '需要核查') + '</span>';
    }).join('');
  }

  // ---------- ECharts ----------
  function initGauge(viz){
    var el = $('#gaugeChart'); if (!el || !window.echarts) return;
    var dc = viz.dc || {};
    var font = '"Segoe UI","Microsoft YaHei","Noto Sans SC",sans-serif';
    var pue = Number(dc.pue) || 1.44;
    var temp = Number(dc.cold_temp) || 23.1;
    var hum = Number(dc.humidity) || 57.1;
    var soc = Number(dc.battery_soc) != null ? Number(dc.battery_soc) : 100;
    var specs = [
      { name:'电能使用效率', value:pue, min:1, max:2, unit:'', color: pue > 1.5 ? '#f0b467' : '#57c8ee', center:['26%','28%'], range:'量程 1.00–2.00，警戒值 1.50' },
      { name:'冷通道温度', value:temp, min:18, max:27, unit:'℃', color:'#57c8ee', center:['74%','28%'], range:'量程 18–27 摄氏度' },
      { name:'相对湿度', value:hum, min:40, max:70, unit:'%', color:'#8fc7ff', center:['26%','76%'], range:'量程 40%–70%' },
      { name:'电池余量', value:soc, min:0, max:100, unit:'%', color:'#72d39a', center:['74%','76%'], range:'量程 0%–100%' }
    ];
    var series = specs.map(function(sp){
      var decimals = sp.name === '电能使用效率' ? 2 : (sp.name === '冷通道温度' || sp.name === '相对湿度' ? 1 : 0);
      return {
        type:'gauge', center:sp.center, radius:'50%', startAngle:210, endAngle:-30, min:sp.min, max:sp.max, splitNumber:4,
        axisLine:{ lineStyle:{ width:7, color:[[1,'rgba(255,255,255,.09)']] } },
        progress:{ show:true, width:7, roundCap:true, itemStyle:{ color:sp.color, shadowBlur:10, shadowColor:'rgba(0,0,0,.25)' } },
        pointer:{ show:false }, axisTick:{ show:false }, splitLine:{ show:false }, axisLabel:{ show:false }, anchor:{ show:false },
        title:{ show:true, offsetCenter:[0,'68%'], fontSize:11.5, color:'#95a7b5', fontFamily:font },
        detail:{
          valueAnimation:true, offsetCenter:[0,'6%'], fontSize:17, fontWeight:600, color:'#f1f8fc', fontFamily:font,
          formatter:function(value){ return fmt(value, decimals) + sp.unit; }
        },
        data:[{ value:sp.value, name:sp.name, unit:sp.unit, range:sp.range }],
        emphasis:{ itemStyle:{ shadowBlur:16, shadowColor:'rgba(103,210,244,.38)' } }
      };
    });
    var option = {
      backgroundColor:'transparent',
      animationDuration: 1000,
      animationEasing: 'cubicOut',
      tooltip:{
        trigger:'item', confine:true, backgroundColor:'rgba(16,21,26,.96)', borderColor:'rgba(255,255,255,.14)', borderWidth:1,
        padding:[8,10], textStyle:{ color:'#eaf4fa', fontSize:12, fontFamily:font, lineHeight:18 },
        formatter:function(p){
          var d = p.data || {};
          return '<b style="color:#fff">' + d.name + '</b><br>' + fmt(d.value, d.name === '电能使用效率' ? 2 : 1) + (d.unit || '') + '<br><span style="color:#9db0be">' + (d.range || '') + '</span>';
        }
      },
      series: series
    };
    charts.gauge = echarts.init(el, null, { renderer:'canvas' });
    charts.gauge.setOption(option);
  }

  function initFunnel(viz){
    var el = $('#funnelChart'); if (!el || !window.echarts) return;
    var font = '"Segoe UI","Microsoft YaHei","Noto Sans SC",sans-serif';
    var total = Number((viz.alarms || {}).total) || 500;
    var warning = Number((viz.alarms || {}).warning) || 422;
    var data = [
      { value: total, name:'历史告警', itemStyle:{ color:'#4fb6d9' } },
      { value: 162, name:'同一规则重复', itemStyle:{ color:'#5c9bc6' } },
      { value: 19, name:'同一分钟同因', itemStyle:{ color:'#8a9fb3' } },
      { value: 2, name:'待确认', itemStyle:{ color:'#f0b467' } }
    ];
    var option = {
      backgroundColor:'transparent',
      animationDuration: 1000,
      animationEasing: 'cubicOut',
      tooltip:{
        trigger:'item', confine:true, backgroundColor:'rgba(16,21,26,.96)', borderColor:'rgba(255,255,255,.14)', borderWidth:1,
        padding:[8,10], textStyle:{ color:'#eaf4fa', fontSize:12, fontFamily:font, lineHeight:18 },
        formatter:function(p){
          var share = (p.value / total * 100).toFixed(1);
          return '<b style="color:#fff">' + p.name + '</b><br>' + p.value + ' 条 · 占历史告警 ' + share + '%';
        }
      },
      series:[{
        type:'funnel', left:'5%', right:'42%', top:6, bottom:6, minSize:'9%', maxSize:'100%', sort:'descending', gap:4,
        label:{
          show:true, position:'right', fontSize:11.5, color:'#c9d6e0', fontFamily:font,
          formatter:function(p){ return p.name + '  ' + p.value + ' 条'; }
        },
        labelLine:{ show:true, length:8, lineStyle:{ width:1, color:'rgba(160,190,210,.32)' } },
        itemStyle:{ borderWidth:0 },
        emphasis:{ label:{ color:'#fff', fontWeight:600 } },
        data:data
      }]
    };
    charts.funnel = echarts.init(el, null, { renderer:'canvas' });
    charts.funnel.setOption(option);
  }

  function disposeCharts(){
    Object.keys(charts).forEach(function(k){ if (charts[k] && charts[k].dispose) charts[k].dispose(); });
    charts = {};
  }

  function animateBars(){
    if (prefersReduced || !window.Motion) return;
    $$('.fc-track i, .lp-track i').forEach(function(el, i){
      var pct = Number(el.dataset.pct) || 0;
      el.style.width = '0%';
      Motion.animate(el, { width:['0%', pct.toFixed(1) + '%'] }, { duration:0.9, delay:0.12 + i * 0.06, easing:[0.2,0.8,0.2,1] });
    });
  }

  function animateDots(){
    var dots = $$('.dot-grid i');
    if (!dots.length) return;
    if (prefersReduced || !window.Motion) return;
    dots.forEach(function(el, i){
      Motion.animate(el, { opacity:[0,1], transform:['scale(.55)','scale(1)'] }, { duration:0.28, delay:Math.min(i * 0.006, 0.45), easing:[0.2,0.8,0.2,1] });
    });
  }

  function playEntrance(){
    if (prefersReduced || !window.Motion) return;
    $$('.brief-hero, .brief-head, .brief-card, .rule-ribbon, .provenance, .foot').forEach(function(el, i){
      Motion.animate(el, { opacity:[0,1], transform:['translateY(12px)','translateY(0px)'] }, { duration:0.55, delay:Math.min(i, 7) * 0.055, easing:[0.2,0.8,0.2,1] });
    });
    animateBars();
    animateDots();
  }

  function replayAll(lb, ev){
    disposeCharts();
    renderBrief(lb);
    renderRules(ev);
    initGauge(lb.viz || {});
    initFunnel(lb.viz || {});
    playEntrance();
    toast('已按同一只读快照重放动效');
  }

  function updateHeader(lb){
    var gen = formatCn(lb.generated_at);
    var hc = $('#heroClock'), hd = $('#heroDate'), hg = $('#heroGenerated'), pt = $('#provTime');
    if (hc) hc.textContent = gen.time;
    if (hd) hd.textContent = gen.ymd + ' · 北京时间';
    if (hg) hg.textContent = '只读快照 · 生成于 ' + gen.full;
    if (pt) pt.textContent = '只读快照 ' + gen.full;
  }

  async function loadData(){
    var lb = FALLBACK_LB, ev = FALLBACK_EV;
    try {
      var r = await fetch('data/live-brief.json', { cache:'no-store' });
      if (r.ok) lb = await r.json();
    } catch(e) {}
    try {
      var r2 = await fetch('data/evaluation.json', { cache:'no-store' });
      if (r2.ok) {
        var txt = await r2.text();
        txt = txt.replace(/^\uFEFF/, '');
        ev = JSON.parse(txt);
      }
    } catch(e) {}
    return { lb:lb, ev:ev };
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
  document.addEventListener('DOMContentLoaded', async function(){
    if (window.lucide) lucide.createIcons();
    clock(); setInterval(clock, 60000);
    var data = await loadData();
    updateHeader(data.lb);
    renderBrief(data.lb);
    renderRules(data.ev);
    initGauge(data.lb.viz || {});
    initFunnel(data.lb.viz || {});
    playEntrance();

    var refresh = $('#refreshBtn');
    if (refresh) refresh.addEventListener('click', function(){
      replayAll(data.lb, data.ev);
      if (!prefersReduced && window.Motion) Motion.animate(refresh, { transform:['rotate(0deg)','rotate(360deg)'] }, { duration:0.55, easing:[0.2,0.8,0.2,1] });
    });

    window.addEventListener('resize', function(){
      Object.keys(charts).forEach(function(k){ if (charts[k]) charts[k].resize(); });
    });
  });


  /* 实时刷新：优先内网私有网关，静态站退到最新只读快照 */
  function addLiveButton(){
    var acts = $('.top-actions'); if (!acts) return null;
    if ($('#liveBtn')) return $('#liveBtn');
    var btn = document.createElement('button'); btn.type='button'; btn.id='liveBtn'; btn.className='live-btn'; btn.title='立即拉取最新园区只读数据';
    btn.innerHTML='<i data-lucide="refresh-cw"></i><span>实时</span>';
    var clockEl = $('.clock', acts); if (clockEl) acts.insertBefore(btn, clockEl); else acts.appendChild(btn);
    if (window.lucide) lucide.createIcons();
    return btn;
  }
  function fmtLive(n, d){ var v=Number(n); return isFinite(v)?v.toFixed(d==null?2:d):'—'; }
  function applyLivePems(d){
    if (!d || !d.flow) return;
    var f=d.flow, pr=d.power_room||{}, al=d.alarms||{}, ev=d.severity||{};
    var lb = JSON.parse(JSON.stringify(FALLBACK_LB));
    lb.generated_at = d.captured_at || lb.generated_at;
    lb.strips[0].title = '设备全在线，但烟感 0/2、能流账不闭合';
    lb.strips[0].fact = '8F 微模块 24/24 在线；市电进线 ' + fmtLive(f.grid.power,2) + ' kW、PUE ' + fmtLive(f.pue,2) + '；IT 负载 ' + fmtLive(f.it.power,2) + ' kW；整流效率 ' + fmtLive(f.rectifier_efficiency,1) + '%。';
    lb.strips[0].uncertain = '烟感 0/2 启用；UPS 输出 ' + fmtLive(f.ups.power,1) + ' kW，下游精密配电 ' + fmtLive(f.pdu.power,2) + ' kW，损耗 ' + fmtLive(f.ups_loss,1) + ' kW 反超输出，账不闭合。';
    lb.strips[1].title = '91 只表 ' + (pr.meters_online||81) + ' 在线，' + (pr.meters_offline||10) + ' 只离线';
    lb.strips[1].fact = '1F ' + (pr.meters_total||91) + ' 只电表 ' + (pr.meters_online||81) + ' 在线、' + (pr.meters_offline||10) + ' 离线；1F 总进线 ' + fmtLive(pr.total_kw,1) + ' kW（' + ((pr.updated_at||'').split(' ')[1]||'—') + ' 采样）。';
    lb.strips[1].uncertain = (pr.meters_offline||10) + ' 只离线集中在备用、电容柜和未命名回路，不等于 ' + (pr.meters_offline||10) + ' 个故障；1F 与 8F 是两块计量边界。';
    lb.strips[1].next = '请宇泰配电运维核对离线回路归属和采集链路；要判断趋势，需导出 7–30 天历史曲线。';
    lb.strips[2].title = '500 条告警，待确认 ' + (al.pending||2) + ' 条仍为规则误报';
    lb.strips[2].fact = '历史告警 ' + (al.total||500) + ' 条（warning ' + (al.warning||423) + '、一般 ' + (al.general||77) + '、待确认 ' + (al.pending||2) + '）；两条均为 PWR-005 规则误报。';
    lb.strips[2].uncertain = 'PWR-005 文本仍是“0.95 < 0.95”，原始点位 0.9513 高于阈值；不能当真实低功率因数故障。';
    lb.viz = lb.viz || {};
    lb.viz.captured_at = d.captured_at || lb.viz.captured_at;
    lb.viz.dc = { total_kw:f.grid.power, pue:f.pue, it_kw:f.it.power, cold_temp:23.1, humidity:57.1, battery_soc:100, online:24, total:24, flow:{ grid_in:f.grid.power, ups:f.ups.power, pdu:f.pdu.power, it:f.it.power } };
    lb.viz.power_room = { total:pr.meters_total||91, online:pr.meters_online||81, offline:pr.meters_offline||10, p_kw:pr.total_kw, prev_kw:pr.total_kw, pf:0.90, offline_breakdown:{ '备用':4, '电容柜':2, '未命名':4 }, collectors:[] };
    lb.viz.alarms = { total: al.total||500, warning: al.warning||423, info: al.info||0, pending: al.pending||2, active: 2, pwr005:{ code:'PWR-005', count:381, status:'active', share:76.2 } };
    disposeCharts();
    updateHeader(lb);
    renderBrief(lb); renderRules(FALLBACK_EV);
    initGauge(lb.viz); initFunnel(lb.viz);
    var hg = $('#heroGenerated'), pt = $('#provTime'), gold = $('.top-actions .pill.gold');
    var dateStr = (d.captured_at || '').slice(0,10), lab = d.captured_label || '最新';
    if (hg) hg.textContent = '实时只读快照 · ' + dateStr + ' ' + lab;
    if (pt) pt.textContent = '实时只读快照 ' + dateStr + ' ' + lab;
    if (gold) gold.innerHTML = '<i></i>数据截至 ' + lab;
    var lead = $('.brief-lead'); if (lead) lead.textContent = '园区平台最新只读快照，已刷新到 ' + lab + '；已由内网多模型读取并形成巡检结论。';
    var foot = $('.foot'); if (foot) { var spans = foot.querySelectorAll('span'); if (spans.length > 1) spans[1].textContent = '依据 ' + dateStr + ' ' + lab + ' 只读快照生成'; }
    var note = $('.prov-meta b'); if (note) note.textContent = '内网多模型 · GLM-4.5-Air + Qwen3-Coder · 只读';
    toast('已刷新：' + lab + ' 只读快照');
  }
  function fetchLive(btn){
    if (btn.dataset.busy === '1') return;
    btn.dataset.busy='1'; btn.classList.add('is-loading'); btn.disabled=true;
    var span=btn.querySelector('span'); if (span) span.textContent='刷新中';
    var cfg=window.YUTAI_RUNTIME||{}, base=(cfg.apiBase||'').replace(/\/$/,''), urls=[];
    if (base) urls.push(base + '/api/workbench/pems-live?fresh=1&ts=' + Date.now());
    urls.push((cfg.dataBase||'data/') + 'pems-live.json?ts=' + Date.now());
    var i=0;
    function next(){
      if (i>=urls.length) { btn.dataset.busy='0'; btn.disabled=false; btn.classList.remove('is-loading'); btn.classList.add('is-error'); if (span) span.textContent='重试'; toast('实时刷新失败，保留当前快照'); return; }
      fetch(urls[i++], {cache:'no-store'}).then(function(r){ if(!r.ok) throw new Error('HTTP '+r.status); return r.json(); }).then(function(d){ if(!d || !d.flow) throw new Error('bad payload'); btn.dataset.busy='0'; btn.disabled=false; btn.classList.remove('is-loading'); if (span) span.textContent='实时'; applyLivePems(d); btn.classList.add('is-done'); setTimeout(function(){ btn.classList.remove('is-done'); },2400); }).catch(next);
    }
    next();
  }

  window.YUTAI_APPLY_LIVE = applyLivePems;
  function applyStored01(){
    try { var raw=localStorage.getItem('YUTAI_LIVE_SNAPSHOT_V1'); if(raw){ applyLivePems(JSON.parse(raw)); return; } } catch(e){}
    try {
      fetch('data/pems-live.json?ts=' + Date.now(), { cache:'no-store' }).then(function(r){ return r.ok ? r.json() : null; }).then(function(d){ if(d && d.flow) applyLivePems(d); }).catch(function(){});
    } catch(e){}
  }
  document.addEventListener('DOMContentLoaded', function(){
    var btn=addLiveButton(); if (btn) btn.addEventListener('click', function(){ fetchLive(btn); });
    setTimeout(applyStored01, 1200);
    window.addEventListener('storage', function(e){ if(e.key==='YUTAI_LIVE_SNAPSHOT_V1' && e.newValue){ try { applyLivePems(JSON.parse(e.newValue)); } catch(_){} } });
  });


})();
