# 宇泰李国强工作台

只读、可演示的董事长工作台前端。客户页面只呈事实、证据、选项与回执；不展示内部方法、算法、模型路由与客户配置。

## 操作演示

[![李国强工作台操作演示](assets/demo/workbench-demo-poster.jpg)](https://zhanglingshare.github.io/yutai-chairman-workbench/assets/demo/workbench-demo.mp4)

- [在线播放操作演示（约 77 秒，1080p 字幕版）](https://zhanglingshare.github.io/yutai-chairman-workbench/assets/demo/workbench-demo.mp4)
- 仓库内文件：[assets/demo/workbench-demo.mp4](assets/demo/workbench-demo.mp4)
- 演示路线：统一登录 → 00 指挥中心 → 01 晨报 → 03 研判室 → 06 今日拍板（含预览交办单）。画面全部来自本地公开演示站，使用 `DEMO · 示范数据`，不含真实 PEMS 快照、内网模型地址或客户数据。

## 页面

- VANO 公共产品门户（无需登录）：https://zhanglingshare.github.io/yutai-chairman-workbench/000.html （展示 VANO 理念、当下功能结构与双 01 身份关系；不提供工作台入口，不含企业数据）
- 登录：https://zhanglingshare.github.io/yutai-chairman-workbench/login.html （全站统一登录入口，账号由管理员分配）
- 00 指挥中心：https://zhanglingshare.github.io/yutai-chairman-workbench/
- 01 晨报：https://zhanglingshare.github.io/yutai-chairman-workbench/brief.html
- 02 观察台：https://zhanglingshare.github.io/yutai-chairman-workbench/observe.html
- 03 研判室：https://zhanglingshare.github.io/yutai-chairman-workbench/yanpan.html
- 04 AI测试：https://zhanglingshare.github.io/yutai-chairman-workbench/ai-test.html
- 05 战略决策：https://zhanglingshare.github.io/yutai-chairman-workbench/strategy.html
- 06 决策建议：https://zhanglingshare.github.io/yutai-chairman-workbench/decision.html
- 07 园区实况：https://zhanglingshare.github.io/yutai-chairman-workbench/07.html
- 李国强画像：https://zhanglingshare.github.io/yutai-chairman-workbench/profile.html

## 边界

- 本仓库只放前端壳与演示数据，不放核心算法、Prompt、评测集、权重、模型配置和客户身份配置。
- 提醒与报警严格分开；本工作台不替代正式告警系统，不执行设备控制。
- VANO 000 门户是公开产品门户，只展示公开理念与结构，不泄露宇泰真实企业数据、内部模型地址或凭据；正式工作台仍受统一登录保护。

## 运行态

页面默认 `DEMO · 示范数据`。Trial / Live 由部署时的 `assets/runtime-config.js` 切换，不复制页面代码。
