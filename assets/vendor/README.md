# 宇泰董事长工作台 · 本地开源 UI 依赖

全部为本地自托管文件，不依赖 CDN，不引入构建流程；直接放在 `assets/vendor/` 下供静态页面引用。

| 目录 | 版本 | 用途 | 许可 |
|---|---|---|---|
| `echarts/` | 6.1.0 | 数据可视化：点阵、环形仪表、折线、条形、悬停与加载动画 | Apache-2.0 |
| `motion/` | 15.0.3 | 界面动效：数字滚动、卡片分层进入、页签与按钮反馈 | MIT |
| `lucide/` | 1.96.0 | 统一线性图标 | ISC |

## 引用示例

```html
<!-- 放在页面末尾、业务脚本之前 -->
<script src="assets/vendor/echarts/echarts.min.js" defer></script>
<script src="assets/vendor/motion/motion.js" defer></script>
<script src="assets/vendor/lucide/lucide.min.js" defer></script>
```

浏览器全局变量：

- `echarts`：`echarts.init(dom)` 后 `setOption(...)`
- `Motion`：`Motion.animate(...)`、`Motion.spring(...)`
- `lucide`：`lucide.createIcons()` 会把 `<i data-lucide="图标名">` 替换为 SVG

## 接入原则

- 页面界面文字保持中文，不引入英文标签；上述库只负责图形、动效与图标。
- 图表容器需设置明确的宽高，并在窗口尺寸变化时调用 `chart.resize()`。
- 动效需尊重 `prefers-reduced-motion`，数据说明文字不使用滚动动画。
- 新增页面时优先复用本目录，不新增外链 CDN。