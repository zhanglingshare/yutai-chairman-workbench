/* 08 未来战略需要什么人 · 页面交互与内网 AI 上传接口 */
(function(){
'use strict';
const ROLES = {
  r1: {
    title:'工业 AI 流程专家', gap:'关键缺口 2 人 · 先补 1 人做样板',
    profile:['2 条核心流程跑通并验收','高 · 跨工艺 / IT / 班组','是 · 先做试点再复制','高 · 3 个部门协同','高 · 数据不出内网','直报 · 90 天验收'],
    fit:[
      ['muted','即插即用','暂无足够证据','先做 2 周诊断，不硬下结论',''],
      ['cyan','搭配可用','外部人才 B · 核心能力够，缺现场落地拼图','处理方式：<em>配驻厂交付搭子 + 项目制授权</em>',''],
      ['violet','培养可用','内部候选 A · 底子好，暂接不住完整结果','处理方式：<em>给 30 / 60 / 90 天任务梯度</em>',''],
      ['muted','暂不适配','纯执行型 · 只按工时、没有决策边界','处理方式：<em>不硬放，避免组织损耗</em>','']
    ],
    next:[['怎么用','项目制授权，给 90 天试点目标'],['怎么配','驻厂交付搭子 + 数据工程搭子'],['怎么育','30 天跟岗 → 60 天独立带一条流程 → 90 天验收'],['怎么验','2 周流程诊断 + 90 天试点']],
    boundary:'不替老板拍经营决策 · 不碰客户敏感原件'
  },
  r2: {
    title:'可信数据架构师', gap:'关键缺口 1 人 · 先做 2 周数据盘点',
    profile:['统一数据口径与权限边界','高 · 跨系统 / 合规','是 · 从盘点开始','中高 · IT / 业务 / 外部','极高 · 数据安全','技术负责人 · 2 周出清单'],
    fit:[
      ['muted','即插即用','暂无足够证据','先做只读盘点，不碰生产数据',''],
      ['cyan','搭配可用','外部数据架构师 · 有平台经验，缺企业内网约束','处理方式：<em>配数据工程搭子 + 合规接口人</em>',''],
      ['violet','培养可用','内部 IT 骨干 · 懂系统，缺架构与治理经验','处理方式：<em>给 30 / 60 / 90 天数据治理任务</em>',''],
      ['muted','暂不适配','只会堆工具 · 不讲口径与权限','处理方式：<em>不硬放，先补治理意识</em>','']
    ],
    next:[['怎么用','先做 2 周只读盘点，不碰生产数据'],['怎么配','数据工程搭子 + 合规接口人'],['怎么育','盘点 → 口径 → 权限 → 小范围试点'],['怎么验','1 张数据资产表 + 1 套权限边界']],
    boundary:'敏感数据不出内网 · 权限变更由老板批准'
  },
  r3: {
    title:'行业解决方案', gap:'可内部培养 · 2 人梯队',
    profile:['把战略翻译成客户听得懂的方案','中高 · 行业 + 客户','是 · 先做样板','高 · 销售 / 交付 / 客户','中 · 对外承诺','业务负责人 · 30 天出样板'],
    fit:[
      ['green','即插即用','内部候选 A · 做过同类行业方案','处理方式：<em>直接授权，给客户目标</em>',''],
      ['violet','培养可用','内部业务骨干 · 懂客户，缺结构化方案','处理方式：<em>给 30 / 60 / 90 天方案训练</em>',''],
      ['muted','暂不适配','只会念产品 · 不愿下客户现场','处理方式：<em>不硬放，避免客户损耗</em>',''],
      ['muted','待验证','跨学科画像 C · 建模强，缺行业证据','处理方式：<em>先跟 2 次客户访谈</em>','']
    ],
    next:[['怎么用','先授权一条行业线，30 天出样板方案'],['怎么配','行业专家 + 交付项目经理'],['怎么育','30 天客户访谈 → 60 天方案打样 → 90 天投标/验收'],['怎么验','1 份样板方案 + 1 次客户验证']],
    boundary:'不替公司对外承诺 · 方案报价由老板拍板'
  },
  r4: {
    title:'交付项目经理', gap:'可外部连接 · 先把节点排清',
    profile:['里程碑、验收物、多方协同不掉链','中 · 多方协同','偏 0→1 · 试点项目','极高 · 客户 / 内部 / 伙伴','中高 · 交付节点','项目周报 · 90 天验收'],
    fit:[
      ['muted','即插即用','暂无足够证据','先给一个 90 天试点项目验证',''],
      ['cyan','搭配可用','外部军师 · 项目制，有方法缺企业内部授权','处理方式：<em>项目制入局，配内部接口人</em>',''],
      ['violet','培养可用','内部项目经理 · 懂业务，缺复杂项目打法','处理方式：<em>给 30 / 60 / 90 天项目跟跑</em>',''],
      ['muted','暂不适配','只会排甘特图 · 不解决跨部门卡点','处理方式：<em>不硬放，先补协同能力</em>','']
    ],
    next:[['怎么用','先给一个 90 天试点项目，明确验收物'],['怎么配','驻厂交付搭子 + 业务接口人'],['怎么育','30 天跟跑 → 60 天独立主持 → 90 天验收'],['怎么验','1 份项目作战图 + 里程碑回执']],
    boundary:'不自动派单 · 不越过老板做承诺'
  }
};

function renderRole(key){
  const r = ROLES[key]; if(!r) return;
  document.querySelectorAll('[data-role]').forEach(n => n.classList.toggle('active', n.dataset.role === key));
  document.getElementById('roleTitle').textContent = r.title;
  document.getElementById('roleGap').textContent = r.gap;
  const labels = ['关键产出','问题复杂度','从 0 到 1','协作密度','容错 / 合规','和老板的接口'];
  document.getElementById('profileGrid').innerHTML = r.profile.map((v,i) => `<div class="profile-item"><label>${labels[i]}</label><b>${v}</b></div>`).join('');
  document.getElementById('fitList').innerHTML = r.fit.map(f => `<div class="fit-row"><span class="fit-badge ${f[0]}">${f[1]}</span><div class="fit-copy"><b>${f[2]}</b><span>${f[3]}</span></div></div>`).join('');
  document.getElementById('nextGrid').innerHTML = r.next.map(n => `<div class="next-item"><label>${n[0]}</label><b>${n[1]}</b></div>`).join('');
  document.getElementById('boundaryText').textContent = r.boundary;
}
document.querySelectorAll('[data-role]').forEach(n => n.addEventListener('click', () => renderRole(n.dataset.role)));

const STRATEGY_LABELS = {
  token:'工业可信 Token 卡位', ai:'AI 进制造流程', data:'区域产业数据变现', gov:'政企项目落地', global:'海外市场拓展'
};
document.querySelectorAll('.chip').forEach(c => c.addEventListener('click', () => {
  document.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === c));
  document.getElementById('strategyLabel').textContent = STRATEGY_LABELS[c.dataset.strategy];
}));


