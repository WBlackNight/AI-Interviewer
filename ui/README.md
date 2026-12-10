# 青栈原生前端源代码

这里是当前22页前端的模板与样式维护入口。根目录HTML与assets/中的CSS、JS是交付产物；业务页面HTML、CSS、页面JS、共享账户菜单JS和桌宠启动JS共五个初始静态请求，后台页面不加载桌宠，共四个。业务API另计，悬浮聊天包在用户展开时加载。

- manifest.json：页面、地址、脚本、工作区导航和样式顺序的唯一登记表，本机网关也读取它。
- 同一任务下的页面用 manifest 的 task_navigation 登记。长页面可通过 data-section-links 接入章节导航，链接指向带 ID 的标题或章节。指南通过同一个 readingnav 模块接入侧栏和移动目录。
- templates/：完整页面模板。公共工作区导航用标记生成；练习、报告及语音保留场景内导航。
- modules/home/：首页按导航、演示、动效和练习配置拆分，构建时组装。
- pages/：每页业务状态机与事件。不要将正式评分状态混入实时陪练。
- shared/：会话校验、文本DOM构造、匿名/账户令牌、JSON响应身份保护，以显式include标记注入各自IIFE；account-menu.js与qing-pet.js单独生成公共脚本，避免跨页重复逻辑。
- styles/：按manifest顺序合并，基础、组件、首页、工作区、控件、阅读层级、布局与导航分开维护。顺序是级联合约；新增组件在对应模块修改，避免再向交付文件追加覆盖。

在项目根目录运行：

```powershell
.\backend\.venv\Scripts\python.exe tools/build_ui.py
.\backend\.venv\Scripts\python.exe tools/build_ui.py --check
.\backend\.venv\Scripts\python.exe tools/verify_ui.py
```

生成器只依赖Python标准库，先验证所有文件和manifest中每页显式JS字节上限，再写交付文件。原生脚本保留函数名、语句换行与源代码可读性，交付缩进使用制表符并删除整行注释；React入口复用Vite编译包，并核对源码哈希。--check不写文件，用于CI拒绝源代码/交付不同步。

首页的作答、追问和复盘示例支持键盘操作、片段链接与减少动态效果。例题原文由用户触发后读取当前题库。运行资源预算统一由 `manifest.json` 登记，题库和练习记录的脚本预算分别为 18,000 与 20,000 字节。题单的 `batchselect.js` 在构建时注入，不增加运行时请求。工作区样式按业务域拆分，由 `30-workspace.css` 顺序组装。

账户结构统一检查token、账户ID、用户名和有效期。HTTP公共层在JSON正文读取完成后再次核对会话；保留每页的取消、请求期限与错误恢复，不重试写操作。报告二进制导出及WebSocket仍使用各自的令牌复核与清理逻辑。

默认预览是离线隔离数据；只有显式启用真实服务才会联系供应商。前端、源代码、交付包均不能包含backend/.env或其密钥。

microphone.js以include注入两种语音页，统一设备选择、授权超时及迟到流释放；枚举设备不申请权限，只有用户点击开始才调用getUserMedia。语音页新增输入支持与失败恢复，预算显式调整为22KB。选择控件保留原生语义，桌面支持base-select的浏览器增强下拉面板，移动端及旧浏览器保留原生选择。

新手指引由用户打开。登录回跳仅允许同源应用页面。首页 PDF 在用户确认后上传。语音自动判停会先停止采集，再等待保存确认。两种语音页允许 30 秒播放缓存。

公共动效时长和缓动定义在 `00-tokens-base.css`。按压反馈使用 100ms，控件状态使用 160ms，内容切换使用 240ms。通用入场改变透明度和位置。开启减少动态效果后，仍可手动切换示例和使用章节导航。

#### 开源 UI 与动效参考

