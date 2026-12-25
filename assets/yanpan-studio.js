/* 03 研判室 · 李国强工作室 · 三份经营材料研判看板
 * 结构：1 个总览 + 3 个分析页面（数据可视化/描述统计、一般量化分析、专家分析）
 * 边界：当前为示例数据；四层分析直接呈现；只有「专家高级分析」才送凌哥工作台决定是否接单
 */
(function () {
  'use strict';

  var D = {
    files: [
      { ext: 'PDF', cls: 'pdf', name: '2026Q3经营分析报告.pdf', meta: '42 页 · 3.8 MB · 已解析' },
      { ext: 'XLSX', cls: 'xlsx', name: '三季度财务明细.xlsx', meta: '6 表 · 214 行 · 已解析' },
      { ext: 'DOCX', cls: 'docx', name: '10月经营例会纪要.docx', meta: '5 页 · 已解析' }
    ],
    quarters: [
      { q: '25Q2', v: 6.21, m: 32.2 }, { q: '25Q3', v: 7.49, m: 32.8 }, { q: '25Q4', v: 7.62, m: 32.1 },
      { q: '26Q1', v: 7.68, m: 31.0 }, { q: '26Q2', v: 7.86, m: 29.8 }, { q: '26Q3', v: 8.42, m: 28.6 }
    ],
    structure: [
      { n: '平台软件', p: 37, c: '#62d2f0' }, { n: '联网硬件', p: 31, c: '#5d8cf2' },
      { n: '云运维', p: 20, c: '#6cd7a2' }, { n: '集成备件', p: 12, c: '#f0bf78' }
    ],
    waterfall: [
      { l: '25Q3', v: 7810, type: 'total' }, { l: '收入增长', v: 3050 }, { l: '毛利率下降', v: -3540 },
      { l: '费用增加', v: -660 }, { l: '其他收益', v: 520 }, { l: '26Q3', v: 7180, type: 'total' }
    ],
    evidence: [
      { tag: 'P12 §3.2', note: '毛利率 -4.2pct', text: '“设备联网硬件毛利率由 <b>34.1% 降至 29.8%</b>，主因存储芯片涨价与项目让价换量。”' },
      { tag: 'P21 表5', note: '应收 +25 天', text: '“应收账款周转天数 <b>96 天</b>（上年同期 71 天）；<b>90 天以上账龄占比 18.4%</b>。”' },
      { tag: 'P7 §2.1', note: '在手订单 +18%', text: '“在手订单 <b>11.6 亿元，同比 +18%</b>，其中平台软件占 46%。”' },
      { tag: 'P31 §5.4', note: '研发 -7.1%', text: '“研发投入 <b>5,240 万元，同比 -7.1%</b>，研发人员减少 34 人。”' }
    ],
    actions: [
      { n: '01', b: '暂停低毛利联网硬件项目审批，重算标准报价底线', s: '依据：<em>P12 §3.2</em> 毛利率 -4.2pct' },
      { n: '02', b: '成立回款专项：90 天以上账龄逐户清理，周报闭环', s: '依据：<em>P21 表5</em> 应收 96 天' },
      { n: '03', b: '云运维打包进平台年费，提高订阅收入占比', s: '依据：<em>P7 §2.1</em> 订单结构' },
      { n: '04', b: '研发投入见顶回落：关键产品线保投，非核心项目收缩', s: '依据：<em>P31 §5.4</em> 研发 -7.1%' }
    ]
  };

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function el(n, a, t) {
    var s = '<' + n;
    for (var k in a) if (Object.prototype.hasOwnProperty.call(a, k)) s += ' ' + k + '="' + a[k] + '"';
    s += '>' + (t == null ? '' : t) + '</' + n + '>';
    return s;
  }
  function combo(id) {
    var W = 560, H = 205, L = 36, R = 12, T = 18, B = 24;
    var iw = W - L - R, ih = H - T - B, maxV = 10, minM = 26, maxM = 34;
    var data = D.quarters;
    function x(i) { return L + (iw / data.length) * (i + 0.5); }
    function yv(v) { return T + ih - (v / maxV) * ih; }
    function ym(m) { return T + ih - ((m - minM) / (maxM - minM)) * ih; }
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="营收六季连增，毛利率连续回落">';
    s += '<defs><linearGradient id="' + id + 'G" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#78dcf5"/><stop offset="1" stop-color="#16637f"/></linearGradient></defs>';
    [0, 2, 4, 6, 8, 10].forEach(function (v) {
      var y = yv(v);
      s += el('line', { x1: L, x2: W - R, y1: y, y2: y, stroke: 'rgba(139,184,216,.10)', 'stroke-width': 1 });
      s += el('text', { x: L - 6, y: y + 3, 'text-anchor': 'end', fill: '#5f7486', 'font-size': 8, 'font-family': 'Noto Sans Mono CJK SC, monospace' }, String(v));
    });
    [26, 28, 30, 32, 34].forEach(function (m) {
      s += el('text', { x: W - R + 2, y: ym(m) + 3, fill: '#5f7486', 'font-size': 8, 'font-family': 'Noto Sans Mono CJK SC, monospace' }, m + '%');
    });
    var bw = 28;
    data.forEach(function (d, i) {
      var yy = yv(d.v), bh = T + ih - yy;
      s += el('rect', { x: x(i) - bw / 2, y: yy, width: bw, height: bh, rx: 4, fill: 'url(#' + id + 'G)' });
      s += el('text', { x: x(i), y: yy - 5, 'text-anchor': 'middle', fill: '#d7ecf7', 'font-size': 8.5, 'font-family': 'Noto Sans Mono CJK SC, monospace', 'font-weight': '600' }, d.v.toFixed(2));
      s += el('text', { x: x(i), y: H - 7, 'text-anchor': 'middle', fill: '#7f94a5', 'font-size': 8.5, 'font-family': 'Noto Sans Mono CJK SC, monospace' }, d.q);
    });
    var dpath = '', area = '';
    data.forEach(function (d, i) { dpath += (i ? ' L' : 'M') + x(i) + ',' + ym(d.m); });
    area = 'M' + x(0) + ',' + ym(data[0].m) + ' ' + data.map(function (d, i) { return 'L' + x(i) + ',' + ym(d.m); }).join(' ') + ' L' + x(data.length - 1) + ',' + (T + ih) + ' L' + x(0) + ',' + (T + ih) + ' Z';
    s += el('path', { d: area, fill: 'rgba(240,191,120,.05)' });
    s += el('path', { d: dpath, fill: 'none', stroke: '#f0bf78', 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
    data.forEach(function (d, i) {
      s += el('circle', { cx: x(i), cy: ym(d.m), r: 3, fill: '#0c141e', stroke: '#f0bf78', 'stroke-width': 1.8 });
      if (i === data.length - 1) {
        s += el('rect', { x: x(i) - 21, y: ym(d.m) - 25, width: 42, height: 17, rx: 4, fill: 'rgba(240,191,120,.14)', stroke: 'rgba(240,191,120,.32)' });
        s += el('text', { x: x(i), y: ym(d.m) - 13, 'text-anchor': 'middle', fill: '#f6d5a4', 'font-size': 8.5, 'font-family': 'Noto Sans Mono CJK SC, monospace', 'font-weight': '700' }, d.m.toFixed(1) + '%');
      }
    });
    return s + '</svg>';
  }
  function donut(id, wide) {
    var W = wide ? 520 : 260, H = 205, cx = wide ? 150 : 105, cy = 94, r = wide ? 78 : 56, sw = wide ? 24 : 19;
    var C = 2 * Math.PI * r, off = 0;
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="2026Q3 收入结构：平台软件37%、联网硬件31%、云运维20%、集成备件12%">';
    D.structure.forEach(function (d) {
      var len = C * d.p / 100;
      s += el('circle', { cx: cx, cy: cy, r: r, fill: 'none', stroke: d.c, 'stroke-width': sw, 'stroke-dasharray': len + ' ' + (C - len), 'stroke-dashoffset': -off, transform: 'rotate(-90 ' + cx + ' ' + cy + ')' });
      off += len;
    });
    s += el('text', { x: cx, y: cy - 2, 'text-anchor': 'middle', fill: '#f3f9fd', 'font-size': wide ? 30 : 21, 'font-weight': 700, 'font-family': 'Noto Sans Mono CJK SC, monospace' }, '8.42');
    s += el('text', { x: cx, y: cy + (wide ? 17 : 13), 'text-anchor': 'middle', fill: '#8fa5b6', 'font-size': wide ? 10 : 8.5 }, '亿元 · 26Q3');
    var lx = wide ? 300 : 184, step = wide ? 44 : 38, fs = wide ? 11 : 9;
    D.structure.forEach(function (d, i) {
      var y = (wide ? 34 : 28) + i * step;
      s += el('rect', { x: lx, y: y - 6, width: wide ? 9 : 7, height: wide ? 9 : 7, rx: 1.5, fill: d.c });
      s += el('text', { x: lx + (wide ? 15 : 12), y: y + 2, fill: '#b7c8d6', 'font-size': fs }, d.n);
      s += el('text', { x: lx + (wide ? 15 : 12), y: y + (wide ? 20 : 15), fill: d.c, 'font-size': fs, 'font-family': 'Noto Sans Mono CJK SC, monospace', 'font-weight': '600' }, d.p + '%');
    });
    return s + '</svg>';
  }
  function waterfall(id) {
    var W = 560, H = 205, L = 42, R = 10, T = 24, B = 26, max = 11200, min = 0;
    var ih = H - T - B, iw = W - L - R, bw = 30, step = iw / D.waterfall.length;
    function y(v) { return T + ih - ((v - min) / (max - min)) * ih; }
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="经营利润变动拆解：25Q3 7810万元，到26Q3 7180万元">';
    [0, 3000, 6000, 9000, 12000].forEach(function (v) {
      var yy = y(v);
      s += el('line', { x1: L, x2: W - R, y1: yy, y2: yy, stroke: 'rgba(139,184,216,.09)', 'stroke-width': 1 });
      s += el('text', { x: L - 5, y: yy + 3, 'text-anchor': 'end', fill: '#5f7486', 'font-size': 7.2, 'font-family': 'Noto Sans Mono CJK SC, monospace' }, v.toLocaleString());
    });
    var cum = 0;
    D.waterfall.forEach(function (b, i) {
      var cx = L + step * (i + 0.5);
      if (b.type === 'total') {
        var y0 = y(0), y1 = y(b.v);
        s += el('rect', { x: cx - bw / 2, y: y1, width: bw, height: y0 - y1, rx: 3, fill: '#5d8cf2', opacity: i === 0 ? .72 : 1 });
        s += el('text', { x: cx, y: y1 - 6, 'text-anchor': 'middle', fill: '#eaf4fb', 'font-size': 8.5, 'font-family': 'Noto Sans Mono CJK SC, monospace', 'font-weight': '700' }, b.v.toLocaleString());
        cum = b.v;
      } else {
        var start = cum, end = cum + b.v, top = y(Math.max(start, end)), bottom = y(Math.min(start, end));
        s += el('rect', { x: cx - bw / 2, y: top, width: bw, height: Math.max(1, bottom - top), rx: 3, fill: b.v >= 0 ? '#6cd7a2' : '#ff8179', opacity: .92 });
        var lbl = (b.v > 0 ? '+' : '−') + Math.abs(b.v).toLocaleString();
        s += el('text', { x: cx, y: top - 5, 'text-anchor': 'middle', fill: b.v >= 0 ? '#93debc' : '#ffaaa4', 'font-size': 8.5, 'font-family': 'Noto Sans Mono CJK SC, monospace', 'font-weight': '600' }, lbl);
        cum = end;
      }
      s += el('text', { x: cx, y: H - 7, 'text-anchor': 'middle', fill: b.type === 'total' ? '#a5b8c8' : '#768b9c', 'font-size': 8.2 }, b.l);
    });
    var running = 7810;
    for (var i = 0; i < D.waterfall.length - 1; i++) {
      var x1 = L + step * (i + 0.5) + bw / 2, x2 = L + step * (i + 1 + 0.5) - bw / 2, yy2 = y(running);
      s += el('line', { x1: x1, y1: yy2, x2: x2, y2: yy2, stroke: 'rgba(139,184,216,.24)', 'stroke-width': 1, 'stroke-dasharray': '2 3' });
      if (D.waterfall[i + 1].type !== 'total') running += D.waterfall[i + 1].v; else running = D.waterfall[i + 1].v;
    }
    s += el('text', { x: W - R, y: 13, 'text-anchor': 'end', fill: '#ffaaa4', 'font-size': 8.8, 'font-family': 'Noto Sans Mono CJK SC, monospace', 'font-weight': '600' }, '利润净变动 -630 万（-8.1%）');
    return s + '</svg>';
  }

  function tabsHtml(active) {
    var items = [
      ['overview', '总览'], ['viz', '数据可视化 · 描述统计'], ['quant', '一般量化分析'], ['expert', '专家分析']
    ];
    var h = '<div class="st-tabs" role="tablist" aria-label="李国强工作室文件研判">';
    items.forEach(function (it, i) {
      h += '<button type="button" class="st-tab' + (active === it[0] ? ' on' : '') + '" role="tab" aria-selected="' + (active === it[0] ? 'true' : 'false') + '" data-act="go" data-href="#/studio/' + it[0] + '"><span class="st-tab-n">0' + i + '</span>' + esc(it[1]) + '</button>';
    });
    h += '<button type="button" class="st-tab lock" role="button" data-act="studio-advanced"><span class="st-tab-n">04</span><span class="st-lock-i">◈</span>专家高级分析</button>';
    return h + '</div>';
  }
  function dockHtml() {
    var files = D.files.map(function (f, i) {
      return '<div class="st-file' + (i === 0 ? ' active' : '') + '"><div class="st-fic ' + f.cls + '">' + f.ext + '</div><div class="st-file-b"><b>' + esc(f.name) + '</b><span>' + esc(f.meta).replace('已解析', '<em>已解析</em>') + '</span></div></div>';
    }).join('');
    return '<aside class="st-col">' +
      '<div class="st-card st-dock"><div class="st-dock-top"><b>文件坞</b><span>3 份</span></div><div class="st-files">' + files + '</div>' +
      '<div class="st-dock-note"><b>解析结果：</b>42 页正文、214 行财务数据、5 页会议纪要；统一口径后生成 18 项指标、4 条证据链。</div></div>' +
      '<div class="st-card"><div class="st-card-h"><h3>分析层级</h3><span class="st-hs">直接呈现 / 需接单</span></div><div class="st-layers">' +
      '<div class="st-lrow"><span class="ln">01</span><b>数据可视化·描述统计</b><span class="st">● 已呈现</span></div>' +
      '<div class="st-lrow"><span class="ln">02</span><b>一般量化分析</b><span class="st">● 已呈现</span></div>' +
      '<div class="st-lrow"><span class="ln">03</span><b>专家分析</b><span class="st">● 已呈现</span></div>' +
      '<div class="st-lrow gate"><span class="ln">04</span><b>专家高级分析</b><span class="st">仅此项·需接单</span></div></div>' +
      '<div class="st-dock-note" style="margin:0 10px 8px">01–03 打开即看，不经过凌哥工作台。<br><b>04 才进入：</b>点击「专家高级分析」→ 凌哥工作台决定是否接单 → 云端完成高级推演并回传本页。</div></div>' +
      '<div class="st-card"><div class="st-card-h"><h3>数据口径</h3><span class="st-hs">可追溯</span></div><div class="st-facts">' +
      '<div class="st-fact"><span>期间</span><b>2025Q2–2026Q3</b></div><div class="st-fact"><span>单位</span><b>亿元 / 万元 / 天</b></div>' +
      '<div class="st-fact"><span>同比口径</span><b>同口径合并报表</b></div><div class="st-fact"><span>解析完整度</span><b><i>3 / 3</i></b></div>' +
      '<div class="st-fact"><span>缺口</span><b>缺少分产品毛利明细</b></div></div></div></aside>';
  }
  function gateHtml() {
    return '<div class="st-gate">' +
      '<div class="st-gate-ic"><svg viewBox="0 0 24 24" fill="none"><path d="M12 3.2 19 7.2v5.4c0 4-2.8 6.8-7 8.2-4.2-1.4-7-4.2-7-8.2V7.2L12 3.2Z" stroke="#f0bf78" stroke-width="1.4"/><path d="M8.8 12.2 11 14.4l4.3-4.8" stroke="#f0bf78" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></div>' +
      '<div class="st-gate-tx"><b>数据可视化 · 描述性统计 · 一般量化 · 专家分析，四个页面都已直接呈现</b><span>以上内容<em>不经过凌哥工作台</em>；只有需要更深的路径推演、情景模拟、组织机制诊断时，才点击右侧「专家高级分析」。</span></div>' +
      '<div class="st-gate-flow"><span><i>1</i>老板点击</span><em>›</em><span><i>2</i>凌哥工作台决定</span><em>›</em><span><i>3</i>云端高级专家</span><em>›</em><span><i>4</i>结果回传 03</span></div>' +
      '<div class="st-gate-cap">仅此入口需审批；开发阶段免费，不扣次数。</div>' +
      '<button type="button" class="st-gate-btn" data-act="studio-advanced">专家高级分析<svg viewBox="0 0 24 24" fill="none"><path d="M5 12h13M13 6l6 6-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>';
  }
  function handleBarsHtml() {
    return '<div class="st-cash-in">' +
      '<div class="st-cbrow"><label>经营利润</label><div class="track"><i style="width:100%;background:linear-gradient(90deg,#4e86f0,#5d9cff)"></i></div><b>7,180 万</b></div>' +
      '<div class="st-cbrow"><label>经营现金流</label><div class="track"><i style="width:82.7%;background:linear-gradient(90deg,#3fbd8a,#6cd7a2)"></i></div><b>5,940 万</b></div>' +
      '<div class="st-cbgap">经营现金流 / 经营利润 = <b>82.7%</b>；现金流同比 +3.2%，但利润的现金含量低于 100%。</div>' +
      '<div class="st-turnbox"><div class="st-tt"><b>应收账款周转</b><span>上年同期 71 天 → 本期 96 天</span><em>+25 天</em></div>' +
      '<div class="st-turnbar"><i class="rng"></i><i class="mk old"></i><i class="mk new"></i></div><div class="st-turnlbl"><span>71 天（25Q3）</span><span>96 天（26Q3）</span></div>' +
      '<div class="st-cbgap st-warn">+25 天按年化营收估算约多占用资金 <b>5,770 万</b>；90 天以上账龄占比 <b>18.4%</b>。</div></div></div>';
  }

  function overview() {
    return '<section class="st-page" id="st-overview">' +
      '<div class="st-grid st-grid3">' + dockHtml() +
      '<div class="st-col">' +
        '<div class="st-hero"><div class="st-hv-tx"><div class="lab">◇ 专家分析 · 一句话研判（已直接呈现）</div><h2>增收不增利，问题不在订单，在<em>硬件毛利</em>与<em>回款</em>。先守报价底线、清收 90 天以上应收，再谈扩张。</h2><p>支撑事实：营收 8.42 亿（+12.4%）；毛利率 28.6%（-4.2pct）；应收周转 96 天（+25 天）；经营现金流 5,940 万（+3.2%）。</p></div><div class="st-hv-go"><b>03</b><span>专家分析层</span><button type="button" class="st-link" data-act="go" data-href="#/studio/expert">看完整论证 →</button></div></div>' +
        '<div class="st-kpis">' +
          '<div class="st-card st-kpi"><label>营业收入</label><div class="v"><b>8.42</b><small>亿元</small></div><div class="d"><i>▲</i> +12.4% <i>同比</i></div></div>' +
          '<div class="st-card st-kpi rose"><label>毛利率</label><div class="v"><b>28.6</b><small>%</small></div><div class="d"><i>▼</i> -4.2pct <i>同比</i></div></div>' +
          '<div class="st-card st-kpi rose"><label>经营利润</label><div class="v"><b>7,180</b><small>万元</small></div><div class="d"><i>▼</i> -8.1% <i>同比</i></div></div>' +
          '<div class="st-card st-kpi green"><label>经营现金流</label><div class="v"><b>5,940</b><small>万元</small></div><div class="d"><i>▲</i> +3.2% <i>同比</i></div></div>' +
          '<div class="st-card st-kpi amber"><label>应收账款周转</label><div class="v"><b>96</b><small>天</small></div><div class="d"><i>▲</i> +25 天 <i>同比</i></div></div>' +
        '</div>' +
        '<div class="st-ov-charts">' +
          '<div class="st-card st-chart-card"><div class="st-card-h"><h3>营收六季连增，毛利率连续回落</h3><span class="st-hs">25Q2–26Q3 · 亿元 / %</span></div><div class="st-legend"><span><i style="background:linear-gradient(180deg,#62d2f0,#1d7ea0)"></i>营业收入</span><span><span class="dotline"></span>毛利率</span></div><div class="st-chart-wrap">' + combo('ov') + '</div></div>' +
          '<div class="st-card st-chart-card"><div class="st-card-h"><h3>收入结构</h3><span class="st-hs">2026Q3</span></div><div class="st-chart-wrap" style="padding-top:0">' + donut('ov', false) + '</div></div>' +
        '</div>' +
        '<div class="st-sechead c1"><span class="sn">→</span><b>四层分析 · 都在 03 里</b><span>点开进入完整页，不再挤在一屏</span></div>' +
        '<div class="st-lnavs">' +
          '<button type="button" class="st-lnav c1" data-act="go" data-href="#/studio/viz"><span class="lnum">01</span><div><b>数据可视化 · 描述性统计</b><span>柱线组合 / 环形 / 瀑布 / 回款与现金；6 项 KPI 与口径</span></div><em>已呈现 →</em></button>' +
          '<button type="button" class="st-lnav c2" data-act="go" data-href="#/studio/quant"><span class="lnum">02</span><div><b>一般量化分析</b><span>增收不增利 / 毛利缺口 / 回款占用 / 现金含量；指标对照表</span></div><em>已呈现 →</em></button>' +
          '<button type="button" class="st-lnav c3" data-act="go" data-href="#/studio/expert"><span class="lnum">03</span><div><b>专家分析</b><span>一句话研判 / SWOT / 建议动作 / 4 条证据链</span></div><em>已呈现 →</em></button>' +
          '<button type="button" class="st-lnav c4" data-act="studio-advanced"><span class="lnum">04</span><div><b>专家高级分析</b><span>路径对比 / 情景模拟 / 敏感性 / 组织机制诊断</span></div><em>需凌哥接单 →</em></button>' +
        '</div>' +
      '</div>' +
      '<aside class="st-col">' +
        '<div class="st-card st-small"><div class="st-card-h"><h3>先做这 3 件事</h3><span class="st-hs">从专家分析提取</span></div><div class="st-mini-list">' +
          '<div class="st-mini"><span class="mi">01</span><div><b>暂停低毛利硬件项目审批，重算报价底线</b><span>依据：P12 §3.2 · 毛利率 -4.2pct</span></div></div>' +
          '<div class="st-mini"><span class="mi">02</span><div><b>成立回款专项：90 天以上账龄逐户清理</b><span>依据：P21 表5 · 应收 96 天</span></div></div>' +
          '<div class="st-mini"><span class="mi">03</span><div><b>研发保关键、收非核心；不靠砍研发换利润</b><span>依据：P31 §5.4 · 研发 -7.1%</span></div></div>' +
        '</div></div>' +
        '<div class="st-card st-small"><div class="st-card-h"><h3>证据链速览</h3><span class="st-hs">4 条 · 可回原文</span></div><div class="st-mini-evis">' +
          '<div><b>P12 §3.2</b><span>硬件毛利率 34.1% → 29.8%</span><em>毛利</em></div>' +
          '<div><b>P21 表5</b><span>应收 96 天；90 天+ 占 18.4%</span><em>回款</em></div>' +
          '<div><b>P7 §2.1</b><span>在手订单 11.6 亿（+18%）</span><em>订单</em></div>' +
          '<div><b>P31 §5.4</b><span>研发投入 -7.1%、人员 -34 人</span><em>研发</em></div>' +
        '</div></div>' +
        '<div class="st-card st-small"><div class="st-card-h"><h3>材料与解析</h3><span class="st-hs">3 / 3 已解析</span></div><div class="st-facts">' +
          '<div class="st-fact"><span>分析报告</span><b>42 页 · 3.8 MB</b></div><div class="st-fact"><span>财务明细</span><b>6 表 · 214 行</b></div>' +
          '<div class="st-fact"><span>例会纪要</span><b>5 页</b></div><div class="st-fact"><span>数据缺口</span><b>缺分产品毛利明细</b></div>' +
        '</div></div>' +
      '</aside></div>' + gateHtml() + foot('');
  }

  function viz() {
    return '<section class="st-page" id="st-viz">' +
      '<div class="st-grid st-grid2">' + dockHtml() +
      '<div class="st-col"><div class="st-lead"><h2>01 数据可视化 · 描述性统计</h2><span>先把事实看清：规模、结构、利润与回款。已直接呈现，无需审批。</span></div>' +
      '<div class="st-vizgrid">' +
        '<div class="st-card st-chart-card"><div class="st-card-h"><h3>营收六季连增，毛利率连续回落</h3><span class="st-hs">25Q2–26Q3 · 亿元 / %</span></div><div class="st-legend"><span><i style="background:linear-gradient(180deg,#62d2f0,#1d7ea0)"></i>营业收入（亿元）</span><span><span class="dotline"></span>毛利率（%）</span></div><div class="st-chart-wrap">' + combo('vz') + '</div></div>' +
        '<div class="st-card st-chart-card"><div class="st-card-h"><h3>收入结构：平台软件占 37%</h3><span class="st-hs">2026Q3 · 8.42 亿元</span></div><div class="st-chart-wrap" style="padding-top:3px">' + donut('vz', true) + '</div></div>' +
        '<div class="st-card st-chart-card"><div class="st-card-h"><h3>经营利润变动拆解</h3><span class="st-hs">25Q3 → 26Q3 · 万元</span></div><div class="st-chart-wrap">' + waterfall('vz') + '</div></div>' +
        '<div class="st-card st-chart-card"><div class="st-card-h"><h3>回款与现金：利润含金量偏弱</h3><span class="st-hs">回款占用 · 现金 / 利润</span></div>' + handleBarsHtml() + '</div>' +
      '</div>' +
      '<div class="st-card st-fstrip">' +
        '<div><label>营业收入</label><b>8.42 亿元</b><span class="gd">+12.4% 同比</span></div><div><label>毛利率</label><b>28.6%</b><span class="em">-4.2pct 同比</span></div>' +
        '<div><label>经营利润</label><b>7,180 万</b><span class="em">-8.1% 同比</span></div><div><label>经营现金流</label><b>5,940 万</b><span class="gd">+3.2% 同比</span></div>' +
        '<div><label>应收账款周转</label><b>96 天</b><span class="am">+25 天 同比</span></div><div><label>研发投入</label><b>5,240 万</b><span class="em">-7.1% 同比</span></div>' +
      '</div></div></div>' + gateHtml() + foot('01 数据可视化与描述性统计');
  }

  function quant() {
    var rows = [
      ['营业收入', '8.42 亿元', '+12.4%', 'pos', '规模增长', 'ok', 'P3 利润表 · 财务明细'],
      ['毛利率', '28.6%', '-4.2pct', 'neg', '主拖累', 'bad', 'P12 §3.2'],
      ['经营利润', '7,180 万', '-8.1%', 'neg', '增收不增利', 'bad', 'P3 利润表 · 瀑布拆解'],
      ['经营现金流', '5,940 万', '+3.2%', 'pos', '现金 / 利润 82.7%', 'watch', 'P5 现金流量表'],
      ['应收账款周转', '96 天', '+25 天', 'neg', '占用增加约 5,770 万', 'bad', 'P21 表5 · 账龄结构'],
      ['研发投入', '5,240 万', '-7.1%', 'neg', '人员 -34 人 · 需防后劲不足', 'watch', 'P31 §5.4']
    ];
    var table = rows.map(function (r) {
      return '<div class="td"><b>' + r[0] + '</b><span class="mono">' + r[1] + '</span><span class="' + r[3] + '">' + r[2] + '</span><em class="ver ' + r[5] + '">' + r[4] + '</em><span class="src">' + r[6] + '</span></div>';
    }).join('');
    return '<section class="st-page" id="st-quant">' +
      '<div class="st-grid st-grid2">' + dockHtml() +
      '<div class="st-col"><div class="st-lead"><h2>02 一般量化分析</h2><span>把数字算透：差额、弹性、占用与结构。已直接呈现，无需审批。</span></div>' +
      '<div class="st-qsum"><b>量化结论：</b><span>收入同比多增 9,290 万，经营利润反少 630 万；</span><span class="chip">毛利率 -4.2pct ≈ -3,540 万</span><span class="chip">营收增长 ≈ +3,050 万</span><span class="chip">应收回款多占用 ≈ 5,770 万</span><span class="gap">计算口径：同口径合并报表 · 可回原文与复算</span></div>' +
      '<div class="st-quants">' +
        '<div class="st-card st-q"><div class="qtop"><b>增收不增利</b><span>增速差</span></div><div class="qf">收入 +12.4%　vs　经营利润 -8.1%</div><p>收入同比多增 <b>9,290 万</b>，经营利润却少 <em>630 万</em>；利润对收入的弹性为 <b>-0.65</b>，增长没有落到利润上。</p><div class="qsrc">依据：<b>P3 利润表 · P4 经营讨论</b></div></div>' +
        '<div class="st-card st-q"><div class="qtop"><b>毛利率是主拖累</b><span>缺口拆解</span></div><div class="qf">-4.2pct × 8.42亿 ≈ -3,540 万</div><p>收入增长只带来约 <b>+3,050 万</b> 毛利增量，毛利率下滑拖累约 <em>-3,540 万</em>，一增一减后毛利额仍少 <b>约 490 万</b>。</p><div class="qsrc">依据：<b>P12 §3.2 · 计算器复算</b></div></div>' +
        '<div class="st-card st-q"><div class="qtop"><b>回款变慢占用现金</b><span>周转测算</span></div><div class="qf">71天 → 96天（+25天）</div><p>周转每拉长 1 天，按年化营收估算增加资金占用约 <b>231 万</b>；+25 天约多占用 <em>5,770 万</em>，90 天以上账龄占比已到 <b>18.4%</b>。</p><div class="qsrc">依据：<b>P21 表5 · 应收明细</b></div></div>' +
        '<div class="st-card st-q"><div class="qtop"><b>利润的含金量偏弱</b><span>现金 / 利润</span></div><div class="qf">5,940 / 7,180 = 82.7%</div><p>经营现金流同比 <span class="ok">+3.2%</span>，但现金流/利润只有 <b>82.7%</b>；回款周期拉长正在削弱利润的现金含量，需先保现金。</p><div class="qsrc">依据：<b>P5 现金流量表 · P21 表5</b></div></div>' +
      '</div>' +
      '<div class="st-card st-qtable"><div class="st-card-h"><h3>指标对照表</h3><span class="st-hs">本期 / 同比 / 量化判定 / 依据</span></div><div class="st-qtbody"><div class="th"><span>指标</span><span>本期</span><span>同比</span><span>量化判定</span><span>依据</span></div>' + table + '</div></div>' +
      '</div></div>' + gateHtml() + foot('02 一般量化分析');
  }

  function expert() {
    var ev = D.evidence.map(function (e) {
      return '<div class="st-evi"><div class="et"><b>' + e.tag + '</b><span>' + e.note + '</span></div><p>' + e.text + '</p><div class="src">定位原文 →</div></div>';
    }).join('');
    var ac = D.actions.map(function (a) {
      return '<div class="st-act"><div class="ai">' + a.n + '</div><div><b>' + a.b + '</b><span>' + a.s + '</span></div></div>';
    }).join('');
    return '<section class="st-page" id="st-expert">' +
      '<div class="st-grid st-grid3">' + dockHtml() +
      '<div class="st-col"><div class="st-lead"><h2>03 专家分析</h2><span>人话结论 · 判断依据 · 风险与优先动作。已直接呈现，无需审批。</span></div>' +
      '<div class="st-card st-expert">' +
        '<div class="st-verdict big"><div class="vl">◇ 一句话研判</div><div class="vt">增收不增利，问题不在订单，在<em>硬件毛利</em>与<em>回款</em>。先守报价底线、清收 90 天以上应收，再谈扩张。</div><div class="vr">支撑事实：收入 8.42 亿（+12.4%）；毛利率 28.6%（-4.2pct）；应收周转 96 天（+25 天）；经营现金流 5,940 万（+3.2%）。</div></div>' +
        '<div class="st-swot big">' +
          '<div class="st-sw s"><div class="sh"><i>S</i><b>优势</b></div><ul><li>在手订单 11.6 亿（+18%）；平台软件占 46%</li><li>经营现金流 5,940 万（+3.2%）；平台软件毛利率 41.2%</li></ul></div>' +
          '<div class="st-sw w"><div class="sh"><i>W</i><b>劣势</b></div><ul><li>联网硬件毛利率 29.8%（-4.3pct）；整体毛利率 -4.2pct</li><li>应收周转 96 天（+25 天）；90 天以上账龄 18.4%</li></ul></div>' +
          '<div class="st-sw o"><div class="sh"><i>O</i><b>机会</b></div><ul><li>园区能碳管理 2027 招标 23 亿；头部客户复购率 61%</li><li>在手订单中平台软件占比 46%，结构性改善仍有空间</li></ul></div>' +
          '<div class="st-sw t"><div class="sh"><i>T</i><b>威胁</b></div><ul><li>头部厂商价格战，均价 -9%；让价换量侵蚀毛利</li><li>关键芯片交期 26 周；研发投入 -7.1%、人员 -34 人</li></ul></div>' +
        '</div>' +
      '</div>' +
      '<div class="st-sechead c3"><span class="sn">→</span><b>建议动作</b><span>从报告到督办：每条都能回原文</span></div>' +
      '<div class="st-card"><div class="st-actgrid">' + ac + '</div></div>' +
      '<div class="st-to06"><div><b>分析已完成，是否进入拍板？</b><span>以上只是专家建议。老板确认后，才把建议转 06「今日拍板」候选；系统不自动派发、不控制设备。</span></div><button type="button" class="st-to06-btn" data-act="studio-to-decision">转为 06 拍板候选 →</button></div>' +
      '</div>' +
      '<aside class="st-col"><div class="st-lead" style="margin-bottom:6px"><h2>证据链</h2><span>每句结论可回查原文</span></div>' +
        '<div class="st-card st-evbox"><div style="padding:7px 0 0">' + ev + '</div><div class="st-evextra"><b>证据边界：</b>当前材料缺少分产品毛利明细，无法判断硬件内部哪条产品线拖累最大；高级分析可进一步拆，但需老板点击「专家高级分析」。</div></div>' +
      '</aside></div>' + gateHtml() + foot('03 专家分析');
  }

  function foot(label) {
    return '<div class="st-foot"><span><b>示例数据 · 待替换真实文件</b> · 李国强工作室 3 份材料' + (label ? ' · ' + esc(label) : '') + '</span><span>本机解析，原始文件不上传云端 · 只读观察</span></div>';
  }

  function html(tab) {
    tab = tab || 'overview';
    var body = tab === 'viz' ? viz() : (tab === 'quant' ? quant() : (tab === 'expert' ? expert() : overview()));
    return '<div class="st-wrap">' +
      '<div class="st-head"><div class="st-head-l"><div class="eyebrow">03 研判室 · 李国强工作室 · 3 份材料已解析</div><h1>宇泰高科云谷 · 三季度经营分析与战略研判</h1>' +
      '<p>覆盖 <b>2026Q3 经营分析报告.pdf</b>、<b>三季度财务明细.xlsx</b>、<b>10月经营例会纪要.docx</b>　｜　拆页不拆信息：四层分析都留在 03 内，分成 4 个页面让每一层更从容。</p></div>' +
      '<div class="st-head-r"><span class="st-pill amber">示例数据 · 待替换真实文件</span><span class="st-pill">1 总览 + 3 个分析页面</span></div></div>' +
      tabsHtml(tab) + body + '</div>';
  }

  function scope() {
    return {
      '来源': '李国强工作室 · 三季报 3 份材料本机解析汇总（示例数据，原始文件未上传）',
      '材料': { '2026Q3经营分析报告.pdf': '42页·3.8MB·已解析', '三季度财务明细.xlsx': '6表·214行·已解析', '10月经营例会纪要.docx': '5页·已解析' },
      '核心指标': { '营业收入_亿元': 8.42, '营收同比_百分比': 12.4, '毛利率_百分比': 28.6, '毛利率同比_百分点': -4.2, '经营利润_万元': 7180, '经营利润同比_百分比': -8.1, '经营现金流_万元': 5940, '经营现金流同比_百分比': 3.2, '应收账款周转_天': 96, '应收周转同比_天': 25, '研发投入_万元': 5240, '研发投入同比_百分比': -7.1, '研发人员变动_人': -34 },
      '季度营收_亿元': { '25Q2': 6.21, '25Q3': 7.49, '25Q4': 7.62, '26Q1': 7.68, '26Q2': 7.86, '26Q3': 8.42 },
      '季度毛利率_百分比': { '25Q2': 32.2, '25Q3': 32.8, '25Q4': 32.1, '26Q1': 31.0, '26Q2': 29.8, '26Q3': 28.6 },
      '收入结构_百分比': { '平台软件': 37, '联网硬件': 31, '云运维': 20, '集成备件': 12 },
      '经营利润桥_万元': { '25Q3': 7810, '收入增长': 3050, '毛利率下降': -3540, '费用增加': -660, '其他收益': 520, '26Q3': 7180 },
      '订单与回款': { '在手订单_亿元': 11.6, '在手订单同比_百分比': 18, '在手订单中平台软件占比_百分比': 46, '90天以上应收账龄占比_百分比': 18.4, '现金利润比_百分比': 82.7, '应收回款多占用估算_万元': 5770 },
      '证据': { 'P12_3.2': '联网硬件毛利率 34.1% 降至 29.8%，-4.3pct，主因存储芯片涨价与项目让价换量', 'P21_表5': '应收账款周转 96 天（上年同期 71 天）；90 天以上账龄占比 18.4%', 'P7_2.1': '在手订单 11.6 亿元，同比 +18%，其中平台软件占 46%', 'P31_5.4': '研发投入 5,240 万元，同比 -7.1%，研发人员减少 34 人' },
      '其他事实': { '园区能碳管理2027招标_亿元': 23, '头部客户复购率_百分比': 61, '头部厂商均价变动_百分比': -9, '关键芯片交期_周': 26, '平台软件毛利率_百分比': 41.2 },
      '数据缺口': '缺少分产品毛利明细；当前为示例数据，待接入真实原件后以真实汇总替换'
    };
  }
  function question(overrideQuestion) {
    return overrideQuestion || '基于李国强工作室三季报 3 份材料（2026Q3经营分析报告、三季度财务明细、10月经营例会纪要），请做专家高级分析：利润为何下滑、回款风险多大、先做什么？';
  }
  function decisionCandidate() {
    return {
      id: 'YP-CAND-' + Date.now(),
      createdAt: new Date().toISOString(),
      title: '暂停低毛利联网硬件项目审批，成立回款专项（来自 03 研判室 · 李国强工作室）',
      ask: '先守报价底线：暂停低毛利联网硬件项目审批并重算标准报价底线；同时成立回款专项，90 天以上账龄逐户清理、周报闭环。',
      owner: '总经理/财务负责人 + 销售负责人',
      deadline: '30 天',
      success: '低毛利硬件项目暂缓；90 天以上应收清单逐户有回款计划；周报可追踪。',
      stop: '若发现回款或毛利口径与原始报表不一致，先核账再继续；本页为示例数据，需以真实原件复算后拍板。',
      source: '李国强工作室 · 三季报 3 份材料（示例数据）',
      demo: true
    };
  }

  window.YutaiStudio = { html: html, scope: scope, question: question, decisionCandidate: decisionCandidate };
})();
