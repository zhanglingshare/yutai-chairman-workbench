/* 03 研判室 · 生产交互
 * 数据：data/pems-live.json + data/live-decision.json（PEMS 只读快照）
 * 本机：Excel/CSV 在浏览器本地解析，只保留汇总统计，不上传原始明细
 * 专家：发送请求 → 凌哥工作台响应 → 凌哥愿意接单 → 火山引擎分析 → 结果推送
 * 边界：只读观察；本机留痕仅写 localStorage；不自动控制设备、不替代正式告警
 */
(function () {
  'use strict';

  var LS_REQ = 'yutai_yanpan_requests_v1';
  var LS_HUNCH = 'yutai_yanpan_hunch_v1';
  var LS_CAND = 'yutai_yanpan_decision_candidates_v1';
  var RELAY_DEFAULT = { url: 'https://svbe9spn1dmdam37g1l48.apigateway-cn-beijing.volceapi.com', key: 'ytc_4hGNFuauOGdQXxedBglo8jV-' };

  var state = {
    pems: null,
    decision: null,
    pemsError: '',
    via: 'snapshot',
    focus: 'flow',
    customQuestion: '',
    hunch: '',
    file: null,
    analysis: null,
    autoOpenSource: null,
    modal: null,
    report: null,
    reportMeta: null,
    currentId: null,
    view: 'home',
    refreshBusy: false
  };

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function trimNum(v, digits) {
    var n = Number(v);
    if (!isFinite(n)) return '--';
    var p = Math.pow(10, digits == null ? 2 : digits);
    return String(Math.round(n * p) / p);
  }
  function fmt(v, fallback) {
    if (v == null || v === '' || (typeof v === 'number' && !isFinite(v))) return fallback == null ? '--' : fallback;
    return trimNum(v, 2);
  }

  function toast(msg) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove('show'); }, 3600);
  }

  function apiBase() {
    var cfg = window.YUTAI_RUNTIME || {};
    return String(cfg.apiBase || '').replace(/\/$/, '');
  }
  function relayCfg() {
    var cfg = window.YUTAI_RUNTIME || {};
    var url = String(cfg.relayUrl || RELAY_DEFAULT.url || '').replace(/\/$/, '');
    var key = cfg.relayClientKey || RELAY_DEFAULT.key || '';
    if (!url || !key) return null;
    return { url: url, key: key };
  }
  function isDemoParam() {
    try {
      return new URLSearchParams(location.search).get('demo') === '1' || window.YUTAI_YANPAN_DEMO === true;
    } catch (e) { return false; }
  }

  function relayHeaders(json) {
    var cfg = relayCfg();
    var h = { 'X-Relay-Client': cfg ? cfg.key : '' };
    if (json) h['Content-Type'] = 'application/json';
    return h;
  }
  function stripTags(v) {
    return String(v == null ? '' : v).replace(/<[^>]+>/g, '').replace(/\n/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function reportTitleHtml(r) {
    if (r && r.verdictTitleHtml) return r.verdictTitleHtml;
    var e = esc((r && r.verdictTitle) || '');
    e = e.replace(/&lt;em&gt;/g, '<em>').replace(/&lt;\/em&gt;/g, '</em>');
    return e.replace(/\n/g, '<br>');
  }
  function reportOneThingHtml(r) {
    var t = r && r.oneThing ? r.oneThing.title : '';
    if (r && r.demo) return t || '';
    var e = esc(t || '');
    e = e.replace(/&lt;em&gt;/g, '<em>').replace(/&lt;\/em&gt;/g, '</em>');
    return e.replace(/\n/g, '<br>');
  }
  function buildExpertScope(req) {
    if (req.source === 'studio' && window.YutaiStudio) return window.YutaiStudio.scope(req.fileId);
    if (req.source === 'pems') {
      var c = ctx();
      var cols = {};
      c.colEntries.slice(0, 5).forEach(function (x) { cols[x.name] = x.count; });
      return {
        source: 'PEMS 只读快照（本机汇总）',
        快照时间: c.capDate || c.capLabel,
        '8F功率_千瓦': {
          市电进线: c.grid.power, 备用电源输出: c.ups.power, 下游配电计量: c.pdu.power, 信息设备负载: c.it.power,
          备用电源额定容量_千伏安: c.ups.rated_kva, 备用电源负载率_百分比: c.ups.load_rate
        },
        PUE: { 当前快照值: c.pueNow, 后一时点值: c.pueLatest, 后一时点时间: c.pueEndLabel },
        '1F配电房': {
          电表在线: c.metersOnline, 电表总数: c.metersTotal, 电表离线: c.metersOffline,
          各采集器离线: cols, 最集中离线: c.maxCol ? (c.maxCol.name + ' ' + c.maxCol.count + ' 只') : null
        },
        电池: { 健康度_百分比: c.soh, 单体压差_毫伏: c.delta, SOC_百分比: c.soc },
        告警: { 总数: c.alarmTotal, 待确认: c.alarmPending },
        关注点: req.focus || 'flow',
        老板猜想: req.custom ? (state.customQuestion || req.question) : null
      };
    }
    if (req.source === 'file' && state.analysis) {
      var a = state.analysis;
      var cols2 = a.columns.map(function (c) {
        return { name: c.name, filled: c.filled, missing: c.missing, summary: String(c.summary || '').slice(0, 90) };
      }).slice(0, 12);
      return {
        source: '本机 Excel/CSV 汇总（原始明细未上传）',
        文件名: a.fileName,
        有效记录数: a.validRows,
        时间范围: a.dateRange,
        每月记录数: a.monthly,
        最集中分类: a.topSegment ? { 字段: a.topSegment.name, 最多取值: a.topSegment.value, 条数: a.topSegment.count, 不同取值数: a.topSegment.distinct, 前六项: a.topSegment.options } : null,
        关键词: a.keyword ? { 词: a.keyword.label, 提及条数: a.keyword.count, 总条数: a.validRows } : null,
        处理结果: a.closureCol ? { 字段: a.closureCol.name, 已填写: a.closureCol.filled, 缺失: a.closureCol.missing } : null,
        验收或复发: a.acceptanceCol ? { 字段: a.acceptanceCol.name, 已填写: a.acceptanceCol.filled } : null,
        缺失最多: a.missingWorst ? { 字段: a.missingWorst.name, 缺失条数: a.missingWorst.missing } : null,
        各列概况: cols2
      };
    }
    return { source: '老板猜想', summary: req.scope || '', question: req.question };
  }

  /* ---------- 日期 / 文件格式化 ---------- */
  function monthKey(d) {
    var x = d ? new Date(d) : new Date();
    if (isNaN(x.getTime())) x = new Date();
    return x.getFullYear() + '-' + pad2(x.getMonth() + 1);
  }
  function dateLabel(d) {
    var x = d instanceof Date ? d : new Date(d);
    if (isNaN(x.getTime())) return '--';
    var w = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][x.getDay()];
    return x.getFullYear() + '-' + pad2(x.getMonth() + 1) + '-' + pad2(x.getDate()) + ' · ' + w;
  }
  function timeLabel(d) {
    var x = d instanceof Date ? d : new Date(d);
    if (isNaN(x.getTime())) return '--:--';
    return pad2(x.getHours()) + ':' + pad2(x.getMinutes());
  }
  function dateTimeLabel(d) {
    var x = d instanceof Date ? d : new Date(d);
    if (isNaN(x.getTime())) return '--';
    return pad2(x.getMonth() + 1) + '-' + pad2(x.getDate()) + ' ' + pad2(x.getHours()) + ':' + pad2(x.getMinutes());
  }
  function snapshotShort(capturedAt, fallbackLabel) {
    if (capturedAt) {
      var m = String(capturedAt).match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
      if (m) return m[2] + '-' + m[3] + ' ' + m[4] + ':' + m[5];
    }
    return fallbackLabel || '--:--';
  }
  function fileExt(name) {
    var m = String(name || '').toLowerCase().match(/\.([a-z0-9]+)$/);
    return m ? m[1] : '';
  }
  function fileSizeLabel(n) {
    if (!n && n !== 0) return '';
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1024 / 1024).toFixed(2) + ' MB';
  }

  /* ---------- PEMS 数据 ---------- */
  function loadData() {
    if (state.pems) return Promise.resolve();
    return Promise.all([
      fetch('data/pems-live.json', { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('PEMS HTTP ' + r.status); return r.json(); }),
      fetch('data/live-decision.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    ]).then(function (arr) {
      state.pems = arr[0];
      state.decision = arr[1];
      state.pemsError = '';
    }).catch(function (err) {
      state.pemsError = (err && err.message) || '读取失败';
    });
  }

  function pueTrend() {
    try {
      var ev = state.decision && state.decision.decision && state.decision.decision.evidence;
      if (Array.isArray(ev)) {
        for (var i = 0; i < ev.length; i++) {
          if (ev[i] && (ev[i].key === 'pue_flow' || /PUE/.test(ev[i].label || '')) && Array.isArray(ev[i].trend) && ev[i].trend.length) {
            return ev[i].trend;
          }
        }
      }
    } catch (e) {}
    return [];
  }

  function ctx() {
    var p = state.pems || {};
    var f = p.flow || {};
    var grid = f.grid || {}, ups = f.ups || {}, pdu = f.pdu || {}, it = f.it || {};
    var pr = p.power_room || {};
    var tr = p.trust || {};
    var al = p.alarms || {};
    var trend = pueTrend();
    var lastTrend = trend.length ? trend[trend.length - 1] : null;
    var pueNow = Number(f.pue);
    var pueLatest = lastTrend && isFinite(Number(lastTrend.pue)) ? Number(lastTrend.pue) : pueNow;
    var pueEndLabel = (lastTrend && lastTrend.label) || ((state.decision && state.decision.captured_label) || '');
    var col = pr.offline_by_collector || {};
    var colEntries = Object.keys(col).map(function (k) { return { name: k, count: Number(col[k]) || 0 }; }).sort(function (a, b) { return b.count - a.count; });
    var maxCol = colEntries.length ? colEntries[0] : null;
    var colMax = maxCol ? Math.max(1, maxCol.count) : 1;
    var capLabel = p.captured_label || '--:--';
    var capShort = snapshotShort(p.captured_at, capLabel);
    var gap = f.gap;
    if (gap == null && isFinite(Number(pdu.power)) && isFinite(Number(ups.power))) gap = Number(pdu.power) - Number(ups.power);
    return {
      raw: p, flow: f, grid: grid, ups: ups, pdu: pdu, it: it, pr: pr, tr: tr, al: al,
      capLabel: capLabel, capShort: capShort, capDate: p.captured_at || '',
      pueNow: isFinite(pueNow) ? pueNow : null,
      pueLatest: isFinite(pueLatest) ? pueLatest : null,
      pueEndLabel: pueEndLabel, trend: trend,
      metersTotal: Number(pr.meters_total) || 0,
      metersOnline: Number(pr.meters_online) || 0,
      metersOffline: Number(pr.meters_offline) || 0,
      colEntries: colEntries, maxCol: maxCol, colMax: colMax,
      gap: gap,
      alarmTotal: Number(al.total) || 0, alarmPending: Number(al.pending) || 0,
      soh: tr.bms_soh, delta: tr.bms_delta_mv, soc: tr.bms_soc
    };
  }

  function focusMeta() {
    var c = ctx();
    if (state.focus === 'meters') {
      return {
        key: 'meters',
        title: '1F 电表盲区，先修哪里？',
        meta: '数据源：PEMS 只读快照 ' + c.capShort + ' · 1F 配电房 ' + c.metersTotal + ' 只电表 + 采集器 + 告警摘要 · 只陈述看到的事实',
        expertQ: '1F 电表有 ' + c.metersOffline + ' 只离线：先修哪一路、怎么排优先级？',
        custom: false
      };
    }
    if (state.focus === 'battery') {
      return {
        key: 'battery',
        title: '电池压差 ' + fmt(c.delta, '--') + ' 毫伏，要不要马上处理？',
        meta: '数据源：PEMS 只读快照 ' + c.capShort + ' · 电池健康 + 8F 能流 + 告警摘要 · 只陈述看到的事实',
        expertQ: '电池健康度 ' + fmt(c.soh, '--') + '%、单体压差 ' + fmt(c.delta, '--') + ' 毫伏：是否马上处理？',
        custom: false
      };
    }
    if (state.customQuestion) {
      var q = state.customQuestion.replace(/\s+/g, ' ').trim();
      return {
        key: 'flow',
        title: '8F 能耗账，为什么对不上？',
        meta: '您的猜想：“' + q + '” · 先看本机事实，再请专家验证 · 只陈述看到的事实',
        expertQ: '我的猜想：“' + q + '”。请先看事实，再帮我判断这个猜想成立吗？',
        custom: true
      };
    }
    return {
      key: 'flow',
      title: '8F 能耗账，为什么对不上？',
      meta: '数据源：PEMS 只读快照 ' + c.capShort + ' · 8F 微模块 + 1F 配电房 + 告警 ' + (c.alarmTotal || '--') + ' 条（待确认 ' + c.alarmPending + '） + 电池 · 只陈述看到的事实',
      expertQ: '8F 能耗账对不上：先修表计，还是先做节能改造？',
      custom: false
    };
  }

  /* ---------- 请求 / 额度（localStorage） ---------- */
  function readRequests() {
    try {
      var arr = JSON.parse(localStorage.getItem(LS_REQ) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function writeRequests(arr) {
    try { localStorage.setItem(LS_REQ, JSON.stringify((arr || []).slice(0, 50))); } catch (e) {}
  }
  function findRequest(id) {
    var arr = readRequests();
    for (var i = 0; i < arr.length; i++) { if (arr[i].id === id) return arr[i]; }
    return null;
  }
  function updateRequest(req) {
    var arr = readRequests();
    for (var i = 0; i < arr.length; i++) {
      if (arr[i].id === req.id) { arr[i] = req; writeRequests(arr); return; }
    }
  }
  function removeRequest(id) {
    writeRequests(readRequests().filter(function (r) { return r.id !== id; }));
  }
  function getPending() {
    var arr = readRequests().filter(function (r) { return r.status === 'pending'; });
    arr.sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
    return arr[0] || null;
  }
  function usedThisMonth() {
    var m = monthKey();
    return readRequests().filter(function (r) {
      return (r.status === 'accepted' || r.status === 'done') && monthKey(r.createdAt) === m;
    }).length;
  }
  function devFreeMode() {
    var cfg = window.YUTAI_RUNTIME || {};
    return cfg.devFreeExperts !== false;
  }
  function quotaLabel() {
    var pending = getPending();
    if (pending) return '1 件专家请求待凌哥响应';
    if (devFreeMode()) return '开发阶段 · 专家分析免费';
    var used = usedThisMonth();
    if (!used) return '本月免费 1 次';
    if (used === 1) return '本月已用 1 次 · 下次先确认';
    return '本月已用 ' + used + ' 次';
  }
  function quotaRule(ordinal) {
    if (devFreeMode()) {
      return { kind: 'free', tag: '开发阶段 · 专家分析免费', sub: '本次不收费', note: '开发阶段由凌哥免费响应、不限次数；正式收费规则上线前会另行确认，不默默扣费', requireAck: false, billing: '开发阶段免费' };
    }
    if (ordinal <= 1) {
      return { kind: 'free', tag: '本月免费第 1 次', sub: '本次不收费', note: '每月免费 1 次 · 第 3 次起按次计费，先确认再调用', requireAck: false, billing: '免费（每月 1 次）' };
    }
    if (ordinal === 2) {
      return { kind: 'confirm', tag: '本月第 2 次 · 超出免费额度', sub: '待凌哥确认是否接单', note: '第 2 次是否收费由凌哥工作台确认；第 3 次起按次计费，先确认再调用', requireAck: false, billing: '第 2 次 · 待凌哥确认' };
    }
    return { kind: 'paid', tag: '本月第 ' + ordinal + ' 次 · 按次计费', sub: '先确认，再调用', note: '每月免费 1 次；第 3 次起按次计费，金额以凌哥工作台确认为准，不默默扣费', requireAck: true, billing: '按次计费 · 第 ' + ordinal + ' 次' };
  }

  /* ---------- 文件解析：CSV / XLSX（纯本机，不联网） ---------- */
  function parseDelimited(text, delim) {
    var rows = [], row = [], cur = '', q = false;
    var s = String(text || '').replace(/^\uFEFF/, '');
    delim = delim || ',';
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (q) {
        if (ch === '"') {
          if (s[i + 1] === '"') { cur += '"'; i++; } else { q = false; }
        } else { cur += ch; }
      } else if (ch === '"') { q = true; }
      else if (ch === delim) { row.push(cur); cur = ''; }
      else if (ch === '\r') { /* skip */ }
      else if (ch === '\n') { row.push(cur); cur = ''; rows.push(row); row = []; }
      else { cur += ch; }
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows;
  }
  function detectDelimiter(text) {
    var head = String(text || '').slice(0, 4000);
    var a = (head.match(/,/g) || []).length, b = (head.match(/\t/g) || []).length, c = (head.match(/;/g) || []).length;
    if (b > a && b >= c) return '\t';
    if (c > a && c > b) return ';';
    return ',';
  }
  function u16(dv, o) { return dv.getUint16(o, true); }
  function u32(dv, o) { return dv.getUint32(o, true); }
  function unzipEntries(buffer) {
    var dv = new DataView(buffer);
    var eocd = -1;
    for (var i = buffer.byteLength - 22; i >= Math.max(0, buffer.byteLength - 65558); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('不是有效的 xlsx 文件');
    var count = u16(dv, eocd + 10);
    var cdOff = u32(dv, eocd + 16);
    var entries = {};
    var p = cdOff;
    var dec = new TextDecoder('utf-8');
    for (var n = 0; n < count; n++) {
      if (u32(dv, p, true) !== 0x02014b50) break;
      var method = u16(dv, p + 10);
      var compSize = u32(dv, p + 20);
      var nameLen = u16(dv, p + 28);
      var extraLen = u16(dv, p + 30);
      var commentLen = u16(dv, p + 32);
      var localOff = u32(dv, p + 42);
      var name = dec.decode(new Uint8Array(buffer, p + 46, nameLen));
      p += 46 + nameLen + extraLen + commentLen;
      if (/\/$/.test(name)) continue;
      var lNameLen = u16(dv, localOff + 26);
      var lExtraLen = u16(dv, localOff + 28);
      var dataStart = localOff + 30 + lNameLen + lExtraLen;
      entries[name] = { method: method, data: new Uint8Array(buffer, dataStart, compSize) };
    }
    return entries;
  }
  function decompressEntry(entry) {
    if (entry.method === 0) return Promise.resolve(entry.data.buffer.slice(entry.data.byteOffset, entry.data.byteOffset + entry.data.byteLength));
    if (entry.method !== 8) return Promise.reject(new Error('Excel 使用了暂不支持的压缩格式'));
    if (typeof DecompressionStream === 'undefined') return Promise.reject(new Error('当前浏览器不支持直接读取 Excel，请另存为 CSV 后再上传'));
    try {
      var ds = new DecompressionStream('deflate-raw');
      var stream = new Blob([entry.data]).stream().pipeThrough(ds);
      return new Response(stream).arrayBuffer();
    } catch (e) {
      return Promise.reject(new Error('当前浏览器不支持直接读取 Excel，请另存为 CSV 后再上传'));
    }
  }
  function parseXlsxShared(xmlText) {
    var doc = new DOMParser().parseFromString(xmlText, 'application/xml');
    var sis = doc.getElementsByTagName('si');
    var out = [];
    for (var i = 0; i < sis.length; i++) {
      var ts = sis[i].getElementsByTagName('t');
      var s = '';
      for (var j = 0; j < ts.length; j++) s += ts[j].textContent || '';
      out.push(s);
    }
    return out;
  }
  function colIndexFromRef(ref) {
    var m = String(ref || '').match(/^([A-Z]+)/i);
    if (!m) return 0;
    var s = m[1].toUpperCase(), n = 0;
    for (var i = 0; i < s.length; i++) n = n * 26 + (s.charCodeAt(i) - 64);
    return n - 1;
  }
  function parseSheetXml(xmlText, shared) {
    var doc = new DOMParser().parseFromString(xmlText, 'application/xml');
    var rowEls = doc.getElementsByTagName('row');
    var rows = [];
    var maxCols = 0;
    for (var i = 0; i < rowEls.length; i++) {
      var cells = rowEls[i].getElementsByTagName('c');
      var row = [];
      for (var j = 0; j < cells.length; j++) {
        var c = cells[j];
        var idx = colIndexFromRef(c.getAttribute('r'));
        if (idx < 0) idx = row.length;
        while (row.length < idx) row.push('');
        var type = c.getAttribute('t') || '';
        var val = '';
        if (type === 'inlineStr') {
          var its = c.getElementsByTagName('t');
          for (var k = 0; k < its.length; k++) val += its[k].textContent || '';
        } else {
          var vEl = null;
          for (var q = 0; q < c.childNodes.length; q++) { if (c.childNodes[q].nodeName === 'v') { vEl = c.childNodes[q]; break; } }
          var raw = vEl ? (vEl.textContent || '') : '';
          if (type === 's') val = shared[Number(raw)] != null ? shared[Number(raw)] : '';
          else if (type === 'b') val = raw === '1' ? 'TRUE' : (raw === '0' ? 'FALSE' : raw);
          else val = raw;
        }
        row[idx] = val;
      }
      if (row.length > maxCols) maxCols = row.length;
      rows.push(row);
    }
    return rows.map(function (r) { while (r.length < maxCols) r.push(''); return r; });
  }
  function readXlsx(file) {
    return file.arrayBuffer().then(function (buf) {
      var entries = unzipEntries(buf);
      var sharedEntry = entries['xl/sharedStrings.xml'];
      var sheetPath = 'xl/worksheets/sheet1.xml';
      if (!entries[sheetPath]) {
        sheetPath = Object.keys(entries).filter(function (k) { return /^xl\/worksheets\/sheet\d+\.xml$/.test(k); }).sort()[0];
      }
      if (!entries[sheetPath]) throw new Error('Excel 中没有找到工作表');
      var sharedP = sharedEntry ? decompressEntry(sharedEntry).then(function (b) { return parseXlsxShared(new TextDecoder('utf-8').decode(b)); }) : Promise.resolve([]);
      return sharedP.then(function (shared) {
        return decompressEntry(entries[sheetPath]).then(function (b) {
          return parseSheetXml(new TextDecoder('utf-8').decode(b), shared);
        });
      });
    });
  }
  function readFileRows(file) {
    var ext = fileExt(file.name);
    if (ext === 'xlsx') return readXlsx(file);
    if (ext === 'csv' || ext === 'txt') {
      return file.text().then(function (t) { return parseDelimited(t, detectDelimiter(t)); });
    }
    return Promise.reject(new Error('暂支持 .xlsx / .csv；旧版 .xls 请先另存为 .xlsx 或 CSV'));
  }

  /* ---------- 表格基础统计（只留汇总，不留原始明细） ---------- */
  function cleanCell(v) {
    if (v == null) return '';
    return String(v).replace(/\u00a0/g, ' ').trim();
  }
  function nonEmptyCount(r) {
    var n = 0;
    for (var i = 0; i < r.length; i++) if (cleanCell(r[i]) !== '') n++;
    return n;
  }
  function isPlaceholder(v) {
    var s = cleanCell(v).toLowerCase();
    return s === '/' || s === '／' || s === '-' || s === '—' || s === '--' || s === '无' || s === 'n/a' || s === 'na' || s === '待定' || s === '待补' || s === '?' || s === '？';
  }
  function excelSerialToDate(n) {
    var ms = Date.UTC(1899, 11, 30) + Number(n) * 86400000;
    var d = new Date(ms);
    if (isNaN(d.getTime())) return '';
    return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
  }
  function looksLikeDateString(s) {
    return /^\d{4}[-\/.]\d{1,2}[-\/.]\d{1,2}/.test(String(s || '').trim());
  }
  function normalizeDateString(s) {
    var m = String(s || '').trim().match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/);
    if (!m) return String(s || '').trim();
    return m[1] + '-' + pad2(Number(m[2])) + '-' + pad2(Number(m[3]));
  }
  function daysBetween(a, b) {
    var da = new Date(a + 'T00:00:00'), db = new Date(b + 'T00:00:00');
    if (isNaN(da.getTime()) || isNaN(db.getTime())) return null;
    return Math.round((db - da) / 86400000) + 1;
  }

  function analyzeTable(rows, fileName) {
    if (!Array.isArray(rows) || !rows.length) return null;
    var maxCols = 0;
    rows.forEach(function (r) { if (r && r.length > maxCols) maxCols = r.length; });
    rows = rows.map(function (r) {
      var out = [];
      for (var i = 0; i < maxCols; i++) out.push(cleanCell(r && r[i]));
      return out;
    }).filter(function (r) { return nonEmptyCount(r) > 0; });
    if (!rows.length) return null;

    // 找表头行：前 6 行里，非空且互不重复的文本最多的一行
    var headerIdx = 0, best = -1;
    for (var i = 0; i < Math.min(rows.length, 6); i++) {
      var r = rows[i], ne = 0, uniq = {}, str = 0;
      for (var j = 0; j < r.length; j++) {
        if (r[j] === '') continue;
        ne++;
        uniq[r[j]] = 1;
        if (isNaN(Number(r[j]))) str++;
      }
      var score = ne * 3 + Object.keys(uniq).length + (str >= Math.max(1, ne * 0.6) ? 5 : 0) + (i === 1 ? 1 : 0);
      if (ne >= 2 && score > best) { best = score; headerIdx = i; }
    }
    var rawHeader = rows[headerIdx];
    var lastCol = -1;
    for (var c = 0; c < rawHeader.length; c++) if (rawHeader[c] !== '') lastCol = c;
    if (lastCol < 0) return null;
    var headers = [];
    for (var c2 = 0; c2 <= lastCol; c2++) headers.push(rawHeader[c2] || ('字段 ' + (c2 + 1)));

    var dataRows = [];
    for (var ri = headerIdx + 1; ri < rows.length; ri++) {
      var row = rows[ri].slice(0, headers.length);
      while (row.length < headers.length) row.push('');
      if (nonEmptyCount(row) >= 2) dataRows.push(row);
    }
    var validRows = dataRows.length;
    if (!validRows) return null;

    var columns = [];
    var dateCols = [];
    var sopRows = 0;
    for (var rr = 0; rr < dataRows.length; rr++) {
      var hit = false;
      for (var cc = 0; cc < headers.length; cc++) if (/sop/i.test(dataRows[rr][cc])) { hit = true; break; }
      if (hit) sopRows++;
    }

    for (var col = 0; col < headers.length; col++) {
      var head = headers[col];
      var vals = dataRows.map(function (r) { return r[col]; });
      var filledVals = vals.filter(function (v) { return v !== '' && !isPlaceholder(v); });
      var filled = filledVals.length;
      var missing = validRows - filled;
      var isSequence = /^(序号|编号|序|no\.?|#|id)$/i.test(head);
      var numeric = [], dateLike = 0, dateStrs = [];
      for (var k = 0; k < vals.length; k++) {
        var v = vals[k];
        if (v === '') continue;
        if (looksLikeDateString(v)) { dateLike++; dateStrs.push(normalizeDateString(v)); continue; }
        var num = Number(String(v).replace(/,/g, ''));
        if (isFinite(num)) {
          numeric.push(num);
          if (num >= 40000 && num <= 60000) dateLike++;
        }
      }
      var isDate = /日期|时间|date|time/i.test(head) || (dateLike >= Math.max(1, Math.ceil(filled * 0.7)) && numeric.length >= Math.max(1, Math.ceil(filled * 0.7)));
      var dateMin = '', dateMax = '', monthCount = {};
      if (isDate) {
        var ds = [];
        for (var d = 0; d < vals.length; d++) {
          var dv = vals[d];
          if (dv === '') continue;
          if (looksLikeDateString(dv)) ds.push(normalizeDateString(dv));
          else {
            var dn = Number(String(dv).replace(/,/g, ''));
            if (isFinite(dn) && dn >= 40000 && dn <= 60000) ds.push(excelSerialToDate(dn));
          }
        }
        ds.sort();
        if (ds.length) {
          dateMin = ds[0];
          dateMax = ds[ds.length - 1];
          for (var m = 0; m < ds.length; m++) {
            var mk = ds[m].slice(0, 7);
            if (/^\d{4}-\d{2}$/.test(mk)) monthCount[mk] = (monthCount[mk] || 0) + 1;
          }
          dateCols.push({ index: col, name: head, min: dateMin, max: dateMax, count: ds.length, months: monthCount, days: daysBetween(dateMin, dateMax) });
        }
      }
      var freq = {};
      for (var f = 0; f < filledVals.length; f++) freq[filledVals[f]] = (freq[filledVals[f]] || 0) + 1;
      var top = Object.keys(freq).map(function (key) { return { value: key, count: freq[key] }; }).sort(function (a, b) { return b.count - a.count; });
      var distinct = top.length;
      var sum = 0, min = null, max = null;
      for (var n = 0; n < numeric.length; n++) {
        sum += numeric[n];
        if (min == null || numeric[n] < min) min = numeric[n];
        if (max == null || numeric[n] > max) max = numeric[n];
      }
      var summary = '';
      if (isDate && dateMin) {
        summary = dateMin + ' → ' + dateMax;
      } else if (isSequence) {
        summary = '顺序编号（' + trimNum(min == null ? 0 : min, 0) + '–' + trimNum(max == null ? validRows : max, 0) + '）';
      } else if (numeric.length >= Math.max(2, Math.ceil(filled * 0.6)) && !isDate) {
        summary = numeric.length + ' 条有数字，合计 ' + trimNum(sum, 2) + (missing > 0 ? '；' + missing + ' 条空/符号' : '');
      } else if (distinct <= 8) {
        summary = top.slice(0, 3).map(function (t) { return t.value.slice(0, 16) + ' ' + t.count; }).join(' · ');
      } else {
        summary = distinct + ' 种不同写法' + (top.length ? '；最多：' + top[0].value.slice(0, 16) + '（' + top[0].count + '）' : '');
      }
      columns.push({
        index: col, name: head, filled: filled, missing: missing, missingRate: missing / validRows,
        distinct: distinct, numericCount: numeric.length, sum: sum, min: min, max: max,
        isDate: isDate, isSequence: isSequence, top: top, summary: summary
      });
    }

    var dateCol = dateCols.length ? dateCols[0] : null;
    var monthly = [];
    if (dateCol) {
      Object.keys(dateCol.months).sort().forEach(function (k) {
        var mm = k.split('-')[1];
        monthly.push({ key: k, label: Number(k.split('-')[0]) === new Date().getFullYear() ? Number(mm) + '月' : k.slice(2, 4) + '/' + Number(mm), count: dateCol.months[k] });
      });
    }
    var missingWorst = null;
    columns.forEach(function (c) { if (c.missing > 0 && (!missingWorst || c.missing > missingWorst.missing)) missingWorst = c; });
    var topSegment = null;
    for (var si = 0; si < columns.length; si++) {
      var sc = columns[si];
      if (sc.isSequence || sc.isDate) continue;
      if (sc.numericCount > sc.filled * 0.5) continue;
      if (sc.distinct > 1 && sc.distinct <= 10 && sc.top.length && !/日期|时间|描述|说明|备注|内容/.test(sc.name)) {
        var prio = /工段|工序|班组|产线|类别|类型/.test(sc.name) ? 2 : (/部门|责任|区域|岗位/.test(sc.name) ? 1 : 0);
        if (!topSegment || prio > topSegment.priority || (prio === topSegment.priority && sc.top[0].count > topSegment.count)) {
          topSegment = { name: sc.name, value: sc.top[0].value, count: sc.top[0].count, distinct: sc.distinct, priority: prio, filled: sc.filled, options: sc.top.slice(0, 6) };
        }
      }
    }
    var dateRange = null;
    if (dateCol) dateRange = { min: dateCol.min, max: dateCol.max, days: dateCol.days, count: dateCol.count };
    var keyword = sopRows > 0 ? { label: 'SOP', count: sopRows, total: validRows } : null;
    var closureCol = null, acceptanceCol = null;
    for (var ci = 0; ci < columns.length; ci++) {
      var cn = columns[ci].name;
      if (!closureCol && /处理结果|处理情况|处理措施|整改|闭环|处置|结果/.test(cn) && !/异常描述/.test(cn)) closureCol = columns[ci];
      if (!acceptanceCol && /验收|复发|关闭验证|闭环验证|验证结果|是否复发|复核结果/.test(cn)) acceptanceCol = columns[ci];
    }
    var totalCells = columns.length * validRows;
    var filledCells = 0;
    columns.forEach(function (c) { filledCells += c.filled; });
    var integrity = totalCells ? Math.round(filledCells / totalCells * 100) : 0;
    return {
      fileName: fileName || '未命名文件',
      validRows: validRows,
      totalRowsScanned: rows.length,
      headers: headers,
      columns: columns,
      dateRange: dateRange,
      monthly: monthly,
      missingWorst: missingWorst,
      topSegment: topSegment,
      keyword: keyword,
      closureCol: closureCol,
      acceptanceCol: acceptanceCol,
      integrity: integrity
    };
  }

  function fileSummaryText(a) {
    var parts = [];
    parts.push('这份表有 ' + a.validRows + ' 条有效记录。');
    if (a.dateRange) parts.push('时间从 ' + a.dateRange.min + ' 到 ' + a.dateRange.max + '（' + a.dateRange.days + ' 天）。');
    if (a.topSegment) parts.push('最集中的是“' + a.topSegment.value + '”（' + a.topSegment.count + ' 条，共 ' + a.topSegment.distinct + ' 类）。');
    if (a.keyword) parts.push('记录里有 ' + a.keyword.count + ' 条提到 ' + a.keyword.label + '。');
    if (a.missingWorst) parts.push('“' + a.missingWorst.name + '”有 ' + a.missingWorst.missing + ' 条空着。');
    var p = parts.join('');
    if (a.missingWorst || a.keyword) p += '先把这些关键字段和流程口径补齐，再谈趋势和追责；现在还不能凭这份表下重结论。';
    else p += '目前只能做基础描述统计；要判断原因，需要请专家结合业务规则继续分析。';
    return p;
  }

  /* ---------- 请求送达 / 真实云端专家链路 ---------- */
  function dispatchRequest(req) {
    var base = apiBase();
    var cfg = relayCfg();
    if (!base && !cfg) { req.transport = 'local'; return; }
    if (base && !cfg) {
      req.transport = 'api';
      try {
        fetch(base + '/api/workbench/expert-request', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
          body: JSON.stringify({ id: req.id, question: req.question, source: req.source, scope: req.scope, custom: !!req.custom, createdAt: req.createdAt })
        }).then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          req.remoteAck = true;
          updateRequest(req);
          if (state.view === 'waiting' && state.currentId === req.id) render();
        }).catch(function () {
          req.transport = 'local';
          req.remoteError = '本机响应接口暂不可用';
          updateRequest(req);
          if (state.view === 'waiting' && state.currentId === req.id) render();
        });
      } catch (e) { req.transport = 'local'; }
      return;
    }
    req.transport = 'relay';
    req.remoteStatus = 'sending';
    req.progressNote = '正在送到凌哥工作台…';
    updateRequest(req);
    var payload = {
      client_id: req.id, question: req.question, source: req.source, focus: req.focus || '',
      custom: !!req.custom, scope: buildExpertScope(req), scope_text: req.scope || '',
      requester: '李国强', ordinal: req.ordinal || 1, billing: req.billing || 'free',
      billingAck: !!req.billingAck, created_at: req.createdAt
    };
    fetch(cfg.url + '/api/relay/expert/requests', {
      method: 'POST', headers: relayHeaders(true), body: JSON.stringify(payload)
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok || !d.ok) throw new Error((d && d.error) || ('HTTP ' + r.status));
        return d;
      });
    }).then(function (d) {
      var cur = findRequest(req.id) || req;
      cur.transport = 'relay';
      cur.remoteId = d.request.id;
      cur.remoteStatus = d.request.status || 'pending';
      cur.progressNote = (d.request.progress && d.request.progress.note) || '已送到凌哥工作台，等待接单';
      updateRequest(cur);
      updateTopbar();
      if (state.view === 'waiting' && state.currentId === cur.id) render();
      ensurePolling(cur);
    }).catch(function (err) {
      var cur = findRequest(req.id) || req;
      cur.transport = 'local';
      cur.remoteError = '云端中转暂时不可用：' + ((err && err.message) || '网络错误');
      cur.progressNote = '未送达凌哥工作台';
      updateRequest(cur);
      updateTopbar();
      if (state.view === 'waiting' && state.currentId === cur.id) render();
      toast('专家请求未送达中转服务：' + ((err && err.message) || '网络错误'));
    });
  }

  function stopPolling() {
    if (state.pollTimer) { clearInterval(state.pollTimer); state.pollTimer = null; }
    state.pollingId = null;
  }
  function syncExpertRequest(localId) {
    var cfg = relayCfg();
    var req = findRequest(localId);
    if (!cfg || !req || req.transport !== 'relay' || !req.remoteId) return;
    var rid = req.remoteId;
    fetch(cfg.url + '/api/relay/expert/requests/' + encodeURIComponent(rid), { headers: { 'X-Relay-Client': cfg.key } })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (d) {
          if (!r.ok || !d.ok) throw new Error((d && d.error) || ('HTTP ' + r.status));
          return d.request;
        });
      }).then(function (remote) {
        var cur = findRequest(localId);
        if (!cur) { stopPolling(); return; }
        var before = cur.status + '|' + (cur.progressNote || '');
        cur.remoteStatus = remote.status;
        cur.progressNote = (remote.progress && remote.progress.note) || cur.progressNote || '';
        if (remote.status === 'accepted') {
          cur.status = 'accepted';
          cur.acceptedAt = cur.acceptedAt || new Date().toISOString();
          cur.demo = false; cur.real = true;
        } else if (remote.status === 'done' && remote.result) {
          cur.status = 'done';
          cur.doneAt = new Date().toISOString();
          cur.result = remote.result;
          cur.result.demo = false; cur.result.real = true;
          cur.demo = false;
        } else if (remote.status === 'rejected') {
          cur.status = 'rejected';
          cur.rejectedAt = new Date().toISOString();
          cur.demo = false;
        } else if (remote.status === 'error') {
          cur.status = 'error';
          cur.error = remote.error || '云端专家引擎这次没跑通';
          cur.demo = false;
        } else if (remote.status === 'withdrawn') {
          cur.status = 'withdrawn';
        } else {
          cur.status = 'pending';
        }
        updateRequest(cur);
        var after = cur.status + '|' + (cur.progressNote || '');
        if (cur.status === 'done' || cur.status === 'rejected' || cur.status === 'error' || cur.status === 'withdrawn') {
          stopPolling();
          updateTopbar();
          if (state.view === 'waiting' && state.currentId === cur.id) {
            if (cur.status === 'done') location.hash = '#/report/' + encodeURIComponent(cur.id);
            else render();
          }
          return;
        }
        if (before !== after && state.view === 'waiting' && state.currentId === cur.id) render();
      }).catch(function (err) {
        var cur = findRequest(localId);
        if (cur) {
          cur.pollError = (err && err.message) || '轮询失败';
          if (!cur.progressNote) cur.progressNote = '正在等待凌哥工作台响应…';
        }
      });
  }
  function ensurePolling(req) {
    if (!req || req.transport !== 'relay' || !relayCfg()) return;
    if (req.status !== 'pending' && req.status !== 'accepted') return;
    if (!req.remoteId) return;
    if (state.pollingId === req.id && state.pollTimer) return;
    stopPolling();
    state.pollingId = req.id;
    syncExpertRequest(req.id);
    state.pollTimer = setInterval(function () { syncExpertRequest(req.id); }, 2500);
  }
  function newRequestId() {
    var d = new Date();
    var day = String(d.getFullYear()).slice(2) + pad2(d.getMonth() + 1) + pad2(d.getDate());
    var n = 1;
    var used = {};
    readRequests().forEach(function (r) { used[r.id] = 1; });
    while (used['YT-EXP-' + day + '-' + pad2(n)]) n++;
    return 'YT-EXP-' + day + '-' + pad2(n);
  }
  function canDemoAccept(req) {
    return req && req.source === 'pems' && req.focus === 'flow' && !req.custom;
  }
  function demoAccept(id) {
    var req = findRequest(id);
    if (req && req.transport === 'relay') { toast('真实链路已启用，请由凌哥工作台接单。'); return; }
    if (!req || req.status !== 'pending' || !canDemoAccept(req)) { toast('当前仅支持 8F 能耗示例的演示接单。'); return; }
    req.status = 'accepted'; req.acceptedAt = new Date().toISOString(); req.demo = true; req.transport = req.transport || 'local';
    updateRequest(req);
    render();
    setTimeout(function () {
      var r2 = findRequest(id);
      if (!r2 || r2.status !== 'accepted') return;
      r2.status = 'done'; r2.doneAt = new Date().toISOString();
      r2.result = buildDemoReport(r2.question);
      updateRequest(r2);
      updateTopbar();
      if (state.view === 'waiting' && state.currentId === r2.id) {
        location.hash = '#/report/' + encodeURIComponent(r2.id);
      }
    }, 1100);
  }
  function demoReject(id) {
    var req = findRequest(id);
    if (req && req.transport === 'relay') { toast('真实链路已启用，请由凌哥工作台接单或暂不接。'); return; }
    if (!req || req.status !== 'pending') return;
    req.status = 'rejected'; req.rejectedAt = new Date().toISOString(); req.demo = true;
    updateRequest(req);
    render();
    updateTopbar();
    toast('演示：凌哥暂不接单，本次不消耗免费次数。');
  }

  /* ---------- 示例报告（明确标注“示例”，不冒充真实专家结果） ---------- */
  function buildDemoReport(question) {
    var c = ctx();
    var q = question || '8F 能耗账：先修表计，还是先做节能改造？';
    return {
      demo: true,
      question: q,
      generatedAt: new Date().toISOString(),
      snapshot: c.capShort,
      verdictTitleHtml: '先别急着改设备。<br>现在最大的问题，是<em>能耗账还没算清</em>。',
      verdictSub: '先花 7 天把账核清、把电表盲区补上；再谈节能改造。这样最省钱，也最安全。',
      confidence: '中高',
      confidenceNote: '两处硬矛盾 + 同一快照交叉核对',
      oneThing: { title: '批一次 7 天<br>“可信底座”核查', reason: '不批任何改造预算；7 天后账能对上，再研究节能。' },
      steps: [
        { n: '0', title: '核清账、补盲区', time: '3–7 天 · 现在', desc: '核 4 项口径；先修采集器1；验证消防联动与电池压差。', gate: '门槛：能流误差≤5% · 关键回路可视', active: true },
        { n: '1', title: '先保安全', time: '1–2 周', desc: '处理电表盲区、电池压差；有真缺陷立即转 06。', gate: '门槛：安全项无红线再往下走' },
        { n: '2', title: '低成本节能', time: '2–6 周', desc: '评估备用电源轻载、空调启停、夜间待机负载。', gate: '门槛：电费/PUE 改善且安全不倒退' },
        { n: '3', title: '再谈改造', time: '1–3 个月 · 可选', desc: '前两步还不够，才评估是否买设备、换电池。', gate: '停止：账没核清，不进这一步' }
      ],
      reasons: [
        { no: '01', label: '账对不上：', text: '备用电源输出 ' + fmt(c.ups.power) + ' 千瓦，下游配电却计到 ' + fmt(c.pdu.power) + ' 千瓦；同屏还有损耗 ' + fmt(c.flow.ups_loss) + ' 千瓦、整流效率 ' + fmt(c.flow.rectifier_efficiency) + '%。' },
        { no: '02', label: '数在跳：', text: 'PUE 今晚从 ' + fmt(c.pueNow) + ' 跳到 ' + fmt(c.pueLatest) + '，拿任何单点算节能都不稳。' },
        { no: '03', label: '有盲区：', text: '1F ' + c.metersTotal + ' 只表 ' + c.metersOffline + ' 只离线' + (c.maxCol ? '，' + c.maxCol.count + ' 只挂在' + c.maxCol.name : '') + '；先修它收益最大。' }
      ],
      stop: '核完表计若发现数据其实准确 → 问题变成真实损耗，改走设备排查；若发现电池真缺陷 → 立即转 06 安全拍板，先别节能。',
      chips: ['最怕什么反证？', '凭什么先修采集器1？', '不做事会怎样？', '如果预算只够一件事？'],
      footcards: [
        { k: '谁牵头', b: '信息部 + 生产工程部', s: '联合核口径，不让单一部门自证' },
        { k: '7 天交什么', b: '一张能流对账表', s: '附电表离线清单与修复结果' },
        { k: '怎么算过关', b: '误差≤5% · 回路可视', s: '达标后回 03 复核，再进节能' }
      ]
    };
  }

  /* ---------- HTML：入口 ---------- */
  function studioBannerHtml() {
    return '<button type="button" class="st-entry-banner" data-act="go" data-href="#/studio/overview" aria-label="进入李国强工作室文件研判看板">' +
      '<span class="st-eb-ic">3</span>' +
      '<span class="st-eb-tx"><b>李国强工作室 · 3 份材料 · 逐份研判</b><em>2026Q3经营分析报告.pdf · 三季度财务明细.xlsx · 10月经营例会纪要.docx（每份单独分析）</em></span>' +
      '<span class="st-eb-tags"><i>数据可视化</i><i>描述性统计</i><i>一般量化</i><i>专家分析</i></span>' +
      '<span class="st-eb-go">进入研判看板 →</span></button>';
  }

  function homeHtml() {
    var c = ctx();
    var pending = getPending();
    var chip = '';
    if (state.file && state.analysis) {
      var a = state.analysis;
      var ext = fileExt(state.file.name).toUpperCase() || 'FILE';
      chip = '<div class="file-chip" role="button" tabindex="0" data-act="open-file" title="打开本机解析结果">' +
        '<div class="fic">' + esc(ext.slice(0, 4)) + '</div><div style="min-width:0"><b>' + esc(state.file.name) + '</b><span>' + a.validRows + ' 条有效记录 · 本机已解析</span></div>' +
        '<button type="button" class="fc-x" data-act="clear-file" aria-label="清除文件">×</button></div>';
    }
    return '' +
      '<div class="s1-wrap">' +
        '<div class="s1-hero-art"><img src="assets/yanpan/yanpan-bg.webp" alt=""></div>' +
        '<div class="s1-head">' +
          '<div class="eyebrow">03 研判室 · 老板的研究桌</div>' +
          '<div class="h1">今天想弄明白<br>哪件事？</div>' +
          '<div class="sub">您不用懂模型。先看事实，再听人话结论，<br>最后自己拍板。</div>' +
          '<div class="s1-steps"><div class="s1-step"><i>1</i>先看事实</div><div class="arr">→</div><div class="s1-step"><i>2</i>请专家研判</div><div class="arr">→</div><div class="s1-step"><i>3</i>转 06 拍板</div></div>' +
        '</div>' +
        (pending ? '<button type="button" class="pending-banner" data-act="open-request" data-id="' + esc(pending.id) + '"><span class="dot" style="background:var(--amber)"></span><span><b>有 1 件专家请求在等凌哥响应</b> · 点击查看进度</span><span style="margin-left:auto">→</span></button>' : '') +
        studioBannerHtml() +
        '<div class="s1-cards">' +
          '<div class="card entry">' +
            '<div class="entry-h"><h3>数据里冒出的疑点</h3><span class="tag gold">3 件值得看</span></div>' +
            '<div class="desc">系统先替您盯着，只提出疑点，不替您下结论。</div>' +
            '<button type="button" class="clue" data-act="pems-focus" data-focus="flow"><span class="cnum">01</span><div><b>8F 能耗账对不上</b><span class="clue-sub">备用电源输出 ' + fmt(c.ups.power) + ' 千瓦，下游设备却计到 ' + fmt(c.pdu.power) + ' 千瓦</span></div><span class="arrow">→</span></button>' +
            '<button type="button" class="clue" data-act="pems-focus" data-focus="meters"><span class="cnum">02</span><div><b>1F 电表有盲区</b><span class="clue-sub">' + c.metersTotal + ' 只电表 ' + c.metersOffline + ' 只离线' + (c.maxCol ? '，' + c.maxCol.count + ' 只挂在同一个采集器上' : '') + '</span></div><span class="arrow">→</span></button>' +
            '<button type="button" class="clue" data-act="pems-focus" data-focus="battery"><span class="cnum">03</span><div><b>电池压差偏大</b><span class="clue-sub">健康度 ' + fmt(c.soh) + '%，单体压差 ' + fmt(c.delta) + ' 毫伏，值得查一查</span></div><span class="arrow">→</span></button>' +
            '<div class="footnote push">点任意一条就能开始；只提疑点，不替您下结论。</div>' +
          '</div>' +
          '<div class="card entry">' +
            '<div class="entry-h"><h3>我有个猜想</h3><span class="tag violet">您先说</span></div>' +
            '<div class="desc">不用懂数据，把心里的疑问说出来就行。</div>' +
            '<div class="hunch-box"><textarea id="ypHunch" maxlength="240" placeholder="“是不是夜班没人关空调，8F 电费才一直下不来？”">' + esc(state.hunch) + '</textarea><div class="hint">↳ 专家会帮您拆成能验证的问题</div></div>' +
            '<button type="button" class="btn primary" data-act="verify-hunch">开始验证 <span style="font-size:15px">→</span></button>' +
            '<div class="footnote">说错了也没关系：专家会告诉您哪条猜想不成立。</div>' +
          '</div>' +
          '<div class="card entry">' +
            '<div class="entry-h"><h3>上传一份文件</h3><span class="tag plain">本机先看</span></div>' +
            '<div class="desc">Excel、CSV 都行，文件只先在本机解析。</div>' +
            '<div class="upload-zone" data-act="pick-file" role="button" tabindex="0"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5"/><path d="M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15"/></svg><b>把文件拖到这里</b><span>需要专家研判时，会先问您同不同意</span></div>' +
            '<div class="footnote" style="margin-top:8px;text-align:center">支持 Excel（.xlsx）、CSV；旧版 .xls 请先另存</div>' +
            chip +
            '<div class="footnote push">' + (state.file ? '原始明细只在本机浏览器解析，不上传。' : '原始明细不会放到公开页面；解析只在本机浏览器完成。') + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="s1-bottom">' +
          '<div class="promise"><span class="dot"></span><span><b>只读观察</b> · 不控制设备 · 不替代正式告警 · 专家研判只在您点击后开始</span></div>' +
          '<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><button type="button" class="demo-link" data-act="go" data-href="#/demo/report">先看看专家报告示例 →</button><span class="footnote">PEMS 快照 ' + esc(c.capShort) + ' · 只读数据</span></div>' +
        '</div>' +
      '</div>';
  }

  /* ---------- HTML：本机基础研判（PEMS） ---------- */
  function pemsHtml() {
    var c = ctx();
    var fm = focusMeta();
    if (state.pemsError) {
      return '<div class="file-empty"><b>PEMS 快照读取失败</b><span>' + esc(state.pemsError) + '</span><button type="button" class="btn primary" data-act="retry-load">重新读取</button></div>';
    }
    var meterCols = c.colEntries.map(function (x) {
      var w = Math.max(8, Math.round(x.count / c.colMax * 100));
      return '<div class="colbar"><span class="cn">' + esc(x.name) + '</span><div class="track"><div class="fill" style="width:' + w + '%"></div></div><b>' + x.count + '</b></div>';
    }).join('');
    var dots = '';
    for (var di = 0; di < 91; di++) {
      if (di < 73) dots += '<i></i>';
      else if (di < 81) dots += '<i class="spare"></i>';
      else dots += '<i class="off"></i>';
    }
    var pueJump = c.pueLatest != null && c.pueNow != null && Math.abs(c.pueLatest - c.pueNow) >= 0.01;
    var pueV = pueJump
      ? fmt(c.pueNow) + ' <small>→</small> ' + fmt(c.pueLatest)
      : fmt(c.pueNow);
    var pueNote = pueJump
      ? esc(c.capLabel) + ' 与 ' + esc(c.pueEndLabel || '后一时点') + ' 两次快照；单点不能当节能成绩。'
      : '仅有一份快照；需要连续历史才能判断趋势。';
    var meterBlindNote = c.maxCol
      ? (c.metersOffline + ' 只离线里，' + c.maxCol.count + ' 只都挂在' + c.maxCol.name + '。先修它，一次能补回大半盲区。')
      : '先核清离线清单和采集器分布，再决定先修哪一路。';
    return '' +
      '<button type="button" class="back" data-act="home">← 换个问题</button>' +
      '<div class="qhead">' +
        '<div><div class="eyebrow">本机先看清事实 · 不替您下结论</div><div class="h2">' + esc(fm.title) + '</div><div class="meta">' + esc(fm.meta) + '</div></div>' +
        '<div class="qhead-right"><span class="tag gold">有 3 处还没核准</span><button type="button" class="btn primary" data-act="open-expert" data-source="pems">请专家研判 <span style="font-size:15px">→</span></button></div>' +
      '</div>' +
      '<div class="grid3">' +
        '<div class="card stat warn"><div class="k"><span>同一时刻，两条账差多少</span><span class="tag red">对不上</span></div><div class="v">' + fmt(c.ups.power) + ' <small>千瓦</small><span style="color:var(--dim);font-size:18px;margin:0 7px">→</span>' + fmt(c.pdu.power) + ' <small>千瓦</small></div><div class="d">备用电源输出，对上下游设备计量；到底哪条准，还没核清。</div></div>' +
        '<div class="card stat cyan"><div class="k"><span>今晚 PUE 变了几次</span><span class="tag plain">瞬时值</span></div><div class="v">' + pueV + '</div><div class="d">' + pueNote + '</div></div>' +
        '<div class="card stat red"><div class="k"><span>1F 电表在线情况</span><span class="tag red">' + c.metersOffline + ' 只离线</span></div><div class="v">' + c.metersOnline + ' <small>/ ' + c.metersTotal + ' 只在线</small></div><div class="d">离线集中在' + (c.maxCol ? esc(c.maxCol.name) + '：' + c.maxCol.count + ' 只' : '少数采集器') + '；其余 ' + Math.max(0, c.metersOffline - (c.maxCol ? c.maxCol.count : 0)) + ' 只分散在其他采集器。</div></div>' +
      '</div>' +
      '<div class="s2-mid">' +
        '<div class="card panel">' +
          '<div class="panel-h"><h3>8F 能流：账差在哪一段？</h3><span class="note">单位：千瓦 · 同一快照 ' + esc(c.capLabel) + '</span></div>' +
          '<div class="flowviz">' +
            '<div class="flownode"><span class="fn-k">市电进线</span><span class="fn-v">' + fmt(c.grid.power) + '<small>千瓦</small></span><span class="fn-d">' + fmt(c.grid.voltage, '--') + ' 伏 · ' + fmt(c.grid.hz, '--') + ' 赫兹</span></div>' +
            '<div class="flow-arrow">→</div>' +
            '<div class="flownode warn"><span class="fn-k">备用电源输出</span><span class="fn-v">' + fmt(c.ups.power) + '<small>千瓦</small></span><span class="fn-d">负载率 ' + fmt(c.ups.load_rate) + '% · ' + fmt(c.ups.rated_kva) + ' 千伏安</span></div>' +
            '<div class="flow-arrow">→</div>' +
            '<div class="flownode bad"><span class="fn-k">下游配电计量</span><span class="fn-v">' + fmt(c.pdu.power) + '<small>千瓦</small></span><span class="fn-d">' + esc(c.pdu.branches || '--') + ' 支路在用</span></div>' +
            '<div class="flow-arrow">→</div>' +
            '<div class="flownode"><span class="fn-k">信息设备负载</span><span class="fn-v">' + fmt(c.it.power) + '<small>千瓦</small></span><span class="fn-d">' + fmt(c.it.cabinet_count, '--') + ' 个机柜</span></div>' +
          '</div>' +
          '<div class="flow-gap"><span class="tag red">账差</span><span>备用电源到下游设备，差 <b>' + fmt(c.gap) + ' 千瓦</b>；同屏还有损耗 ' + fmt(c.flow.ups_loss) + ' 千瓦、整流效率 ' + fmt(c.flow.rectifier_efficiency) + '%。先别把它当“设备坏了”，也可能是口径或公式问题。</span></div>' +
        '</div>' +
        '<div class="card panel">' +
          '<div class="panel-h"><h3>1F 电表盲区：先修哪里？</h3><span class="note">' + c.metersTotal + ' 只电表 · ' + c.metersOffline + ' 只离线</span></div>' +
          '<div class="dots-wrap"><div class="dotgrid" aria-hidden="true">' + dots + '</div><div class="colbars">' + meterCols + '<div class="legend"><span><i style="background:rgba(94,208,240,.8)"></i>在线 ' + c.metersOnline + '（含备用 8）</span><span><i style="background:rgba(255,123,114,.9)"></i>离线 ' + c.metersOffline + '</span><span><i style="background:rgba(239,191,119,.55)"></i>备用 8</span></div></div></div>' +
          '<div style="font-size:11px;color:var(--muted);line-height:1.5;margin-top:11px">' + meterBlindNote + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="s2-bottom">' +
        '<div class="card human"><div class="who"><span class="dot" style="background:var(--cyan)"></span>本机统计用大白话说 <span class="tag plain" style="margin-left:6px">只描述 · 不诊断</span></div><p>“8 楼机房今晚的账对不上，1 楼还有 ' + c.metersOffline + ' 只电表失联。<b>在这些数核清之前，不建议拿它们算节能收益，更不建议急着批改造预算。</b>”</p></div>' +
        '<div class="card cant"><h4>现在还不能下什么结论</h4><ul><li>不能直接说“整流效率 ' + fmt(c.flow.rectifier_efficiency) + '% 是设备坏了”——也可能是口径问题</li><li>不能拿 ' + fmt(c.pueNow) + ' 说机房很省电——PUE 今晚跳到过 ' + fmt(c.pueLatest) + '</li><li>不能凭一次快照算一年省多少钱——缺连续历史；告警 ' + (c.alarmTotal || '--') + ' 条里还有 ' + c.alarmPending + ' 条待确认</li></ul></div>' +
      '</div>' +
      '<div class="s2-cta"><div class="footnote">下一步：请专家回答“' + esc(fm.expertQ) + '” · 专家分析在火山引擎云端运行，本机不留算法</div><button type="button" class="btn gold" data-act="open-expert" data-source="pems">请专家回答：先做什么？ <span style="font-size:15px">→</span></button></div>';
  }

  /* ---------- HTML：文件基础研判 ---------- */
  /* ---------- 本机可视化图表（全部由代码按汇总统计精确绘制） ---------- */
  function vizComboSvg(monthly, total) {
    if (!monthly || !monthly.length) return '';
    var W = 800, H = 208, L = 38, R = 44, T = 22, B = 28;
    var pw = W - L - R, ph = H - T - B;
    var maxC = 0;
    monthly.forEach(function (m) { if (m.count > maxC) maxC = m.count; });
    maxC = Math.max(2, Math.ceil(maxC / 2) * 2);
    var slot = pw / monthly.length, bw = Math.min(46, slot * 0.42);
    var cum = 0, dots = [];
    var bars = monthly.map(function (m, i) {
      var x = L + slot * i + (slot - bw) / 2;
      var h = Math.max(2, m.count / maxC * ph);
      var y = T + ph - h;
      cum += m.count;
      var pct = total ? Math.round(cum / total * 100) : 0;
      var dx = L + slot * (i + 0.5), dy = T + ph - (total ? (cum / total) * ph : 0);
      dots.push({ x: dx, y: dy, pct: pct, label: m.label, count: m.count });
      return '<g class="vz-col"><title>' + esc(m.label + '：' + m.count + ' 条') + '</title>' +
        '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="5" fill="url(#vzBar)"/>' +
        '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (y - 6).toFixed(1) + '" text-anchor="middle" class="vz-num">' + m.count + '</text>' +
        '<text x="' + dx.toFixed(1) + '" y="' + (H - 9) + '" text-anchor="middle" class="vz-axis">' + esc(m.label) + '</text></g>';
    }).join('');
    var grid = '';
    [0, 0.5, 1].forEach(function (f) {
      var y = T + ph - ph * f;
      grid += '<line x1="' + L + '" y1="' + y.toFixed(1) + '" x2="' + (W - R) + '" y2="' + y.toFixed(1) + '" class="vz-grid"/>' +
        '<text x="' + (L - 7) + '" y="' + (y + 3.5).toFixed(1) + '" text-anchor="end" class="vz-axis">' + Math.round(maxC * f) + '</text>' +
        '<text x="' + (W - R + 7) + '" y="' + (y + 3.5).toFixed(1) + '" text-anchor="start" class="vz-axis">' + Math.round(100 * f) + '%</text>';
    });
    var poly = dots.map(function (d) { return d.x.toFixed(1) + ',' + d.y.toFixed(1); }).join(' ');
    var line = '<polyline points="' + poly + '" fill="none" stroke="#efbf77" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>';
    var dotsHtml = dots.map(function (d) {
      return '<g><title>' + esc('截至 ' + d.label + '：累计 ' + d.pct + '%（' + d.count + ' 条）') + '</title>' +
        '<circle cx="' + d.x.toFixed(1) + '" cy="' + d.y.toFixed(1) + '" r="3.6" fill="#0b131b" stroke="#f3c886" stroke-width="2.2"/></g>';
    }).join('');
    return '<svg class="vz-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="每月记录数（柱）与累计占比（折线）">' +
      '<defs><linearGradient id="vzBar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#78dcf3"/><stop offset="1" stop-color="#1f7898"/></linearGradient></defs>' +
      grid + bars + line + dotsHtml + '</svg>';
  }
  var VIZ_COLORS = ['#5ed0f0', '#efbf77', '#6bd6a0', '#b8a4ff', '#ff9d7a', '#7f95a8'];
  function donutItems(a) {
    if (!a.topSegment) return [];
    var opts = a.topSegment.options || [];
    var total = a.validRows, sum = 0, items = [];
    opts.forEach(function (o) { items.push({ value: o.value, count: o.count }); sum += o.count; });
    if (sum < total) items.push({ value: '其他 / 未填', count: total - sum });
    if (items.length > 6) {
      var head = items.slice(0, 5), used = 0;
      head.forEach(function (x) { used += x.count; });
      head.push({ value: '其他', count: total - used });
      items = head;
    }
    return items;
  }
  function vizDonutSvg(items, total) {
    var Cx = 78, Cy = 78, R = 52, SW = 21, size = 156;
    var circ = 2 * Math.PI * R, acc = 0, segs = '';
    items.forEach(function (it, i) {
      var len = circ * (it.count / total);
      var gap = Math.min(3, len * 0.14);
      var dash = Math.max(0.8, len - gap);
      segs += '<circle cx="' + Cx + '" cy="' + Cy + '" r="' + R + '" fill="none" stroke="' + VIZ_COLORS[i % VIZ_COLORS.length] +
        '" stroke-width="' + SW + '" stroke-dasharray="' + dash.toFixed(2) + ' ' + (circ - dash).toFixed(2) + '" stroke-dashoffset="' + (-acc).toFixed(2) +
        '" transform="rotate(-90 ' + Cx + ' ' + Cy + ')"><title>' + esc(it.value + '：' + it.count + ' 条（' + Math.round(it.count / total * 100) + '%）') + '</title></circle>';
      acc += len;
    });
    return '<svg class="donut-svg" viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="分类构成环形图">' + segs +
      '<text x="' + Cx + '" y="' + (Cy - 1) + '" text-anchor="middle" class="donut-num">' + total + '</text>' +
      '<text x="' + Cx + '" y="' + (Cy + 15) + '" text-anchor="middle" class="donut-sub">条记录</text></svg>';
  }
  function vizFunnelSvg(a) {
    var total = a.validRows;
    var s2;
    if (a.keyword) s2 = { name: '提到 ' + a.keyword.label, count: a.keyword.count };
    else if (a.topSegment) s2 = { name: '填了「' + a.topSegment.name + '」', count: a.topSegment.filled };
    else if (a.dateRange) s2 = { name: '带日期', count: a.dateRange.count };
    else s2 = { name: '可分类记录', count: total };
    var s3 = a.closureCol ? { name: a.closureCol.name + '有内容', count: a.closureCol.filled, missing: false } : { name: '处理结果', count: 0, missing: true };
    var s4 = a.acceptanceCol ? { name: a.acceptanceCol.name + '有记录', count: a.acceptanceCol.filled, missing: false } : { name: '验收 / 复发', count: 0, missing: true };
    var stages = [{ name: '有效记录', count: total }, { name: s2.name, count: s2.count }, { name: s3.name, count: s3.count, missing: s3.missing }, { name: s4.name, count: s4.count, missing: s4.missing }];
    var W = 360, H = 178, cx = 180, top = 9, rowH = 35, gap = 5, maxHalf = 52;
    var halves = stages.map(function (st) { return st.count > 0 ? Math.max(4, maxHalf * st.count / Math.max(1, total)) : 3; });
    var fills = ['url(#fnG1)', 'url(#fnG2)', '#b98a4a', 'none'];
    var el = '';
    stages.forEach(function (st, i) {
      var y = top + i * (rowH + gap);
      var wt = halves[i], wb = (i < stages.length - 1 ? halves[i + 1] : (st.count > 0 ? Math.max(3, wt * 0.86) : 3));
      var pct = total ? Math.round(st.count / total * 100) : 0;
      if (st.missing && st.count === 0) {
        el += '<rect x="' + (cx - 3) + '" y="' + y + '" width="6" height="' + rowH + '" rx="2" fill="none" stroke="#ff7b72" stroke-width="1.4" stroke-dasharray="3 3"/>';
      } else {
        var pts = (cx - wt) + ',' + y + ' ' + (cx + wt) + ',' + y + ' ' + (cx + wb) + ',' + (y + rowH) + ' ' + (cx - wb) + ',' + (y + rowH);
        el += '<polygon points="' + pts + '" fill="' + fills[i] + '" stroke="rgba(255,255,255,.08)" stroke-width="1"><title>' + esc(st.name + '：' + st.count + ' 条（' + pct + '%）') + '</title></polygon>';
      }
      var right = st.count + ' 条 · ' + pct + '%' + (st.missing && st.count === 0 ? ' · 表里没这列' : '');
      el += '<text x="' + (cx - maxHalf - 8) + '" y="' + (y + rowH / 2 + 3.5) + '" text-anchor="end" class="fn-label">' + esc(st.name) + '</text>' +
        '<text x="' + (cx + maxHalf + 8) + '" y="' + (y + rowH / 2 + 3.5) + '" text-anchor="start" class="fn-val' + (st.missing && st.count === 0 ? ' missing' : '') + '">' + esc(right) + '</text>';
    });
    return '<svg class="funnel-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="从记录到闭环的漏斗">' +
      '<defs><linearGradient id="fnG1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#79dcf4"/><stop offset="1" stop-color="#2b8eae"/></linearGradient>' +
      '<linearGradient id="fnG2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#59b9d4"/><stop offset="1" stop-color="#246f88"/></linearGradient></defs>' + el + '</svg>';
  }
  function fieldBarsHtml(a) {
    var cols = a.columns.filter(function (c) { return !c.isSequence; }).slice(0, 7);
    return '<div class="fb-list">' + cols.map(function (c) {
      var pct = Math.round(c.filled / a.validRows * 100);
      var cls = pct >= 99 ? 'ok' : (pct >= 60 ? 'warn' : 'bad');
      return '<div class="fb-row" title="' + esc(c.name + '：已填 ' + c.filled + ' / ' + a.validRows + '；缺失 ' + c.missing + ' 条') + '">' +
        '<span class="fb-name">' + esc(c.name) + '</span>' +
        '<div class="fb-track"><i class="fb-fill ' + cls + '" style="width:' + pct + '%"></i></div>' +
        '<span class="fb-val">' + c.filled + '/' + a.validRows + '<em class="' + cls + '">' + pct + '%</em></span></div>';
    }).join('') + '</div>';
  }

  function fileHtml() {
    var f = state.file, a = state.analysis;
    if (!f || !a) return fileEmptyHtml();
    var ext = fileExt(f.name) || 'FILE';
    var rangeV = a.dateRange ? esc(a.dateRange.min.slice(5)) + ' → ' + esc(a.dateRange.max.slice(5)) : '—';
    var rangeD = a.dateRange ? a.dateRange.days + ' 天 · ' + a.dateRange.count + ' 条带日期' : '未识别到日期列';
    var thirdV, thirdD, thirdTitle = a.keyword ? ('提到 ' + esc(a.keyword.label) + ' 的记录') : '平均字段填写率', thirdSub;
    if (a.keyword) { thirdV = a.keyword.count + ' <small>/ ' + a.validRows + ' 条</small>'; thirdD = '由记录文本自动计数，只作线索'; thirdSub = '自动计数'; }
    else { thirdV = a.integrity + ' <small>%</small>'; thirdD = '各字段平均已填比例，不代表数据质量好'; thirdSub = '基础体检'; }
    var k4;
    if (a.closureCol) {
      k4 = { v: a.closureCol.filled + ' <small>/ ' + a.validRows + ' 条</small>', title: '有' + esc(a.closureCol.name) + '的记录', d: '其余 ' + a.closureCol.missing + ' 条空/占位；有记录≠已闭环' };
    } else {
      k4 = { v: a.integrity + ' <small>%</small>', title: '平均字段填写率', d: '表里没有识别到处理结果列' };
    }
    var seg = a.topSegment;
    var segItems = donutItems(a);
    var segPct = seg ? Math.round(seg.count / a.validRows * 100) : 0;
    var donutLegend = segItems.map(function (it, i) {
      return '<div class="dl-row"><i style="background:' + VIZ_COLORS[i % VIZ_COLORS.length] + '"></i><span>' + esc(it.value) + '</span><b>' + it.count + ' 条</b><em>' + Math.round(it.count / a.validRows * 100) + '%</em></div>';
    }).join('');
    var donutBlock = seg
      ? '<div class="donut-wrap">' + vizDonutSvg(segItems, a.validRows) + '<div class="donut-legend">' + donutLegend + '</div></div>'
      : '<div class="viz-empty">没有适合画构成图的分类字段</div>';
    var comboBlock = a.monthly.length
      ? vizComboSvg(a.monthly, a.validRows)
      : '<div class="viz-empty">没有识别到日期列，暂不画月度趋势</div>';
    var funnelNote = a.closureCol
      ? '断点很清楚：「' + esc(a.closureCol.name) + '」' + a.closureCol.filled + ' / ' + a.validRows + ' 条有内容' + (a.acceptanceCol ? '；「' + esc(a.acceptanceCol.name) + '」' + a.acceptanceCol.filled + ' 条有记录。' : '；「验收 / 复发」这一列在表里不存在。')
      : '表里还没有「处理结果 / 验收」字段；专家会先帮你补数据口径。';
    var fieldsNote = a.missingWorst
      ? '缺失最多：<b>' + esc(a.missingWorst.name) + '</b>（' + a.missingWorst.missing + ' / ' + a.validRows + ' 条空或占位）。缺失≠没发生，只说明表里没写。'
      : '所有识别到的字段都已填写；仍需核对口径是否一致。';
    var colRows = a.columns.filter(function (c) { return !c.isSequence; }).map(function (c) {
      var miss = c.missing > 0;
      return '<tr><td><b>' + esc(c.name) + '</b></td><td class="num">' + c.filled + ' / ' + a.validRows + '</td><td class="num ' + (miss ? 'miss' : 'ok') + '">' + c.missing + '</td><td>' + esc(c.summary) + '</td></tr>';
    }).join('');
    var helpItems = [
      ['拆开反复出现的原因', '从流程、责任与协作找机制，不怪某个人'],
      ['给出先做什么、谁牵头', '多久交什么、什么条件下停，都能照着做'],
      ['证据不够就直说不能算', '不编概率、不编节省金额，算法留在云端']
    ].map(function (x) { return '<div class="help-item"><i></i><div><b>' + x[0] + '</b><span>' + x[1] + '</span></div></div>'; }).join('');
    return '<div class="file-page">' +
      '<button type="button" class="back" data-act="home">← 换个问题</button>' +
      '<div class="file-top">' +
        '<div><div class="eyebrow">本机先看清事实 · 不传云端</div><div class="h2" style="margin-top:5px">这份文件，先看出什么？</div><div class="meta" style="font-size:12px;color:var(--muted);margin-top:6px;line-height:1.5">本机浏览器解析 · 原始明细未上传 · 只留汇总统计 · ' + esc(dateTimeLabel(new Date())) + '</div></div>' +
        '<div class="file-actions"><div class="file-badge compact"><div class="fic">' + esc(ext.slice(0, 4)) + '</div><div style="min-width:0"><b title="' + esc(f.name) + '">' + esc(f.name) + '</b><span>' + fileSizeLabel(f.size) + (f.size ? ' · ' : '') + a.validRows + ' 条有效记录 · 本机读取</span></div></div><button type="button" class="btn gold" data-act="open-expert" data-source="file">请专家分析这份数据 <span style="font-size:15px">→</span></button></div>' +
      '</div>' +
      '<div class="file-kpis">' +
        '<div class="card stat cyan"><div class="k"><span>有效记录</span><span class="tag green">已跳过空行</span></div><div class="v">' + a.validRows + ' <small>条</small></div><div class="d">已排除标题与预编号空行</div></div>' +
        '<div class="card stat warn"><div class="k"><span>时间跨度</span><span class="tag plain">最早 → 最晚</span></div><div class="v">' + rangeV + '</div><div class="d">' + esc(rangeD) + '</div></div>' +
        '<div class="card stat ' + (a.keyword ? 'cyan' : 'warn') + '"><div class="k"><span>' + thirdTitle + '</span><span class="tag ' + (a.keyword ? 'red' : 'plain') + '">' + thirdSub + '</span></div><div class="v">' + thirdV + '</div><div class="d">' + thirdD + '</div></div>' +
        '<div class="card stat red"><div class="k"><span>' + k4.title + '</span><span class="tag red">闭环线索</span></div><div class="v">' + k4.v + '</div><div class="d">' + k4.d + '</div></div>' +
      '</div>' +
      '<div class="viz-grid">' +
        '<div class="card panel viz-panel vz-combo"><div class="panel-h"><h3>按月看，记录有没有变多</h3><div class="viz-legend"><span><i class="lg-bar"></i>每月条数</span><span><i class="lg-line"></i>累计占比</span></div></div>' + comboBlock + '<div class="file-note">柱=每月记录数；折线=累计占全部记录比例。样本仅 ' + a.validRows + ' 条，月度起落只作描述，不能直接当改善/恶化趋势。</div></div>' +
        '<div class="card panel viz-panel vz-donut"><div class="panel-h"><h3>' + (seg ? esc(seg.name) + '构成' : '分类构成') + '</h3><span class="note">按记录数</span></div>' + donutBlock + '<div class="file-note">' + (seg ? '「' + esc(seg.name) + '」共 ' + seg.distinct + ' 类，' + esc(seg.value) + '占 ' + segPct + '%。只描述分布，不评价好坏。' : '换个带工段、类别或部门的字段，就能画构成。') + '</div></div>' +
        '<div class="card panel viz-panel vz-funnel"><div class="panel-h"><h3>从记录到闭环，漏在哪</h3><span class="note">漏斗</span></div>' + vizFunnelSvg(a) + '<div class="file-note">' + funnelNote + '</div></div>' +
        '<div class="card panel viz-panel vz-fields"><div class="panel-h"><h3>字段填写体检</h3><span class="viz-legend"><span><i class="lg-ok"></i>已填</span><span><i class="lg-miss"></i>缺失</span></span></div>' + fieldBarsHtml(a) + '<div class="file-note">' + fieldsNote + '</div><details class="field-details"><summary>展开 ' + a.columns.filter(function (c) { return !c.isSequence; }).length + ' 列明细表</summary><div class="fd-table"><table class="file-cols"><thead><tr><th>字段</th><th>已填</th><th>缺失</th><th>主要看点</th></tr></thead><tbody>' + colRows + '</tbody></table></div></details></div>' +
        '<div class="card panel viz-panel vz-help"><div class="panel-h"><h3>接下来，专家能帮什么</h3><span class="note">老板版结果</span></div><div class="help-list">' + helpItems + '</div><div style="margin-top:auto;display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button type="button" class="btn ghost sm" data-act="go" data-href="#/demo/mechanism">看组织与人示例 →</button><button type="button" class="btn gold sm" data-act="open-expert" data-source="file">请专家分析 →</button></div><div class="file-note" style="margin-top:7px">算法与模型只在火山引擎云端运行；本机不保留算法。</div></div>' +
      '</div>' +
      '<div class="s2-bottom file-bottom">' +
        '<div class="card human"><div class="who"><span class="dot" style="background:var(--cyan)"></span>本机统计用大白话说 <span class="tag plain" style="margin-left:6px">只描述 · 不诊断</span></div><p>' + esc(fileSummaryText(a)) + '</p></div>' +
        '<div class="card cant"><h4>现在还不能下什么结论</h4><ul>' +
          '<li>不能拿这份记录判断哪道工序最危险——记录不等于全量</li>' +
          '<li>不能直接评价个人或部门——关键闭环字段还有缺失</li>' +
          '<li>不能把月度起落当改善趋势——样本仅 ' + a.validRows + ' 条</li>' +
        '</ul></div>' +
      '</div>' +
    '</div>';
  }

  /* ---------- 专家高级分析：只写 3 个问题 ---------- */
  function openStudioAdvanced(fileId, prefill) {
    if (!window.YutaiStudio) { toast('页面未加载，请刷新重试。'); return; }
    var pending = getPending();
    if (pending) {
      toast('已有一个问题在等凌哥工作台回复。');
      location.hash = '#/waiting/' + encodeURIComponent(pending.id);
      return;
    }
    var fid = fileId || state.studioFile || 'pdf';
    var info = window.YutaiStudio.fileInfo(fid);
    var vals = (prefill || []).slice(0, 3);
    state.studioFile = info.id;
    state.modal = { source: 'studio', studioAsk: true, fileId: info.id };
    var rows = [0, 1, 2].map(function (i) {
      return '<div class="st-qrow"><span class="st-qnum">' + (i + 1) + '</span><textarea id="stAsk' + (i + 1) + '" class="st-qta" rows="2" maxlength="600" placeholder="' + esc(info.placeholders[i]) + '">' + esc(vals[i] || '') + '</textarea></div>';
    }).join('');
    var root = $('#ypModalRoot');
    root.innerHTML = '<div class="yp-modal-overlay open" data-act="modal-overlay">' +
      '<div class="yp-modal st-ask-modal" role="dialog" aria-modal="true" aria-labelledby="stAskTitle">' +
        '<div class="st-ask-top"><div><div class="eyebrow">专家高级分析</div><h2 id="stAskTitle">写下 3 个问题</h2><div class="st-ask-file">针对 <b>' + esc(info.name) + '</b> · 只分析这一份材料</div></div>' +
        '<button type="button" class="modal-close" data-act="modal-close" aria-label="关闭"><svg><use href="#i-x"/></svg></button></div>' +
        '<div class="st-qlist">' + rows + '</div>' +
        '<div class="st-ask-foot"><span class="st-ask-count" id="stAskCount">已写 0 / 3 个问题</span><div class="st-ask-actions"><button type="button" class="st-ask-cancel" data-act="modal-close">取消</button><button type="button" class="st-ask-send" data-act="expert-confirm" id="ypExpertConfirm" disabled>发给凌哥工作台 →</button></div></div>' +
      '</div></div>';
    document.body.style.overflow = 'hidden';
    setTimeout(function () { updateStudioAskState(); var f = $('#stAsk1'); if (f && f.focus) f.focus(); }, 30);
  }
  function studioQuestions() {
    return [1, 2, 3].map(function (i) { var e = $('#stAsk' + i); return e ? String(e.value || '').trim() : ''; }).filter(Boolean);
  }
  function updateStudioAskState() {
    var n = studioQuestions().length;
    var cnt = $('#stAskCount');
    if (cnt) cnt.textContent = '已写 ' + n + ' / 3 个问题';
    var btn = $('#ypExpertConfirm');
    if (btn && state.modal && state.modal.studioAsk) btn.disabled = n === 0;
  }
  function studioWaitingHtml(req) {
    var info = window.YutaiStudio ? window.YutaiStudio.fileInfo(req.fileId) : { id: 'pdf', name: '本份材料' };
    var qs = req.questions && req.questions.length ? req.questions : [req.question];
    var st = req.status || 'pending';
    var title = st === 'accepted' ? '凌哥工作台已收到，正在回复' : (st === 'rejected' ? '这次暂时没有回复' : (st === 'error' ? '这次没有收到回复' : '已发给凌哥工作台，等待回复'));
    var sub = st === 'pending' ? '收到回复后会自动显示在这里。' : (st === 'accepted' ? '回复完成后会自动显示在这里。' : '可以修改问题后再发一次。');
    var spin = (st === 'pending' || st === 'accepted') ? '<div class="st-wait-spin"><i></i>等待凌哥工作台回复</div>' : '';
    var qhtml = qs.map(function (q, i) { return '<div><i>' + (i + 1) + '</i><span>' + esc(q) + '</span></div>'; }).join('');
    var actions = '';
    if (st === 'pending' || st === 'rejected' || st === 'error') {
      actions = '<button type="button" class="st-wait-btn" data-act="withdraw-request" data-id="' + esc(req.id) + '">撤回问题</button><button type="button" class="st-wait-btn" data-act="edit-request" data-id="' + esc(req.id) + '">改一改问题</button>';
    } else {
      actions = '<button type="button" class="st-wait-btn" data-act="go" data-href="#/studio/expert/' + esc(info.id) + '">回到专家分析</button>';
    }
    return '<div class="st-wait">' +
      '<button type="button" class="back" data-act="back-source" data-source="studio" style="margin-bottom:10px">← 回到专家分析</button>' +
      '<div class="st-wait-card">' +
        '<div class="st-wait-ic">' + (st === 'pending' || st === 'accepted' ? '···' : '—') + '</div>' +
        '<h2>' + esc(title) + '</h2><p>' + esc(sub) + '</p>' + spin +
        '<div class="st-wait-qs">' + qhtml + '</div>' +
        '<div class="st-wait-meta">针对《' + esc(info.name) + '》 · 提交于 ' + esc(timeLabel(req.createdAt)) + '</div>' +
        '<div class="st-wait-actions">' + actions + '</div>' +
      '</div></div>';
  }

  /* ---------- HTML：专家确认弹窗 ---------- */
  function openExpertModal(source, overrideQuestion) {
    if (source !== 'file' && source !== 'studio') source = 'pems';
    if (source === 'file' && !state.analysis) { toast('先上传一份 Excel 或 CSV，再请专家分析。'); return; }
    var pending = getPending();
    if (pending) {
      toast('已有一件专家请求在等凌哥响应；先撤回或等它完成。');
      location.hash = '#/waiting/' + encodeURIComponent(pending.id);
      return;
    }
    var c = ctx();
    var fm = focusMeta();
    var question, scopeText, scopeChips, scopeBullets, focus = 'flow', custom = false;
    if (source === 'studio') {
      focus = 'studio'; custom = !!overrideQuestion;
      question = overrideQuestion || (window.YutaiStudio ? window.YutaiStudio.question() : '基于李国强工作室三季报 3 份材料，请做专家高级分析。');
      scopeText = '李国强工作室 · 三季报 3 份材料本机解析汇总（示例数据，原始文件未上传）';
      scopeChips = ['营收 8.42 亿 / +12.4%', '毛利率 28.6% / -4.2pct', '经营利润 7,180 万 / -8.1%', '应收周转 96 天 / +25 天', '3 份材料 · 不算原始明细'];
      scopeBullets = [
        '三季报 3 份材料（2026Q3经营分析报告.pdf、三季度财务明细.xlsx、10月经营例会纪要.docx）的本机解析汇总',
        '核心指标、季度趋势、收入结构、利润拆解、订单与回款、4 条证据摘要',
        '不含原始 PDF / Excel / Word 正文与明细；当前页面为示例数据，正式使用前需替换真实原件汇总'
      ];
    } else if (source === 'file') {
      var a = state.analysis;
      var fn = (state.file && state.file.name) || a.fileName;
      question = '这份《' + fn + '》（' + a.validRows + ' 条有效记录）说明了什么？先做什么？';
      scopeText = '文件汇总：' + fn + ' · ' + a.validRows + ' 条有效记录 · 仅汇总指标';
      scopeChips = ['有效记录 ' + a.validRows, '字段缺失', '集中项统计', a.keyword ? (a.keyword.label + ' 提及 ' + a.keyword.count + ' 条') : '基础分布'];
      scopeBullets = [
        '本机生成的汇总：记录数、字段缺失、集中项与关键词计数',
        '与本次问题相关的表头和统计结果',
        '不含原始明细；除非您之后另行确认，原始文件留在本机'
      ];
    } else {
      focus = fm.key; custom = !!fm.custom;
      question = overrideQuestion || fm.expertQ;
      if (overrideQuestion) { focus = 'flow'; custom = true; }
      scopeText = 'PEMS 摘要：8F 能流 + 1F 电表 + 告警 + 电池健康（只读）';
      scopeChips = ['8F 能流', '1F 电表', '告警摘要', '电池健康'];
      scopeBullets = [
        '8F 能流汇总（市电 ' + fmt(c.grid.power) + '、备用电源 ' + fmt(c.ups.power) + '、下游配电 ' + fmt(c.pdu.power) + '、设备负载 ' + fmt(c.it.power) + ' 千瓦）',
        '1F 电表在线 / 离线数量、采集器分布（' + c.metersOnline + '/' + c.metersTotal + ' 在线，' + c.metersOffline + ' 离线）',
        '告警与电池健康摘要（告警 ' + (c.alarmTotal || '--') + ' 条，待确认 ' + c.alarmPending + '；健康度 ' + fmt(c.soh) + '%，压差 ' + fmt(c.delta) + ' 毫伏）'
      ];
    }
    var used = usedThisMonth();
    var ordinal = used + 1;
    var rule = quotaRule(ordinal);
    state.modal = { source: source, question: question, scopeText: scopeText, scopeChips: scopeChips, focus: focus, custom: custom, ordinal: ordinal, rule: rule };
    var rowCls = rule.kind === 'paid' ? ' paid' : (rule.kind === 'confirm' ? ' wait' : '');
    var ackHtml = rule.requireAck
      ? '<label class="bill-ack"><input type="checkbox" id="ypBillAck"><span><b>我已知晓：本次为第 ' + ordinal + ' 次专家分析，按次计费。</b>金额以凌哥工作台确认为准；凌哥不接单不扣费，不默默扣钱。</span></label>'
      : '';
    var modalEyebrow = source === 'studio' ? '专家高级分析 · 仅此一步送凌哥工作台决定' : '专家分析 · 先送凌哥工作台确认';
    var modalTitle = source === 'studio' ? '请专家做高级分析（路径推演 · 情景模拟 · 机制诊断）' : '请专家来分析这一件事';
    var modal = '' +
      '<div class="yp-modal" role="dialog" aria-modal="true" aria-labelledby="ypModalTitle">' +
        '<div class="modal-top"><div><div class="eyebrow">' + modalEyebrow + '</div><h2 id="ypModalTitle">' + modalTitle + '</h2></div><button type="button" class="modal-close" data-act="modal-close" aria-label="关闭"><svg><use href="#i-x"/></svg></button></div>' +
        '<div class="modal-q"><span>要回答的问题</span>“' + esc(question) + '”</div>' +
        '<div class="quota-row' + rowCls + '"><span><b>' + esc(rule.tag) + '</b> · ' + esc(rule.sub) + '</span><span class="qr-right">' + esc(rule.note) + '</span></div>' +
        '<div class="flowline"><span class="fl"><i>1</i>您确认送出</span><span class="arr">→</span><span class="fl hot"><i>2</i>凌哥工作台响应</span><span class="arr">→</span><span class="fl"><i>3</i>凌哥愿意接单</span><span class="arr">→</span><span class="fl"><i>4</i>火山引擎开始分析</span><span class="arr">→</span><span class="fl"><i>5</i>结果推送到这里</span></div>' +
        '<div class="modal-cols">' +
          '<div class="modal-box"><h4>会送出什么</h4><ul>' + scopeBullets.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul><div class="scope-chips">' + scopeChips.map(function (cchip) { return '<span class="chip">' + esc(cchip) + '</span>'; }).join('') + '</div></div>' +
          '<div class="modal-box neg"><h4>不会送出什么</h4><ul><li>内网地址和账号</li><li>设备控制权限——这里永远只读</li><li>与本问题无关的文件或明细' + ((source === 'file' || source === 'studio') ? '；不送原始 PDF / Excel / Word 正文' : '') + '</li></ul><div style="font-size:10.5px;color:var(--dim);line-height:1.5;margin-top:10px">只用于本次研判，不自动转发，不自动派单。</div></div>' +
        '</div>' +
        '<div class="expert-does"><div class="ed"><b>1 · 找原因</b><span>分清是口径问题、流程问题，还是设备问题</span></div><div class="ed"><b>2 · 排先后</b><span>告诉您先做什么、后做什么、什么情况停</span></div><div class="ed"><b>3 · 把各种可能算一遍</b><span>数据够才算；不够就直说，不编数字</span></div></div>' +
        ackHtml +
        '<div class="modal-foot"><div class="note">' + (source === 'studio' ? '四层分析已在本页直接呈现；点确认只发起「高级推演」，先送到凌哥工作台决定接不接，不立刻调用火山引擎；<br>' : '点确认后先送到凌哥工作台，不立刻调用火山引擎；<br>') + (devFreeMode() ? '开发阶段免费响应、不限次数；' : '不扣次数；') + '只有凌哥愿意接单，火山引擎才开始分析，算法与模型都在云端运行。</div><div class="modal-actions"><button type="button" class="btn ghost" data-act="modal-close">先不请</button><button type="button" class="btn gold" data-act="expert-confirm" id="ypExpertConfirm"' + (rule.requireAck ? ' disabled' : '') + '>确认，送到凌哥工作台 →</button></div></div>' +
      '</div>';
    var root = $('#ypModalRoot');
    root.innerHTML = '<div class="yp-modal-overlay open" data-act="modal-overlay">' + modal + '</div>';
    document.body.style.overflow = 'hidden';
    setTimeout(function () {
      var focusEl = $('#ypBillAck') || $('#ypExpertConfirm');
      if (focusEl && focusEl.focus) focusEl.focus();
    }, 30);
  }
  function closeModal() {
    var root = $('#ypModalRoot');
    if (root) root.innerHTML = '';
    state.modal = null;
    document.body.style.overflow = '';
  }
  function submitExpertRequest() {
    if (!state.modal) return;
    var m = state.modal;
    if (m.studioAsk) {
      var qs = studioQuestions();
      if (!qs.length) { toast('先写下至少一个问题。'); return; }
      var pendingS = getPending();
      if (pendingS) { closeModal(); location.hash = '#/waiting/' + encodeURIComponent(pendingS.id); return; }
      var infoS = window.YutaiStudio.fileInfo(m.fileId || state.studioFile || 'pdf');
      var reqS = {
        id: newRequestId(),
        question: qs.map(function (q, i) { return (i + 1) + '. ' + q; }).join('\n'),
        questions: qs,
        source: 'studio',
        fileId: infoS.id,
        scope: '李国强工作室 · ' + infoS.name + '（示例数据，原始文件未上传）',
        focus: 'advanced',
        custom: true,
        ordinal: 1,
        billing: '',
        billingAck: false,
        createdAt: new Date().toISOString(),
        status: 'pending',
        transport: 'local'
      };
      var arrS = readRequests();
      arrS.unshift(reqS);
      writeRequests(arrS);
      dispatchRequest(reqS);
      closeModal();
      updateTopbar();
      location.hash = '#/waiting/' + encodeURIComponent(reqS.id);
      return;
    }
    if (m.rule.requireAck) {
      var ack = $('#ypBillAck');
      if (!ack || !ack.checked) { toast('本次按次计费，请先勾选确认后再送出。'); return; }
    }
    var pending = getPending();
    if (pending) { closeModal(); location.hash = '#/waiting/' + encodeURIComponent(pending.id); return; }
    var req = {
      id: newRequestId(),
      question: m.question,
      source: m.source,
      scope: m.scopeText,
      focus: m.focus,
      custom: m.custom,
      ordinal: m.ordinal,
      billing: m.rule.billing,
      billingAck: !!m.rule.requireAck,
      createdAt: new Date().toISOString(),
      status: 'pending',
      transport: 'local'
    };
    var arr = readRequests();
    arr.unshift(req);
    writeRequests(arr);
    dispatchRequest(req);
    closeModal();
    updateTopbar();
    location.hash = '#/waiting/' + encodeURIComponent(req.id);
  }

  /* ---------- HTML：等凌哥响应 ---------- */
  function waitingHtml(req) {
    if (req.status === 'done' && req.result) {
      setTimeout(function () { location.hash = '#/report/' + encodeURIComponent(req.id); }, 0);
      return '<div class="yp-loading"><div class="yp-skeleton"></div></div>';
    }
    if (req.source === 'studio') return studioWaitingHtml(req);
    var c = ctx();
    var st = req.status || 'pending';
    var used = usedThisMonth();
    var ordinal = req.ordinal || (used + 1);
    var relay = req.transport === 'relay';
    var demoEligible = canDemoAccept(req) && !relay;
    var backendMissing = !relay;
    var srcName = req.source === 'studio' ? '李国强工作室 · 3 份材料' : (req.source === 'file' ? '上传文件' : 'PEMS 只读快照');
    var step1Cls = 'done', step2Cls = (st === 'pending' || st === 'rejected') ? 'now' : (st === 'error' ? 'done' : 'done'), step3Cls = (st === 'accepted' || st === 'error') ? 'now' : (st === 'done' ? 'done' : ''), step4Cls = st === 'done' ? 'done' : '';
    var step2Status = st === 'rejected' ? '凌哥暂不接单' : (st === 'pending' ? '等待凌哥点头' : '凌哥已愿意接单');
    var step3Status = st === 'accepted' ? '分析中' : (st === 'done' ? '已完成' : (st === 'error' ? '分析出错' : '未开始'));
    var heading = st === 'rejected' ? '凌哥暂不接单，本次不扣次数' : (st === 'error' ? '云端专家引擎这次没跑通，本次不扣次数' : (st === 'accepted' ? '凌哥已接单，火山引擎正在分析' : (relay ? '已送到凌哥工作台，等凌哥点头' : '请求已记录，等凌哥工作台点头')));
    var submeta = '问题：' + req.question + ' · 请求编号 ' + req.id + ' · ' + dateTimeLabel(req.createdAt) + ' · 只读' + (req.progressNote ? ' · ' + req.progressNote : '');
    var noteB = st === 'rejected' ? '本次没有消耗免费次数：改一下问题或换个时间再问即可，凌哥暂不接不会自动改派。' : (st === 'error' ? '云端专家引擎这次没有返回可用报告，不扣次数。' : (st === 'accepted' ? '凌哥已愿意接单：火山引擎正在云端分析，算法与本机隔离。完成后结果会推送到这里。' : '等待期间：不调用云端、不扣次数、数据不离开本机'));
    var noteS = st === 'rejected' ? '凌哥拒绝后不会自动改派或再次打扰；您可以撤回请求、改问题，再重新申请。' : (st === 'error' ? '请改一下问题后重新申请，或稍后再试；原始文件与明细没有离开本机。' : '如果凌哥暂不接单，您可以改问题、换时间再问；本次不消耗免费次数。凌哥拒绝也不会自动改派或再次打扰。');
    var meter = '';
    var quotaBig, quotaSpan, quotaRows, quotaNote;
    if (devFreeMode()) {
      for (var di2 = 0; di2 < 4; di2++) meter += '<i class="on"></i>';
      quotaBig = '免费';
      quotaSpan = '开发阶段 · 不限次数 · 凌哥接单后云端才启动';
      quotaRows = '<div class="qrow now"><span>本次（第 ' + ordinal + ' 次）</span><b>开发阶段免费响应</b></div>' +
        '<div class="qrow"><span>计费规则</span><b>开发阶段不收费、不扣额度</b></div>' +
        '<div class="qrow"><span>正式收费</span><b>上线前另行确认，不默默扣费</b></div>';
      quotaNote = '开发阶段由凌哥免费响应、不限次数；凌哥不接单不产生任何费用，正式计费规则上线前会另行确认。';
    } else {
      var barsOn = Math.min(4, Math.max(st === 'done' || st === 'accepted' ? used : Math.max(0, used), ordinal === 1 ? 1 : used));
      for (var i = 0; i < 4; i++) meter += '<i class="' + (i < barsOn ? 'on' : '') + '"></i>';
      quotaBig = ordinal <= 1 ? '1' : String(used);
      quotaSpan = ordinal <= 1
        ? '次免费 · ' + (st === 'accepted' || st === 'done' ? '本次用掉第 1 次' : '凌哥接单后才扣')
        : '次已用 · 本次申请第 ' + ordinal + ' 次';
      quotaRows = '<div class="qrow"><span>第 1 次</span><b>免费（每月 1 次）</b></div>';
      if (ordinal === 2) quotaRows += '<div class="qrow ' + (st === 'accepted' || st === 'done' ? 'now' : '') + '"><span>第 2 次（本次）</span><b>' + (st === 'accepted' || st === 'done' ? '待凌哥确认是否收费' : '待凌哥确认') + '</b></div>';
      if (ordinal >= 3) quotaRows += '<div class="qrow ' + (st === 'accepted' || st === 'done' ? 'now' : '') + '"><span>第 ' + ordinal + ' 次（本次）</span><b>按次计费 · 先确认再调用</b></div>';
      quotaRows += '<div class="qrow"><span>第 3 次起</span><b>按次计费 · 先确认再调用</b></div>';
      quotaNote = '凌哥不接单，本次额度不扣。需要计费时会在调用前单独确认，不默默扣费。';
    }
    var lgActions = '';
    var lgFoot = '';
    if (st === 'pending') {
      if (demoEligible && backendMissing) {
        lgActions = '<button type="button" class="btn primary" data-act="demo-accept" data-id="' + esc(req.id) + '">愿意接单（演示）</button><button type="button" class="btn ghost" data-act="demo-reject" data-id="' + esc(req.id) + '">暂不接（演示）</button>';
        lgFoot = '演示按钮：本地演示链路；正式链路请到凌哥工作台研判室接单台点选。';
      } else if (relay) {
        lgActions = '<span class="tag gold">真实链路 · 已送到凌哥工作台</span>';
        lgFoot = '凌哥在「凌哥工作台 · 研判室 → 专家接单台」点“接单”后，云端专家引擎才开始工作；暂不接不扣次数。';
      } else {
        lgActions = '<span class="tag gold">已送凌哥工作台 · 等回复</span>';
        lgFoot = '当前演示仅内置 8F 能耗示例；请到凌哥工作台研判室接单台响应。';
      }
    } else if (st === 'rejected') {
      lgActions = '<span class="tag plain">已暂不接单 · 不扣次数</span>';
      lgFoot = '您可以改问题后重新申请；本次不消耗免费次数。';
    } else if (st === 'error') {
      lgActions = '<span class="tag red">云端专家引擎报错 · 不扣次数</span>';
      lgFoot = esc(req.error || '专家引擎返回异常') + '；请改问题或稍后重新申请。';
    } else if (st === 'accepted') {
      lgActions = '<span class="tag gold"><span class="spin" style="display:inline-block;width:9px;height:9px;border-radius:50%;border:1.5px solid rgba(239,191,119,.3);border-top-color:#efbf77;animation:dspin .8s linear infinite"></span> 火山引擎分析中…</span>';
      lgFoot = '完成后结果自动推回这里；老板只看人话版结果与建议。';
    }
    var actions = '<button type="button" class="btn ghost" data-act="withdraw-request" data-id="' + esc(req.id) + '">先撤回请求</button><button type="button" class="btn ghost" data-act="edit-request" data-id="' + esc(req.id) + '">改一下问题</button>';
    if (st === 'rejected') actions = '<button type="button" class="btn ghost" data-act="withdraw-request" data-id="' + esc(req.id) + '">先撤回请求</button><button type="button" class="btn primary" data-act="edit-request" data-id="' + esc(req.id) + '">改一下问题，再申请</button>';
    if (st === 'accepted') actions = '<button type="button" class="btn ghost" data-act="go" data-href="' + (req.source === 'studio' ? '#/studio/expert' : '#/pems') + '">' + (req.source === 'studio' ? '回到专家分析页' : '回到本机事实') + '</button>';
    if (st === 'error') actions = '<button type="button" class="btn ghost" data-act="withdraw-request" data-id="' + esc(req.id) + '">撤回本次</button><button type="button" class="btn primary" data-act="edit-request" data-id="' + esc(req.id) + '">改一下问题，再申请</button>';
    var demoStrip = '';
    if (relay) {
      demoStrip = '<div class="demo-strip" style="border-color:rgba(82,196,144,.35);background:rgba(82,196,144,.07)"><b>真实链路：</b>宇泰 03 → 火山中转 → 凌哥工作台接单 → 火山方舟云端专家引擎 → 回传 03。只送本机汇总，不送原始明细；算法只在云端。</div>';
    } else if (backendMissing) {
      demoStrip = '<div class="demo-strip"><b>当前未接后端：</b>请求已记录在本机待办，等凌哥工作台响应端接入后由其确认；' + (demoEligible ? '本次可用下方“演示按钮”走一遍“愿意接单 → 分析 → 报告”的界面流程（示例）。' : '当前可先看专家报告示例（8F 能耗示例，界面示意）。') + '</div>';
    } else if (isDemoParam()) {
      demoStrip = '<div class="demo-strip"><b>演示模式：</b>当前为完整流程界面演示，正式报告由火山引擎专家引擎生成。</div>';
    }
    var sourceTag = req.source === 'studio' ? '<span class="tag green">李国强工作室 · 3 份材料汇总</span>' : (req.source === 'file' ? '<span class="tag green">本机文件 · 只送汇总</span>' : '<span class="tag plain">PEMS 只读快照 ' + esc(c.capShort) + '</span>');
    return '' +
      demoStrip +
      '<button type="button" class="back" data-act="back-source" data-source="' + esc(req.source) + '">' + (req.source === 'studio' ? '← 回到专家分析页' : '← 回到本机事实') + '</button>' +
      '<div class="qhead"><div><div class="eyebrow">专家分析 · 请求已送出</div><div class="h2">' + esc(heading) + '</div><div class="meta">' + esc(submeta) + '</div></div><div class="qhead-right"><span class="tag ' + (st === 'rejected' ? 'plain' : (st === 'error' ? 'red' : 'gold')) + '">' + (st === 'rejected' ? '已暂不接单' : (st === 'error' ? '分析失败' : (st === 'accepted' ? '分析中' : '等待响应中'))) + '</span>' + sourceTag + '</div></div>' +
      '<div class="wait-grid">' +
        '<div class="card wait-card">' +
          '<div class="eyebrow" style="color:var(--' + (st === 'rejected' ? 'muted' : 'amber') + ')">现在走到哪一步</div>' +
          '<h3>' + (st === 'rejected' ? '这次先不打扰凌哥，等您改好问题再来' : (st === 'error' ? '云端这次没跑通，可以改问题再申请' : '凌哥愿意接单，火山引擎才开始工作')) + '</h3>' +
          '<div class="stepper">' +
            '<div class="stp ' + step1Cls + '"><div class="dot2">✓</div><h4>您确认送出</h4><div class="st-status">已完成 · ' + esc(timeLabel(req.createdAt)) + '</div><p>问题、数据范围和额度已确认；没有自动发送。</p></div>' +
            '<div class="stp ' + step2Cls + '"><div class="dot2">' + (st === 'pending' || st === 'rejected' ? '2' : '✓') + '</div><h4>凌哥工作台响应</h4><div class="st-status">' + step2Status + '</div><p>凌哥看到问题、数据范围和本次额度后，决定愿不愿意接。</p></div>' +
            '<div class="stp ' + step3Cls + '"><div class="dot2">' + (st === 'accepted' ? '3' : (st === 'done' ? '✓' : '3')) + '</div><h4>火山引擎分析</h4><div class="st-status">' + step3Status + '</div><p>只有凌哥愿意接单，云端专家引擎才启动；算法只在火山引擎运行。</p></div>' +
            '<div class="stp ' + step4Cls + '"><div class="dot2">' + (st === 'done' ? '✓' : '4') + '</div><h4>结果推送到这里</h4><div class="st-status">' + (st === 'done' ? '已推送' : '完成后提醒您') + '</div><p>只推送人话版结果、依据和建议；本机不留算法。</p></div>' +
          '</div>' +
          '<div class="wait-note"><div class="wn-ic">!</div><div><b>' + esc(noteB) + '</b><span>' + esc(noteS) + '</span></div></div>' +
          '<div class="wait-actions">' + actions + '</div>' +
        '</div>' +
        '<div>' +
          '<div class="quota-card"><div class="qk">本月专家分析额度</div><div class="quota-big"><b>' + quotaBig + '</b><span>' + esc(quotaSpan) + '</span></div><div class="quota-meter">' + meter + '</div>' +
            '<div class="quota-rows">' + quotaRows + '</div>' +
            '<div class="quota-note">' + esc(quotaNote) + '</div>' +
          '</div>' +
          '<div class="lg-card"><div class="lk"><span>' + (backendMissing ? '演示 · 凌哥工作台侧响应位置（正式版不在老板页显示）' : '凌哥工作台同时收到的待办') + '</span><span class="tag violet">' + (st === 'pending' ? '待响应' : (st === 'rejected' ? '已拒绝' : (st === 'accepted' ? '已接单' : '已完成'))) + '</span></div>' +
            '<h4>李国强 申请专家分析</h4><p>“' + esc(req.question) + '”<br>数据范围：' + esc(req.scope) + '</p>' +
            '<div class="lg-actions">' + lgActions + '</div><div class="lg-foot">' + esc(lgFoot) + '<br><span style="color:var(--dim)">当前为静态演示环境时的说明；接入后端后由凌哥工作台真实响应。</span></div></div>' +
        '</div>' +
      '</div>' +
      '<div class="s5-steps" style="margin-top:14px">' +
        '<div class="card pnext"><div class="pn2">如果凌哥愿意接单</div><b>火山引擎才开始分析</b><span>预计 30–90 秒出结果；完成后在这里提醒您，只推人话版结果、依据和建议。</span></div>' +
        '<div class="card pnext"><div class="pn2">如果凌哥暂不接单</div><b>云端不启动、不扣次数</b><span>数据不离开本机；您可以改问题、换时间再问，不会自动改派或反复打扰。</span></div>' +
        (devFreeMode()
          ? '<div class="card pnext gold"><div class="pn2">开发阶段 · 免费响应</div><b>不限次数，不扣额度</b><span>由凌哥免费响应；正式收费规则上线前会另行确认，绝不默默扣费。</span></div>'
          : '<div class="card pnext gold"><div class="pn2">需要计费时</div><b>先确认，再调用</b><span>每月免费 1 次；第 3 次起按次计费，调用前明示金额并等您确认，绝不默默扣费。</span></div>') +
      '</div>';
  }

  /* ---------- HTML：专家报告 ---------- */
  function reportSummaryHtml(r, source) {
    var steps = (r.steps || []).map(function (s) {
      return '<div class="pstep' + (s.active ? ' active' : '') + '"><div class="pn">' + esc(s.n) + '</div><h4>' + esc(s.title) + '</h4><div class="time">' + esc(s.time) + '</div><p>' + esc(s.desc) + '</p><div class="gate">' + esc(s.gate) + '</div></div>';
    }).join('');
    var reasons = (r.reasons || []).map(function (x) {
      return '<div class="why-row"><i>' + esc(x.no) + '</i><span><b>' + esc(x.label) + '</b>' + esc(x.text) + '</span></div>';
    }).join('');
    var chips = (r.chips || []).map(function (x) {
      return '<button type="button" class="chip" data-act="ask-chip" data-text="' + esc(x) + '">' + esc(x) + '</button>';
    }).join('');
    var cards = (r.footcards || []).map(function (x) {
      return '<div class="card rfc"><span class="rfc-k">' + esc(x.k) + '</span><b>' + esc(x.b) + '</b><span>' + esc(x.s) + '</span></div>';
    }).join('');
    var isReal = r.real && !r.demo;
    var realStrip = isReal
      ? (source === 'studio'
        ? '<div class="real-strip"><span class="tag green">凌哥工作台 · 专家回复</span><b>已收到回复</b><span>生成于 ' + esc((function (v) { var d = new Date(v); return isNaN(d.getTime()) ? String(v || '') : d.toLocaleString('zh-CN', { hour12: false }); })(r.generatedAt)) + ' · 只回传结论、依据与建议。</span></div>'
        : '<div class="real-strip"><span class="tag green">真实专家报告</span><b>火山引擎云端专家引擎已完成分析</b><span>生成于 ' + esc(String(r.generatedAt || '').replace('T', ' ').replace('Z', ' UTC')) + ' · 只回传结论、依据与建议；算法与参数只在云端，本机不留存。</span></div>')
      : '';
    return realStrip +
      '<div class="verdict-grid">' +
        '<div class="card verdict"><div class="label"><span class="dot" style="background:var(--cyan)"></span>专家判断</div><h3>' + reportTitleHtml(r) + '</h3><p>' + esc(r.verdictSub) + '</p><div class="conf"><span>判断可信度</span><b>' + esc(r.confidence) + '</b><span>· 依据：' + esc(r.confidenceNote) + '</span>' + (r.snapshot ? '<span>· ' + esc(r.snapshot) + '</span>' : '') + '</div></div>' +
        '<div class="card one-thing"><div><div class="label">如果今天只做一件事</div><div class="big">' + reportOneThingHtml(r) + '</div><div class="reason">' + esc((r.oneThing && r.oneThing.reason) || '') + '</div></div><button type="button" class="btn gold" data-act="to-decision">转成 06 候选 <span style="font-size:15px">→</span></button></div>' +
      '</div>' +
      '<div class="report-mid">' +
        '<div class="card path-panel"><div class="panel-h"><h3>建议先走这几步</h3><span class="note">每一步都有门槛，不是一口气全干</span></div><div class="path-steps">' + steps + '</div></div>' +
        '<div class="right-stack"><div class="card why"><h3>为什么这么看</h3>' + reasons + '</div><div class="card stop"><h4>什么情况下要停 / 改道</h4><p>' + esc(r.stop) + '</p></div></div>' +
      '</div>' +
      '<div class="report-bottom"><div class="ask-chips"><span class="lab">还想追问：</span>' + chips + '</div><div class="footnote">' + (source === 'studio' ? '以上为专家分析结果与建议；所有建议只读，拍板仍在 06 今日拍板。' : '以上为专家分析结果与建议；算法与模型在火山引擎云端运行，本机不留存。<br>所有建议只读，拍板仍在 06 今日拍板。') + '</div></div>' +
      '<div class="report-footcards">' + cards + '</div>';
  }

  function reportPathsHtml(r) {
    return '' +
      '<div class="yp-subhead"><div><div class="eyebrow">路径对比 + 多种情形推演 · 老板版</div><div class="meta">看三件事就够：先做什么、大概什么结果、什么情况下停。专家给结果，算法留在火山引擎云端。</div></div><div class="qhead-right"><span class="tag gold">区间判断 · 不是承诺</span><span class="tag plain">示例推演 · 正式报告按真实历史实算</span></div></div>' +
      '<div class="s5-grid">' +
        '<div class="card path-panel" style="padding-bottom:13px"><div class="panel-h"><h3>三条路，先挑哪条</h3><span class="note">推荐“先核账再节能”</span></div>' +
          '<div class="path-cards">' +
            '<div class="pcard recommend"><div class="pc-top"><h4>先核账，再节能</h4><span class="tag green">推荐</span></div><div class="row"><span>周期</span><b>先 7 天 + 2–6 周</b></div><div class="row"><span>先投入</span><b>低</b></div><div class="row"><span>大概结果</span><b>先堵漏洞，再省电费</b></div><div class="gate"><b>门槛：</b>能流误差≤5% 才进下一步；<br><b>停止：</b>发现真缺陷先转 06。</div></div>' +
            '<div class="pcard"><div class="pc-top"><h4>直接上改造</h4><span class="tag red">不推荐</span></div><div class="row"><span>周期</span><b>4–12 周</b></div><div class="row"><span>先投入</span><b>高</b></div><div class="row"><span>大概结果</span><b>可能白花：账没核清</b></div><div class="gate"><b>风险：</b>节省算不准，改造后也说不清有没有效。</div></div>' +
            '<div class="pcard"><div class="pc-top"><h4>先不动</h4><span class="tag plain">备选</span></div><div class="row"><span>周期</span><b>—</b></div><div class="row"><span>先投入</span><b>0</b></div><div class="row"><span>大概结果</span><b>盲区继续在</b></div><div class="gate"><b>风险：</b>账继续对不上，后面每笔投入都缺依据。</div></div>' +
          '</div>' +
          '<div style="display:flex;gap:10px;margin-top:11px;align-items:flex-start"><span class="tag gold" style="flex:0 0 auto">专家一句话</span><div style="font-size:12px;color:#d3e2ec;line-height:1.55">先花小钱把“看清楚”这件事办了，再决定要不要花大钱。只有第 0 步过关，才进入第 2 步。</div></div>' +
        '</div>' +
        '<div class="card sim-panel"><div class="sim-head"><div><h3>把各种可能算一遍，结果大概在哪</h3><div class="note">示例数据，仅展示老板怎么读；正式模拟需 7–30 天历史曲线、电价与改造单价</div></div><span class="tag plain">示意</span></div>' +
          '<div class="sim-main"><div class="ring-wrap"><div class="ring"><b>7<small>/10</small></b></div><div class="ring-txt"><b>十次里约七次达标</b><span>按推荐路径，两年内回本的机会；不是保证。</span></div></div>' +
            '<div class="range-box"><div class="rb-top"><span>一年大概省</span><b>8–16 万元 <span style="font-size:10px;color:var(--dim);font-weight:400">（示意）</span></b></div><div class="range-track"><div class="range-band"></div><div class="range-marker"></div></div><div class="range-labels"><span>偏保守 8 万</span><span>一般 12 万</span><span>偏乐观 16 万</span></div></div></div>' +
          '<div class="tornado"><h4>最怕哪个条件变（越长越敏感）</h4>' +
            '<div class="tor-row"><span class="tn">电价低于预期</span><div class="tt"><div class="tf" style="width:86%"></div></div></div>' +
            '<div class="tor-row"><span class="tn">改造费超预算</span><div class="tt"><div class="tf" style="width:67%"></div></div></div>' +
            '<div class="tor-row"><span class="tn">IT 负载增长慢</span><div class="tt"><div class="tf" style="width:48%"></div></div></div>' +
            '<div class="tor-row"><span class="tn">设备效率没提升</span><div class="tt"><div class="tf" style="width:35%"></div></div></div>' +
          '</div>' +
          '<div class="sim-note"><b>怎么读：</b>这不是“一定会省 12 万”，而是“多数情况下落在 8–16 万”；先做小验证，再逐步加码。</div>' +
        '</div>' +
      '</div>' +
      '<div class="s5-bottom"><div class="plain-card"><h4>什么时候不能算</h4><p>如果历史曲线、电价、改造单价没齐，本页只显示“证据不足，先补数据”，不画概率图、不给假精确的数字。</p></div><div class="plain-card goldbox"><h4>什么会推翻这个判断</h4><p>如果核账后发现 8F 计量本来就准，那么“先核账”的价值下降，问题转向真实损耗；专家会要求改走设备排查路径。</p></div></div>' +
      '<div class="s5-steps"><div class="card pnext"><div class="pn2">第 1 步 · 现在</div><b>7 天内：核 4 项口径</b><span>先修采集器1；交出一张能流对账表和电表离线清单。</span></div><div class="card pnext"><div class="pn2">第 2 步 · 7 天后</div><b>达标才往下走</b><span>能流误差≤5%、采集器1恢复、关键回路可视；否则先整改。</span></div><div class="card pnext gold"><div class="pn2">第 3 步 · 再回 03</div><b>带着同一口径复核</b><span>专家按新数据重算；结论站得住，再转 06 拍板花预算。</span></div></div>' +
      '<div class="s6-bottom"><div class="footnote">示例：正式报告的区间与结论由火山引擎专家引擎按真实数据计算，本机不留算法与参数。</div><div style="display:flex;gap:8px"><button type="button" class="btn ghost" data-act="report-tab" data-tab="summary" data-demo="' + (r.demo ? '1' : '0') + '">回到结论</button><button type="button" class="btn gold" data-act="to-decision">转成 06 候选 →</button></div></div>';
  }

  function reportMechanismHtml(r) {
    return '' +
      '<div class="yp-subhead"><div><div class="eyebrow">组织与人 · 机制诊断 · 老板版（示例）</div><div class="meta">数据源：制程异常记录 34 条 + 组织调研（界面示意，调研为示例） · 以下判断仍需试点验证</div></div><div class="qhead-right"><span class="tag green">已做多轮交叉复核</span><span class="tag plain">只读 · 不评价个人</span></div></div>' +
      '<div class="card mech-verdict"><div class="mv-l">专家判断</div><p>不是一句“员工不执行”能解释的。更像是：<b>变更后 SOP 没跟上 → 员工不敢报 → 问题不闭环</b>。先改流程，再验证人。</p></div>' +
      '<div class="mech-grid">' +
        '<div class="card mech-panel"><div class="panel-h"><h3>这条链，可能在哪断</h3><span class="note">线条越粗，影响越大；虚线表示还要验证</span></div>' +
          '<div class="chain-up"><span class="tag gold" style="height:20px">上游</span><span><b>物料 / 外壳 / 客户要求变了，SOP 没同步</b> · 34 条里 33 条提到 SOP</span></div>' +
          '<div class="chain">' +
            '<div class="chain-node"><div class="cn-k">环节 1</div><b>SOP 讲不清</b><div class="cn-ev">34 条异常里，25 条“无 SOP”、5 条“SOP 需更新”。</div><div class="cn-strength"><span class="strength-bars"><i class="on"></i><i class="on"></i><i class="on"></i><i></i></span> 证据较硬</div></div>' +
            '<div class="chain-arrow">→</div>' +
            '<div class="chain-node"><div class="cn-k">环节 2</div><b>员工不敢报</b><div class="cn-ev">调研里，制度不清时主动上报意愿下降（示例）。</div><div class="cn-strength"><span class="strength-bars"><i class="on"></i><i class="on"></i><i></i><i></i></span> 中等 · 待验证</div></div>' +
            '<div class="chain-arrow">→</div>' +
            '<div class="chain-node end"><div class="cn-k">环节 3</div><b>问题不闭环</b><div class="cn-ev">处理结果只有 4/34 条有记录；闭环情况还看不清。</div><div class="cn-strength"><span class="strength-bars"><i class="on"></i><i></i><i></i><i></i></span> 证据不足</div></div>' +
          '</div>' +
        '</div>' +
        '<div class="card mech-panel"><div class="panel-h"><h3>事情还卡在谁和谁之间</h3><span class="note">关系来自协作 / 流程记录（示例）</span></div>' +
          '<div class="network-wrap"><svg viewBox="0 0 430 248" aria-label="部门协作关系示意"><defs><radialGradient id="ng" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#5ed0f0" stop-opacity=".32"/><stop offset="100%" stop-color="#5ed0f0" stop-opacity="0"/></radialGradient></defs>' +
            '<g stroke="rgba(142,188,219,.23)" stroke-width="1.2" fill="none"><path d="M212 124 L86 66"/><path d="M212 124 L82 190"/><path d="M212 124 L346 58"/><path d="M212 124 L364 142"/><path d="M212 124 L320 214"/><path d="M212 124 L128 222"/><path d="M86 66 L346 58" stroke="rgba(239,191,119,.18)" stroke-dasharray="3 5"/><path d="M82 190 L128 222" stroke="rgba(239,191,119,.25)" stroke-dasharray="3 5"/><path d="M364 142 L320 214" stroke="rgba(142,188,219,.15)"/></g>' +
            '<g><circle cx="212" cy="124" r="42" fill="url(#ng)"/><circle cx="212" cy="124" r="30" fill="rgba(26,68,86,.95)" stroke="#5ed0f0" stroke-width="1.5"/><text x="212" y="120" text-anchor="middle" fill="#eaf8ff" font-size="10.5" font-weight="600">生产工程部</text><text x="212" y="136" text-anchor="middle" fill="#8fc9dc" font-size="8.5">核心协调</text><circle cx="86" cy="66" r="18" fill="rgba(24,40,54,.95)" stroke="rgba(142,188,219,.4)"/><text x="86" y="69" text-anchor="middle" fill="#c9deea" font-size="9.5">组装</text><circle cx="82" cy="190" r="18" fill="rgba(24,40,54,.95)" stroke="rgba(142,188,219,.4)"/><text x="82" y="193" text-anchor="middle" fill="#c9deea" font-size="9.5">插件</text><circle cx="346" cy="58" r="18" fill="rgba(24,40,54,.95)" stroke="rgba(142,188,219,.4)"/><text x="346" y="61" text-anchor="middle" fill="#c9deea" font-size="9.5">包装</text><circle cx="364" cy="142" r="28" fill="rgba(66,42,29,.92)" stroke="#efbf77" stroke-width="1.4" stroke-dasharray="4 3"/><text x="364" y="139" text-anchor="middle" fill="#ffe0ae" font-size="10" font-weight="600">计划岗</text><text x="364" y="153" text-anchor="middle" fill="#d7b27e" font-size="8">单点依赖</text><circle cx="320" cy="214" r="18" fill="rgba(24,40,54,.95)" stroke="rgba(142,188,219,.4)"/><text x="320" y="217" text-anchor="middle" fill="#c9deea" font-size="9.5">测试</text><circle cx="128" cy="222" r="18" fill="rgba(24,40,54,.95)" stroke="rgba(142,188,219,.4)"/><text x="128" y="225" text-anchor="middle" fill="#c9deea" font-size="9.5">采购</text></g><text x="364" y="176" text-anchor="middle" fill="#ffb3ad" font-size="9.5" font-weight="600">它一请假，3 条流程没人接</text></svg></div>' +
          '<div class="net-legend"><span><i style="background:#5ed0f0"></i>核心协调</span><span><i style="background:#efbf77"></i>单点依赖</span><span><i style="background:#8fa5b6"></i>协作部门</span></div>' +
          '<div class="net-callout"><b>建议先设 AB 角：</b>让计划岗不再是唯一能拍板的人，再谈流程系统改造。</div>' +
        '</div>' +
      '</div>' +
      '<div class="mech-bottom"><div class="card do-one"><div class="label">如果只做一件事</div><h3>先把“无 SOP 不得开线”做成硬卡点；同时安排 4 周班组访谈，验证员工到底是不敢报，还是报了没人管。</h3><div class="metrics"><div><b>看什么</b>无 SOP 开线是否归零</div><div><b>再看</b>异常 7 天内闭环率是否上升</div><div><b>停止条件</b>2 周后仍出现无 SOP 开线 → 升级到生产负责人</div></div></div>' +
        '<div class="card limits"><h4>把话说清楚：这份判断的边界</h4><p>它来自异常记录与调研，能说明“有关系”，还不能证明“改了它一定好”。先做 4 周试点，再决定要不要全员推广。不评价个人，也不拿它处罚谁。</p><div class="trust-row"><span class="tag green">已交叉复核</span><span class="tag gold">需试点验证</span><span class="tag plain">样本：34 条记录</span></div></div></div>' +
      '<div class="s6-bottom"><div class="ask-chips"><span class="lab">还想追问：</span><button type="button" class="chip" data-act="ask-chip" data-text="凭什么说员工不敢报？">凭什么说员工不敢报？</button><button type="button" class="chip" data-act="ask-chip" data-text="哪条证据最弱？">哪条证据最弱？</button><button type="button" class="chip" data-act="ask-chip" data-text="最怕什么反证？">最怕什么反证？</button></div><div class="footnote">以上为专家分析结果与建议；算法与模型在火山引擎云端运行，本机不留存。</div></div>' +
      '<div class="report-footcards"><div class="card rfc"><span class="rfc-k">第 1 周 · 看基线</span><b>先记下现状</b><span>无 SOP 开线次数、异常上报数、7 天内闭环率。</span></div><div class="card rfc"><span class="rfc-k">第 2–3 周 · 做试点</span><b>上硬卡点 + 班组访谈</b><span>选一个组装班组，不改考核，只看能不能报、有人接。</span></div><div class="card rfc"><span class="rfc-k">第 4 周 · 回 03 复盘</span><b>看数据决定要不要推广</b><span>指标真的变好才扩面；没变好，改的是流程，不是骂人。</span></div></div>';
  }

  function reportHtml(report, meta) {
    var isStudio = meta.source === 'studio';
    var tab = meta.tab || 'summary';
    if (!meta.demo && tab !== 'summary') tab = 'summary';
    var tabs = meta.demo ? [['summary', '专家结论'], ['paths', '路径与推演'], ['mechanism', '组织与人']] : [['summary', '专家结论']];
    var tabBtns = tabs.map(function (t) {
      return '<button type="button" role="tab" aria-selected="' + (tab === t[0] ? 'true' : 'false') + '" class="yp-tab' + (tab === t[0] ? ' active' : '') + '" data-act="report-tab" data-tab="' + t[0] + '" data-demo="' + (meta.demo ? '1' : '0') + '" data-id="' + esc(meta.id || '') + '">' + t[1] + '</button>';
    }).join('');
    var demoStrip = meta.demo
      ? '<div class="demo-strip"><b>专家报告示例（界面示意）：</b>用 PEMS 只读快照演示“老板怎么看专家结果”；算法与模型在火山引擎云端运行、本机不留存。正式报告只在凌哥接单、云端分析完成后生成。</div>'
      : '';
    var tagHtml = meta.demo
      ? '<span class="tag gold">示例报告 · 界面示意</span><span class="tag plain">只读 · 不控制设备</span>'
      : (isStudio ? '<span class="tag gold">凌哥工作台 · 专家回复</span><span class="tag plain">只读 · 不控制设备</span>' : '<span class="tag green">真实专家报告 · 云端已回传</span><span class="tag plain">只读 · 不控制设备</span>');
    var body = tab === 'paths' ? reportPathsHtml(report) : (tab === 'mechanism' ? reportMechanismHtml(report) : reportSummaryHtml(report, meta.source));
    var topQ = isStudio ? ('针对《' + (window.YutaiStudio ? window.YutaiStudio.fileInfo(meta.fileId).name : '本份材料') + '》的 3 个问题') : report.question;
    if (meta.demo) {
      if (tab === 'paths') topQ = '8F 能耗账：先走哪条路？大概能省多少？';
      else if (tab === 'mechanism') topQ = '组织与人：为什么异常，总在 SOP 上出问题？';
    }
    var realHint = (meta.demo || isStudio) ? '' : '<div class="real-hint">路径推演、组织机制两页为示例界面，真实报告的这两部分待下一阶段接入；当前页为云端引擎按本次数据生成的真实结论。</div>';
    return '' +
      demoStrip +
      '<div class="report-top"><div>' + (isStudio ? '<button type="button" class="back" data-act="go" data-href="#/studio/expert/' + esc(meta.fileId || 'pdf') + '">← 返回专家分析</button>' : '<button type="button" class="back" data-act="home">← 换一个问题</button>') + '<div class="eyebrow" style="margin-top:2px">专家研判 · 老板版</div><div class="h2">' + esc(topQ) + '</div></div><div class="right">' + tagHtml + '</div></div>' +
      '<div class="yp-tabs" role="tablist" aria-label="专家报告分区">' + tabBtns + '</div>' +
      body + realHint;
  }

  /* ---------- 顶部状态 / 渲染 / 路由 ---------- */
  function updateTopbar() {
    var c = ctx();
    var snap = $('#ypSnapPill');
    if (snap) {
      if (state.view === 'studio') {
        snap.innerHTML = '<i></i>李国强工作室 · 3 份材料 · 逐份研判';
        snap.title = '示例数据 · 待替换真实文件';
      } else if ((state.view === 'waiting' || state.view === 'report') && state.reportSource === 'studio') {
        snap.innerHTML = '<i></i>李国强工作室 · ' + (state.view === 'report' ? '收到专家回复' : '等待凌哥工作台回复');
        snap.title = '示例数据 · 待替换真实文件';
      } else {
        snap.innerHTML = '<i></i>PEMS 只读快照 ' + esc(c.capShort) + (state.via === 'live' ? ' · 已刷新' : '');
        snap.title = state.via === 'live' ? '已实时刷新（' + (state.viaLabel || '实时') + '）' : '当前为 PEMS 只读快照';
      }
    }
    var qp = $('#ypQuotaPill');
    if (qp) {
      var hideQuota = state.view === 'studio' || ((state.view === 'waiting' || state.view === 'report') && state.reportSource === 'studio');
      qp.style.display = hideQuota ? 'none' : '';
      if (!hideQuota) {
        qp.innerHTML = '<i></i>' + esc(quotaLabel());
        qp.title = devFreeMode() ? '开发阶段：专家分析免费响应、不限次数；正式收费规则上线前另行确认' : '每月免费 1 次；第 3 次起按次计费，先确认再调用；凌哥不接单不扣次数';
      }
    }
    var clk = $('#clock');
    if (clk) clk.textContent = dateLabel(new Date());
    var qpInline = $('#ypQuotaPill span');
    if (qpInline && qp && qp.style.display !== 'none') qpInline.textContent = quotaLabel();
  }

  function parseHash() {
    var raw = location.hash.replace(/^#\/?/, '');
    var parts = raw.split('/').filter(Boolean).map(function (p) { try { return decodeURIComponent(p); } catch (e) { return p; } });
    if (!parts.length || parts[0] === 'home') return { name: 'home' };
    if (parts[0] === 'studio') {
      var stab = parts[1] || 'overview';
      if (['overview', 'viz', 'quant', 'expert', 'advanced'].indexOf(stab) < 0) stab = 'overview';
      var sfile = parts[2] || 'pdf';
      if (['pdf', 'xlsx', 'docx'].indexOf(sfile) < 0) sfile = 'pdf';
      return { name: 'studio', tab: stab === 'advanced' ? 'expert' : stab, file: sfile, advanced: stab === 'advanced' };
    }
    if (parts[0] === 'pems') return { name: 'pems' };
    if (parts[0] === 'file') return { name: 'file' };
    if (parts[0] === 'waiting') return { name: 'waiting', id: parts[1] || '' };
    if (parts[0] === 'report') return { name: 'report', id: parts[1] || '', tab: parts[2] || 'summary' };
    if (parts[0] === 'demo') {
      var t = parts[1] || 'report';
      if (t !== 'report' && t !== 'paths' && t !== 'mechanism') t = 'report';
      return { name: 'demo', tab: t === 'report' ? 'summary' : t };
    }
    return { name: 'home' };
  }

  function render() {
    var route = parseHash();
    var view = $('#ypView');
    if (!view) return;
    if (route.name !== 'waiting') stopPolling();
    state.view = route.name;
    var html = '', title = '03 研判室';
    if (route.name === 'studio') {
      state.studioFile = route.file || 'pdf';
      html = window.YutaiStudio ? window.YutaiStudio.html(route.tab || 'overview', state.studioFile) : '<div class="file-empty"><b>文件研判看板未加载</b><span>请刷新页面重试。</span></div>';
      title = '李国强工作室 · 文件研判';
      state.currentId = null;
    } else if (route.name === 'pems') {
      html = pemsHtml(); title = '本机基础研判';
      state.currentId = null;
    } else if (route.name === 'file') {
      html = fileHtml(); title = '文件基础研判';
      state.currentId = null;
    } else if (route.name === 'waiting') {
      var req = findRequest(route.id);
      if (!req) { location.hash = '#/home'; return; }
      if (req.status === 'done' && req.result) { location.hash = '#/report/' + encodeURIComponent(req.id); return; }
      state.currentId = req.id;
      state.reportSource = req.source || 'pems';
      if (req.source === 'studio') state.studioFile = req.fileId || state.studioFile || 'pdf';
      html = waitingHtml(req); title = req.source === 'studio' ? '等待凌哥工作台回复' : '等凌哥响应';
      ensurePolling(req);
    } else if (route.name === 'report') {
      var rq = findRequest(route.id);
      if (!rq) { location.hash = '#/home'; return; }
      if (rq.status === 'done' && rq.result) {
        state.report = rq.result;
        state.reportSource = rq.source || 'pems';
        if (rq.source === 'studio') state.studioFile = rq.fileId || state.studioFile || 'pdf';
        state.reportMeta = { demo: !!rq.result.demo, tab: (rq.result.demo ? (route.tab || 'summary') : 'summary'), id: rq.id, source: state.reportSource, fileId: state.studioFile || 'pdf' };
        html = reportHtml(rq.result, state.reportMeta);
        title = '专家报告';
      } else {
        location.hash = '#/waiting/' + encodeURIComponent(rq.id); return;
      }
      state.currentId = rq.id;
    } else if (route.name === 'demo') {
      var dreport = buildDemoReport();
      state.report = dreport;
      state.reportSource = 'pems';
      state.reportMeta = { demo: true, tab: route.tab || 'summary', id: '' };
      html = reportHtml(dreport, state.reportMeta);
      title = '专家报告示例';
      state.currentId = null;
    } else {
      html = homeHtml(); title = '今天想弄明白哪件事？';
      state.currentId = null;
    }
    view.innerHTML = html;
    var crumbB = $('.crumb b');
    if (crumbB) crumbB.textContent = (route.name === 'studio' || ((route.name === 'waiting' || route.name === 'report') && state.reportSource === 'studio')) ? '03 研判室 · 李国强工作室' : '03 研判室';
    document.title = '宇泰高科云谷 · 宇泰李国强工作台 · 03 研判室' + (title && route.name !== 'home' ? ' · ' + title : '');
    updateTopbar();
    if (route.name !== 'home') window.scrollTo(0, 0);
    if (route.name === 'studio' && route.advanced) setTimeout(function () { openStudioAdvanced(route.file); }, 40);
    if (state.autoOpenSource) {
      var src = state.autoOpenSource; state.autoOpenSource = null;
      setTimeout(function () { openExpertModal(src); }, 40);
    }
  }

  /* ---------- 刷新 PEMS（本机直连 / 火山中转） ---------- */
  function relayJob(kind, onProgress) {
    var rc = relayCfg();
    if (!rc) return Promise.reject(new Error('中转配置缺失'));
    var ctl = window.AbortController ? new AbortController() : null;
    var tm = ctl ? setTimeout(function () { ctl.abort(); }, 195000) : null;
    function finish() { if (tm) { clearTimeout(tm); tm = null; } }
    var headers = { 'Content-Type': 'application/json', 'X-Relay-Client': rc.key };
    return fetch(rc.url + '/api/relay/jobs', { method: 'POST', headers: headers, signal: ctl ? ctl.signal : undefined, body: JSON.stringify({ kind: kind }) })
      .then(function (r) {
        return r.text().then(function (t) {
          var j = null; try { j = JSON.parse(t); } catch (e) {}
          if (!r.ok || !j || !j.ok || !j.job_id) throw new Error((j && j.error) || ('中转返回 HTTP ' + r.status));
          return j.job_id;
        });
      })
      .then(function (jid) {
        var started = Date.now();
        function poll() {
          if (Date.now() - started > 190000) { finish(); throw new Error('本地电脑未在 190 秒内完成（可能离线或繁忙）'); }
          return fetch(rc.url + '/api/relay/jobs/' + encodeURIComponent(jid), { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
            .then(function (r) { if (!r.ok) throw new Error('中转轮询 HTTP ' + r.status); return r.json(); })
            .then(function (o) {
              var job = (o && o.job) || {};
              if (onProgress) { try { onProgress(job); } catch (e) {} }
              if (job.status === 'done') { finish(); return { job_id: jid, job: job, result: job.result || {} }; }
              if (job.status === 'error') { finish(); throw new Error(job.error || 'HCY02 实时刷新失败'); }
              return new Promise(function (res) { setTimeout(res, 1200); }).then(poll);
            });
        }
        return poll();
      })
      .catch(function (e) { finish(); if (e && e.name === 'AbortError') throw new Error('中转超时：HCY02 可能离线'); throw e; });
  }

  function refreshPems() {
    if (state.refreshBusy) return;
    state.refreshBusy = true;
    var btn = $('#ypRefreshBtn');
    var label = $('#ypRefreshLabel');
    if (btn) btn.classList.add('is-loading');
    if (btn) btn.disabled = true;
    if (label) label.textContent = '刷新中…';
    function finish() {
      state.refreshBusy = false;
      if (btn) { btn.classList.remove('is-loading'); btn.disabled = false; }
      if (label) label.textContent = '刷新数据';
    }
    var p;
    var base = apiBase();
    if (base) {
      var ctrl = window.AbortController ? new AbortController() : null;
      var tm = ctrl ? setTimeout(function () { ctrl.abort(); }, 90000) : null;
      p = fetch(base + '/api/workbench/pems-live?fresh=1&ts=' + Date.now(), { cache: 'no-store', credentials: 'same-origin', signal: ctrl ? ctrl.signal : undefined })
        .then(function (r) { if (!r.ok) throw new Error('本机接口 HTTP ' + r.status); return r.json(); })
        .then(function (raw) { if (tm) clearTimeout(tm); var pems = raw && raw.pems ? raw.pems : raw; if (!pems || !pems.flow) throw new Error('返回格式不完整'); return { pems: pems, via: 'direct' }; })
        .catch(function (e) { if (tm) clearTimeout(tm); throw e; });
    } else {
      p = relayJob('pems', function (job) {
        var note = (job && job.progress && job.progress.note) || '';
        if (label) label.textContent = note ? '刷新中…' : '中转中…';
      }).then(function (out) {
        var pems = out && out.result && out.result.pems;
        if (!pems || !pems.flow) throw new Error('中转回传缺少 PEMS 数据');
        return { pems: pems, via: 'relay' };
      });
    }
    p.then(function (res) {
      state.pems = res.pems;
      state.via = 'live';
      state.viaLabel = res.via === 'relay' ? '经火山中转由 HCY02 实跑' : '本机实跑';
      state.pemsError = '';
      finish();
      render();
      toast('已实时刷新至快照 ' + snapshotShort(res.pems.captured_at, res.pems.captured_label) + ' · ' + state.viaLabel);
    }).catch(function (err) {
      finish();
      var cur = state.pems ? ctx().capShort : '';
      toast('实时刷新失败：' + ((err && err.message) || '未知错误') + (cur ? '；已保留快照 ' + cur : ''));
    });
  }

  /* ---------- 转 06 候选（本机留痕 + 复制要点） ---------- */
  function toDecisionCandidate() {
    var r = state.report || buildDemoReport();
    var real = !r.demo;
    var fc0 = real && r.footcards && r.footcards[0] ? r.footcards[0] : null;
    var st0 = real && r.steps && r.steps[0] ? r.steps[0] : null;
    var cand = {
      id: 'YP-CAND-' + Date.now(),
      createdAt: new Date().toISOString(),
      title: (real ? stripTags(r.oneThing && r.oneThing.title) : '批准一次 7 天“可信底座”核查（来自 03 研判室 · 示例）') || '来自 03 研判室的专家建议',
      ask: real ? (r.verdictSub || r.question) : '批准信息部 + 生产工程部联合开展 7 天能流口径核查；先核账、补电表盲区，不批改造预算。',
      owner: (fc0 && fc0.b) || '信息部 + 生产工程部',
      deadline: (st0 && st0.time) || '7 天',
      success: (st0 && st0.gate) || '能流误差≤5%；采集器1恢复；关键回路可视。',
      stop: r.stop || '发现电池真缺陷立即转 06 安全拍板；账没核清不进节能改造。',
      source: r.question,
      demo: !!r.demo
    };
    var arr = [];
    try { arr = JSON.parse(localStorage.getItem(LS_CAND) || '[]'); } catch (e) {}
    if (!Array.isArray(arr)) arr = [];
    arr.unshift(cand);
    try { localStorage.setItem(LS_CAND, JSON.stringify(arr.slice(0, 20))); } catch (e) {}
    var brief = '【06 候选草稿】' + cand.title + '\n建议：' + cand.ask + '\n牵头：' + cand.owner + '\n时限：' + cand.deadline + '\n过关：' + cand.success + '\n停止：' + cand.stop;
    var copied = false;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try { navigator.clipboard.writeText(brief); copied = true; } catch (e) {}
    }
    toast('已记为 06 候选草稿（本机留痕）' + (copied ? '并复制交办要点' : '') + '；最终以 06 今日拍板确认为准。');
    var btns = $$('[data-act="to-decision"]');
    btns.forEach(function (b) { if (b.textContent.indexOf('转成 06 候选') === 0) { b.disabled = true; b.textContent = '已记为 06 候选 ✓'; } });
  }

  /* ---------- 事件 ---------- */
  function onPickFile() {
    var input = $('#ypFileInput');
    if (input) { input.value = ''; input.click(); }
  }
  function handleFile(file) {
    if (!file) return;
    var ext = fileExt(file.name);
    if (['xls', 'xlsm', 'et'].indexOf(ext) >= 0) { toast('旧版 .xls 暂不支持直接读取；请在 Excel 里另存为 .xlsx 或 CSV 再上传。'); return; }
    if (['xlsx', 'csv', 'txt'].indexOf(ext) < 0) { toast('支持 .xlsx / .csv 文件；请检查文件格式。'); return; }
    if (file.size > 20 * 1024 * 1024) { toast('文件超过 20MB，建议先在 Excel 中裁剪后再上传。'); return; }
    toast('正在本机解析，文件不会上传…');
    readFileRows(file).then(function (rows) {
      var a = analyzeTable(rows, file.name);
      if (!a || !a.validRows) throw new Error('没有识别到有效数据行（需要至少一条有 2 个以上字段的记录）');
      state.file = { name: file.name, size: file.size, ext: ext };
      state.analysis = a;
      if (location.hash === '#/file') render(); else location.hash = '#/file';
      toast('本机解析完成：' + a.validRows + ' 条有效记录 · 数据未离开浏览器');
    }).catch(function (err) {
      toast('解析失败：' + ((err && err.message) || '请检查文件格式'));
    });
  }

  function goHome() { if (location.hash === '#/home' || !location.hash || location.hash === '#/' || location.hash === '#') { render(); } else location.hash = '#/home'; }

  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!t) return;
    var act = t.getAttribute('data-act');
    if (act === 'modal-overlay') { if (e.target === t) closeModal(); return; }
    if (act === 'modal-close') { closeModal(); return; }
    if (act === 'home') { goHome(); return; }
    if (act === 'go') { e.preventDefault(); var href = t.getAttribute('data-href'); if (href) { if (location.hash === href) render(); else location.hash = href; } return; }
    if (act === 'retry-load') { state.pems = null; state.pemsError = ''; $('#ypView').innerHTML = '<div class="yp-loading"><div class="yp-skeleton"></div><div class="yp-skeleton"></div></div>'; loadData().then(function () { render(); }); return; }
    if (act === 'pems-focus') {
      state.focus = t.getAttribute('data-focus') || 'flow';
      state.customQuestion = '';
      if (location.hash === '#/pems') render(); else location.hash = '#/pems';
      return;
    }
    if (act === 'verify-hunch') {
      var ta = $('#ypHunch');
      var val = ta ? ta.value.replace(/\s+/g, ' ').trim() : '';
      if (!val) { toast('先写下一句猜想，或点左边一条疑点。'); if (ta) ta.focus(); return; }
      state.hunch = val;
      try { localStorage.setItem(LS_HUNCH, val); } catch (err) {}
      state.customQuestion = val;
      state.focus = 'flow';
      if (location.hash === '#/pems') render(); else location.hash = '#/pems';
      return;
    }
    if (act === 'open-file') { if (state.analysis) { if (location.hash === '#/file') render(); else location.hash = '#/file'; } return; }
    if (act === 'clear-file') { e.stopPropagation(); state.file = null; state.analysis = null; render(); toast('已清除本机解析结果。'); return; }
    if (act === 'pick-file') { onPickFile(); return; }
    if (act === 'open-expert') { openExpertModal(t.getAttribute('data-source') || 'pems'); return; }
    if (act === 'studio-advanced') { openStudioAdvanced(t.getAttribute('data-file') || state.studioFile || 'pdf'); return; }
    if (act === 'studio-to-decision') {
      if (!window.YutaiStudio) { toast('文件研判看板未加载。'); return; }
      var sc = window.YutaiStudio.decisionCandidate(t.getAttribute('data-file') || state.studioFile || 'pdf');
      var scArr = [];
      try { scArr = JSON.parse(localStorage.getItem(LS_CAND) || '[]'); } catch (e) {}
      if (!Array.isArray(scArr)) scArr = [];
      scArr.unshift(sc);
      try { localStorage.setItem(LS_CAND, JSON.stringify(scArr.slice(0, 20))); } catch (e) {}
      var scBrief = '【06 候选草稿】' + sc.title + '\n建议：' + sc.ask + '\n牵头：' + sc.owner + '\n时限：' + sc.deadline + '\n过关：' + sc.success + '\n停止：' + sc.stop;
      var scCopied = false;
      if (navigator.clipboard && navigator.clipboard.writeText) { try { navigator.clipboard.writeText(scBrief); scCopied = true; } catch (e) {} }
      toast('已记为 06 候选草稿（本机留痕）' + (scCopied ? '并复制交办要点' : '') + '；最终以 06 今日拍板确认为准。');
      t.disabled = true; t.textContent = '已记为 06 候选 ✓';
      return;
    }
    if (act === 'expert-confirm') { submitExpertRequest(); return; }
    if (act === 'open-request') { var id0 = t.getAttribute('data-id'); if (id0) location.hash = '#/waiting/' + encodeURIComponent(id0); return; }
    if (act === 'back-source') {
      var s = t.getAttribute('data-source');
      if (s === 'studio') { var sb = '#/studio/expert/' + (state.studioFile || 'pdf'); if (location.hash === sb) render(); else location.hash = sb; }
      else if (s === 'file' && state.analysis) { if (location.hash === '#/file') render(); else location.hash = '#/file'; }
      else { state.focus = state.focus || 'flow'; if (location.hash === '#/pems') render(); else location.hash = '#/pems'; }
      return;
    }
    if (act === 'withdraw-request') {
      var id1 = t.getAttribute('data-id');
      var rq = findRequest(id1);
      if (rq && rq.transport === 'relay' && rq.status === 'accepted') { toast(rq.source === 'studio' ? '正在回复，暂不能撤回。' : '凌哥已接单、云端正在分析，暂不能撤回。'); return; }
      if (rq && rq.transport === 'relay' && rq.remoteId && rq.status === 'pending') {
        var cfgW = relayCfg();
        if (cfgW) fetch(cfgW.url + '/api/relay/expert/requests/' + encodeURIComponent(rq.remoteId) + '/withdraw', { method: 'POST', headers: relayHeaders(true), body: '{}' }).catch(function () {});
      }
      if (state.pollingId === id1) stopPolling();
      removeRequest(id1);
      updateTopbar();
      toast(rq && rq.source === 'studio' ? '已撤回问题。' : '已撤回请求，未扣次数。');
      if (rq && rq.source === 'studio') location.hash = '#/studio/expert/' + (rq.fileId || state.studioFile || 'pdf');
      else if (rq && rq.source === 'file' && state.analysis) location.hash = '#/file';
      else if (location.hash === '#/pems') render(); else location.hash = '#/pems';
      return;
    }
    if (act === 'edit-request') {
      var id2 = t.getAttribute('data-id');
      var rq2 = findRequest(id2);
      if (!rq2) return;
      if (rq2.transport === 'relay' && rq2.status === 'accepted') { toast(rq2.source === 'studio' ? '正在回复，暂不能修改问题。' : '凌哥已接单、云端正在分析，暂不能改问题。'); return; }
      if (rq2.transport === 'relay' && rq2.remoteId && rq2.status === 'pending') {
        var cfgE = relayCfg();
        if (cfgE) fetch(cfgE.url + '/api/relay/expert/requests/' + encodeURIComponent(rq2.remoteId) + '/withdraw', { method: 'POST', headers: relayHeaders(true), body: '{}' }).catch(function () {});
      }
      if (state.pollingId === id2) stopPolling();
      var src2 = rq2.source;
      removeRequest(id2);
      updateTopbar();
      if (src2 === 'studio') {
        var sf2 = rq2.fileId || 'pdf';
        var sh2 = '#/studio/expert/' + sf2;
        if (location.hash === sh2) render(); else location.hash = sh2;
        setTimeout(function () { openStudioAdvanced(sf2, rq2.questions || []); }, 80);
        return;
      }
      state.autoOpenSource = src2 === 'studio' ? 'studio' : (src2 === 'file' && state.analysis ? 'file' : 'pems');
      var target = src2 === 'studio' ? '#/studio/expert' : (src2 === 'file' && state.analysis ? '#/file' : '#/pems');
      if (location.hash === target) render(); else location.hash = target;
      return;
    }
    if (act === 'demo-accept') { demoAccept(t.getAttribute('data-id')); return; }
    if (act === 'demo-reject') { demoReject(t.getAttribute('data-id')); return; }
    if (act === 'report-tab') {
      var tab = t.getAttribute('data-tab') || 'summary';
      var demo = t.getAttribute('data-demo') === '1';
      if (demo) location.hash = '#/demo/' + (tab === 'summary' ? 'report' : tab);
      else location.hash = '#/report/' + encodeURIComponent(t.getAttribute('data-id') || '') + '/' + tab;
      return;
    }
    if (act === 'to-decision') { toDecisionCandidate(); return; }
    if (act === 'ask-chip') {
      var q = t.getAttribute('data-text') || '';
      if (!q) return;
      if (state.reportSource === 'studio') {
        openStudioAdvanced((state.reportMeta && state.reportMeta.fileId) || state.studioFile || 'pdf', [q]);
      } else if (state.reportSource === 'file' && state.analysis) {
        openExpertModal('file', '关于「' + ((state.report && state.report.question) || '这份文件') + '」的追问：' + q);
      } else {
        openExpertModal('pems', '关于「8F 能耗账」的追问：' + q);
      }
      return;
    }
  });

  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!t) return;
    if (t.id === 'ypFileInput') { var f = t.files && t.files[0]; t.value = ''; if (f) handleFile(f); return; }
    if (t.id === 'ypBillAck') {
      var btn = $('#ypExpertConfirm');
      if (btn) btn.disabled = !t.checked;
      return;
    }
  });

  document.addEventListener('input', function (e) {
    if (e.target && e.target.id && e.target.id.indexOf('stAsk') === 0) { updateStudioAskState(); return; }
    if (e.target && e.target.id === 'ypHunch') {
      state.hunch = e.target.value;
      try { localStorage.setItem(LS_HUNCH, state.hunch); } catch (err) {}
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && state.modal) closeModal();
    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.getAttribute) {
      var act = e.target.getAttribute('data-act');
      if ((act === 'pick-file' || act === 'open-file') && e.target.tagName !== 'BUTTON') { e.preventDefault(); e.target.click(); }
    }
  });

  // 上传区拖拽（委托到 document）
  document.addEventListener('dragover', function (e) {
    var z = e.target.closest ? e.target.closest('.upload-zone[data-act="pick-file"]') : null;
    if (z) { e.preventDefault(); z.classList.add('drag'); }
  });
  document.addEventListener('dragleave', function (e) {
    var z = e.target.closest ? e.target.closest('.upload-zone[data-act="pick-file"]') : null;
    if (z) z.classList.remove('drag');
  });
  document.addEventListener('drop', function (e) {
    var z = e.target.closest ? e.target.closest('.upload-zone[data-act="pick-file"]') : null;
    if (!z) return;
    e.preventDefault(); z.classList.remove('drag');
    var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) handleFile(f);
  });

  window.addEventListener('hashchange', function () { if (state.modal) closeModal(); render(); });

  function init() {
    try { state.hunch = localStorage.getItem(LS_HUNCH) || ''; } catch (e) {}
    var view = $('#ypView');
    if (view) view.innerHTML = '<div class="yp-loading"><div class="yp-skeleton"></div><div class="yp-skeleton"></div></div>';
    loadData().then(function () { render(); });
    var rb = $('#ypRefreshBtn');
    if (rb) rb.addEventListener('click', refreshPems);
    setInterval(function () { var clk = $('#clock'); if (clk) clk.textContent = dateLabel(new Date()); }, 60000);
    // 其他标签页撤回/更新请求时同步额度与首页提示
    window.addEventListener('storage', function (e) {
      if (e.key === LS_REQ) { updateTopbar(); if (state.view === 'home' || state.view === 'waiting') render(); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
