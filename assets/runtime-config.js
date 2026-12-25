/* 运行态配置：GitHub Pages 默认 Demo；Trial / Live 部署时替换本文件，不改页面代码 */
window.YUTAI_RUNTIME = window.YUTAI_RUNTIME || {
  mode: "live",                 // demo | trial | live
  label: "只读 · 园区快照",
  apiBase: "",                  // Trial / Live 私有 API 地址
  dataBase: "data/",            // 静态演示数据目录
  readOnly: true,
  trial: null                   // { tenantId, days, endsAt, inviteRequired, dailyCallLimit, totalBudget }
};
