/* 宇泰 AI 测试 · 共用脚本（无外部依赖） */
const AT = (() => {
  const PALETTE = ["#65e4ff", "#ffb45c", "#58e4a8", "#8bb7ff", "#c59bff", "#ff8f8f"];
  const PAGE_PASS = "zl888888";
  const STORE_KEY = "yutai_aitest_unlocked";
  let unlocked = false;
  try { unlocked = sessionStorage.getItem(STORE_KEY) === "1"; } catch (_e) { unlocked = false; }
  let onUnlock = null;

  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = (v, d = 1) => (v == null || isNaN(v)) ? "—" : Number(v).toFixed(d);
  const pct = v => (v == null || isNaN(v)) ? "—" : (Math.round(v * 10) / 10).toFixed(1) + "%";
  const ms = n => n == null ? "—" : (n / 1000).toFixed(n < 10000 ? 1 : 0) + "s";
  const shortName = d => String(d || "").replace("Qwen2.5-", "Qwen ").replace("Llama3.1-", "Llama ").replace("混元4 Flash", "混元4");
  const colorOf = (models, key) => {
    const i = (models || []).findIndex(m => m.key === key);
    return PALETTE[(i < 0 ? 0 : i) % PALETTE.length];
  };
  const scoreClass = v => v == null ? "" : v >= 90 ? "good" : v >= 80 ? "mid" : v >= 70 ? "warn" : "bad";
  const barClass = v => v == null ? "" : v >= 90 ? "green" : v >= 80 ? "" : v >= 70 ? "amber" : "red";

  async function loadReport() {
    const urls = ["data/ai-test-report.json?t=" + Date.now(), "api/aitest/report?t=" + Date.now()];
    let lastErr = null;
    for (const u of urls) {
      try {
        const r = await fetch(u, { cache: "no-store" });
        if (!r.ok) throw new Error("HTTP " + r.status);
        const j = await r.json();
        if (j && j.models && j.cases) return j;
      } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error("报告数据缺失");
  }

  function setGenTime(rep) {
    const el = document.getElementById("genTime");
    if (el) el.textContent = "报告时间 " + ((rep && rep.meta && rep.meta.generated_at) || "—");
  }

  function lockHtml(title, desc) {
    return `<section class="section" id="secLock">
      <div class="card lock-card">
        <div class="lock-ico">🔒</div>
        <h2>${esc(title || "完整报告已加密")}</h2>
        <p>${esc(desc || "输入查看密码后，可查看完整图表、明细和原始回答。")}</p>
        <form class="lock-form" id="lockForm" autocomplete="off">
          <input class="lock-input" id="lockPwd" type="password" placeholder="请输入查看密码" aria-label="查看密码">
          <button class="lock-btn" type="submit">查看完整报告</button>
        </form>
        <div class="lock-err" id="lockErr"></div>
        <div class="lock-note">密码验证后，本次浏览内所有子页无需重复输入。</div>
      </div>
    </section>`;
  }

  function bindLock(cb) {
    onUnlock = cb;
    const form = document.getElementById("lockForm");
    const inp = document.getElementById("lockPwd");
    const err = document.getElementById("lockErr");
    if (inp) inp.focus();
    if (!form) return;
    form.addEventListener("submit", e => {
      e.preventDefault();
      const v = inp ? inp.value.trim() : "";
      if (v === PAGE_PASS) {
        unlocked = true;
        try { sessionStorage.setItem(STORE_KEY, "1"); } catch (_e) {}
        if (onUnlock) onUnlock();
        return;
      }
      if (err) err.textContent = v ? "密码不对，请再试一次。" : "请输入查看密码。";
      if (inp) { inp.value = ""; inp.focus(); }
    });
  }

  function foot(rep, label) {
    return `<div class="foot">
      <div><b>宇泰高科云谷 · 宇泰李国强工作台</b> · ${esc(label || "04 AI测试")}</div>
      <div>数据说明：由宇泰内网 AI 真实作答与实测自动整理；本报告不等同于上线验收结论。${rep && rep.meta && rep.meta.generated_at ? " · 生成于 " + esc(rep.meta.generated_at) : ""}</div>
    </div>`;
  }

  function avgCap(rep, name) {
    const vals = (rep.models || []).map(m => (m.capability || []).find(x => x.name === name)).filter(Boolean).map(x => x.score);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  }
  function avgBiz(rep, name) {
    const vals = (rep.models || []).map(m => (m.business || []).find(x => x.name === name)).filter(Boolean).map(x => x.score);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  }
  function sortedModels(rep) {
    return [...(rep.models || [])].sort((a, b) => b.score - a.score);
  }
  function svgText(x, y, text, opt) {
    const o = opt || {};
    return `<text x="${x}" y="${y}" fill="${o.fill || "#8fa7b7"}" font-size="${o.size || 11}" text-anchor="${o.anchor || "start"}" font-family="${o.mono ? "var(--mono)" : "var(--sans)"}" font-weight="${o.weight || 400}">${esc(text)}</text>`;
  }

  return {
    PALETTE, PAGE_PASS, esc, num, pct, ms, shortName, colorOf, scoreClass, barClass,
    loadReport, setGenTime, lockHtml, bindLock, foot, avgCap, avgBiz, sortedModels, svgText,
    isUnlocked: () => unlocked
  };
})();
window.AT = AT;