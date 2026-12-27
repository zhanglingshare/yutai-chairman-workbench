/* 运行态配置：只走宇泰内网 AI 本机服务；不再配置任何外链中转 */
window.YUTAI_RUNTIME = window.YUTAI_RUNTIME || {
  mode: "live",
  label: "只读 · 园区快照",
  apiBase: "",
  dataBase: "data/",
  readOnly: true,
  trial: null
};
