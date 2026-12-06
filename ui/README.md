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

岗位展示数据由 data/roles.json 与运行题库生成，构建器与服务端共享 backend/app/practice_policy.py。练习方向页为 /roles，首页新请求仅提交岗位、主题、强度和预计用时来预览安排。practicepreview.js 不提交简历文本和账户凭据，错误时保留用户配置。

CSS 与脚本地址附带构建时的内容摘要版本号，生成器在资源内容改变时自动刷新引用地址。统一前端检查同时验证摘要与实际文件一致。

工作区导航显示常用入口，其余按我的准备、记录与复盘、账户与帮助分组。原生details保留键盘操作，公共navigation.js统一处理互斥、点击外部及Escape关闭。

配置地址只允许岗位、强度、模式、时长和有效主题。刷新及前进后退可恢复配置；复制链接不携带简历和账户数据。新请求使用shared/http.js统一超时、取消和登录身份复核，写请求不自动重试。

顶部导航由 `manifest.json` 生成，场景页面保留当地操作入口。`readingnav.js` 负责章节定位、焦点和当前章节。题库与练习记录使用 URL 保存筛选和分页，用 `listnavigation.js` 恢复同一浏览历史条目的位置与焦点。`notice.js` 和 `feedback.js` 提供操作结果提示，详细错误留在表单中。

小青页面在 `/assistant`，源文件在 `frontend/assistant`。先用 `npm run build` 生成 `ui/compiled`，再运行 Python 构建。构建器校验源码哈希。小青、文字练习室和后台按页面加载 React，桌宠的 React 聊天包在用户展开时加载。各入口的脚本预算包含 React 生产运行时。

文字练习室现已迁移至frontend/studio，页面脚本由Vite生成，预算190KB；正式源码与小青统一使用npm run build。独立样式为98-react-practice.css，输出practice.css。旧原生练习脚本与DOM替身测试已由TypeScript状态测试替换。

跨页桌宠由shared/qing-pet.js与petposition.js维护，聊天窗组件在frontend/widget，动效与布局在styles/99-qing-pet.css。账户头像弹窗由modules/account/avatar.js、templates/account.html和styles/91-avatar-dialog.css维护；图片仅在确认后上传，沿用服务端格式、尺寸及身份校验。当前账户页脚本预算46KB。完整交互与验收见docs/小青桌宠与头像弹窗-2026-11-17.md。
