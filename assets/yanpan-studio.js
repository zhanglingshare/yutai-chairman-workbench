/* 03 研判室 · 李国强工作室 · 三份经营材料逐份研判看板
 * 结构：00 总览（3 份材料各自入口）+ 每份材料独立的 01 数据可视化 / 02 一般量化 / 03 专家分析
 * 边界：三份材料分别分析，不合并口径；04 专家高级分析只写 3 个问题，等凌哥工作台回复
 * 当前为示例数据，页面明确标注「示例数据 · 待替换真实文件」
 */
(function () {
  'use strict';

  var ORDER = ['pdf', 'xlsx', 'docx'];

  var F = {
    pdf: {
      id: 'pdf', ext: 'PDF', cls: 'pdf', name: '2026Q3经营分析报告.pdf', short: '经营分析报告',
      meta: '42 页 · 3.8 MB · 已解析', title: '三季度经营分析研判',
      sub: '本页只分析《2026Q3经营分析报告.pdf》· 42 页 · 3.8 MB',
      parseNote: '本份解析：42 页正文 → 18 项经营指标、4 条证据链。',
      scope: [['材料', '2026Q3经营分析报告.pdf'], ['覆盖', '42 页正文 · 经营回顾与展望'], ['期间', '2025Q2–2026Q3'], ['指标', '18 项 · 4 条证据'], ['缺口', '缺少分产品毛利明细']],
      verdict: '增收不增利，问题不在订单，在<em>硬件毛利</em>与<em>回款</em>。先守报价底线、清收 90 天以上应收，再谈扩张。',
      verdictSub: '支撑事实：收入 8.42 亿（+12.4%）；毛利率 28.6%（-4.2pct）；应收周转 96 天（+25 天）；经营现金流 5,940 万（+3.2%）。',
      ovStats: [['营业收入', '8.42 亿', '+12.4%'], ['毛利率', '28.6%', '-4.2pct'], ['经营利润', '7,180 万', '-8.1%'], ['应收周转', '96 天', '+25 天']],
      placeholder: ['例：硬件毛利率下滑主要集中在哪些产品线？', '例：若回款周期缩短 15 天，现金流会改善多少？', '例：下一步最先调整哪一条经营动作？']
    },
    xlsx: {
      id: 'xlsx', ext: 'XLSX', cls: 'xlsx', name: '三季度财务明细.xlsx', short: '财务明细',
      meta: '6 表 · 214 行 · 已解析', title: '三季度财务明细研判',
      sub: '本页只分析《三季度财务明细.xlsx》· 6 张表 · 214 行',
      parseNote: '本份解析：6 张表、214 行 → 39 个校验点、4 条证据链。',
      scope: [['材料', '三季度财务明细.xlsx'], ['覆盖', '6 张表 · 214 行'], ['期间', '2026Q1–2026Q3'], ['校验', '39 个校验点'], ['缺口', '缺分项目费用明细']],
      verdict: '利润缺口不是收入塌了，是<em>毛利未达标</em>和<em>费用超预算</em>。先冻结非预算费用，再按回款重排现金计划。',
      verdictSub: '支撑事实：营收 8.42 亿（预算完成 97.9%）；毛利率 28.6%（低于预算 2.4pct）；期间费用 1.67 亿（超预算 640 万）；自由现金流 3,760 万。',
      ovStats: [['营业收入', '8.42 亿', '预算 97.9%'], ['毛利率', '28.6%', '预算 -2.4pct'], ['期间费用', '1.67 亿', '超预算 640 万'], ['自由现金流', '3,760 万', '覆盖资本开支 2.7×']],
      placeholder: ['例：期间费用超预算主要落在哪些科目？', '例：若费用压降 5%，经营利润会改善多少？', '例：现金流是否足以支撑四季度投入？']
    },
    docx: {
      id: 'docx', ext: 'DOCX', cls: 'docx', name: '10月经营例会纪要.docx', short: '经营例会纪要',
      meta: '5 页 · 已解析', title: '10月经营例会纪要研判',
      sub: '本页只分析《10月经营例会纪要.docx》· 5 页 · 12 项决议',
      parseNote: '本份解析：5 页纪要 → 12 项决议、18 项待办、4 项逾期。',
      scope: [['材料', '10月经营例会纪要.docx'], ['覆盖', '5 页 · 12 项决议'], ['待办', '18 项 · 4 项逾期'], ['部门', '5 个责任部门'], ['缺口', '4 项待办未写截止日']],
      verdict: '会开出了决议，但<em>闭环偏慢</em>；逾期集中在<em>回款</em>与<em>供应链</em>。先清 4 项逾期，再把每项待办钉死责任人和日期。',
      verdictSub: '支撑事实：待办 18 项，已完成 6 项（33.3%），逾期 4 项（22.2%）；回款类 5 项中 3 项逾期；平均延期 5.2 天。',
      ovStats: [['待办总数', '18 项', '12 项决议'], ['已完成', '6 项', '33.3%'], ['逾期', '4 项', '22.2%'], ['回款类逾期', '3 / 5', '60%']],
      placeholder: ['例：4 项逾期待办分别卡在谁？', '例：回款类待办为什么逾期比例最高？', '例：下周例会先追问哪三件事？']
    }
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
  function fileOf(fileId) { return F[fileId] || F.pdf; }
  function fileHref(tab, fileId) { return '#/studio/' + tab + '/' + fileOf(fileId).id; }

  /* ---------- SVG 图表 ---------- */
  function combo(data, id) {
    var W = 560, H = 205, L = 36, R = 12, T = 18, B = 24;
    var iw = W - L - R, ih = H - T - B, maxV = 10, minM = 26, maxM = 34;
    function x(i) { return L + (iw / data.length) * (i + 0.5); }
    function yv(v) { return T + ih - (v / maxV) * ih; }
    function ym(m) { return T + ih - ((m - minM) / (maxM - minM)) * ih; }
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="六季营收与毛利率走势">';
    s += '<defs><linearGradient id="' + id + 'G" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#78dcf5"/><stop offset="1" stop-color="#16637f"/></linearGradient></defs>';
    [0, 2, 4, 6, 8, 10].forEach(function (v) {
      var y = yv(v);
      s += el('line', { x1: L, x2: W - R, y1: y, y2: y, stroke: 'rgba(139,184,216,.10)', 'stroke-width': 1 });
      s += el('text', { x: L - 6, y: y + 3, 'text-anchor': 'end', fill: '#5f7486', 'font-size': 8, 'font-family': 'Noto Sans Mono CJK SC, monospace' }, String(v));
    });
    [26, 28, 30, 32, 34].forEach(function (m) {
      s += el('text', { x: W - R + 2, y: ym(m) + 3, fill: '#5f7486', 'font-size': 8, 'font-family': 'Noto Sans Mono CJK SC, monospace' }, m + '%');
    });
    data.forEach(function (d, i) {
      var yy = yv(d.v), bh = T + ih - yy, bw = 28;
      s += el('rect', { x: x(i) - bw / 2, y: yy, width: bw, height: bh, rx: 4, fill: 'url(#' + id + 'G)' });
      s += el('text', { x: x(i), y: yy - 5, 'text-anchor': 'middle', fill: '#d7ecf7', 'font-size': 8.5, 'font-family': 'Noto Sans Mono CJK SC, monospace', 'font-weight': '600' }, d.v.toFixed(2));
      s += el('text', { x: x(i), y: H - 7, 'text-anchor': 'middle', fill: '#7f94a5', 'font-size': 8.5, 'font-family': 'Noto Sans Mono CJK SC, monospace' }, d.q);
    });
    var dpath = '';
    data.forEach(function (d, i) { dpath += (i ? ' L' : 'M') + x(i) + ',' + ym(d.m); });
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

  function donut(items, centerNum, centerSub, aria) {
    var W = 520, H = 205, cx = 150, cy = 94, r = 78, sw = 24;
    var C = 2 * Math.PI * r, off = 0;
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(aria) + '">';
    items.forEach(function (d) {
      var len = C * d.p / 100;
      s += el('circle', { cx: cx, cy: cy, r: r, fill: 'none', stroke: d.c, 'stroke-width': sw, 'stroke-dasharray': len + ' ' + (C - len), 'stroke-dashoffset': -off, transform: 'rotate(-90 ' + cx + ' ' + cy + ')' });
      off += len;
    });
    s += el('text', { x: cx, y: cy - 2, 'text-anchor': 'middle', fill: '#f3f9fd', 'font-size': 30, 'font-weight': 700, 'font-family': 'Noto Sans Mono CJK SC, monospace' }, centerNum);
    s += el('text', { x: cx, y: cy + 17, 'text-anchor': 'middle', fill: '#8fa5b6', 'font-size': 10 }, centerSub);
    var lx = 300, step = 38, fs = 11;
    items.forEach(function (d, i) {
      var y = 28 + i * step;
      s += el('rect', { x: lx, y: y - 6, width: 9, height: 9, rx: 1.5, fill: d.c });
      s += el('text', { x: lx + 15, y: y + 2, fill: '#b7c8d6', 'font-size': fs }, d.n);
      s += el('text', { x: lx + 15, y: y + 18, fill: d.c, 'font-size': fs, 'font-family': 'Noto Sans Mono CJK SC, monospace', 'font-weight': '600' }, d.p + '%');
    });
    return s + '</svg>';
  }

  function waterfall(items, id, note, max, ticks) {
    var W = 560, H = 205, L = 46, R = 10, T = 24, B = 26, min = 0;
    var ih = H - T - B, iw = W - L - R, bw = items.length > 4 ? 30 : 42, step = iw / items.length;
    function y(v) { return T + ih - ((v - min) / (max - min)) * ih; }
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(note) + '">';
    (ticks || [0, 3000, 6000, 9000, 12000]).forEach(function (v) {
      var yy = y(v);
      s += el('line', { x1: L, x2: W - R, y1: yy, y2: yy, stroke: 'rgba(139,184,216,.09)', 'stroke-width': 1 });
      s += el('text', { x: L - 5, y: yy + 3, 'text-anchor': 'end', fill: '#5f7486', 'font-size': 7.2, 'font-family': 'Noto Sans Mono CJK SC, monospace' }, v.toLocaleString());
    });
    var cum = 0;
    items.forEach(function (b, i) {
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
    for (var i = 0; i < items.length - 1; i++) {
      var x1 = L + step * (i + 0.5) + bw / 2, x2 = L + step * (i + 1 + 0.5) - bw / 2;
      var run = 0; for (var k = 0; k <= i; k++) { run = items[k].type === 'total' ? items[k].v : run + items[k].v; }
      var runY = y(run);
      s += el('line', { x1: x1, y1: runY, x2: x2, y2: runY, stroke: 'rgba(139,184,216,.24)', 'stroke-width': 1, 'stroke-dasharray': '2 3' });
    }
    s += el('text', { x: W - R, y: 13, 'text-anchor': 'end', fill: '#ffaaa4', 'font-size': 8.8, 'font-family': 'Noto Sans Mono CJK SC, monospace', 'font-weight': '600' }, note);
    return s + '</svg>';
  }

  function hbars(rows, pad) {
    var h = '<div class="st-cash-in st-hbars" style="' + (pad ? 'padding-top:4px' : '') + '">';
    rows.forEach(function (r) {
      h += '<div class="st-cbrow"><label>' + esc(r.l) + '</label><div class="track"><i style="width:' + Math.max(2, Math.round(r.pct)) + '%;background:' + r.c + '"></i></div><b>' + esc(r.d) + '</b></div>';
    });
    h += '</div>';
    return h;
  }

  function duoBars(rows, note) {
    var h = '<div class="st-duo"><div class="st-legend" style="padding:2px 12px 4px"><span><i style="background:#46688e"></i>预算</span><span><i style="background:#62d2f0"></i>实际</span></div>';
    rows.forEach(function (r) {
      var mx = Math.max(r.b, r.a);
      h += '<div class="st-duo-row"><label>' + esc(r.l) + '</label><div class="st-duo-bars">' +
        '<div class="st-duo-b"><span class="bd">预算</span><div class="track"><i style="width:' + Math.round(r.b / mx * 100) + '%;background:#46688e"></i></div><em>' + esc(r.bd) + '</em></div>' +
        '<div class="st-duo-b"><span class="bd">实际</span><div class="track"><i style="width:' + Math.round(r.a / mx * 100) + '%;background:' + (r.bad ? '#ff8179' : '#62d2f0') + '"></i></div><em>' + esc(r.ad) + '</em></div>' +
        '</div></div>';
    });
    h += '<div class="st-cbgap" style="margin:10px 12px 0">' + note + '</div></div>';
    return h;
  }

  /* ---------- 公共壳 ---------- */
  function tabsHtml(active, fileId) {
    var fid = fileOf(fileId).id;
    var items = [
      ['overview', '总览', '#/studio/overview'],
      ['viz', '数据可视化 · 描述统计', fileHref('viz', fid)],
      ['quant', '一般量化分析', fileHref('quant', fid)],
      ['expert', '专家分析', fileHref('expert', fid)]
    ];
    var h = '<div class="st-tabs" role="tablist" aria-label="李国强工作室逐份研判">';
    items.forEach(function (it, i) {
      h += '<button type="button" class="st-tab' + (active === it[0] ? ' on' : '') + '" role="tab" aria-selected="' + (active === it[0] ? 'true' : 'false') + '" data-act="go" data-href="' + it[2] + '"><span class="st-tab-n">0' + i + '</span>' + esc(it[1]) + '</button>';
    });
    h += '<button type="button" class="st-tab lock" role="button" data-act="studio-advanced" data-file="' + fid + '"><span class="st-tab-n">04</span><span class="st-lock-i">◈</span>专家高级分析</button>';
    return h + '</div>';
  }

  function dockHtml(fileId, tab) {
    var f = fileOf(fileId);
    var files = ORDER.map(function (id) {
      var x = F[id];
      return '<button type="button" class="st-file' + (id === f.id ? ' active' : '') + '" data-act="go" data-href="' + fileHref(tab, id) + '"><span class="st-fic ' + x.cls + '">' + x.ext + '</span><span class="st-file-b"><b>' + esc(x.name) + '</b><span>' + esc(x.meta) + '</span></span></button>';
    }).join('');
    var scopeRows = f.scope.map(function (r) { return '<div class="st-fact"><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>'; }).join('');
    var layerCls = function (t) { return 'st-lrow' + (tab === t ? ' on' : ''); };
    return '<aside class="st-col">' +
      '<div class="st-card st-dock"><div class="st-dock-top"><b>3 份材料</b><span>逐份分析</span></div><div class="st-files">' + files + '</div>' +
      '<div class="st-dock-note"><b>不合并口径：</b>' + esc(f.parseNote) + '</div></div>' +
      '<div class="st-card"><div class="st-card-h"><h3>本份分析</h3><span class="st-hs">当前材料</span></div><div class="st-layers">' +
      '<button type="button" class="' + layerCls('viz') + '" data-act="go" data-href="' + fileHref('viz', f.id) + '"><span class="ln">01</span><b>数据可视化 · 描述统计</b><span class="st">直接看</span></button>' +
      '<button type="button" class="' + layerCls('quant') + '" data-act="go" data-href="' + fileHref('quant', f.id) + '"><span class="ln">02</span><b>一般量化分析</b><span class="st">直接看</span></button>' +
      '<button type="button" class="' + layerCls('expert') + '" data-act="go" data-href="' + fileHref('expert', f.id) + '"><span class="ln">03</span><b>专家分析</b><span class="st">直接看</span></button>' +
      '<button type="button" class="st-lrow gate" data-act="studio-advanced" data-file="' + f.id + '"><span class="ln">04</span><b>专家高级分析</b><span class="st">写 3 个问题</span></button></div>' +
      '<div class="st-dock-note" style="margin:0 10px 8px">每份材料只看自己的数据，不与其他两份混合。</div></div>' +
      '<div class="st-card"><div class="st-card-h"><h3>本份口径</h3><span class="st-hs">可追溯</span></div><div class="st-facts">' + scopeRows + '</div></div></aside>';
  }

  function scopeBarHtml(f) {
    return '<div class="st-scopebar"><span class="sf">正在分析</span><b>' + esc(f.name) + '</b><em>只分析这一份材料 · 不与其他两份合并</em>' +
      '<button type="button" class="st-scope-switch" data-act="go" data-href="#/studio/overview">切换材料 →</button></div>';
  }

  function gateHtml(fileId) {
    return '<div class="st-gate">' +
      '<div class="st-gate-ic"><svg viewBox="0 0 24 24" fill="none"><path d="M12 3.2 19 7.2v5.4c0 4-2.8 6.8-7 8.2-4.2-1.4-7-4.2-7-8.2V7.2L12 3.2Z" stroke="#f0bf78" stroke-width="1.4"/><path d="M8.8 12.2 11 14.4l4.3-4.8" stroke="#f0bf78" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></div>' +
      '<div class="st-gate-tx"><b>需要进一步分析？</b><span>写下 3 个问题，等凌哥工作台回复。</span></div>' +
      '<button type="button" class="st-gate-btn" data-act="studio-advanced" data-file="' + esc(fileOf(fileId).id) + '">专家高级分析<svg viewBox="0 0 24 24" fill="none"><path d="M5 12h13M13 6l6 6-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>';
  }

  function foot(label, fileId) {
    var tail = fileId ? '仅分析本份《' + esc(fileOf(fileId).name) + '》' : '三份材料分别独立研判';
    return '<div class="st-foot"><span><b>示例数据 · 待替换真实文件</b> · 李国强工作室 · ' + tail + (label ? ' · ' + esc(label) : '') + '</span><span>本机解析 · 只读观察</span></div>';
  }

  /* ---------- 00 总览：三份材料三个入口 ---------- */
  function overviewHtml() {
    var cards = ORDER.map(function (id) {
      var f = F[id];
      var stats = f.ovStats.map(function (s) {
        return '<div class="st-of-stat"><label>' + esc(s[0]) + '</label><b>' + esc(s[1]) + '</b><span>' + esc(s[2]) + '</span></div>';
      }).join('');
      return '<article class="st-card st-of-card">' +
        '<div class="st-of-top"><span class="st-fic ' + f.cls + '">' + f.ext + '</span><div><b>' + esc(f.name) + '</b><span>' + esc(f.meta) + '</span></div><em>独立分析</em></div>' +
        '<div class="st-of-verdict">' + f.verdict + '</div>' +
        '<div class="st-of-stats">' + stats + '</div>' +
        '<div class="st-of-links">' +
          '<button type="button" class="st-of-link" data-act="go" data-href="' + fileHref('viz', id) + '"><i>01</i><span>数据可视化 · 描述统计</span><em>→</em></button>' +
          '<button type="button" class="st-of-link" data-act="go" data-href="' + fileHref('quant', id) + '"><i>02</i><span>一般量化分析</span><em>→</em></button>' +
          '<button type="button" class="st-of-link" data-act="go" data-href="' + fileHref('expert', id) + '"><i>03</i><span>专家分析</span><em>→</em></button>' +
        '</div>' +
        '<div class="st-of-foot"><span>仅依据本份材料 · 不与其他文件合并</span><button type="button" class="st-of-go" data-act="go" data-href="' + fileHref('viz', id) + '">进入这份材料 →</button></div>' +
      '</article>';
    }).join('');
    return '<section class="st-page" id="st-overview">' +
      '<div class="st-lead"><h2>00 三份材料 · 逐份研判</h2><span>每份材料各自独立分析：数据可视化 → 一般量化 → 专家分析；三份不合并、不互算。</span></div>' +
      '<div class="st-ofiles">' + cards + '</div>' +
      '<div class="st-ovnote"><b>怎么用：</b>点开任意一份材料，只看这一份的图表、量化与专家结论；需要更深入时，在那一份下点「专家高级分析」。</div>' +
      '</section>' + foot('');
  }

  /* ---------- 01 数据可视化 · 描述统计 ---------- */
  function vizContent(f) {
    if (f.id === 'pdf') {
      var quarters = [
        { q: '25Q2', v: 6.21, m: 32.2 }, { q: '25Q3', v: 7.49, m: 32.8 }, { q: '25Q4', v: 7.62, m: 32.1 },
        { q: '26Q1', v: 7.68, m: 31.0 }, { q: '26Q2', v: 7.86, m: 29.8 }, { q: '26Q3', v: 8.42, m: 28.6 }
      ];
      var structure = [
        { n: '平台软件', p: 37, c: '#62d2f0' }, { n: '联网硬件', p: 31, c: '#5d8cf2' },
        { n: '云运维', p: 20, c: '#6cd7a2' }, { n: '集成备件', p: 12, c: '#f0bf78' }
      ];
      var wf = [
        { l: '25Q3', v: 7810, type: 'total' }, { l: '收入增长', v: 3050 }, { l: '毛利率下降', v: -3540 },
        { l: '费用增加', v: -660 }, { l: '其他收益', v: 520 }, { l: '26Q3', v: 7180, type: 'total' }
      ];
      return {
        charts: '<div class="st-card st-chart-card"><div class="st-card-h"><h3>营收六季连增，毛利率连续回落</h3><span class="st-hs">25Q2–26Q3 · 亿元 / %</span></div><div class="st-legend"><span><i style="background:linear-gradient(180deg,#62d2f0,#1d7ea0)"></i>营业收入（亿元）</span><span><span class="dotline"></span>毛利率（%）</span></div><div class="st-chart-wrap">' + combo(quarters, 'pz') + '</div></div>' +
          '<div class="st-card st-chart-card"><div class="st-card-h"><h3>收入结构：平台软件占 37%</h3><span class="st-hs">2026Q3 · 8.42 亿元</span></div><div class="st-chart-wrap" style="padding-top:3px">' + donut(structure, '8.42', '亿元 · 26Q3', '2026Q3 收入结构') + '</div></div>' +
          '<div class="st-card st-chart-card"><div class="st-card-h"><h3>经营利润变动拆解</h3><span class="st-hs">25Q3 → 26Q3 · 万元</span></div><div class="st-chart-wrap">' + waterfall(wf, 'pw', '利润净变动 -630 万（-8.1%）', 11200, [0, 3000, 6000, 9000, 12000]) + '</div></div>' +
          '<div class="st-card st-chart-card"><div class="st-card-h"><h3>六项关键变化</h3><span class="st-hs">报告原文可直接回查</span></div><div class="st-changelist">' +
            '<div><span>营业收入</span><b>8.42 亿</b><em class="pos">+12.4%</em><i>连续六季增长</i></div>' +
            '<div><span>毛利率</span><b>28.6%</b><em class="neg">-4.2pct</em><i>硬件让价换量</i></div>' +
            '<div><span>经营利润</span><b>7,180 万</b><em class="neg">-8.1%</em><i>增收不增利</i></div>' +
            '<div><span>经营现金流</span><b>5,940 万</b><em class="pos">+3.2%</em><i>现金含量 82.7%</i></div>' +
            '<div><span>应收账款周转</span><b>96 天</b><em class="neg">+25 天</em><i>多占用约 5,770 万</i></div>' +
            '<div><span>研发投入</span><b>5,240 万</b><em class="neg">-7.1%</em><i>人员减少 34 人</i></div>' +
          '</div></div>',
        facts: [
          ['营业收入', '8.42 亿元', '+12.4% 同比', 'gd'], ['毛利率', '28.6%', '-4.2pct 同比', 'em'], ['经营利润', '7,180 万', '-8.1% 同比', 'em'],
          ['经营现金流', '5,940 万', '+3.2% 同比', 'gd'], ['应收账款周转', '96 天', '+25 天 同比', 'am'], ['研发投入', '5,240 万', '-7.1% 同比', 'em']
        ]
      };
    }
    if (f.id === 'xlsx') {
      var fee = [
        { l: '销售费用', pct: 100, d: '6,320 万 · 7.5%', c: 'linear-gradient(90deg,#4e86f0,#62d2f0)' },
        { l: '研发费用', pct: 83, d: '5,240 万 · 6.2%', c: 'linear-gradient(90deg,#4e86f0,#62d2f0)' },
        { l: '管理费用', pct: 82, d: '5,180 万 · 6.2%', c: 'linear-gradient(90deg,#4e86f0,#62d2f0)' },
        { l: '财务费用', pct: 11, d: '700 万 · 0.8%', c: 'linear-gradient(90deg,#6b7f95,#9bb2c5)' }
      ];
      var budget = [
        { l: '营业收入', b: 86000, a: 84200, bd: '8.60 亿', ad: '8.42 亿', bad: true },
        { l: '毛利率', b: 31.0, a: 28.6, bd: '31.0%', ad: '28.6%', bad: true },
        { l: '期间费用', b: 16100, a: 16740, bd: '1.61 亿', ad: '1.67 亿', bad: true },
        { l: '经营利润', b: 8900, a: 7180, bd: '8,900 万', ad: '7,180 万', bad: true }
      ];
      var cashwf = [
        { l: '经营现金流', v: 5940, type: 'total' }, { l: '资本开支', v: -2180 }, { l: '自由现金流', v: 3760, type: 'total' }
      ];
      var wc = [
        { l: '应收账款', pct: 100, d: '2.21 亿 · 96 天', c: 'linear-gradient(90deg,#4e86f0,#8d7cf5)' },
        { l: '应付账款', pct: 66, d: '1.46 亿 · 71 天', c: 'linear-gradient(90deg,#2f8a6c,#6cd7a2)' },
        { l: '存货', pct: 53, d: '1.18 亿 · 64 天', c: 'linear-gradient(90deg,#b68a4a,#f0bf78)' },
        { l: '货币资金', pct: 129, d: '2.86 亿', c: 'linear-gradient(90deg,#3f7f9c,#62d2f0)' }
      ];
      return {
        charts: '<div class="st-card st-chart-card"><div class="st-card-h"><h3>期间费用结构：1.67 亿元</h3><span class="st-hs">2026Q3 · 占收入 19.9%</span></div>' + hbars(fee) + '</div>' +
          '<div class="st-card st-chart-card"><div class="st-card-h"><h3>预算 vs 实际：四项都没达标</h3><span class="st-hs">每行按本指标最大值等比</span></div>' + duoBars(budget, '营收只低 <b>2.1%</b>，经营利润却低 <b>19.3%</b>；期间费用超预算 <b>640 万</b>。') + '</div>' +
          '<div class="st-card st-chart-card"><div class="st-card-h"><h3>经营现金流去向</h3><span class="st-hs">2026Q3 · 万元</span></div><div class="st-chart-wrap">' + waterfall(cashwf, 'xw', '自由现金流 3,760 万 · 覆盖资本开支 2.7 倍', 8000, [0, 2000, 4000, 6000, 8000]) + '</div></div>' +
          '<div class="st-card st-chart-card"><div class="st-card-h"><h3>营运资金占用</h3><span class="st-hs">期末余额 · 周转天数</span></div>' + hbars(wc) + '</div>',
        facts: [
          ['营业收入', '8.42 亿', '预算完成 97.9%', 'am'], ['营业成本', '6.01 亿', '占收入 71.4%', 'em'], ['期间费用', '1.67 亿', '超预算 640 万', 'em'],
          ['经营利润', '7,180 万', '预算完成 80.7%', 'em'], ['经营现金流', '5,940 万', '资本开支 2,180 万', 'gd'], ['自由现金流', '3,760 万', '覆盖倍数 2.7×', 'gd']
        ]
      };
    }
    var status = [
      { n: '已完成', p: 33, c: '#6cd7a2' }, { n: '进行中', p: 44, c: '#62d2f0' }, { n: '逾期', p: 22, c: '#ff8179' }
    ];
    var depts = [
      { l: '销售部', pct: 100, d: '6 项 · 逾期 2', c: 'linear-gradient(90deg,#4e86f0,#62d2f0)' },
      { l: '交付部', pct: 67, d: '4 项 · 逾期 1', c: 'linear-gradient(90deg,#4e86f0,#62d2f0)' },
      { l: '财务部', pct: 50, d: '3 项 · 按期', c: 'linear-gradient(90deg,#2f8a6c,#6cd7a2)' },
      { l: '研发部', pct: 50, d: '3 项 · 全按期', c: 'linear-gradient(90deg,#2f8a6c,#6cd7a2)' },
      { l: '供应链', pct: 33, d: '2 项 · 逾期 1', c: 'linear-gradient(90deg,#b68a4a,#f0bf78)' }
    ];
    var topics = [
      { l: '经营复盘', pct: 100, d: '35%', c: 'linear-gradient(90deg,#4e86f0,#62d2f0)' },
      { l: '回款', pct: 71, d: '25%', c: 'linear-gradient(90deg,#4e86f0,#8d7cf5)' },
      { l: '交付', pct: 57, d: '20%', c: 'linear-gradient(90deg,#2f8a6c,#6cd7a2)' },
      { l: '研发', pct: 43, d: '15%', c: 'linear-gradient(90deg,#3f7f9c,#62d2f0)' },
      { l: '其他', pct: 14, d: '5%', c: 'linear-gradient(90deg,#6b7f95,#9bb2c5)' }
    ];
    var overdue = [
      { l: '回款', pct: 100, d: '3 项逾期', c: 'linear-gradient(90deg,#b54848,#ff8179)' },
      { l: '供应链', pct: 33, d: '1 项逾期', c: 'linear-gradient(90deg,#b68a4a,#f0bf78)' }
    ];
    return {
      charts: '<div class="st-card st-chart-card"><div class="st-card-h"><h3>18 项待办：闭环状态</h3><span class="st-hs">10 月经营例会 · 截至月末</span></div><div class="st-chart-wrap" style="padding-top:3px">' + donut(status, '18', '项待办', '待办状态：已完成6项、进行中8项、逾期4项') + '</div></div>' +
        '<div class="st-card st-chart-card"><div class="st-card-h"><h3>待办分布在哪些部门</h3><span class="st-hs">5 个部门 · 18 项</span></div>' + hbars(depts) + '</div>' +
        '<div class="st-card st-chart-card"><div class="st-card-h"><h3>会议议题时间占比</h3><span class="st-hs">按纪要发言时长估算</span></div>' + hbars(topics) + '</div>' +
        '<div class="st-card st-chart-card"><div class="st-card-h"><h3>4 项逾期集中在哪里</h3><span class="st-hs">回款 3 项 · 供应链 1 项</span></div>' + hbars(overdue) + '<div class="st-cbgap" style="margin:4px 12px 0">回款类待办共 5 项，<b>3 项逾期（60%）</b>；研发类 3 项全部按期。</div></div>',
      facts: [
        ['会议', '1 次', '5 页纪要', 'gd'], ['决议', '12 项', '转为 18 项待办', 'gd'], ['已完成', '6 项', '闭环率 33.3%', 'gd'],
        ['进行中', '8 项', '占 44.4%', 'am'], ['逾期', '4 项', '占 22.2%', 'em'], ['平均延期', '5.2 天', '4 项逾期', 'em']
      ]
    };
  }

  function vizHtml(f) {
    var c = vizContent(f);
    var strip = c.facts.map(function (x) {
      return '<div><label>' + esc(x[0]) + '</label><b>' + esc(x[1]) + '</b><span class="' + x[3] + '">' + esc(x[2]) + '</span></div>';
    }).join('');
    return '<section class="st-page" id="st-viz">' +
      '<div class="st-grid st-grid2">' + dockHtml(f.id, 'viz') +
      '<div class="st-col">' + scopeBarHtml(f) +
      '<div class="st-lead"><h2>01 数据可视化 · 描述性统计</h2><span>只看《' + esc(f.short) + '》这一份：规模、结构、变化与异常。</span></div>' +
      '<div class="st-vizgrid">' + c.charts + '</div>' +
      '<div class="st-card st-fstrip">' + strip + '</div>' +
      '</div></div>' + gateHtml(f.id) + foot('01 数据可视化与描述性统计', f.id);
  }

  /* ---------- 02 一般量化分析 ---------- */
  function quantContent(f) {
    if (f.id === 'pdf') {
      return {
        sum: '<b>量化结论：</b><span>收入同比多增 9,290 万，经营利润反少 630 万；</span><span class="chip">毛利率 -4.2pct ≈ -3,540 万</span><span class="chip">营收增长 ≈ +3,050 万</span><span class="chip">应收回款多占用 ≈ 5,770 万</span><span class="gap">计算口径：同口径合并报表 · 可回原文复算</span>',
        cards: [
          ['增收不增利', '增速差', '收入 +12.4%　vs　经营利润 -8.1%', '收入同比多增 <b>9,290 万</b>，经营利润却少 <em>630 万</em>；利润对收入的弹性为 <b>-0.65</b>，增长没有落到利润上。', 'P3 利润表 · P4 经营讨论'],
          ['毛利率是主拖累', '缺口拆解', '-4.2pct × 8.42亿 ≈ -3,540 万', '收入增长只带来约 <b>+3,050 万</b> 毛利增量，毛利率下滑拖累约 <em>-3,540 万</em>，一增一减后毛利额仍少 <b>约 490 万</b>。', 'P12 §3.2 · 计算器复算'],
          ['回款变慢占用现金', '周转测算', '71天 → 96天（+25天）', '周转每拉长 1 天，按年化营收估算增加资金占用约 <b>231 万</b>；+25 天约多占用 <em>5,770 万</em>，90 天以上账龄占比已到 <b>18.4%</b>。', 'P21 表5 · 应收明细'],
          ['利润的含金量偏弱', '现金 / 利润', '5,940 / 7,180 = 82.7%', '经营现金流同比 <span class="ok">+3.2%</span>，但现金流/利润只有 <b>82.7%</b>；回款周期拉长正在削弱利润的现金含量，需先保现金。', 'P5 现金流量表 · P21 表5']
        ],
        tableHead: ['指标', '本期', '同比', '量化判定', '依据'],
        rows: [
          ['营业收入', '8.42 亿元', '+12.4%', 'pos', '规模增长', 'ok', 'P3 利润表 · 财务明细'],
          ['毛利率', '28.6%', '-4.2pct', 'neg', '主拖累', 'bad', 'P12 §3.2'],
          ['经营利润', '7,180 万', '-8.1%', 'neg', '增收不增利', 'bad', 'P3 利润表 · 瀑布拆解'],
          ['经营现金流', '5,940 万', '+3.2%', 'pos', '现金 / 利润 82.7%', 'watch', 'P5 现金流量表'],
          ['应收账款周转', '96 天', '+25 天', 'neg', '占用增加约 5,770 万', 'bad', 'P21 表5 · 账龄结构'],
          ['研发投入', '5,240 万', '-7.1%', 'neg', '人员 -34 人 · 防后劲不足', 'watch', 'P31 §5.4']
        ],
        tableCls: ''
      };
    }
    if (f.id === 'xlsx') {
      return {
        sum: '<b>量化结论：</b><span>营收完成预算 97.9%，经营利润只完成 80.7%；</span><span class="chip">期间费用超预算 +640 万</span><span class="chip">毛利率低预算 -2.4pct</span><span class="chip">现金流覆盖资本开支 2.7×</span><span class="gap">计算口径：财务明细表内校验 · 可回表复算</span>',
        cards: [
          ['费用超预算 640 万', '预算执行', '16,740 / 16,100 = 104.0%', '期间费用 <b>1.67 亿</b>，比预算多 <em>640 万</em>；销售费用超 <b>420 万</b>、研发费用超 <b>140 万</b>、管理费用超 <b>80 万</b>。', '表3 费用明细 · 表1 预算表'],
          ['毛利率未达标', '预算缺口', '28.6% vs 预算 31.0%（-2.4pct）', '按实际收入 8.42 亿计，毛利率低 2.4 个百分点，毛利额少 <em>约 2,021 万</em>；营业成本占收入 <b>71.4%</b>。', '表2 利润表 · 表1 预算表'],
          ['收入只差 2.1%，利润差 19.3%', '预算完成率', '7,180 / 8,900 = 80.7%', '营业收入 8.42 亿，仅比预算少 <b>2.1%</b>；但毛利率未达标叠加费用超支，经营利润比预算少 <em>1,720 万</em>。', '表2 利润表 · 表1 预算表'],
          ['现金能覆盖资本开支', '自由现金流', '5,940 - 2,180 = 3,760 万', '经营现金流 <b>5,940 万</b>，覆盖资本开支 <b>2.7 倍</b>，自由现金流 <span class="ok">3,760 万</span>；但应收占款 <b>2.21 亿</b>，周转 96 天。', '表4 现金流量表 · 表6 应收账龄']
        ],
        tableHead: ['指标', '本期', '预算', '差异', '量化判定', '依据'],
        rows: [
          ['营业收入', '8.42 亿', '8.60 亿', '-0.18 亿', '完成 97.9%', 'watch', '表2 利润表'],
          ['毛利率', '28.6%', '31.0%', '-2.4pct', '主缺口', 'bad', '表2 利润表'],
          ['期间费用', '1.67 亿', '1.61 亿', '+640 万', '超预算 4.0%', 'bad', '表3 费用明细'],
          ['经营利润', '7,180 万', '8,900 万', '-1,720 万', '完成 80.7%', 'bad', '表2 利润表'],
          ['经营现金流', '5,940 万', '5,500 万', '+440 万', '超预算', 'ok', '表4 现金流量表'],
          ['自由现金流', '3,760 万', '3,200 万', '+560 万', '覆盖 2.7×', 'ok', '表4 现金流量表']
        ],
        tableCls: 'cols6'
      };
    }
    return {
      sum: '<b>量化结论：</b><span>18 项待办只闭环 6 项（33.3%），4 项逾期（22.2%）；</span><span class="chip">回款类逾期 3 / 5 = 60%</span><span class="chip">未写截止日 4 项中 3 项逾期</span><span class="chip">平均延期 5.2 天</span><span class="gap">计算口径：纪要待办清单逐项核对</span>',
      cards: [
        ['闭环率 33.3%', '完成 / 总数', '6 / 18 = 33.3%', '18 项待办中，<b>6 项已完成</b>、8 项进行中、<em>4 项逾期</em>；还有 12 项未闭环，其中 4 项已过截止日。', 'P5 待办清单'],
        ['逾期集中在回款', '分类逾期率', '回款 5 项中 3 项逾期 = 60%', '回款类待办 <b>5 项</b>，<em>3 项逾期</em>；供应链 2 项中 1 项逾期；交付 4 项中 1 项逾期；研发 3 项全部按期。', 'P2 回款 · P3 交付 · P4 供应链'],
        ['截止日不清导致拖延', '截止日完整度', '14 / 18 = 77.8%', '18 项待办中只有 <b>14 项</b>写了截止日；未写截止日的 4 项里有 <em>3 项逾期</em>，写了截止日的 14 项里只有 1 项逾期。', 'P5 待办清单'],
        ['销售部承担最多', '部门负载', '销售部 6 / 18 = 33.3%', '销售部承担 <b>6 项</b>待办，其中 <em>2 项逾期</em>；交付部 4 项（1 项逾期），财务部 3 项、研发部 3 项均按期，供应链 2 项（1 项逾期）。', 'P5 待办清单']
      ],
      tableHead: ['指标', '数值', '占比', '量化判定', '依据'],
      rows: [
        ['待办总数', '18 项', '100%', '12 项决议转化', 'ok', 'P5 待办清单'],
        ['已完成', '6 项', '33.3%', '闭环偏慢', 'watch', 'P5 待办清单'],
        ['进行中', '8 项', '44.4%', '需盯本周到期', 'watch', 'P5 待办清单'],
        ['逾期', '4 项', '22.2%', '本周必须销号', 'bad', 'P5 待办清单'],
        ['回款类逾期', '3 / 5 项', '60%', '最集中的风险', 'bad', 'P2 回款 · P5 待办清单'],
        ['平均延期', '5.2 天', '—', '4 项逾期均值', 'bad', 'P5 待办清单']
      ],
      tableCls: ''
    };
  }

  function quantHtml(f) {
    var c = quantContent(f);
    var cards = c.cards.map(function (x) {
      return '<div class="st-card st-q"><div class="qtop"><b>' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span></div><div class="qf">' + esc(x[2]) + '</div><p>' + x[3] + '</p><div class="qsrc">依据：<b>' + esc(x[4]) + '</b></div></div>';
    }).join('');
    var head = c.tableHead.map(function (h) { return '<span>' + esc(h) + '</span>'; }).join('');
    var rows = c.rows.map(function (r) {
      var cells = '<b>' + esc(r[0]) + '</b><span class="mono">' + esc(r[1]) + '</span>';
      if (f.id === 'xlsx') {
        cells += '<span class="mono">' + esc(r[2]) + '</span><span class="mono neg">' + esc(r[3]) + '</span><em class="ver ' + r[5] + '">' + esc(r[4]) + '</em><span class="src">' + esc(r[6]) + '</span>';
      } else if (f.id === 'docx') {
        cells += '<span class="mono">' + esc(r[2]) + '</span><em class="ver ' + r[4] + '">' + esc(r[3]) + '</em><span class="src">' + esc(r[5]) + '</span>';
      } else {
        cells += '<span class="' + r[3] + '">' + esc(r[2]) + '</span><em class="ver ' + r[5] + '">' + esc(r[4]) + '</em><span class="src">' + esc(r[6]) + '</span>';
      }
      return '<div class="td">' + cells + '</div>';
    }).join('');
    return '<section class="st-page" id="st-quant">' +
      '<div class="st-grid st-grid2">' + dockHtml(f.id, 'quant') +
      '<div class="st-col">' + scopeBarHtml(f) +
      '<div class="st-lead"><h2>02 一般量化分析</h2><span>只算《' + esc(f.short) + '》这一份：差额、弹性、占用、闭环。</span></div>' +
      '<div class="st-qsum">' + c.sum + '</div>' +
      '<div class="st-quants">' + cards + '</div>' +
      '<div class="st-card st-qtable"><div class="st-card-h"><h3>指标对照表</h3><span class="st-hs">' + (f.id === 'xlsx' ? '本期 / 预算 / 差异 / 量化判定 / 依据' : (f.id === 'docx' ? '指标 / 数值 / 占比 / 量化判定 / 依据' : '本期 / 同比 / 量化判定 / 依据')) + '</span></div><div class="st-qtbody ' + c.tableCls + '"><div class="th">' + head + '</div>' + rows + '</div></div>' +
      '</div></div>' + gateHtml(f.id) + foot('02 一般量化分析', f.id);
  }

  /* ---------- 03 专家分析 ---------- */
  function expertContent(f) {
    if (f.id === 'pdf') {
      return {
        verdict: '增收不增利，问题不在订单，在<em>硬件毛利</em>与<em>回款</em>。先守报价底线、清收 90 天以上应收，再谈扩张。',
        vr: '支撑事实：收入 8.42 亿（+12.4%）；毛利率 28.6%（-4.2pct）；应收周转 96 天（+25 天）；经营现金流 5,940 万（+3.2%）。',
        swot: [
          ['s', 'S', '优势', ['在手订单 11.6 亿（+18%）；平台软件占 46%', '经营现金流 5,940 万（+3.2%）；平台软件毛利率 41.2%']],
          ['w', 'W', '劣势', ['联网硬件毛利率 29.8%（-4.3pct）；整体毛利率 -4.2pct', '应收周转 96 天（+25 天）；90 天以上账龄 18.4%']],
          ['o', 'O', '机会', ['园区能碳管理 2027 招标 23 亿；头部客户复购率 61%', '在手订单中平台软件占比 46%，结构性改善仍有空间']],
          ['t', 'T', '威胁', ['头部厂商价格战，均价 -9%；让价换量侵蚀毛利', '关键芯片交期 26 周；研发投入 -7.1%、人员 -34 人']]
        ],
        actions: [
          ['01', '暂停低毛利联网硬件项目审批，重算标准报价底线', '依据：<em>P12 §3.2</em> 毛利率 -4.2pct'],
          ['02', '成立回款专项：90 天以上账龄逐户清理，周报闭环', '依据：<em>P21 表5</em> 应收 96 天'],
          ['03', '云运维打包进平台年费，提高订阅收入占比', '依据：<em>P7 §2.1</em> 订单结构'],
          ['04', '研发投入见顶回落：关键产品线保投，非核心项目收缩', '依据：<em>P31 §5.4</em> 研发 -7.1%']
        ],
        evidence: [
          ['P12 §3.2', '毛利率 -4.2pct', '“设备联网硬件毛利率由 <b>34.1% 降至 29.8%</b>，主因存储芯片涨价与项目让价换量。”'],
          ['P21 表5', '应收 +25 天', '“应收账款周转天数 <b>96 天</b>（上年同期 71 天）；<b>90 天以上账龄占比 18.4%</b>。”'],
          ['P7 §2.1', '在手订单 +18%', '“在手订单 <b>11.6 亿元，同比 +18%</b>，其中平台软件占 46%。”'],
          ['P31 §5.4', '研发 -7.1%', '“研发投入 <b>5,240 万元，同比 -7.1%</b>，研发人员减少 34 人。”']
        ],
        boundary: '本份报告缺少分产品毛利明细，无法判断硬件内部哪条产品线拖累最大；需要进一步拆解时，可点「专家高级分析」。'
      };
    }
    if (f.id === 'xlsx') {
      return {
        verdict: '利润缺口不是收入塌了，是<em>毛利未达标</em>和<em>费用超预算</em>。先冻结非预算费用，再按回款重排现金计划。',
        vr: '支撑事实：营收 8.42 亿（预算完成 97.9%）；毛利率 28.6%（低于预算 2.4pct）；期间费用 1.67 亿（超预算 640 万）；自由现金流 3,760 万。',
        swot: [
          ['s', 'S', '财务底盘', ['经营现金流 5,940 万，覆盖资本开支 2.7 倍', '自由现金流 3,760 万；货币资金 2.86 亿']],
          ['w', 'W', '财务弱项', ['期间费用 1.67 亿，超预算 640 万（+4.0%）', '毛利率 28.6%，低于预算 2.4pct；应收 2.21 亿']],
          ['o', 'O', '改善空间', ['销售费用超预算 420 万，是可优先核查的科目', '费用率每压降 1pct，约释放利润 842 万']],
          ['t', 'T', '财务风险', ['毛利率每再降 1pct，约减少利润 842 万', '应收周转 96 天（+25 天），占款上升侵蚀现金']]
        ],
        actions: [
          ['01', '冻结非预算费用：销售费用超支 420 万逐项说明', '依据：<em>表3 费用明细</em> 期间费用 104.0%'],
          ['02', '销售费用按项目核算，未立项不报销', '依据：<em>表3</em> 销售费用 6,320 万'],
          ['03', '应收账龄周报：96 天周转逐户压降', '依据：<em>表6</em> 应收 2.21 亿'],
          ['04', '研发费用按里程碑放款，守住自由现金流', '依据：<em>表4</em> 自由现金流 3,760 万']
        ],
        evidence: [
          ['表2 利润表', '收入 8.42 亿', '“营业收入 <b>8.42 亿元</b>，营业成本 <b>6.01 亿元</b>，毛利率 <b>28.6%</b>。”'],
          ['表3 费用明细', '费用超 640 万', '“期间费用 <b>16,740 万元</b>，预算 16,100 万元，超预算 <b>640 万元</b>；其中销售费用 6,320 万元。”'],
          ['表4 现金流量表', '自由现金流 3,760 万', '“经营活动现金流净额 <b>5,940 万元</b>；购建长期资产支付现金 2,180 万元。”'],
          ['表6 应收账龄', '应收 2.21 亿', '“应收账款期末余额 <b>2.21 亿元</b>，周转天数 <b>96 天</b>；90 天以上占比 18.4%。”']
        ],
        boundary: '本份明细缺分项目费用明细，无法定位到具体项目；需要按项目或科目继续拆时，可点「专家高级分析」。'
      };
    }
    return {
      verdict: '会开出了决议，但<em>闭环偏慢</em>；逾期集中在<em>回款</em>与<em>供应链</em>。先清 4 项逾期，再把每项待办钉死责任人和日期。',
      vr: '支撑事实：待办 18 项，已完成 6 项（33.3%），逾期 4 项（22.2%）；回款类 5 项中 3 项逾期；平均延期 5.2 天。',
      swot: [
        ['s', 'S', '会议产出', ['12 项决议转为 18 项待办，责任部门全部明确', '研发部 3 项待办全部按期；财务部 3 项按期']],
        ['w', 'W', '执行短板', ['待办闭环率 33.3%；4 项逾期（22.2%）', '4 项待办未写截止日，其中 3 项逾期']],
        ['o', 'O', '改进机会', ['14 项已写截止日的待办仅 1 项逾期，说明写清日期有效', '周台账只盯逾期和本周到期，可快速提闭环率']],
        ['t', 'T', '风险传导', ['回款类 5 项中 3 项逾期（60%），影响现金流', '供应链 2 项中 1 项逾期，可能传导到交付']]
      ],
      actions: [
        ['01', '本周销号 4 项逾期：回款 3 项、供应链 1 项', '依据：<em>P2 回款 · P4 供应链</em> 逾期 4 项'],
        ['02', '待办台账红黄绿：周会只看逾期与本周到期', '依据：<em>P5 待办清单</em> 闭环率 33.3%'],
        ['03', '4 项未写截止日的待办全部补日期、补责任人', '依据：<em>P5</em> 未写截止日 4 项中 3 项逾期'],
        ['04', '回款议题单列专项，销售与财务双签', '依据：<em>P2 回款</em> 回款类逾期 60%']
      ],
      evidence: [
        ['P2 回款', '回款类逾期 3 项', '“回款类待办 5 项，其中 <b>3 项已逾期</b>；90 天以上客户需逐户上门。”'],
        ['P3 交付', '交付类逾期 1 项', '“交付部待办 4 项，1 项因现场条件延期，其余按计划推进。”'],
        ['P4 供应链', '供应链逾期 1 项', '“关键芯片交期 26 周，供应链 2 项待办中 1 项逾期。”'],
        ['P5 待办清单', '18 项 · 逾期 4 项', '“会议形成 <b>12 项决议、18 项待办</b>；已完成 6 项，逾期 4 项，平均延期 5.2 天。”']
      ],
      boundary: '本份纪要未附逐项验收标准；需要判断哪项逾期影响最大、下周先问什么时，可点「专家高级分析」。'
    };
  }

  function expertHtml(f) {
    var c = expertContent(f);
    var swot = c.swot.map(function (x) {
      return '<div class="st-sw ' + x[0] + '"><div class="sh"><i>' + x[1] + '</i><b>' + esc(x[2]) + '</b></div><ul>' + x[3].map(function (li) { return '<li>' + esc(li) + '</li>'; }).join('') + '</ul></div>';
    }).join('');
    var acts = c.actions.map(function (a) {
      return '<div class="st-act"><div class="ai">' + a[0] + '</div><div><b>' + esc(a[1]) + '</b><span>' + a[2] + '</span></div></div>';
    }).join('');
    var ev = c.evidence.map(function (e) {
      return '<div class="st-evi"><div class="et"><b>' + esc(e[0]) + '</b><span>' + esc(e[1]) + '</span></div><p>' + e[2] + '</p><div class="src">定位原文 →</div></div>';
    }).join('');
    return '<section class="st-page" id="st-expert">' +
      '<div class="st-grid st-grid3">' + dockHtml(f.id, 'expert') +
      '<div class="st-col">' + scopeBarHtml(f) +
      '<div class="st-lead"><h2>03 专家分析</h2><span>只解读《' + esc(f.short) + '》这一份：人话结论、依据、优先动作。</span></div>' +
      '<div class="st-card st-expert">' +
        '<div class="st-verdict big"><div class="vl">◇ 一句话研判</div><div class="vt">' + c.verdict + '</div><div class="vr">' + esc(c.vr) + '</div></div>' +
        '<div class="st-swot big">' + swot + '</div>' +
      '</div>' +
      '<div class="st-sechead c3"><span class="sn">→</span><b>建议动作</b><span>从本份材料到督办：每条都能回原文</span></div>' +
      '<div class="st-card"><div class="st-actgrid">' + acts + '</div></div>' +
      '<div class="st-to06"><div><b>分析已完成，是否进入拍板？</b><span>以上只是基于本份材料的建议。老板确认后，才把建议转 06「今日拍板」候选；系统不自动派发、不控制设备。</span></div><button type="button" class="st-to06-btn" data-act="studio-to-decision" data-file="' + f.id + '">转为 06 拍板候选 →</button></div>' +
      '</div>' +
      '<aside class="st-col"><div class="st-lead" style="margin-bottom:6px"><h2>证据链</h2><span>每句结论可回查本份原文</span></div>' +
        '<div class="st-card st-evbox"><div style="padding:7px 0 0">' + ev + '</div><div class="st-evextra"><b>证据边界：</b>' + esc(c.boundary) + '</div></div>' +
      '</aside></div>' + gateHtml(f.id) + foot('03 专家分析', f.id);
  }

  function html(tab, fileId) {
    tab = tab || 'overview';
    var f = fileOf(fileId);
    if (tab === 'overview') {
      return '<div class="st-wrap">' +
        '<div class="st-head"><div class="st-head-l"><div class="eyebrow">03 研判室 · 李国强工作室 · 3 份材料分别分析</div><h1>三份材料 · 三份独立研判</h1>' +
        '<p>每份材料单独看：<b>数据可视化</b>、<b>一般量化</b>、<b>专家分析</b>都按这一份自己的数据呈现，不与其他两份合并。</p></div>' +
        '<div class="st-head-r"><span class="st-pill amber">示例数据 · 待替换真实文件</span><span class="st-pill">3 份独立分析</span></div></div>' +
        tabsHtml('overview', 'pdf') + overviewHtml() + '</div>';
    }
    var body = tab === 'viz' ? vizHtml(f) : (tab === 'quant' ? quantHtml(f) : expertHtml(f));
    return '<div class="st-wrap">' +
      '<div class="st-head"><div class="st-head-l"><div class="eyebrow">03 研判室 · 李国强工作室 · 正在看：' + esc(f.name) + '</div><h1>' + esc(f.title) + '</h1>' +
      '<p>' + esc(f.sub) + '　｜　本页只看这一份，不与其他两份合并。</p></div>' +
      '<div class="st-head-r"><span class="st-pill amber">示例数据 · 待替换真实文件</span><span class="st-pill">逐份独立分析</span></div></div>' +
      tabsHtml(tab, f.id) + body + '</div>';
  }

  /* ---------- 单份材料的 scope / 问题 / 06 候选 ---------- */
  function scope(fileId) {
    var f = fileOf(fileId);
    if (f.id === 'pdf') {
      return {
        '来源': '李国强工作室 · 仅《2026Q3经营分析报告.pdf》本机解析汇总（示例数据，原始文件未上传，不与其他两份材料合并）',
        '材料': '2026Q3经营分析报告.pdf · 42 页 · 3.8 MB',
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
    if (f.id === 'xlsx') {
      return {
        '来源': '李国强工作室 · 仅《三季度财务明细.xlsx》本机解析汇总（示例数据，原始文件未上传，不与其他两份材料合并）',
        '材料': '三季度财务明细.xlsx · 6 表 · 214 行',
        '预算与实际_万元': { '营业收入_预算': 86000, '营业收入_实际': 84200, '毛利率_预算_百分比': 31.0, '毛利率_实际_百分比': 28.6, '期间费用_预算': 16100, '期间费用_实际': 16740, '经营利润_预算': 8900, '经营利润_实际': 7180, '经营现金流_预算': 5500, '经营现金流_实际': 5940, '自由现金流_预算': 3200, '自由现金流_实际': 3760 },
        '损益明细_万元': { '营业收入': 84200, '营业成本': 60129, '期间费用': 16740, '销售费用': 6320, '管理费用': 5180, '研发费用': 5240, '财务费用': 700, '其他收益': 520, '经营利润': 7180 },
        '费用超预算_万元': { '销售费用': 420, '管理费用': 80, '研发费用': 140, '合计': 640 },
        '现金流_万元': { '经营现金流': 5940, '资本开支': 2180, '自由现金流': 3760, '自由现金流覆盖资本开支_倍数': 2.7 },
        '营运资金': { '应收账款_亿元': 2.21, '应收账款周转_天': 96, '存货_亿元': 1.18, '应付账款_亿元': 1.46, '货币资金_亿元': 2.86 },
        '证据': { '表2_利润表': '营业收入 8.42 亿元，营业成本 6.01 亿元，毛利率 28.6%', '表3_费用明细': '期间费用 16,740 万元，预算 16,100 万元，超预算 640 万元；销售费用 6,320 万元', '表4_现金流量表': '经营活动现金流净额 5,940 万元；购建长期资产支付现金 2,180 万元', '表6_应收账龄': '应收账款期末余额 2.21 亿元，周转天数 96 天；90 天以上占比 18.4%' },
        '数据缺口': '缺少分项目费用明细；当前为示例数据，待接入真实原件后以真实汇总替换'
      };
    }
    return {
      '来源': '李国强工作室 · 仅《10月经营例会纪要.docx》本机解析汇总（示例数据，原始文件未上传，不与其他两份材料合并）',
      '材料': '10月经营例会纪要.docx · 5 页',
      '待办统计': { '决议_项': 12, '待办_项': 18, '已完成_项': 6, '进行中_项': 8, '逾期_项': 4, '闭环率_百分比': 33.3, '逾期率_百分比': 22.2, '平均延期_天': 5.2 },
      '部门分布': { '销售部_项': 6, '销售部_逾期': 2, '交付部_项': 4, '交付部_逾期': 1, '财务部_项': 3, '财务部_逾期': 0, '研发部_项': 3, '研发部_逾期': 0, '供应链_项': 2, '供应链_逾期': 1 },
      '议题时间占比_百分比': { '经营复盘': 35, '回款': 25, '交付': 20, '研发': 15, '其他': 5 },
      '截止日与逾期': { '写明截止日_项': 14, '未写截止日_项': 4, '未写截止日中逾期_项': 3, '已写截止日中逾期_项': 1, '回款类待办_项': 5, '回款类逾期_项': 3 },
      '证据': { 'P2_回款': '回款类待办 5 项，其中 3 项已逾期；90 天以上客户需逐户上门', 'P3_交付': '交付部待办 4 项，1 项因现场条件延期，其余按计划推进', 'P4_供应链': '关键芯片交期 26 周，供应链 2 项待办中 1 项逾期', 'P5_待办清单': '会议形成 12 项决议、18 项待办；已完成 6 项，逾期 4 项，平均延期 5.2 天' },
      '数据缺口': '未附逐项验收标准；当前为示例数据，待接入真实原件后以真实汇总替换'
    };
  }

  function question(overrideQuestion, fileId) {
    if (overrideQuestion) return overrideQuestion;
    var f = fileOf(fileId);
    return '关于《' + f.name + '》，请回答以下问题：1. 最关键的问题是什么？2. 可能原因和影响是什么？3. 先做什么？';
  }

  function decisionCandidate(fileId) {
    var f = fileOf(fileId);
    var map = {
      pdf: {
        title: '暂停低毛利联网硬件项目审批，成立回款专项（来自 03 研判室 · 经营分析报告）',
        ask: '先守报价底线：暂停低毛利联网硬件项目审批并重算标准报价底线；同时成立回款专项，90 天以上账龄逐户清理、周报闭环。',
        owner: '总经理/财务负责人 + 销售负责人',
        success: '低毛利硬件项目暂缓；90 天以上应收清单逐户有回款计划；周报可追踪。',
        stop: '若发现回款或毛利口径与原始报告不一致，先核账再继续；本页为示例数据，需以真实原件复算后拍板。'
      },
      xlsx: {
        title: '冻结非预算费用，按回款重排现金计划（来自 03 研判室 · 财务明细）',
        ask: '冻结非预算费用，销售费用超支 420 万逐项说明；销售费用按项目核算，未立项不报销；应收账龄周报同步压降回款周期。',
        owner: '财务负责人 + 销售负责人',
        success: '非预算费用暂停支出；销售费用超支逐项有说明；应收账龄周报可追踪。',
        stop: '若费用归属或预算口径与财务明细不一致，先核账再继续；本页为示例数据，需以真实原件复算后拍板。'
      },
      docx: {
        title: '4 项逾期待办本周销号，待办全部补截止日（来自 03 研判室 · 例会纪要）',
        ask: '本周销号 4 项逾期：回款 3 项、供应链 1 项；待办台账红黄绿，周会只看逾期与本周到期；4 项未写截止日的待办全部补日期和责任人。',
        owner: '总经理办 + 销售/交付/供应链负责人',
        success: '4 项逾期逐项给出完成日期；18 项待办全部有责任人和截止日；周会可追踪。',
        stop: '若待办状态或责任人以纪要原文为准不一致，先核对纪要再继续；本页为示例数据，需以真实原件确认后拍板。'
      }
    };
    var m = map[f.id];
    return {
      id: 'YP-CAND-' + Date.now(),
      createdAt: new Date().toISOString(),
      title: m.title, ask: m.ask, owner: m.owner, deadline: '30 天',
      success: m.success, stop: m.stop,
      source: '李国强工作室 · ' + f.name + '（示例数据）',
      demo: true
    };
  }

  function fileInfo(fileId) {
    var f = fileOf(fileId);
    return { id: f.id, name: f.name, ext: f.ext, meta: f.meta, placeholders: f.placeholder.slice() };
  }
  function defaultFile() { return 'pdf'; }

  window.YutaiStudio = {
    html: html, scope: scope, question: question, decisionCandidate: decisionCandidate,
    fileInfo: fileInfo, defaultFile: defaultFile
  };
})();