| GitHub 项目 | 许可证 | 青栈中的用法 |
| --- | --- | --- |
| [Motion](https://github.com/motiondivision/motion) | MIT | 文字练习室锁定 `motion@15.0.2`、只引入 `motion/mini`。题目切换后先移交焦点，再短暂淡入题干。 |
| [AutoAnimate](https://github.com/formkit/auto-animate) | MIT | 借鉴结果更新时保持列表区域稳定的思路。题库加载下一页时保留上一组结果的空间。 |
| [Anime.js](https://github.com/juliangarnier/anime) | MIT | 借鉴交错入场。题库、练习记录、逐轮报告每项相差 18ms，最多延迟 54ms。 |
| [Open Props](https://github.com/argyleink/open-props/blob/main/package.json) | MIT | 用 CSS 自定义属性统一时长、缓动和交错间隔，供各页面复用。 |
| [Radix Primitives](https://github.com/radix-ui/primitives) | MIT | 首页示例标签继续用 ARIA 管理选中状态和键盘导航，指示线仅提供视觉辅助。 |
| [Headless UI](https://github.com/tailwindlabs/headlessui) | MIT | 导航、弹窗和标签保留原生语义，动效由状态驱动。 |
| [React Spectrum / React Aria](https://github.com/adobe/react-spectrum) | Apache-2.0 | 工作区操作与练习题干增强键盘焦点反馈，题库用状态区播报结果更新。 |
| [shadcn/ui](https://github.com/shadcn-ui/ui) | MIT | 参考操作层级与状态样式。题库以题干为主，已选主题沿用按钮按下语义。 |

原生页面的动效由本地 CSS 实现。文字练习室在浏览器缺少 Web Animations API 或系统启用减少动态效果时直接呈现新题；在设置切换或组件卸载时取消正在运行的动画。

#### 全站设计参考

| GitHub 项目 | 许可证 | 在青栈中的用法 |
| --- | --- | --- |
| [Primer Primitives](https://github.com/primer/primitives) | MIT | 将间距、表面边框和控件尺寸定义为可跨页面使用的变量。 |
| [Radix Colors](https://github.com/radix-ui/colors) | MIT | 给页面底色、卡片表面、交互背景和文字各自分配色值。 |
| [USWDS](https://github.com/uswds/uswds) | 大部分 CC0，部分素材另有条款 | 搜索、筛选和操作区使用流式列，窄屏维持阅读与操作顺序。 |
| [GOV.UK Frontend](https://github.com/alphagov/govuk-frontend) | MIT | 先显示任务标题，再显示同组导航和当前操作，表单状态紧邻控件。 |
| [Carbon](https://github.com/carbon-design-system/carbon) | Apache-2.0 | 用同一间距刻度区分控件组、页面区块和主要内容。 |
| [Tabler](https://github.com/tabler/tabler) | 核心 MIT，第三方资源各有条款 | 概览、题库覆盖、账户和计划把同组指标并入一条统计区。 |
| [Starlight](https://github.com/withastro/starlight) | MIT | 指南桌面保留目录栏，窄屏可折叠，当前章节使用明确的选中状态。 |
| [Mantine](https://github.com/mantinedev/mantine) | MIT | 岗位题卡按可用宽度排布，资料与统计组件复用同一密度。 |

页面标题和主操作复用 `page-header`。任务导航由 `manifest.json` 定义，模板中的 `<!-- @task-navigation -->` 标记决定其跟随页面标题的位置。路由、权限和练习会话仍由现有层处理。上表为设计模式参考，本轮保留现有构建与依赖。

#### AffectUI 适配

参考 [AffectUI 的公开源码](https://github.com/flohoeller/affectui/tree/b27866820c66b61c103efcb75de4008cc4092d6b)。上游组件面向 React 19，青栈保留 React 18，将样式集中到 `109-affect-patterns.css`，并在交付样式中保留 MIT 许可。原生页面和 React 页面采用同一组界面变量。

| 公开模式 | 项目中的使用位置 |
| --- | --- |
| Thinking Loader 与 Shimmer Loader | 小青和悬浮窗播报实际请求阶段，等待首段回答时显示占位。报告、练习概览和管理后台共用有限次扫光，开启减少动态效果时显示静态占位。 |
| Progress Tracker 与 Segmented Control | 文字练习每轮显示作答、等待保存确认和接收下一步。文字、语音和实时对话使用统一的路径选中样式。 |
| Tool Call Card 与 Message Actions | 用可展开卡片展示实际返回的参考资料，将复制、查看题库和练习入口放在回答下方。操作在完整回答后显示。 |
| Smart Recommendation 与 Empty State | 两个聊天入口共用建议卡和登录提示，点击建议填入输入框。题库和历史空状态给出下一步操作。练习概览优先显示下一步，同一登录会话刷新时保留内容，切换账户时立即收起。 |
| Change Summary | 同题复练分栏显示新增覆盖和仍待补强的要点，继续使用服务端提供的可比性结果。 |
| Reaction Bar 与 Pagination | 社区归并点赞和收藏，保留举报入口。原生列表在窄屏将上一页、页码和下一页排成一行。 |
| Grid Background | 首页桌面用渐隐细网格作为静态背景。 |

岗位展示数据由 data/roles.json 与运行题库生成，构建器与服务端共享 backend/app/practice_policy.py。练习方向页为 /roles，首页新请求仅提交岗位、主题、强度和预计用时来预览安排。practicepreview.js 不提交简历文本和账户凭据，错误时保留用户配置。

CSS 与脚本地址附带构建时的内容摘要版本号，生成器在资源内容改变时自动刷新引用地址。统一前端检查同时验证摘要与实际文件一致。

工作区导航显示常用入口，其余按我的准备、记录与复盘、账户与帮助分组。原生details保留键盘操作，公共navigation.js统一处理互斥、点击外部及Escape关闭。

配置地址只允许岗位、强度、模式、时长和有效主题。刷新及前进后退可恢复配置；复制链接不携带简历和账户数据。新请求使用shared/http.js统一超时、取消和登录身份复核，写请求不自动重试。

顶部导航由 `manifest.json` 生成，场景页面保留当地操作入口。`readingnav.js` 负责章节定位、焦点和当前章节。题库与练习记录使用 URL 保存筛选和分页，用 `listnavigation.js` 恢复同一浏览历史条目的位置与焦点。`notice.js` 和 `feedback.js` 提供操作结果提示，详细错误留在表单中。

小青页面在 `/assistant`，源文件在 `frontend/assistant`。先用 `npm run build` 生成 `ui/compiled`，再运行 Python 构建。构建器校验源码哈希。小青、文字练习室和后台按页面加载 React，桌宠的 React 聊天包在用户展开时加载。各入口的脚本预算包含 React 生产运行时。

文字练习室现已迁移至frontend/studio，页面脚本由Vite生成，预算190KB；正式源码与小青统一使用npm run build。独立样式为98-react-practice.css，输出practice.css。旧原生练习脚本与DOM替身测试已由TypeScript状态测试替换。

跨页桌宠由shared/qing-pet.js与petposition.js维护，聊天窗组件在frontend/widget，动效与布局在styles/99-qing-pet.css。账户头像弹窗由modules/account/avatar.js、templates/account.html和styles/91-avatar-dialog.css维护；图片仅在确认后上传，沿用服务端格式、尺寸及身份校验。当前账户页脚本预算46KB。完整交互与验收见docs/小青桌宠与头像弹窗-2026-11-17.md。
