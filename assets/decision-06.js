/* 06 今日拍板 · 生产交互
 * 数据：data/live-decision.json（yutai-decision-v1）
 * 刷新：仅走本机内网直连 apiBase
 * 边界：只读观察；本机留痕仅写 localStorage；不自动发送、不控制设备。
 */
(function () {
  'use strict';

  var LS_KEY = 'yutai_decision_records_v1';
  var state = {
    data: null,
    choice: 'A',
    recorded: null,
    busy: false,
    overlayOpen: false,
    progressStart: 0,
    progressTimer: null,
    via: null,
    fresh: false
  };

  function $(sel, root) { return (root || document).querySelector(sel); }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(v, fallback) {
    var x = Number(v);
    return isFinite(x) ? x : (fallback == null ? 0 : fallback);
  }
  function fmtInt(v) {
    var x = Math.round(num(v, 0));
    return String(x).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function shortDay(iso) {
    var s = String(iso || '');
    if (s.length >= 10) return s.slice(0, 10);
    return s || '—';
  }
  function timeHM(iso) {
    var s = String(iso || '');
    return s.length >= 16 ? s.slice(11, 16) : '—';
  }
  function timeHMS(iso) {
    var s = String(iso || '');
    return s.length >= 19 ? s.slice(11, 19) : timeHM(iso);
  }
  function weekdayCN(y, m, d) {
    var w = new Date(y, m - 1, d).getDay();
    return ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][w] || '';
  }
  function dayLabel(iso) {
    var day = shortDay(iso);
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
    if (!m) return day;
    return day + ' · ' + weekdayCN(+m[1], +m[2], +m[3]);
  }
  function localDayLabel() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' · ' + weekdayCN(d.getFullYear(), d.getMonth() + 1, d.getDate());
  }
  function dataBase() {
    var cfg = window.YUTAI_RUNTIME || {};
    var b = cfg.dataBase || 'data/';
    return /\/$/.test(b) ? b : b + '/';
  }
  function apiBase() {
    var cfg = window.YUTAI_RUNTIME || {};
    return String(cfg.apiBase || '').replace(/\/$/, '');
  }

  /* ---------- package / records ---------- */
  function normalizePackage(raw) {
    if (!raw) return null;
    if (raw.schema === 'yutai-decision-v1') return raw;
    if (raw.decision && raw.decision.schema === 'yutai-decision-v1') return raw.decision;
    if (raw.package && raw.package.schema === 'yutai-decision-v1') return raw.package;
    if (raw.result && raw.result.decision) return normalizePackage(raw.result.decision);
    return null;
  }
  function readRecords() {
    try {
      var arr = JSON.parse(localStorage.getItem(LS_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function writeRecords(arr) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(arr.slice(0, 40))); return true; }
    catch (e) { return false; }
  }
  function getRecordFor(pkg) {
    if (!pkg || !pkg.decision) return null;
    var recs = readRecords();
    var cap = pkg.captured_at;
    var rule = pkg.decision.source_rule;
    for (var i = 0; i < recs.length; i++) {
      var r = recs[i];
      if (r && r.captured_at === cap && r.rule === rule) return r;
    }
    return null;
  }
  function activeRecord() {
    if (!state.recorded || !state.data || !state.data.decision) return null;
    return state.recorded.choice === state.choice ? state.recorded : null;
  }
  function optionOf(pkg, key) {
    var opts = (pkg && pkg.decision && pkg.decision.options) || [];
    for (var i = 0; i < opts.length; i++) if (opts[i].key === key) return opts[i];
    return null;
  }
  function decLabel(pkg) {
    return (pkg && (pkg.captured_label || (pkg.decision && pkg.decision.snapshot_label))) || '—';
  }

  /* ---------- toast ---------- */
  var toastTimer = null;
  function showToast(msg) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 3600);
  }

  /* ---------- formatting ---------- */
  function emphasizeLede(text) {
    var s = esc(text || '');
    s = s.replace(/(\d+\s*处数字口径)/g, '<b>$1</b>');
    return s;
  }
  function formatMain(text) {
    var s = esc(text || '—');
    s = s.replace(/\s+vs\s+/g, ' <small>vs</small> ');
    s = s.replace(/→/g, '<span class="arr">→</span>');
    s = s.replace(/\s+kW\b/g, '<small> kW</small>');
    s = s.replace(/\s+PUE\b/g, ' <small>PUE</small>');
    return s;
  }
  function titleHtml(title) {
    var t = String(title || '');
    var m = /^批准一次\s*(.+)$/.exec(t);
    if (m) return '批准一次 <span>' + esc(m[1]) + '</span>';
    return esc(t);
  }
  function boldFirstSentence(text) {
    var s = String(text || '');
    var i = s.indexOf('。');
    if (i > 0 && i < 60) return '<b>' + esc(s.slice(0, i + 1)) + '</b>' + esc(s.slice(i + 1));
    return esc(s);
  }

  /* ---------- evidence ---------- */
  function sparkSvg(points) {
    if (!Array.isArray(points) || points.length < 2) return '';
    var vals = points.map(function (p) { return num(p.pue, 0); }).filter(function (v) { return v > 0; });
    if (vals.length < 2) return '';
    var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
    var span = max - min; if (span <= 0) span = 0.05;
    var w = 54, h = 18, pad = 2.5;
    var pts = vals.map(function (v, i) {
      var x = pad + (w - pad * 2) * i / (vals.length - 1);
      var y = pad + (h - pad * 2) * (1 - (v - min) / span);
      return x.toFixed(1) + ',' + y.toFixed(1);
    });
    var last = pts[pts.length - 1].split(',');
    var title = points.map(function (p) { return (p.label || '—') + ' ' + p.pue; }).join(' → ');
    return '<span class="spark" title="' + esc(title) + '">' +
      '<svg viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true"><polyline points="' + pts.join(' ') + '" fill="none" stroke="rgba(120,215,246,.85)" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"/><circle cx="' + last[0] + '" cy="' + last[1] + '" r="2" fill="#ffbe6f"/></svg>' +
      '<em>近 ' + vals.length + ' 次</em></span>';
  }
  function evHtml(ev) {
    var blue = ev.key === 'pue_flow';
    var archive = ev.live === false;
    var viz = '';
    if (ev.kind === 'bars' && Array.isArray(ev.bars) && ev.bars.length) {
      if (ev.key === 'pue_flow' && ev.bars.length >= 2) {
        var a = Math.max(0.01, num(ev.bars[0].value, 0));
        var b = Math.max(0.01, num(ev.bars[1].value, 0));
        viz = '<div class="stack"><div class="it" style="flex:' + a + '"></div><div class="loss" style="flex:' + b + '"></div></div>' +
          '<div class="stack-legend"><span>' + esc(ev.bars[0].display || '') + '</span><span>' + esc(ev.bars[1].display || '') + '</span></div>';
      } else {
        var max = 0;
        ev.bars.forEach(function (x) { max = Math.max(max, num(x.value, 0)); });
        if (max <= 0) max = 1;
        viz = ev.bars.map(function (x, i) {
          var v = Math.max(0, num(x.value, 0));
          var w = Math.max(3, Math.min(100, v / max * 100));
          var hot = v >= max ? ' hot' : '';
          var warm = i === 1 ? ' warm' : '';
          return '<div class="bar-row"><span>' + esc(x.label || '') + '</span>' +
            '<div class="bar-track"><div class="bar-fill' + warm + '" style="width:' + w.toFixed(1) + '%"></div></div>' +
            '<b class="' + hot.trim() + '">' + esc(x.display || '') + '</b></div>';
        }).join('');
      }
    } else if (ev.kind === 'unitline') {
      var l1 = archive ? 'W · 原始' : '原始值';
      var l2 = archive ? 'kW · 修正' : '换算值';
      viz = '<div class="unitline"><span>' + esc(l1) + '</span><i></i><span class="warm">' + esc(l2) + '</span></div>';
    } else {
      viz = '<div class="unitline"><span>' + esc(archive ? '存档值' : '快照值') + '</span><i></i><span class="warm">' + esc(archive ? '非实时' : '只读') + '</span></div>';
    }
    var flagCls = (ev.tone === 'neutral' || blue) ? ' blue' : '';
    var mainHtml = '<div class="ev-main">' + formatMain(ev.value_main) + '</div>';
    if (blue) {
      var spark = sparkSvg(ev.trend);
      if (spark) mainHtml = '<div class="ev-main-row">' + mainHtml + spark + '</div>';
    }
    var verdict = ev.verdict ? '<div class="ev-verdict">' + esc(ev.verdict) + '</div>' : '';
    return '<div class="ev">' +
      '<div class="ev-head"><span>' + esc(ev.label || '') + '</span><span class="flag' + flagCls + '">' + esc(ev.badge || '') + '</span></div>' +
      mainHtml +
      '<div class="ev-viz">' + viz + '</div>' +
      '<div class="ev-sub" title="' + esc(ev.sub || '') + '">' + esc(ev.sub || '') + '</div>' +
      verdict +
      '</div>';
  }

  /* ---------- impact ---------- */
  function impactFor(pkg, choice) {
    var d = pkg.decision || {};
    var days = num(d.deadline_days, 3);
    var hold = num(d.hold_days, 7);
    if (choice === 'B') {
      return [
        ['立即', '生成 8F 交办单', '仅本机留痕，不自动发送'],
        [days + ' 个工作日内', '信息部只回 8F', '能流边界与 PUE 公式'],
        ['之后', '1F 与办公继续挂起', '范围外口径不进入经营判断']
      ];
    }
    if (choice === 'C') {
      return [
        ['立即', '仅本机留痕“暂缓”', '不生成交办单、不通知部门'],
        [hold + ' 天内', '相关数字标“待核”', '不进入经营结论'],
        ['之后', '需您再次查看', '不自动提醒、不自动重提']
      ];
    }
    return [
      ['立即', '生成交办单', '仅本机留痕，不自动发送'],
      [days + ' 个工作日内', '信息部书面回传', pkg.decision.source_rule + ' 口径重新评估'],
      ['之后', '更新 01 / 00', '核实后再纳入经营判断']
    ];
  }

  /* ---------- page: full ---------- */
  function ledgerHtml(led, isEmpty) {
    var pending = num(led.pending), human = num(led.human), insuf = num(led.insufficient);
    var pendingDot = isEmpty ? ' style="background:#718594;box-shadow:none"' : '';
    return '<div class="ledger" aria-label="今日决策账本">' +
      '<div class="ledger-item hot"' + (isEmpty ? ' style="opacity:.7"' : '') + '><span><i' + pendingDot + '></i>待您回话</span><b>' + pending + '</b></div>' +
      '<div class="ledger-item warn"><span><i></i>已转人工</span><b>' + human + '</b></div>' +
      '<div class="ledger-item cool"><span><i></i>数据不足</span><b>' + insuf + '</b></div>' +
      '</div>';
  }
  function restInfo(pkg) {
    var d = pkg.decision || {};
    var led = pkg.ledger || {};
    var routing = pkg.routing || {};
    var rules = pkg.rules || [];
    var human = routing.human || [];
    var insuf = routing.insufficient || [];
    var total = human.length + insuf.length + num(led.normal);
    if (!total && rules.length) total = rules.length;
    return { total: total, human: human, insuf: insuf, normal: num(led.normal) };
  }
  function restHtml(pkg) {
    var r = restInfo(pkg);
    var items = '';
    if (r.human.length) {
      items += '<div class="rest-item"><i></i><b>已转人工 ' + r.human.length + '</b><span>' + esc(r.human.map(function (x) { return x.label || x.id; }).join(' · ')) + '</span></div>';
    }
    if (r.insuf.length) {
      items += '<div class="rest-item blue"><i></i><b>数据不足 ' + r.insuf.length + '</b><span>' + esc(r.insuf.map(function (x) { return x.label || x.id; }).join(' · ')) + '</span></div>';
    }
    if (!items) {
      items = '<div class="rest-item" style="border-left:none;padding-left:2px"><i style="background:#718594"></i><b>没有其他分流事项</b><span>当前规则未把其他事项推到拍板池</span></div>';
    }
    return '<section class="rest">' +
      '<div class="rest-title"><svg class="ico"><use href="#i-inbox"/></svg>' +
      (r.total > 0 ? '其余 ' + r.total + ' 条，不占您时间' : '今天其余事项') + '<small>按责任分流</small></div>' +
      '<div class="rest-items">' + items + '</div>' +
      '<div class="rest-links"><a href="observe.html">在 02 看全部规则 <svg><use href="#i-chev"/></svg></a><a href="brief.html">回 01 晨报 <svg><use href="#i-chev"/></svg></a></div>' +
      '</section>';
  }
  function footHtml(pkg) {
    var label = decLabel(pkg);
    return '<footer class="pagefoot">' +
      '<span>只读观察 · <b>不控制设备 · 不替代正式告警</b> · 本页不做自动执行</span>' +
      '<span>06 今日拍板 · 快照 ' + esc(label) + ' · 更新 ' + esc(timeHMS(pkg.generated_at)) + '</span>' +
      '</footer>';
  }
  function aiNodeInfo(ai) {
    ai = ai || {};
    var mode = ai.mode || '';
    var q = ai.qwen || {}, g = ai.glm || {};
    var rejected = (q.reject_fields || []).length;
    var issues = (q.issues || []).filter(Boolean).join('；');
    var rawParts = [];
    if (g.model) rawParts.push('起草：' + esc(g.model));
    else if (g.err) rawParts.push('起草模型异常：' + esc(g.err));
    if (q.ran) rawParts.push('复核：' + esc(q.model || 'Qwen3-Coder') + (rejected ? '（退回 ' + rejected + ' 项）' : '（通过）'));
    else if (q.err) rawParts.push('复核模型异常：' + esc(q.err));
    if (issues) rawParts.push('复核意见：' + esc(issues));
    rawParts.push('只写清楚，不改规则；退回字段用规则模板原文。');
    var raw = rawParts.join('<br>');
    if (mode === 'glm_qwen') {
      return { state: 'green', label: '复核通过', boss: '预审完成：起草中的数字全部通过复核，未改规则。', raw: raw, title: issues };
    }
    if (mode === 'glm_qwen_partial') {
      return { state: 'amber', label: '部分用原文', boss: '预审完成：' + rejected + ' 处表述未通过数字复核，已改用规则模板原文，不影响判断。', raw: raw, title: issues };
    }
    if (mode === 'glm_only') {
      return { state: 'green', label: '本地回查通过', boss: '预审完成：数字已按本地白名单回查，未改规则。', raw: raw, title: issues || g.err || '' };
    }
    if (mode === 'rules_only') {
      return { state: 'blue', label: '无需拍板', boss: '本次规则引擎未产出需要拍板的事项。', raw: '', title: '' };
    }
    var hasAI = !!(g.model || q.ran);
    return {
      state: hasAI ? 'amber' : 'blue',
      label: '模板兜底',
      title: issues || g.err || q.err || '',
      boss: hasAI
        ? (rejected ? '预审完成：' + rejected + ' 处表述未通过数字复核，已改用规则模板原文，不影响判断。' : '预审完成；未产出可用模型文案，已用规则模板原文，不影响判断。')
        : '内网模型未完成；已用规则模板原文与本地数字回查兜底。',
      raw: raw
    };
  }
  function railHtml(pkg) {
    var d = pkg.decision || {};
    var label = decLabel(pkg);
    var evs = d.evidence || [];
    var boundary = null, archive = pkg.office_archive || null;
    evs.forEach(function (e) { if (e.key === 'boundary') boundary = e; });
    var chips = '';
    if (boundary && boundary.bars && boundary.bars.length >= 2) {
      chips += '<span class="p-chip">8F ' + esc(boundary.bars[0].display || '') + '</span>';
      chips += '<span class="p-chip">1F ' + esc(boundary.bars[1].display || '') + '</span>';
    }
    if (archive) {
      chips += '<span class="p-chip warm">办公 ' + esc(fmtInt(archive.raw_sum_value)) + ' · 存档</span>';
    }
    var ai = aiNodeInfo(pkg.ai);
    var rec = activeRecord();
    var choice = state.choice;
    var opt = optionOf(pkg, choice) || {};
    var days = num(d.deadline_days, 3);
    var hold = num(d.hold_days, 7);
    var isC = choice === 'C';
    var flow = isC
      ? '<div class="fstep"><div class="fdot">01</div><b>您确认</b><small>选 C 并预览</small></div>' +
        '<div class="fstep"><div class="fdot">02</div><b>仅本机留痕</b><small>不生成交办单</small></div>' +
        '<div class="fstep"><div class="fdot">03</div><b>暂缓 ' + hold + ' 天</b><small>不自动提醒、不自动重提</small></div>'
      : '<div class="fstep"><div class="fdot">01</div><b>您确认</b><small>选 A/B 并预览</small></div>' +
        '<div class="fstep"><div class="fdot">02</div><b>生成交办单</b><small>本地留痕 · 待发出</small></div>' +
        '<div class="fstep"><div class="fdot">03</div><b>信息部回传</b><small>' + days + ' 个工作日内</small></div>';
    var stubLabel = isC ? '暂缓期' : '回执时限';
    var stubValue = isC ? (hold + ' 天') : (days + ' 个工作日');
    var stubHead = rec ? (isC ? '本机留痕已记录 · 暂缓' : '本机留痕已记录') : '本机留痕将记录';
    var stubId = rec ? ('RECEIPT · ' + esc(rec.id)) : 'RECEIPT · 待生成';
    var badge2 = rec ? (isC ? '已留痕 · 暂缓' : '已留痕 · 待人工发出') : '先预览，再确认';
    var snapshotNote = pkg.office_archive ? ('快照 ' + label + ' · 含 ' + esc(pkg.office_archive.source_date) + ' 存档') : ('快照 ' + label);
    var owner = d.owner || '宇泰信息部';
    var sender = d.sender || '您或秘书';
    var railNote;
    if (isC) {
      railNote = rec
        ? '<b>已留痕暂缓 ' + hold + ' 天。</b>到期日=确认日起第 ' + hold + ' 天；不通知部门、不自动提醒；到期请回本页再看一次。'
        : '<b>暂缓不发单。</b>仅本机留痕，不通知部门；到期日=确认日起第 ' + hold + ' 天，到期需您回本页查看（不自动提醒）。';
    } else if (rec) {
      railNote = '<b>交办单已生成，待人工发出。</b>请由' + esc(sender) + '发给' + esc(owner) + '；自确认日起 ' + days + ' 个工作日内回传，进度看本卡回执。';
    } else {
      railNote = '<b>确认后谁去干：</b>发给' + esc(owner) + '（' + esc(sender) + '发出）；自确认日起 ' + days + ' 个工作日内回传；进度在本卡更新。不自动发送。';
    }

    return '<div class="rail-card">' +
      '<div class="rail-head"><div><div class="rail-eyebrow">来源可查</div><div class="rail-title">这件事从哪里来</div></div>' +
      '<span class="rail-badge">' + snapshotNote + '</span></div>' +
      '<div class="prov">' +
        '<div class="pnode done"><div class="pdot"><svg><use href="#i-check"/></svg></div><div>' +
          '<div class="p-top"><div class="p-label"><small>01</small>PEMS 实时只读 · ' + esc(label) + '</div><span class="p-state blue">已读取</span></div>' +
          '<div class="p-detail">原始字段，未做换算' + (archive ? '；<b>办公分表为 ' + esc(archive.source_date) + ' 存档</b>' : '') + '</div>' +
          '<div class="p-chips">' + chips + '</div>' +
        '</div></div>' +
        '<div class="pnode done"><div class="pdot"><svg><use href="#i-check"/></svg></div><div>' +
          '<div class="p-top"><div class="p-label"><small>02</small>规则引擎 · ' + esc(d.source_rule || '—') + '</div><span class="p-state amber">需要核查</span></div>' +
          '<div class="p-detail">单位、层级与公式口径未确认，<b>不能直接下经营结论</b>。</div>' +
        '</div></div>' +
        '<div class="pnode done"><div class="pdot"><svg><use href="#i-ai"/></svg></div><div>' +
          '<div class="p-top"><div class="p-label"><small>03</small>内网 AI 预审</div><span class="p-state ' + ai.state + '"' + (ai.title ? ' title="' + esc(ai.title) + '"' : '') + '>' + esc(ai.label) + '</span></div>' +
          '<div class="p-detail">' + esc(ai.boss) + '</div>' +
          (ai.raw ? '<details class="ai-raw"><summary>查看模型与复核明细</summary><div>' + ai.raw + '</div></details>' : '') +
        '</div></div>' +
        '<div class="pnode active"><div class="pdot"><svg><use href="#i-shield"/></svg></div><div>' +
          '<div class="p-top"><div class="p-label"><small>04</small>等您回话 · 唯一拍板</div><span class="p-state amber">现在</span></div>' +
          '<div class="p-detail">决策口径与选项由您定；AI 不替您选择。</div>' +
        '</div></div>' +
      '</div>' +
      '<div class="prov-foot"><i></i><span>链路：PEMS 只读 → 规则引擎 → 内网 AI 预审 → 李国强</span></div>' +
      '</div>' +

      '<div class="rail-card receipt-card">' +
      '<div class="rail-head"><div><div class="rail-eyebrow">回执去向</div><div class="rail-title">回执怎么走</div></div>' +
      '<span class="rail-badge">' + badge2 + '</span></div>' +
      '<div class="flow">' + flow + '</div>' +
      '<div class="receipt-stub' + (rec ? ' is-done' : '') + '">' +
        '<div class="rs-head"><span>' + stubHead + '</span><span class="rs-id">' + stubId + '</span></div>' +
        '<div class="rs-grid">' +
          '<div><span>决定</span><b id="stubChoice">' + esc(choice + ' · ' + (opt.title || '未选择')) + '</b></div>' +
          '<div><span>快照</span><b>' + esc(label + ' · ' + (d.source_rule || '—')) + '</b></div>' +
          '<div><span>' + stubLabel + '</span><b>' + stubValue + '</b></div>' +
        '</div>' +
      '</div>' +
      '<div class="rail-note"><svg><use href="#i-lock"/></svg><span>' + railNote + '</span></div>' +
      '</div>';
  }
  function noteHtml(choice) {
    if (choice === 'C') {
      return '<b>下一步先预览暂缓记录，不会生成交办单。</b>确认后仅本机留痕“暂缓”；不通知任何部门，不自动提醒。';
    }
    return '<b>下一步先预览交办单，不会直接发出。</b>确认后仅生成可复制的交办单并本机留痕；不自动发送、不控制设备。';
  }
  function renderFullHtml(pkg) {
    var d = pkg.decision || {};
    var led = pkg.ledger || {};
    var info = restInfo(pkg);
    var choice = state.choice;
    var rec = activeRecord();
    var evs = (d.evidence || []).map(evHtml).join('');
    var opts = (d.options || []).map(function (o) {
      var sel = o.key === choice;
      return '<button class="opt' + (sel ? ' selected' : '') + '" type="button" data-choice="' + esc(o.key) + '" aria-pressed="' + (sel ? 'true' : 'false') + '">' +
        '<span class="key">' + esc(o.key) + '</span>' +
        '<span class="opt-body"><b>' + esc(o.title || '') + '</b><small>' + esc(o.desc || '') + '</small></span>' +
        '<span class="opt-tag">' + esc(o.tag || '') + '</span></button>';
    }).join('');
    var imp = impactFor(pkg, choice);
    var tagText = rec
      ? (choice === 'C' ? '已留痕 · 暂缓' : '已留痕 · 待人工发出')
      : (d.id ? String(d.id).replace('DECISION-', 'DECISION ') : 'DECISION 01');
    var previewLabel = rec
      ? (choice === 'C' ? '查看暂缓记录 · 已留痕' : '查看交办单 · 已留痕')
      : (choice === 'C' ? '预览暂缓记录' : '预览核查交办单');
    var heroSub = info.total > 0
      ? '其余 ' + info.total + ' 条已分流，<b>不占您的时间</b>；进入这里的事，只给您：事由、证据、选项与回执。'
      : '其余事项已按责任分流，<b>不进入拍板池</b>；进入这里的事，只给您：事由、证据、选项与回执。';
    var whyMe = d.why_me || '这是跨部门数据口径授权：信息部无法单方定口径，只有您能定责任人、范围与时限。';
    var ifNot = d.if_not_decide || '不停电、不影响设备运行；但 4 项继续挂“待核”，8F 能耗/PUE 暂不能进入经营结论。';
    var recReason = d.recommend_reason || '推荐 A：一次锁死 4 项口径，避免二次拍板。';

    return '<section class="hero"><div>' +
      '<div class="eyebrow">拍板台 / 今日唯一一件事</div>' +
      '<h1>今天，只需要您<em>回一次话</em>。</h1>' +
      '<p class="hero-sub">' + heroSub + '</p>' +
      '<div class="hero-why">' +
        '<div class="hw"><span>为什么是您</span><p>' + esc(whyMe) + '</p></div>' +
        '<div class="hw"><span>不拍会怎样</span><p>' + esc(ifNot) + '</p></div>' +
      '</div>' +
      '</div>' + ledgerHtml(led) + '</section>' +

      '<section class="grid">' +
      '<article class="decision' + (rec ? ' is-recorded' : '') + '" id="decisionCard">' +
        '<div class="d-top"><div class="d-ribbon">今日唯一拍板 <span class="tag" id="decisionTag">' + esc(tagText) + '</span></div>' +
        '<div class="d-meta"><span>来源 ' + esc(d.source_rule || '—') + '</span><span class="dot"></span><span>' + esc(d.snapshot_note || ('快照 ' + decLabel(pkg))) + '</span><span class="dot"></span><span>预计 ' + num(d.deadline_days, 3) + ' 个工作日闭环</span></div></div>' +
        '<h2 class="d-title">' + titleHtml(d.title) + '</h2>' +
        '<p class="d-lead">' + emphasizeLede(d.lede) + '</p>' +
        '<div class="evidence">' + evs + '</div>' +
        '<div class="options" id="options">' + opts + '</div>' +
        '<div class="rec-note"><svg><use href="#i-arrow"/></svg><span><b>本页建议</b>' + esc(recReason.replace(/^推荐\s*/, '')) + '</span></div>' +
        '<div class="impact"><div class="impact-label"><span>选 ' + esc(choice) + ' 之后</span><small>流程示意</small></div>' +
        '<div class="impact-steps">' +
          '<div class="istep"><span>' + esc(imp[0][0]) + '</span><b>' + esc(imp[0][1]) + '</b><i>' + esc(imp[0][2]) + '</i></div>' +
          '<div class="istep"><span>' + esc(imp[1][0]) + '</span><b>' + esc(imp[1][1]) + '</b><i>' + esc(imp[1][2]) + '</i></div>' +
          '<div class="istep"><span>' + esc(imp[2][0]) + '</span><b>' + esc(imp[2][1]) + '</b><i>' + esc(imp[2][2]) + '</i></div>' +
        '</div></div>' +
        '<div class="d-foot">' +
          '<div class="d-note" id="dNote"><svg><use href="#i-lock"/></svg><span>' + noteHtml(choice) + '</span></div>' +
          '<div class="d-actions"><button class="btn-quiet" type="button" id="laterBtn">暂不决定</button>' +
          '<button class="btn-primary" type="button" id="previewBtn"><span>' + esc(previewLabel) + '</span><svg><use href="#i-arrow"/></svg></button></div>' +
        '</div>' +
      '</article>' +
      '<aside class="rail">' + railHtml(pkg) + '</aside>' +
      '</section>' +
      restHtml(pkg) + footHtml(pkg);
  }

  /* ---------- page: empty ---------- */
  function renderEmptyHtml(pkg) {
    var led = pkg.ledger || {};
    var info = restInfo(pkg);
    var label = decLabel(pkg);
    var recs = readRecords();
    var last = recs[0];
    var parts = [];
    if (info.human.length) parts.push('<b style="color:#d0b68f;font-weight:500">' + info.human.length + ' 条转专业同事</b>');
    if (info.insuf.length) parts.push('<b style="color:#a9d5e4;font-weight:500">' + info.insuf.length + ' 条数据不足</b>');
    if (info.normal > 0) parts.push('<b style="color:#a9e7c5;font-weight:500">' + info.normal + ' 条未发现异常</b>');
    var subText = info.total > 0
      ? '其余 ' + info.total + ' 条已分流：' + (parts.length ? parts.join('，') : '暂无其他分流') + '。它们不会进入拍板池，也不会用提醒打扰您。'
      : '今天没有待拍板事项，也没有其他分流事项。';
    var stats = '';
    if (info.human.length) {
      stats += '<div class="empty-stat"><span><i></i>已转人工 ' + info.human.length + '</span><b>' + esc(info.human.map(function (x) { return x.label || x.id; }).join(' · ')) + '</b></div>';
    }
    if (info.insuf.length) {
      stats += '<div class="empty-stat blue"><span><i></i>数据不足 ' + info.insuf.length + '</span><b>' + esc(info.insuf.map(function (x) { return x.label || x.id; }).join(' · ')) + '</b></div>';
    }
    if (info.normal > 0) {
      stats += '<div class="empty-stat"><span><i style="background:#72d39a"></i>未发现异常 ' + info.normal + '</span><b>相关规则当前正常</b></div>';
    }
    if (!stats) stats = '<div class="empty-stat"><span><i></i>分流</span><b>当前没有其他事项</b></div>';

    var lastHtml;
    if (last) {
      lastHtml = '<div class="last-empty" style="align-items:flex-start;text-align:left;justify-content:center;padding:6px 0">' +
        '<svg><use href="#i-file"/></svg>' +
        '<b style="font-size:12.5px;line-height:1.55;color:#d2dde6">' + esc(last.title || '核查交办单') + '</b>' +
        '<span style="max-width:100%;margin-top:7px;line-height:1.7">' + esc(last.choice + ' · ' + (last.choice_title || '')) + '<br>' +
        '快照 ' + esc(last.captured_label || '—') + ' · ' + esc(timeHM(last.ts)) + ' 本机留痕<br>' +
        (last.kind === 'hold' ? '仅暂缓记录，未通知任何部门' : '待人工发出，未自动发送') + '</span></div>';
    } else {
      lastHtml = '<div class="last-empty"><svg><use href="#i-file"/></svg><b>还没有已确认的交办单</b>' +
        '<span>当您确认一件需要回话的事，回执和核查进度会留在这里。</span></div>';
    }

    return '<section class="empty-hero"><div>' +
      '<div class="eyebrow">Decision Desk / 今日拍板</div>' +
      '<h1>今天，<em>没有需要您拍板的事</em>。</h1>' +
      '<p class="hero-sub">这不是空白，是系统给您的明确答复：其余事项已按责任分流，<b>不需要您逐条过目</b>。下一件需要您回话的事，才会出现在这里。</p>' +
      '</div>' + ledgerHtml(led, true) + '</section>' +
      '<section class="grid">' +
      '<div class="empty-stage">' +
        '<div class="empty-orbit"><svg viewBox="0 0 174 174" fill="none">' +
          '<circle cx="87" cy="87" r="80" stroke="rgba(255,255,255,.065)" stroke-width="1"/>' +
          '<circle cx="87" cy="87" r="66" stroke="rgba(255,255,255,.055)" stroke-width="1" stroke-dasharray="2 7"/>' +
          '<circle cx="87" cy="87" r="46" stroke="rgba(255,190,111,.18)" stroke-width="1"/>' +
          '<path d="M87 7a80 80 0 0 1 69.3 40" stroke="rgba(120,215,246,.55)" stroke-width="1.6" stroke-linecap="round"/>' +
          '<path d="M167 87a80 80 0 0 1-17.3 49.6" stroke="rgba(255,190,111,.45)" stroke-width="1.6" stroke-linecap="round"/>' +
          '<circle cx="87" cy="7" r="2.6" fill="#78d7f6"/><circle cx="167" cy="87" r="2.2" fill="rgba(255,190,111,.8)"/>' +
        '</svg><div class="core"><b>0</b><span>待您拍板</span></div></div>' +
        '<h2 class="empty-title">今天没有需要您回话的事。</h2>' +
        '<p class="empty-sub">' + subText + '</p>' +
        '<div class="empty-divider"></div>' +
        '<div class="empty-stats">' + stats + '</div>' +
        '<div class="empty-foot"><span><b>只读观察</b> · 不自动控制设备 · 不替代正式告警</span><span>下一件需要您拍板的事，会出现在这里</span></div>' +
      '</div>' +
      '<aside class="empty-rail">' +
        '<div class="rail-card last-card"><div class="rail-head"><div><div class="rail-eyebrow">Ledger</div><div class="rail-title">最近回执</div></div><span class="rail-badge">本机留痕</span></div>' +
        lastHtml + '<div class="last-record"><span>本页仅记录决定，不自动派发</span><b>回执记录 · ' + recs.length + '</b></div></div>' +
        '<div class="rail-card" style="padding-bottom:12px"><div class="rail-head" style="margin-bottom:8px"><div><div class="rail-eyebrow">Ask</div><div class="rail-title">想看系统怎么判断？</div></div></div>' +
        '<div class="rail-note" style="border-top:none;padding-top:0"><svg><use href="#i-lock"/></svg><span>02 技术观察：看四态规则、口径边界和内网巡检。<b><a href="observe.html" style="color:#96bccf">去 02 看规则 →</a></b></span></div></div>' +
      '</aside></section>' +
      '<footer class="pagefoot"><span>只读观察 · <b>不控制设备 · 不替代正式告警</b> · 本页不做自动执行</span>' +
      '<span>06 今日拍板 · 空态 · 快照 ' + esc(label) + ' · 更新 ' + esc(timeHMS(pkg.generated_at)) + '</span></footer>';
  }

  /* ---------- render orchestration ---------- */
  function updateTop(pkg) {
    var label = decLabel(pkg);
    var pill = $('#dSnapPill');
    if (pill) pill.innerHTML = '<i></i>快照 ' + esc(label) + ' · 只读';
    var clk = $('#clock');
    if (clk) clk.textContent = pkg && (pkg.generated_at || pkg.captured_at) ? dayLabel(pkg.generated_at || pkg.captured_at) : localDayLabel();
  }
  function renderLoading() {
    var full = $('#fullView');
    var empty = $('#emptyView');
    document.body.classList.remove('view-empty');
    if (empty) empty.innerHTML = '';
    if (full) {
      full.innerHTML = '<div class="d-skeleton">' +
        '<div class="eyebrow">Decision Desk / 今日拍板</div>' +
        '<h1>正在读取今天的<em>拍板</em>…</h1>' +
        '<p>正在读取实时快照、重算规则，并查看内网 AI 预审结果。</p>' +
        '<div class="sk-grid"><div class="sk-card"></div><div class="sk-card"></div></div></div>';
    }
    var pill = $('#dSnapPill');
    if (pill) pill.innerHTML = '<i></i>快照读取中 · 只读';
    var clk = $('#clock');
    if (clk) clk.textContent = localDayLabel();
  }
  function renderLoadError(err) {
    document.body.classList.remove('view-empty');
    var full = $('#fullView');
    if (full) {
      full.innerHTML = '<div class="d-skeleton">' +
        '<div class="eyebrow">Decision Desk / 今日拍板</div>' +
        '<h1>今天的事，暂时没<em>读到</em>。</h1>' +
        '<p class="sk-err">' + esc((err && err.message) || '未知错误') + '。未展示任何假数据；请检查网络后重试，或点击右上角“实时刷新判断”。</p>' +
        '<button class="sk-btn" type="button" id="retryLoadBtn">重新读取</button> ' +
        '<button class="sk-btn" type="button" id="retryRefreshBtn">实时刷新判断</button></div>';
    }
    var pill = $('#dSnapPill');
    if (pill) pill.innerHTML = '<i></i>快照未读取 · 只读';
  }
  function renderCurrent() {
    if (!state.data) return;
    var pkg = state.data;
    var full = $('#fullView');
    var empty = $('#emptyView');
    var led = pkg.ledger || {};
    var isEmpty = !pkg.decision || num(led.pending) === 0;
    if (isEmpty) {
      document.body.classList.add('view-empty');
      if (empty) empty.innerHTML = renderEmptyHtml(pkg);
    } else {
      document.body.classList.remove('view-empty');
      if (full) full.innerHTML = renderFullHtml(pkg);
    }
    updateTop(pkg);
  }
  function applyData(pkg, meta) {
    state.data = pkg;
    state.via = meta && meta.via || null;
    state.fresh = !!(meta && meta.fresh);
    state.recorded = pkg && pkg.decision ? getRecordFor(pkg) : null;
    var keys = ((pkg.decision && pkg.decision.options) || []).map(function (o) { return o.key; });
    state.choice = state.recorded && keys.indexOf(state.recorded.choice) >= 0 ? state.recorded.choice : (keys.indexOf('A') >= 0 ? 'A' : (keys[0] || 'A'));
    renderCurrent();
  }
  function selectOption(key) {
    if (!state.data || !state.data.decision) return;
    if (!optionOf(state.data, key)) return;
    state.choice = key;
    renderCurrent();
  }

  /* ---------- sheet / records ---------- */
  function sheetModel() {
    var pkg = state.data;
    var d = pkg.decision || {};
    var choice = state.choice;
    var opt = optionOf(pkg, choice) || { title: '', desc: '' };
    var rec = activeRecord();
    var isC = choice === 'C';
    var label = decLabel(pkg);
    var days = num(d.deadline_days, 3);
    var hold = num(d.hold_days, 7);
    var allItems = (d.workorder && d.workorder.items) || [];
    var items = [];
    if (isC) {
      items = [{
        no: '—',
        title: '暂缓 ' + d.source_rule + ' 数据口径核查',
        ask: '不生成交办单、不通知宇泰信息部；暂缓期内相关数字只标“待核”，不进入经营结论。',
        ref: '快照 ' + label + ' · ' + d.source_rule,
        refnote: '仅本机留痕；不自动提醒、不自动重提'
      }];
    } else if (choice === 'B') {
      items = allItems.filter(function (it) { return it.key === 'ask2' || it.key === 'ask4'; }).map(function (it, i) {
        return { no: pad2(i + 1), title: it.title, ask: it.ask, ref: it.ref, refnote: it.refnote };
      });
    } else {
      items = allItems.map(function (it, i) {
        return { no: pad2(i + 1), title: it.title, ask: it.ask, ref: it.ref, refnote: it.refnote };
      });
    }
    var title = isC ? '暂缓核查记录' : (choice === 'B' ? '8F 能流与 PUE 核查交办单' : ((d.workorder && d.workorder.title) || '数据口径核查交办单'));
    var eyebrow = isC ? 'Hold Record / 暂缓记录' : (choice === 'B' ? 'Receipt Preview / 交办单草稿（缩小范围）' : 'Receipt Preview / 交办单草稿');
    var sub = rec ? ('已留痕 · 编号 ' + rec.id) : (isC ? '确认后仅本机留痕' : '确认后生成本机编号');
    var statusCls = rec ? 'sheet-status done' : 'sheet-status';
    var statusText = rec ? (isC ? '已留痕 · 暂缓' : '已留痕 · 待人工发出') : '草稿 · 尚未发出';
    var metaHtml = isC
      ? '<div class="sm"><span>呈报</span><b>李国强 · 董事长</b></div><div class="sm"><span>方式</span><b>本机暂缓（不派单）</b></div>' +
        '<div class="sm"><span>暂缓期</span><b>' + hold + ' 天</b></div><div class="sm"><span>选择</span><b>' + esc(choice + ' · ' + opt.title) + '</b></div>'
      : '<div class="sm"><span>呈报</span><b>李国强 · 董事长</b></div><div class="sm"><span>承办</span><b>宇泰信息部</b></div>' +
        '<div class="sm"><span>时限</span><b>' + days + ' 个工作日</b></div><div class="sm"><span>选择</span><b>' + esc(choice + ' · ' + opt.title) + '</b></div>';
    var listHtml = items.map(function (it) {
      return '<div class="sitem"><div class="sidx">' + esc(it.no) + '</div>' +
        '<div><h4>' + esc(it.title || '') + '</h4><p>' + esc(it.ask || '') + '</p></div>' +
        '<div class="sevidence"><b>' + esc(it.ref || '') + '</b><br>' + esc(it.refnote || '') + '</div></div>';
    }).join('');
    var noteSrc = isC ? (d.workorder && d.workorder.hold_note) : (d.workorder && d.workorder.footnote);
    var noteHtmlStr = boldFirstSentence(noteSrc || '');
    return {
      pkg: pkg, d: d, choice: choice, opt: opt, rec: rec, isC: isC, items: items, label: label,
      days: days, hold: hold, title: title, eyebrow: eyebrow, sub: sub,
      statusCls: statusCls, statusText: statusText, metaHtml: metaHtml, listHtml: listHtml, noteHtml: noteHtmlStr
    };
  }
  function sheetText(model) {
    var m = model || sheetModel();
    var d = m.d;
    var lines = [];
    if (m.isC) {
      lines.push('暂缓核查记录');
      lines.push('快照：' + m.label + ' · 规则 ' + (d.source_rule || '—'));
      lines.push('决定：' + m.choice + ' · ' + (m.opt.title || ''));
      lines.push('暂缓期：' + m.hold + ' 天');
      lines.push('');
      m.items.forEach(function (it) {
        lines.push('说明：' + (it.ask || ''));
        lines.push('留痕：' + (it.refnote || ''));
      });
      lines.push('');
      lines.push('呈报：李国强 · 董事长');
      lines.push('边界：仅本机留痕；不生成交办单、不通知任何部门、不自动提醒、不自动重提、不控制设备。');
      lines.push('快照说明：' + (d.snapshot_note || ('快照 ' + m.label)));
    } else {
      lines.push(m.title);
      lines.push('呈报：李国强 · 董事长');
      lines.push('承办：宇泰信息部');
      lines.push('时限：' + m.days + ' 个工作日');
      lines.push('选择：' + m.choice + ' · ' + (m.opt.title || ''));
      lines.push('快照：' + m.label + '（' + (d.snapshot_note || ('快照 ' + m.label)) + '）');
      lines.push('');
      lines.push('核查事项：');
      m.items.forEach(function (it) {
        lines.push((it.no || '') + ' ' + (it.title || ''));
        lines.push('   请确认：' + (it.ask || ''));
        lines.push('   证据：' + (it.ref || '') + '；' + (it.refnote || ''));
      });
      lines.push('');
      lines.push(String(d.workorder && d.workorder.footnote || '').replace(/<[^>]+>/g, ''));
    }
    lines.push('');
    lines.push('生成时间：' + (m.pkg.generated_at || '—'));
    lines.push('AI 状态：' + ((m.pkg.ai && m.pkg.ai.label) || '—'));
    return lines.join('\n');
  }
  function renderSheet() {
    var m = sheetModel();
    $('#sheetEyebrow').textContent = m.eyebrow;
    $('#sheetTitle').innerHTML = esc(m.title) + '<small id="sheetSub">' + esc(m.sub) + '</small>';
    var st = $('#sheetStatus');
    st.className = m.statusCls;
    $('#sheetStatusText').textContent = m.statusText;
    $('#sheetMeta').innerHTML = m.metaHtml;
    $('#sheetList').innerHTML = m.listHtml;
    $('#sheetNote').innerHTML = m.noteHtml;
    var cb = $('#copyBtn');
    if (cb) cb.textContent = m.isC ? '复制暂缓记录' : '复制交办单';
    var btn = $('#confirmBtn');
    if (btn) {
      btn.disabled = !!m.rec;
      btn.innerHTML = '<span>' + (m.rec ? (m.isC ? '已留痕 · 暂缓' : '已留痕 · 待人工发出') : (m.isC ? '确认暂缓并留痕' : '确认并留痕')) + '</span><svg><use href="#i-check"/></svg>';
    }
  }
  function openSheet() {
    if (!state.data || !state.data.decision) return;
    renderSheet();
    var ov = $('#overlay');
    if (!ov) return;
    ov.classList.add('open');
    ov.setAttribute('aria-hidden', 'false');
    document.documentElement.style.overflow = 'hidden';
    state.overlayOpen = true;
    setTimeout(function () { var c = $('#cancelBtn'); if (c) c.focus(); }, 30);
  }
  function closeSheet() {
    var ov = $('#overlay');
    if (ov) {
      ov.classList.remove('open');
      ov.setAttribute('aria-hidden', 'true');
    }
    document.documentElement.style.overflow = '';
    state.overlayOpen = false;
  }
  function fallbackCopy(text, cb) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', 'readonly');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    ta.style.top = '0';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    if (cb) cb(ok);
  }
  function copyCurrent() {
    var m = sheetModel();
    var text = sheetText(m);
    function done(ok) {
      showToast(ok ? ('已复制' + (m.isC ? '暂缓记录' : '交办单') + '文本 · 请人工发送') : '复制失败，请手动选择文本复制');
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { fallbackCopy(text, done); });
    } else {
      fallbackCopy(text, done);
    }
  }
  function confirmCurrent() {
    if (!state.data || !state.data.decision) return;
    var m = sheetModel();
    if (m.rec) return;
    var rec = {
      id: 'REC-' + Date.now().toString(36).toUpperCase(),
      ts: new Date().toISOString(),
      captured_at: state.data.captured_at,
      captured_label: state.data.captured_label || m.label,
      snapshot_label: m.label,
      rule: m.d.source_rule,
      rule_name: m.d.source_name,
      choice: m.choice,
      choice_title: m.opt.title || '',
      title: m.title,
      kind: m.isC ? 'hold' : 'workorder',
      text: sheetText(m),
      ai_mode: (state.data.ai && state.data.ai.mode) || ''
    };
    var arr = readRecords();
    arr.unshift(rec);
    var saved = writeRecords(arr);
    state.recorded = rec;
    closeSheet();
    renderCurrent();
    showToast(saved
      ? (m.isC ? '已本机留痕“暂缓” · 未通知任何部门、不自动提醒' : '已本机留痕 · 待人工发出；未自动发送、未控制设备')
      : '留痕保存失败（浏览器存储不可用）；未发送任何内容');
  }

  /* ---------- loading / refresh ---------- */
  function loadInitial() {
    renderLoading();
    var url = dataBase() + 'live-decision.json?ts=' + Date.now();
    fetch(url, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('读取 data/live-decision.json 失败（HTTP ' + r.status + '）');
      return r.json();
    }).then(function (raw) {
      var pkg = normalizePackage(raw);
      if (!pkg) throw new Error('数据格式不完整（schema 不是 yutai-decision-v1）');
      applyData(pkg, { initial: true });
    }).catch(function (err) {
      renderLoadError(err);
    });
  }
  function setRefreshBusy(b) {
    state.busy = b;
    var btn = $('#decisionRefreshBtn');
    if (!btn) return;
    btn.disabled = b;
    btn.classList.toggle('is-loading', b);
    var lab = $('#decisionRefreshLabel');
    if (lab) lab.textContent = b ? '刷新判断中' : '实时刷新判断';
  }
  function updateProgressTime() {
    if (!state.progressStart) return;
    var t = Math.max(0, Math.floor((Date.now() - state.progressStart) / 1000));
    var el = $('#dProgressTime');
    if (el) el.textContent = t + 's';
  }
  function setProgressNote(note) {
    var el = $('#dProgressNote');
    if (el && note) el.textContent = note;
    updateProgressTime();
  }
  function startProgress() {
    var p = $('#dProgress');
    if (!p) return;
    p.hidden = false;
    state.progressStart = Date.now();
    setProgressNote('正在请求实时判断：读取 PEMS → 重算规则 → 内网 AI 预审');
    clearInterval(state.progressTimer);
    state.progressTimer = setInterval(updateProgressTime, 500);
  }
  function stopProgress() {
    var p = $('#dProgress');
    if (p) p.hidden = true;
    clearInterval(state.progressTimer);
    state.progressTimer = null;
    state.progressStart = 0;
  }
  function fetchDirect(base) {
    var ctrl = window.AbortController ? new AbortController() : null;
    var tm = setTimeout(function () { if (ctrl) ctrl.abort(); }, 200000);
    var url = base + '/api/workbench/live-decision?fresh=1&ts=' + Date.now();
    return fetch(url, { cache: 'no-store', credentials: 'same-origin', signal: ctrl ? ctrl.signal : undefined }).then(function (r) {
      clearTimeout(tm);
      if (r.status === 401) throw new Error('需要登录本机工作台');
      if (!r.ok) {
        return r.text().then(function (t) {
          throw new Error('本机接口 HTTP ' + r.status + (t ? ' · ' + t.slice(0, 96) : ''));
        });
      }
      return r.json();
    }).then(function (raw) {
      var pkg = normalizePackage(raw);
      if (!pkg) throw new Error('本机接口返回格式不完整');
      return pkg;
    }, function (err) {
      clearTimeout(tm);
      if (err && err.name === 'AbortError') throw new Error('实时刷新超时（200 秒）');
      throw err;
    });
  }
  function fetchViaRelay() {
    if (typeof window.YUTAI_RELAY_RUN !== 'function') return Promise.reject(new Error('请通过宇泰内网工作台打开本页'));
    return window.YUTAI_RELAY_RUN('decide', function (job) {
      var p = (job && job.progress) || {};
      setProgressNote(p.note || '本地 HCY02 执行中…');
    }).then(function (out) {
      var raw = out && out.result && out.result.decision;
      var pkg = normalizePackage(raw);
      if (!pkg) throw new Error('本机未返回决策数据');
      return pkg;
    });
  }
  function refreshDecision() {
    if (state.busy) return;
    setRefreshBusy(true);
    startProgress();
    var base = apiBase();
    var p = base
      ? fetchDirect(base).then(function (pkg) { return { pkg: pkg, via: 'direct' }; })
      : fetchViaRelay().then(function (pkg) { return { pkg: pkg, via: 'relay' }; });
    p.then(function (res) {
      applyData(res.pkg, { via: res.via, fresh: true });
      stopProgress();
      setRefreshBusy(false);
      var label = decLabel(res.pkg);
      showToast('已实时刷新至快照 ' + label + ' · ' + (res.via === 'relay' ? '本机内网直连 HCY02' : '本机实跑'));
    }).catch(function (err) {
      stopProgress();
      setRefreshBusy(false);
      var cur = state.data ? decLabel(state.data) : '';
      showToast('实时刷新失败：' + ((err && err.message) || '未知错误') + (cur ? '；已保留快照 ' + cur : ''));
    });
  }

  /* ---------- events / init ---------- */
  function bindEvents() {
    var refreshBtn = $('#decisionRefreshBtn');
    if (refreshBtn) refreshBtn.addEventListener('click', refreshDecision);
    var cancelBtn = $('#cancelBtn');
    if (cancelBtn) cancelBtn.addEventListener('click', closeSheet);
    var copyBtn = $('#copyBtn');
    if (copyBtn) copyBtn.addEventListener('click', copyCurrent);
    var confirmBtn = $('#confirmBtn');
    if (confirmBtn) confirmBtn.addEventListener('click', confirmCurrent);
    var overlay = $('#overlay');
    if (overlay) overlay.addEventListener('click', function (e) { if (e.target === overlay) closeSheet(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && state.overlayOpen) closeSheet();
    });
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      var opt = t.closest('#options .opt');
      if (opt) {
        e.preventDefault();
        selectOption(opt.getAttribute('data-choice'));
        return;
      }
      if (t.closest('#previewBtn')) { openSheet(); return; }
      if (t.closest('#laterBtn')) { showToast('先不决定：已保留当前快照，不写入任何留痕。'); return; }
      if (t.closest('#retryLoadBtn')) { loadInitial(); return; }
      if (t.closest('#retryRefreshBtn')) { refreshDecision(); return; }
    });
  }
  function init() {
    bindEvents();
    var clk = $('#clock');
    if (clk) clk.textContent = localDayLabel();
    loadInitial();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();