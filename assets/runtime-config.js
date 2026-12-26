/* 运行态配置：GitHub Pages 默认 Demo；Trial / Live 部署时替换本文件，不改页面代码 */
window.YUTAI_RUNTIME = window.YUTAI_RUNTIME || {
  mode: "live",                 // demo | trial | live
  label: "只读 · 园区快照",
  apiBase: "",                  // 本机实时服务地址（仅本地版由 runtime-local.js 注入；GitHub Pages 为空）
  relayUrl: "https://svbe9spn1dmdam37g1l48.apigateway-cn-beijing.volceapi.com", // 火山引擎中转：GitHub Pages 可指挥本地 HCY02 做只读巡检
  relayClientKey: "ytc_4hGNFuauOGdQXxedBglo8jV-", // 公开客户端标识，仅用于向中转下发只读巡检任务；不含任何内网凭据
  dataBase: "data/",            // 静态演示数据目录
  readOnly: true,
  talentIntranet: { enabled: false, endpoint: "", allowSameOrigin: false }, // 08 页人力资源上传：仅本机/内网部署时注入；公开仓库不写内网地址与凭据
  trial: null                   // { tenantId, days, endsAt, inviteRequired, dailyCallLimit, totalBudget }
};