/* ---------- 宇泰人力资源文件上传：仅允许内网 AI ---------- */
(function () {
  'use strict';
  var cfg = (window.YUTAI_RUNTIME && window.YUTAI_RUNTIME.talentIntranet) || window.YUTAI_TALENT_INTRANET || { enabled: false, endpoint: '' };
  var uploadModal = document.getElementById('uploadModal');
  if (!uploadModal) return;
  var hrFiles = document.getElementById('hrFiles');
  var fileList = document.getElementById('fileList');
  var uploadState = document.getElementById('uploadState');
  var dropzone = document.getElementById('dropzone');
  var pickedFiles = [];

  function isPrivateHost(hostname) {
    var h = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
    return h === 'localhost' || h === '127.0.0.1' || h === '::1' ||
      /^10\./.test(h) || /^192\.168\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h) ||
      h.indexOf('.') === -1;
  }
  function resolveEndpoint() {
    if (!cfg || !cfg.enabled || !cfg.endpoint) return null;
    try {
      var u = new URL(String(cfg.endpoint), location.href);
      if (!/^https?:$/.test(u.protocol)) return null;
      if (u.origin === location.origin && isPrivateHost(location.hostname)) return u;
      if (isPrivateHost(u.hostname)) return u;
      if (u.origin === location.origin && cfg.allowSameOrigin === true) return u;
      return null;
    } catch (e) { return null; }
  }
  function readyText() {
    return resolveEndpoint() ? '内网 AI 已就绪 · 尚未选择文件' : '当前未连接内网 AI · 文件不会上传';
  }
  function renderFiles() {
    if (!pickedFiles.length) {
      fileList.innerHTML = '<div class="file-empty">尚未选择文件</div>';
      uploadState.textContent = readyText();
      return;
    }
    fileList.innerHTML = pickedFiles.map(function (f) {
      return '<div class="file-row"><b>' + String(f.name).replace(/[<>&]/g, '') + '</b><span>' + (f.size / 1024).toFixed(1) + ' KB · 待内网 AI 解析</span></div>';
    }).join('');
    uploadState.textContent = '已选 ' + pickedFiles.length + ' 个文件 · 尚未上传';
  }
  function acceptFiles(list) {
    var ok = /\.(xlsx|xls|csv|docx|doc|pdf)$/i;
    var all = Array.from(list || []);
    var good = all.filter(function (f) { return ok.test(f.name); });
    if (good.length !== all.length) {
      uploadState.textContent = '仅支持 xlsx / csv / docx / pdf；已忽略不支持的格式';
    }
    pickedFiles = good;
    renderFiles();
  }
  document.getElementById('openUpload').addEventListener('click', function () {
    uploadModal.classList.add('show');
    uploadState.textContent = readyText();
  });
  function closeModal() { uploadModal.classList.remove('show'); }
  document.getElementById('closeUpload').addEventListener('click', closeModal);
  document.getElementById('cancelUpload').addEventListener('click', closeModal);
  document.getElementById('chooseFiles').addEventListener('click', function (e) { e.stopPropagation(); hrFiles.click(); });
  dropzone.addEventListener('click', function () { hrFiles.click(); });
  hrFiles.addEventListener('change', function () { acceptFiles(hrFiles.files); });
  dropzone.addEventListener('dragover', function (e) { e.preventDefault(); dropzone.classList.add('drag'); });
  dropzone.addEventListener('dragleave', function () { dropzone.classList.remove('drag'); });
  dropzone.addEventListener('drop', function (e) { e.preventDefault(); dropzone.classList.remove('drag'); acceptFiles(e.dataTransfer.files); });

  document.getElementById('sendUpload').addEventListener('click', async function () {
    if (!pickedFiles.length) { uploadState.textContent = '请先选择人力资源文件'; return; }
    var endpoint = resolveEndpoint();
    if (!endpoint) {
      uploadState.textContent = '内网 AI 接口未连接 · 未上传任何文件';
      return;
    }
    uploadState.textContent = '正在送内网 AI 解析…';
    var fd = new FormData();
    pickedFiles.forEach(function (f) { fd.append('files', f, f.name); });
    fd.append('mode', 'hr-intranet-only');
    fd.append('source', 'yutai-talent');
    try {
      var res = await fetch(endpoint.href, { method: 'POST', body: fd, credentials: 'same-origin' });
      var data = null;
      try { data = await res.json(); } catch (e) {}
      if (!res.ok || (data && data.ok === false)) throw new Error((data && data.message) || ('HTTP ' + res.status));
      uploadState.textContent = '已送内网 AI 队列 · 原件不出内网';
      fileList.querySelectorAll('.file-row span').forEach(function (x) {
        x.textContent = x.textContent.replace('待内网 AI 解析', '内网 AI 解析中');
      });
    } catch (err) {
      uploadState.textContent = '内网 AI 暂不可用 · 未上传成功，未外发任何文件';
    }
  });
})();

})();
