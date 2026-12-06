# 首页模块

`ui/pages/home.js` 只负责依赖声明和初始化顺序。这里的文件通过 `@module home/name` 在构建时注入同一个 IIFE，不增加 HTTP 请求，也不创建全局状态。

- navigation：顶部导航状态、跨页面入口和新手指引。
- demonstration：作答、追问和复盘示例，支持键盘切换、片段链接和按需读取题库原题。
- practice：配置、简历提交与创建状态。复盘示例可以在原页面预填专项，公开配置由 shared/practiceintent.js 解析。
- input：简历文本输入与输入法处理。
- motion：内容首次进入视口时的淡入，跟随浏览器的减少动态效果设置。

首页、方向页、概览和安排预览的新 JSON 请求使用 shared/http.js；历史功能仍可使用 shared/fetch.js 的响应身份保护。WebSocket 和音频流继续由各自状态机管理。

模块依赖 `select`、`selectAll` 等页面词法变量，不能作为独立脚本挂载。新增模块需显式登记在 home.js，并保持 build/check 通过。账户或简历内容不得加入 URL 配置或浏览器持久缓存。
