/* 08 未来人才模型 · 双端交互 + 人力资源文件「仅内网 AI」上传契约 */
(function(){
'use strict';

const ROLES = [
  {
    id:'r1', name:'工业 AI 流程专家', target:3, can:1, score:39, status:'未接住', tone:'rose', key:'战略关键度 高', sourcePlan:'可外招 · 可内培',
    tags:['流程诊断','场景排序','产线验收'],
    outcome:'2 条核心流程跑通并验收，良率 / 成本可量化改善',
    purpose:'把 AI 从演示间拉到产线，跑通并验收 2 条核心流程。',
    outputs:'2 条核心流程跑通并验收；良率 / 成本 / 周期有可量化改善。',
    ability:'流程诊断 · 场景排序 · 产线验收 · 数据合规。',
    exp:'5 年+制造或工业软件；至少 1 次 0→1 落地。',
    collab:'工艺 / IT / 班组；3 部门协同，向老板直报。',
    redline:'数据不出内网；不越权接设备；效果不夸大。',
    evidence:'项目上线记录、验收报告、改善前后数据。',
    gapShort:'缺 2 人 · 车间落地经验', gapSub:'无合格继任 · 90 天窗口', fixShort:'外招 1 + 内培 1', fixTags:'招育',
    dims:[['数量达成',33,'1 / 3 人'],['能力达成',45,'4 / 9 项有证据'],['结构达成',50,'2 / 4 项匹配'],['接续达成',25,'无合格继任']],
    gaps:['缺 2 名可独立接住的人','缺「车间落地经验」项目证据','无合格继任，补位窗口 90 天'],
    hint:'核心缺口岗位 · 目标 3 人，现有 1 人能独立接住，无合格继任。',
    next:'90 天补位：外招 1 名 + 内培 1 名；先跑 2 条核心流程试点；老板拍板预算与授权。',
    fit:[['内部工艺骨干','培养可用','30/60/90 天跟线','purple'],['外部流程专家','搭配可用','90 天项目制+搭子','cyan'],['外部顾问','即插即用','授权诊断给目标','gold'],['纯执行型人员','暂不适配','不硬放避免损耗','gray']]
  },
  {
    id:'r2', name:'可信数据架构师', target:2, can:1, score:52, status:'未接住', tone:'amber', key:'战略关键度 高', sourcePlan:'可外招 · 可借顾问',
    tags:['分类分级','权限审计','隐私计算'],
    outcome:'数据可用不可见，核心流程能过审计、敢接客户数据',
    purpose:'让数据敢用、能用、能过审计，为可信 Token 卡位兜底。',
    outputs:'1 套分类分级与权限审计方案落地；关键数据可追溯、可审计。',
    ability:'数据分类分级 · 权限 / 审计 · 隐私计算 · 合规沟通。',
    exp:'3 年+数据治理；至少 1 次合规或审计落地。',
    collab:'IT / 法务 / 业务；对外接客户安全评审。',
    redline:'不碰原始敏感字段；不绕过审计留痕；不合规数据不接入。',
    evidence:'架构文档、权限审计报告、客户安全评审记录。',
    gapShort:'缺 1 人 · 合规架构证据', gapSub:'现有偏运维 · 缺架构设计', fixShort:'借顾问 + 内培', fixTags:'借育',
    dims:[['数量达成',50,'1 / 2 人'],['能力达成',48,'3 / 6 项有证据'],['结构达成',60,'2 / 3 项匹配'],['接续达成',50,'1 人可培养']],
    gaps:['缺 1 名能独立扛架构的人','缺分类分级 / 审计落地证据','现有团队偏运维，缺架构设计'],
    hint:'关键缺口岗位 · 目标 2 人，现有 1 人能独立接住，合规架构证据不足。',
    next:'90 天：借顾问 1 名 + 内培 1 名；先完成 1 次分类分级与权限审计，沉淀可复用架构模板。',
    fit:[['内部数据运维骨干','培养可用','30/60/90 天治理专项','purple'],['外部数据架构顾问','即插即用','90 天项目制','gold'],['外部合规顾问','搭配可用','评审+内部搭子','cyan'],['只做报表开发','暂不适配','不硬放避免错配','gray']]
  },
  {
    id:'r3', name:'行业解决方案负责人', target:2, can:1, score:65, status:'基本接住', tone:'gold', key:'战略关键度 高', sourcePlan:'可内培 · 可外招',
    tags:['行业洞察','方案设计','客户沟通'],
    outcome:'做出可复制的行业方案，拿下 1—2 个标杆客户',
    purpose:'把公司能力翻译成客户听得懂、愿意买单的行业方案。',
    outputs:'1 套可复制行业方案；1—2 个标杆客户签约或试点。',
    ability:'行业洞察 · 方案设计 · 客户高层沟通 · 成本与回报测算。',
    exp:'5 年+行业方案 / 售前；独立操盘过标杆项目。',
    collab:'销售 / 产品 / 交付；直接面对客户决策层。',
    redline:'不承诺做不到的交付；案例与数据必须可验证。',
    evidence:'签约 / 回款记录、客户案例、方案复制记录。',
    gapShort:'缺 1 人 · 可复制方案证据', gapSub:'方案依赖个人 · 未沉淀模板', fixShort:'内培 + 外借专家', fixTags:'育借',
    dims:[['数量达成',50,'1 / 2 人'],['能力达成',75,'6 / 8 项有证据'],['结构达成',70,'3 / 4 项匹配'],['接续达成',65,'1 人可培养']],
    gaps:['缺 1 名能独立面对客户的方案负责人','缺可复制方案与签约案例证据','方案依赖个人，未沉淀成模板'],
    hint:'基本接住 · 目标 2 人，现有 1 人能独立接住，方案尚未沉淀为模板。',
    next:'90 天：内部交付经理转岗培养 + 外部行业专家项目制搭配；先打 1 个标杆客户，沉淀方案模板。',
    fit:[['内部交付经理','培养可用','30/60/90 天跟方案','purple'],['外部行业专家','搭配可用','项目制+内部搭子','cyan'],['外部方案顾问','即插即用','授权标杆客户','gold'],['纯售前支持','暂不适配','不硬放避免错配','gray']]
  },
  {
    id:'r4', name:'交付项目经理', target:2, can:2, score:85, status:'已接住', tone:'green', key:'战略关键度 中高', sourcePlan:'已接住 · 配搭子',
    tags:['计划管理','风险管控','多方协同'],
    outcome:'按里程碑交付、验收、回款，项目不失控',
    purpose:'把方案稳定落地到客户现场，按里程碑验收回款。',
    outputs:'项目按里程碑交付与验收；回款与客户满意度达标。',
    ability:'计划 / 风险 / 多方协同 · 现场管理 · 客户沟通。',
    exp:'3 年+复杂项目交付；独立带过跨部门项目。',
    collab:'客户 / 产研 / 供应链；对内协调资源、对外管预期。',
    redline:'不隐瞒风险；不绕过变更流程；不牺牲合规赶工期。',
    evidence:'验收单、回款记录、项目复盘报告。',
    gapShort:'缺行业方案经验', gapSub:'大客户高层沟通证据不足', fixShort:'配行业方案搭子', fixTags:'配',
    dims:[['数量达成',100,'2 / 2 人'],['能力达成',78,'7 / 9 项有证据'],['结构达成',82,'4 / 5 项匹配'],['接续达成',80,'1 人可培养']],
    gaps:['缺行业方案经验，方案改一次就乱','缺大客户高层沟通证据','继任梯队 1 人可培养'],
    hint:'已接住 · 目标 2 人，现有 2 人能独立接住；缺行业方案经验，搭配后更稳。',
    next:'保持现有 2 人，配行业方案搭子；30 天内完成大客户沟通训练与项目复盘模板。',
    fit:[['现有项目经理','即插即用','授权交付结果','gold'],['内部项目骨干','培养可用','30/60/90 天跟项目','purple'],['外部 PM','搭配可用','项目制补位','cyan'],['纯执行型人员','暂不适配','不硬放避免损耗','gray']]
  }
];

let currentRole = ROLES[0];
let currentDetail = ROLES[0];

function roleById(id){ return ROLES.find(function(r){ return r.id === id; }) || ROLES[0]; }
function isMobile(){ return window.matchMedia('(max-width: 900px)').matches; }

const TONE = {rose:'#ff8b82', amber:'#ffc56e', gold:'#f1c27d', green:'#6bd6a0'};
const TONE_RGBA = {rose:'rgba(255,139,130,', amber:'rgba(255,197,110,', gold:'rgba(241,194,125,', green:'rgba(107,214,160,'};

const CAPS = [
  {id:'c1', name:'流程诊断', x:228, y:170, roles:['r1']},
  {id:'c2', name:'数据合规', x:320, y:158, roles:['r1','r2']},
  {id:'c3', name:'分类分级', x:412, y:172, roles:['r2']},
  {id:'c4', name:'产线验收', x:202, y:278, roles:['r1']},
  {id:'c5', name:'方案设计', x:316, y:388, roles:['r3','r4']},
  {id:'c6', name:'客户沟通', x:214, y:398, roles:['r3']},
  {id:'c7', name:'项目交付', x:430, y:390, roles:['r4']},
  {id:'c8', name:'权限审计', x:444, y:255, roles:['r2','r4']}
];
const RPOS = {r1:[118,110], r2:[522,110], r3:[118,450], r4:[522,450]};
const MARKET = {
  r1:'稀缺度 高 · 外招 3—6 个月 · 可内培 是',
  r2:'稀缺度 高 · 外招 4—8 个月 · 可内培 中',
  r3:'稀缺度 中高 · 外招 2—4 个月 · 可内培 高',
  r4:'稀缺度 中 · 外招 1—2 个月 · 可内培 高'
};

function showToast(msg, ms){
  const t = document.getElementById('toast');
  if(!t) return;
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._tm);
  t._tm = setTimeout(function(){ t.classList.remove('show'); }, ms || 2300);
}

/* ---------- 未上传：人才模型（桌面 SVG 图谱 + 手机重排模型） ---------- */
function renderModelGraph(){
  const svg = document.getElementById('modelGraph');
  if(!svg) return;
  const sel = currentRole.id;
  const selCaps = CAPS.filter(function(c){ return c.roles.indexOf(sel) >= 0; }).map(function(c){ return c.id; });
  let out = '<defs>' +
    '<radialGradient id="coreGrad" cx="50%" cy="35%" r="72%"><stop offset="0" stop-color="#3c2e18"/><stop offset=".62" stop-color="#121f31"/><stop offset="1" stop-color="#080f1a"/></radialGradient>' +
    '<radialGradient id="coreGlow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="rgba(99,213,244,.32)"/><stop offset="1" stop-color="rgba(99,213,244,0)"/></radialGradient>' +
    '</defs>';
  out += '<circle class="core-ring" cx="320" cy="280" r="232"/>';
  out += '<circle class="core-ring dash" cx="320" cy="280" r="158"/>';
  out += '<circle class="core-ring" cx="320" cy="280" r="96"/>';
  out += '<circle class="core-halo" cx="320" cy="280" r="125"/>';
  CAPS.forEach(function(c){
    c.roles.forEach(function(rid){
      const xy = RPOS[rid];
      const on = rid === sel;
      out += '<path class="cap-edge ' + (on ? 'on' : '') + '" d="M ' + xy[0] + ' ' + xy[1] + ' L ' + c.x + ' ' + c.y + '"/>';
    });
  });
  CAPS.forEach(function(c){
    const on = selCaps.indexOf(c.id) >= 0;
    const shared = c.roles.length > 1;
    out += '<g class="cap-node ' + (on ? 'on' : '') + ' ' + (shared ? 'shared' : '') + '" data-cap="' + c.id + '" transform="translate(' + c.x + ',' + c.y + ')">' +
      '<rect x="-32" y="-11" width="64" height="22" rx="7"/>' +
      '<text x="0" y="3" text-anchor="middle">' + c.name + '</text>' +
      (shared ? '<circle cx="32" cy="-11" r="6" fill="rgba(241,194,125,.92)"/><text x="32" y="-8.3" text-anchor="middle" font-size="6.8" fill="#241606" font-weight="700">' + c.roles.length + '</text>' : '') +
      '</g>';
  });
  out += '<g>' +
    '<circle cx="320" cy="280" r="64" fill="none" stroke="rgba(241,194,125,.22)" stroke-dasharray="3 5"/>' +
    '<circle class="core-body" cx="320" cy="280" r="58"/>' +
    '<text class="core-tag" x="320" y="259" text-anchor="middle">未来战略</text>' +
    '<text class="core-name" x="320" y="278" text-anchor="middle">工业可信</text>' +
    '<text class="core-name" x="320" y="294" text-anchor="middle">Token 卡位</text>' +
    '<text class="core-sub" x="320" y="313" text-anchor="middle">4 类岗位 · 目标 9 人</text>' +
    '</g>';
  ROLES.forEach(function(r){
    const xy = RPOS[r.id];
    const on = r.id === sel;
    out += '<g class="rnode ' + (on ? 'on' : '') + '" data-role="' + r.id + '" transform="translate(' + xy[0] + ',' + xy[1] + ')">' +
      '<rect x="-75" y="-33" width="150" height="66" rx="11"/>' +
      '<text class="rn-name" x="-64" y="-14">' + r.name + '</text>' +
      '<text class="rn-meta" x="-64" y="2">目标 ' + r.target + ' 人 · ' + r.sourcePlan + '</text>' +
      '<text class="rn-key" x="64" y="2" text-anchor="end">' + r.key.replace('战略关键度 ','关键度 ') + '</text>' +
      '<text class="rn-tags" x="-64" y="18">' + r.tags.join(' · ') + '</text>' +
      '</g>';
  });
  svg.innerHTML = out;
  svg.querySelectorAll('.rnode').forEach(function(el){
    el.addEventListener('click', function(){
      currentRole = roleById(el.dataset.role);
      renderModel();
    });
  });
  svg.querySelectorAll('.cap-node').forEach(function(el){
    el.addEventListener('click', function(){
      toastCap(el.dataset.cap);
    });
  });
}

function toastCap(capId){
  const c = CAPS.find(function(x){ return x.id === capId; });
  if(!c) return;
  const names = c.roles.map(function(id){ return roleById(id).name; }).join(' / ');
  showToast(c.roles.length > 1 ?
    '「' + c.name + '」被 ' + c.roles.length + ' 类岗位同时需要：' + names + ' → 可共建内训 / 共用外部顾问' :
    '「' + c.name + '」是 ' + names + ' 的专属关键能力', 2800);
}

function renderMobileModel(){
  const rolesEl = document.getElementById('mRoles');
  const capsEl = document.getElementById('mCaps');
  if(!rolesEl || !capsEl) return;
  const sel = currentRole.id;
  const selCaps = CAPS.filter(function(c){ return c.roles.indexOf(sel) >= 0; }).map(function(c){ return c.id; });
  rolesEl.innerHTML = ROLES.map(function(r){
    return '<button class="m-role ' + (r.id === sel ? 'on' : '') + '" type="button" data-mrole="' + r.id + '" aria-pressed="' + (r.id === sel) + '">' +
      '<b>' + r.name + '</b>' +
      '<span>目标 ' + r.target + ' 人 · ' + r.sourcePlan + '</span>' +
      '<em>' + r.key.replace('战略关键度 ','关键度 ') + '</em>' +
      '</button>';
  }).join('');
  capsEl.innerHTML = CAPS.map(function(c){
    const on = selCaps.indexOf(c.id) >= 0;
    const shared = c.roles.length > 1;
    return '<button class="m-cap ' + (on ? 'on' : '') + ' ' + (shared ? 'shared' : '') + '" type="button" data-mcap="' + c.id + '">' +
      c.name + (shared ? '<i>' + c.roles.length + '</i>' : '') + '</button>';
  }).join('');
  rolesEl.querySelectorAll('[data-mrole]').forEach(function(el){
    el.addEventListener('click', function(){
      currentRole = roleById(el.dataset.mrole);
      renderModel();
    });
  });
  capsEl.querySelectorAll('[data-mcap]').forEach(function(el){
    el.addEventListener('click', function(){ toastCap(el.dataset.mcap); });
  });
}

function renderRoleDetail(){
  const r = currentRole;
  const box = document.getElementById('roleDetail');
  if(!box) return;
  box.innerHTML =
    '<div class="insp-head">' +
      '<div><b>' + r.name + '</b><span class="insp-sub">' + r.key + ' · 目标 ' + r.target + ' 人 · 行业与战略推演草案</span></div>' +
      '<span class="badge gold"><i></i>模型草案</span>' +
    '</div>' +
    '<div class="insp-purpose">' + r.purpose + '</div>' +
    '<div class="insp-rows">' +
      '<div class="irow gold"><label>关键产出</label><p>' + r.outputs + '</p></div>' +
      '<div class="irow"><label>能力组合</label><p>' + r.ability + '</p></div>' +
      '<div class="irow"><label>经验门槛</label><p>' + r.exp + '</p></div>' +
      '<div class="irow"><label>协作接口</label><p>' + r.collab + '</p></div>' +
      '<div class="irow red"><label>红线 / 合规</label><p>' + r.redline + '</p></div>' +
    '</div>' +
    '<div class="insp-evidence"><b>证据要求：</b>' + r.evidence + '。没有证据就标“待验证”，不做“凭感觉打分”。</div>' +
    '<div class="insp-basis"><b>推演依据</b>战略目标 · 产业趋势 · 同类岗位公开画像 · 岗位任务推演；关键结论标注来源与日期。不含宇泰内部信息，老板确认后才作为盘点尺子。</div>' +
    '<div class="insp-market"><b>行业信号 · 推演参考</b><span>' + (MARKET[r.id] || '稀缺度 高') + '</span></div>' +
    '<div class="insp-rule"><b>用人规则</b>即插即用 / 搭配可用 / 培养可用 / 暂不适配 —— 上传后按证据判定，AI 不替老板拍板。</div>' +
    '<div class="insp-mapping">' +
      '<div class="imt"><b>这把尺子怎么量岗位达成度</b><span>上传宇泰文件后内网 AI 自动对齐</span></div>' +
      '<div class="im-grid">' +
        '<div><b>数量达成</b><span>目标人数 → 现有可独立接住人数</span></div>' +
        '<div><b>能力达成</b><span>关键产出 / 能力组合 → 证据覆盖</span></div>' +
        '<div><b>结构达成</b><span>经验门槛 / 协作接口 → 经历匹配</span></div>' +
        '<div><b>接续达成</b><span>岗位梯队 → 继任与补位窗口</span></div>' +
      '</div>' +
    '</div>' +
    '<div class="insp-foot"><span>这把尺子 → 数量 · 能力 · 结构 · 接续</span><b>待老板确认</b></div>';
}

function renderModel(){
  renderModelGraph();
  renderMobileModel();
  renderRoleDetail();
}

/* ---------- 上传后示例：报告级可视化 ---------- */
const HEAT_COLS = ['流程诊断','数据合规','分类分级','方案设计','客户沟通','项目交付'];
const HEAT_DATA = {
  r1:[65,45,20,55,40,60],
  r2:[35,70,55,40,45,50],
  r3:[50,65,30,80,85,60],
  r4:[55,75,35,70,80,90]
};

function renderMatrix(){
  const svg = document.getElementById('matrixSvg');
  if(!svg) return;
  const W=560, H=300, L=48, R=548, T=12, B=268;
  const x = function(v){ return L + ((v-0.8)/2.4) * (R-L); };
  const y = function(sc){ return T + (1 - sc/100) * (B-T); };
  const y85 = y(85), y60 = y(60);
  let out = '';
  out += '<rect x="' + L + '" y="' + T + '" width="' + (R-L) + '" height="' + (y85-T) + '" fill="rgba(107,214,160,.055)"/>';
  out += '<rect x="' + L + '" y="' + y85 + '" width="' + (R-L) + '" height="' + (y60-y85) + '" fill="rgba(241,194,125,.05)"/>';
  out += '<rect x="' + L + '" y="' + y60 + '" width="' + (R-L) + '" height="' + (B-y60) + '" fill="rgba(255,139,130,.045)"/>';
  [25,50,75].forEach(function(v){
    const yy = y(v);
    out += '<line x1="' + L + '" y1="' + yy + '" x2="' + R + '" y2="' + yy + '" stroke="rgba(126,183,218,.08)" stroke-width="1"/><text x="' + (L-8) + '" y="' + (yy+3) + '" text-anchor="end" font-size="8" fill="#5e7688">' + v + '</text>';
  });
  out += '<line x1="' + L + '" y1="' + T + '" x2="' + R + '" y2="' + T + '" stroke="rgba(126,183,218,.1)" stroke-width="1"/><line x1="' + L + '" y1="' + B + '" x2="' + R + '" y2="' + B + '" stroke="rgba(126,183,218,.22)" stroke-width="1"/><line x1="' + L + '" y1="' + T + '" x2="' + L + '" y2="' + B + '" stroke="rgba(126,183,218,.22)" stroke-width="1"/>';
  out += '<line x1="' + L + '" y1="' + y85 + '" x2="' + R + '" y2="' + y85 + '" stroke="rgba(107,214,160,.55)" stroke-width="1" stroke-dasharray="5 5"/><line x1="' + L + '" y1="' + y60 + '" x2="' + R + '" y2="' + y60 + '" stroke="rgba(255,197,110,.55)" stroke-width="1" stroke-dasharray="5 5"/>';
  out += '<text x="' + (R-2) + '" y="' + (y85-5) + '" text-anchor="end" font-size="8" fill="#7fbfa2">已接住 ≥85%</text><text x="' + (R-2) + '" y="' + (y60-5) + '" text-anchor="end" font-size="8" fill="#d7ab6d">基本接住 60—84%</text><text x="' + (R-2) + '" y="' + (B-7) + '" text-anchor="end" font-size="8" fill="#cf8c86">未接住 &lt;60%</text>';
  [1,2,3].forEach(function(v){
    const xx = x(v);
    out += '<line x1="' + xx + '" y1="' + T + '" x2="' + xx + '" y2="' + B + '" stroke="rgba(126,183,218,.1)" stroke-dasharray="2 6"/><text x="' + xx + '" y="' + (B+16) + '" text-anchor="middle" font-size="8.5" fill="#8fa7b9">' + v + ' 人</text>';
  });
  out += '<text x="' + ((L+R)/2) + '" y="' + (H-4) + '" text-anchor="middle" font-size="8" fill="#5e7688">目标人数（未来人才模型口径）</text>';
  out += '<text x="10" y="' + ((T+B)/2) + '" text-anchor="middle" font-size="8" fill="#5e7688" transform="rotate(-90 10 ' + ((T+B)/2) + ')">岗位达成度</text>';
  function labelPos(r){
    if(r.id==='r1') return {lx:x(r.target)-44, anchor:'end'};
    return {lx:x(r.target)+32, anchor:'start'};
  }
  ROLES.forEach(function(r){
    const cx = x(r.target), cy = y(r.score), gap = r.target - r.can;
    const rad = 14 + gap*6.2 + r.target*1.8;
    const c = TONE[r.tone], ca = TONE_RGBA[r.tone];
    const on = r.id === currentDetail.id;
    const circ = 2*Math.PI*(rad-4);
    const lp = labelPos(r);
    const ly = r.id==='r3' ? cy-5 : r.id==='r2' ? cy+4 : cy-1;
    out += '<g data-bubble="' + r.id + '" style="cursor:pointer" opacity="' + (on?1:.82) + '">';
    out += '<circle cx="' + cx + '" cy="' + cy + '" r="' + (rad+8) + '" fill="' + ca + (on?'.11':'.05') + ')"/>';
    out += '<circle cx="' + cx + '" cy="' + cy + '" r="' + rad + '" fill="rgba(8,16,27,.92)" stroke="' + c + '" stroke-width="' + (on?2:1.2) + '"' + (on?' filter="url(#bubbleGlow)"':'') + '/>';
    out += '<circle cx="' + cx + '" cy="' + cy + '" r="' + (rad-4) + '" fill="none" stroke="rgba(126,183,218,.14)" stroke-width="2.4"/>';
    out += '<circle cx="' + cx + '" cy="' + cy + '" r="' + (rad-4) + '" fill="none" stroke="' + c + '" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="' + (circ*r.score/100).toFixed(1) + ' ' + circ.toFixed(1) + '" transform="rotate(-90 ' + cx + ' ' + cy + ')"/>';
    out += '<text x="' + cx + '" y="' + (cy+3.4) + '" text-anchor="middle" font-size="' + (on?10.8:10) + '" font-weight="700" fill="#f3f9fd">' + r.score + '%</text>';
    const lxText = lp.lx;
    const edgeX = lp.anchor==='end' ? cx-rad-4 : cx+rad+4;
    const labelEdge = lp.anchor==='end' ? lxText+4 : lxText-4;
    out += '<line x1="' + edgeX + '" y1="' + cy + '" x2="' + labelEdge + '" y2="' + (ly-1) + '" stroke="' + c + '" stroke-opacity=".45" stroke-width="1"/>';
    out += '<text x="' + lxText + '" y="' + ly + '" text-anchor="' + lp.anchor + '" font-size="9.2" font-weight="600" fill="' + (on?'#f1f8fd':'#c2d6e5') + '">' + r.name + '</text>';
    out += '<text x="' + lxText + '" y="' + (ly+10.5) + '" text-anchor="' + lp.anchor + '" font-size="7.8" fill="' + c + '">' + (gap>0 ? ('缺 ' + gap + ' 人 · ' + r.status) : '已接住 · 可配搭子') + '</text>';
    out += '</g>';
  });
  svg.innerHTML = '<defs><filter id="bubbleGlow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="3.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>' + out;
  svg.querySelectorAll('[data-bubble]').forEach(function(g){
    g.addEventListener('click', function(){ selectDetail(g.dataset.bubble, true); });
  });
}

function renderMobileMatrix(){
  const box = document.getElementById('mMatrix');
  if(!box) return;
  box.innerHTML = ROLES.map(function(r){
    const gap = r.target - r.can;
    const c = TONE[r.tone];
    const state = gap>0 ? ('缺 ' + gap + ' 人 · ' + r.status) : '已接住 · 可配搭子';
    return '<button class="mm-row ' + (r.id === currentDetail.id ? 'on' : '') + '" type="button" data-mrole="' + r.id + '">' +
      '<div class="mm-top"><b>' + r.name + '</b><span class="mm-score" style="color:' + c + '">' + r.score + '%</span></div>' +
      '<div class="mm-meta"><span>目标 ' + r.target + ' 人 · 可独立接住 ' + r.can + ' 人</span><em>' + state + '</em></div>' +
      '<div class="mm-bar"><i style="width:' + r.score + '%;background:linear-gradient(90deg,' + c + ',' + c + '99)"></i><u class="t60"></u><u class="t85"></u></div>' +
      '</button>';
  }).join('');
  box.querySelectorAll('[data-mrole]').forEach(function(el){
    el.addEventListener('click', function(){ selectDetail(el.dataset.mrole, true); });
  });
}

function renderHeatmap(){
  const wrap = document.getElementById('heatmap');
  if(!wrap) return;
  let html = '<div class="hh rh">关键岗位（目标人数）</div>' + HEAT_COLS.map(function(c){ return '<div class="hh">' + c + '</div>'; }).join('');
  ROLES.forEach(function(r){
    const vals = HEAT_DATA[r.id];
    html += '<button class="hrow-label ' + (r.id === currentDetail.id ? 'on' : '') + '" type="button" data-row="' + r.id + '"><i style="background:' + TONE[r.tone] + '"></i>' + r.name + ' · ' + r.target + '人</button>';
    vals.forEach(function(v, i){
      const cls = v<40 ? 'low' : v<60 ? 'mid' : v<80 ? 'ok' : 'high';
      const hatch = (i===2 && v<40) ? ' hatch' : '';
      html += '<div class="hc ' + cls + hatch + '" title="' + r.name + ' · ' + HEAT_COLS[i] + ' 覆盖 ' + v + '%">' + v + '</div>';
    });
  });
  wrap.innerHTML = html;
  wrap.querySelectorAll('.hrow-label').forEach(function(el){
    el.addEventListener('click', function(){ selectDetail(el.dataset.row, true); });
  });
}

function renderAllDemo(){
  renderMatrix();
  renderMobileMatrix();
  renderHeatmap();
  renderDemoDetail();
}

function selectDetail(id, shouldScroll){
  currentDetail = roleById(id);
  renderAllDemo();
  if(shouldScroll && isMobile()){
    setTimeout(function(){
      const dp = document.getElementById('detailPanel');
      if(dp && dp.scrollIntoView) dp.scrollIntoView({behavior:'smooth', block:'start'});
    }, 40);
  }
}

function renderRadar(r){
  const W=190, H=182, cx=95, cy=92, R=54;
  const vals = r.dims.map(function(d){ return d[1]; });
  const axes = [
    {a:-Math.PI/2, label:'数量', v:vals[0], lx:cx, ly:cy-R-18, anchor:'middle'},
    {a:0, label:'能力', v:vals[1], lx:cx+R+10, ly:cy+2, anchor:'start'},
    {a:Math.PI/2, label:'结构', v:vals[2], lx:cx, ly:cy+R+22, anchor:'middle'},
    {a:Math.PI, label:'接续', v:vals[3], lx:cx-R-10, ly:cy+2, anchor:'end'}
  ];
  const pt = function(a, rad){ return [cx+Math.cos(a)*rad, cy+Math.sin(a)*rad].map(function(v){ return v.toFixed(1); }).join(','); };
  let out = '';
  [1,.75,.5,.25].forEach(function(f){
    out += '<polygon points="' + axes.map(function(ax){ return pt(ax.a, R*f); }).join(' ') + '" fill="none" stroke="rgba(126,183,218,' + (f===1?'.26':'.11') + ')" stroke-width="1"/>';
  });
  axes.forEach(function(ax){ const p = pt(ax.a, R); out += '<line x1="' + cx + '" y1="' + cy + '" x2="' + p.split(',')[0] + '" y2="' + p.split(',')[1] + '" stroke="rgba(126,183,218,.16)" stroke-width="1"/>'; });
  out += '<polygon points="' + axes.map(function(ax){ return pt(ax.a, R*.85); }).join(' ') + '" fill="none" stroke="rgba(241,194,125,.55)" stroke-width="1" stroke-dasharray="3 3"/>';
  const dataPts = axes.map(function(ax){ return pt(ax.a, R*Math.max(ax.v,4)/100); }).join(' ');
  const c = TONE[r.tone], ca = TONE_RGBA[r.tone];
  out += '<polygon points="' + dataPts + '" fill="' + ca + '.48)" stroke="' + c + '" stroke-width="1.8" stroke-linejoin="round"/>';
  axes.forEach(function(ax){
    const p = pt(ax.a, R*Math.max(ax.v,4)/100).split(',');
    out += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3" fill="#0a1420" stroke="' + c + '" stroke-width="1.8"/>';
  });
  axes.forEach(function(ax){
    out += '<text x="' + ax.lx + '" y="' + ax.ly + '" text-anchor="' + ax.anchor + '" font-size="8.6" fill="#9ab2c4">' + ax.label + '</text>';
    out += '<text x="' + ax.lx + '" y="' + (ax.ly+11) + '" text-anchor="' + ax.anchor + '" font-size="9.4" font-weight="700" fill="' + c + '">' + ax.v + '%</text>';
  });
  return '<svg viewBox="0 0 ' + W + ' ' + H + '">' + out + '</svg>';
}

function renderDemoDetail(){
  const r = currentDetail;
  const set = function(id, val){ const el = document.getElementById(id); if(el) el.textContent = val; };
  set('detailSub', '示例 · ' + r.name);
  set('detailName', r.name);
  set('ringScore', r.score + '%');
  const st = document.getElementById('detailStatus');
  if(st){ st.className = 'st ' + r.tone; st.textContent = r.status; }
  set('detailHint', r.hint);
  const rw = document.getElementById('radarWrap');
  if(rw) rw.innerHTML = renderRadar(r);
  const gl = document.getElementById('gapList');
  if(gl) gl.innerHTML = r.gaps.map(function(g){ return '<div><i></i><span>' + g + '</span></div>'; }).join('');
  const fl = document.getElementById('fitList');
  if(fl) fl.innerHTML = r.fit.map(function(f){ return '<div class="fit-row"><span class="fp">' + f[0] + '</span><span class="ft ' + f[3] + '">' + f[1] + '</span><span class="fh">' + f[2] + '</span></div>'; }).join('');
  set('nextText', r.next);
}

/* ---------- 视图切换 ---------- */
function switchView(view){
  const demo = view === 'demo';
  document.body.classList.toggle('view-demo', demo);
  document.body.classList.toggle('view-empty', !demo);
  document.querySelectorAll('.seg button').forEach(function(b){
    const on = b.dataset.view === (demo ? 'demo' : 'empty');
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  const segNote = document.getElementById('segNote');
  if(segNote) segNote.textContent = demo ? '当前：示例结果 · 非宇泰真实数据，仅演示页面形态' : '当前：未上传 · 不编造任何宇泰人数与达成度';
  const cm = document.getElementById('crumbMode');
  if(cm) cm.textContent = demo ? '示例结果 · 非宇泰数据' : '未上传 · 待盘点';
  const tb = document.getElementById('topBadge');
  if(tb) tb.innerHTML = demo ? '<i></i>示例数据 · 非宇泰真实人力' : '<i></i>待上传宇泰人力资源文件';
}
document.querySelectorAll('[data-view]').forEach(function(b){
  b.addEventListener('click', function(){ switchView(b.dataset.view === 'demo' ? 'demo' : 'empty'); });
});

/* ---------- 战略 chip：当前仅 token 有推演模型 ---------- */
document.querySelectorAll('.chip').forEach(function(c){
  c.addEventListener('click', function(){
    if(c.dataset.strategy !== 'token'){
      c.classList.remove('hint-flash'); void c.offsetWidth; c.classList.add('hint-flash');
      showToast('当前仅完成「工业可信 Token 卡位」的人才模型推演；其他战略待补充推演后再展开。', 2600);
      return;
    }
    document.querySelectorAll('.chip').forEach(function(x){ x.classList.remove('on'); });
    c.classList.add('on');
    const n1 = document.getElementById('strategyName');
    const n2 = document.getElementById('mStrategyName');
    if(n1) n1.textContent = '工业可信 Token 卡位';
    if(n2) n2.textContent = '工业可信 Token 卡位';
  });
});

/* ---------- 占位按钮统一 toast，避免死按钮 ---------- */
document.querySelectorAll('[data-toast]').forEach(function(b){
  b.addEventListener('click', function(){ showToast(b.dataset.toast, 2800); });
});

/* ---------- 宇泰人力资源文件上传：仅允许内网 AI ---------- */
(function(){
  var cfg = (window.YUTAI_RUNTIME && window.YUTAI_RUNTIME.talentIntranet) || window.YUTAI_TALENT_INTRANET || { enabled: false, endpoint: '' };
  var uploadModal = document.getElementById('uploadModal');
  if (!uploadModal) return;
  var hrFiles = document.getElementById('hrFiles');
  var fileList = document.getElementById('fileList');
  var uploadState = document.getElementById('uploadState');
  var dropzone = document.getElementById('dropzone');
  var openers = document.querySelectorAll('[data-open-upload]');
  var pickedFiles = [];
  var sending = false;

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
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function(ch){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[ch]; });
  }
  function renderFiles() {
    if (!pickedFiles.length) {
      fileList.innerHTML = '<div class="file-empty">尚未选择文件</div>';
      uploadState.textContent = readyText();
      return;
    }
    fileList.innerHTML = pickedFiles.map(function(f){
      return '<div class="file-row"><b>' + esc(f.name) + '</b><span>' + (f.size / 1024).toFixed(1) + ' KB · 待内网 AI 解析</span></div>';
    }).join('');
    uploadState.textContent = '已选 ' + pickedFiles.length + ' 个文件 · 尚未上传';
  }
  function acceptFiles(list) {
    var ok = /\.(xlsx|xls|csv|docx|doc|pdf)$/i;
    var all = Array.from(list || []);
    var good = all.filter(function(f){ return ok.test(f.name); });
    if (good.length !== all.length) {
      uploadState.textContent = '仅支持 xlsx / csv / docx / pdf；已忽略不支持的格式';
    }
    pickedFiles = good;
    renderFiles();
  }
  function openModal() {
    var t = document.getElementById('toast'); if (t) t.classList.remove('show');
    uploadModal.classList.add('open');
    uploadModal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    if (!pickedFiles.length) uploadState.textContent = readyText();
  }
  function closeModal() {
    uploadModal.classList.remove('open');
    uploadModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
  }
  openers.forEach(function(b){ b.addEventListener('click', openModal); });
  document.getElementById('closeUpload').addEventListener('click', closeModal);
  document.getElementById('cancelUpload').addEventListener('click', closeModal);
  uploadModal.addEventListener('click', function(e){ if (e.target === uploadModal) closeModal(); });
  document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && uploadModal.classList.contains('open')) closeModal(); });
  document.getElementById('chooseFiles').addEventListener('click', function(e){ e.stopPropagation(); hrFiles.click(); });
  dropzone.addEventListener('click', function(){ hrFiles.click(); });
  dropzone.addEventListener('keydown', function(e){
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hrFiles.click(); }
  });
  hrFiles.addEventListener('change', function(){
    acceptFiles(hrFiles.files);
    try { hrFiles.value = ''; } catch (e) {}
  });
  dropzone.addEventListener('dragover', function(e){ e.preventDefault(); dropzone.classList.add('drag'); });
  dropzone.addEventListener('dragleave', function(){ dropzone.classList.remove('drag'); });
  dropzone.addEventListener('drop', function(e){
    e.preventDefault(); dropzone.classList.remove('drag');
    acceptFiles(e.dataTransfer && e.dataTransfer.files);
  });

  var sendBtn = document.getElementById('sendUpload');
  sendBtn.addEventListener('click', async function(){
    if (sending) return;
    if (!pickedFiles.length) { uploadState.textContent = '请先选择宇泰人力资源文件'; return; }
    var endpoint = resolveEndpoint();
    if (!endpoint) {
      uploadState.textContent = '内网 AI 接口未连接 · 未上传任何文件';
      return;
    }
    sending = true;
    var oldLabel = sendBtn.textContent;
    sendBtn.disabled = true;
    sendBtn.textContent = '解析中…';
    uploadState.textContent = '正在送内网 AI 解析…';
    var fd = new FormData();
    pickedFiles.forEach(function(f){ fd.append('files', f, f.name); });
    fd.append('mode', 'hr-intranet-only');
    fd.append('source', 'yutai-talent');
    try {
      var res = await fetch(endpoint.href, { method: 'POST', body: fd, credentials: 'same-origin' });
      var data = null;
      try { data = await res.json(); } catch (e) {}
      if (!res.ok || (data && data.ok === false)) throw new Error((data && data.message) || ('HTTP ' + res.status));
      uploadState.textContent = '已送内网 AI 队列 · 原件不出内网';
      fileList.querySelectorAll('.file-row span').forEach(function(x){
        x.textContent = x.textContent.replace('待内网 AI 解析', '内网 AI 解析中');
      });
    } catch (err) {
      uploadState.textContent = '内网 AI 暂不可用 · 未上传成功，未外发任何文件';
    } finally {
      sending = false;
      sendBtn.disabled = false;
      sendBtn.textContent = oldLabel;
    }
  });
})();

/* ---------- 初始化 ---------- */
renderModel();
renderAllDemo();
(function(){
  function centerActiveTab(){
    var act = document.querySelector('.m-tabs a.on');
    if (act && act.parentElement && window.matchMedia('(max-width: 1180px)').matches) {
      act.parentElement.scrollLeft = Math.max(0, act.offsetLeft - 120);
    }
  }
  centerActiveTab();
  window.addEventListener('load', function(){ setTimeout(centerActiveTab, 80); });
  setTimeout(centerActiveTab, 350);
})();

})();