# 组件能力目录

- 工作台聊天图片与 GIF 使用 AgentImagePreviewProvider / AgentImagePreviewPanel，在右侧非模态预览；复用 PPT 面板响应式尺寸和图片解码加载态，支持关闭与 Escape，切换会话清空。

## 账户与对话管理

- `MiniSubscriptionPanel` / `MiniOrdersPanel`：从 `@features/account` 懒加载，提供与小程序一致的套餐、积分包、订单与退款能力；按当前账号隔离请求生命周期。
- `MiniPaymentQrModal`（account 内部）：生成绑定当前账号的短期小程序码，仅通过服务端订单核实到账，关闭或过期清理轮询。
- `RenameConversationModal`：位于 `features/workspace/components`，接收 `session`、`onSave(id, title)`、`onClose`；标题最多 100 字，保存时阻止重复提交和关闭，失败保留草稿。


## Agent 交互卡片

- `PresentationPreview`（agent 内部）：图片完成浏览器解码后才显示，等待时保留加载占位；切换签名 URL 重置状态，加载失败明确提示。PPT 页面编辑支持 canvas 文字元素，保留图片、SVG、颜色与坐标。
- `PresentationResultCard`：聊天消息内读取 PPT 任务的最新状态，等待、渲染和保存时自动更新；完成后显示交付提示及可编辑 PPTX 下载。封面与标题整块点击打开聊天右侧非模态预览，独立下载入口；与预览面板的修改、取消和重试同步，返回窗口时刷新状态和签名链接，卸载时取消请求与定时器。历史工具结果只作任务定位，不作为当前完成状态。
- `WebResearchResultCard`（`src/features/agent/components/WebResearchResultCard.jsx`）：接收 `tool`、`result`，由 `AgentResultCard` 分派 `search_web` / `read_webpage`；展示安全来源链接、发布时间与获取时间、可展开的纯文本正文摘录，以及空态、失败与截断提示。实时结果与历史恢复共用此组件。`AgentTraceCard` 为搜索和读取显示本地化进度。
- 管理台 `/workspace/admin/agent-web-search` 复用共享 Button、FormField 和 LoadingSpinner；保存联网开关与只写 API Key，测试仅针对已保存配置，密钥留空保留、显式勾选清除。

- `AgentResultCard`（`src/features/agent/components/AgentResultCard.jsx`）：接收 `tool`、`result`、`onPrompt(text): Promise<boolean>`、`disabled`；统一呈现文章、系列、定时计划、邮件、知识、测验结果、记忆、子任务、发布结果及未知 MCP 结果。查看操作读取真实资源；写操作发送明确工具请求，服务端审批规则保持有效。异步按钮有同步锁、loading 和失败恢复。
- `QuizMessage` / `QuizCardStack` 支持 `disabled`、`answered`，分别锁定执行/审批中的卡片和已提交的历史卡片；`onSubmit` 返回 `false` 时保留答案供重试。
- `AgentConversationMessage` / `WorkspaceAgentConversationMessage` 支持 `children` 作为助手回复的交付内容，放在正文之后、操作栏与时间之前；PPT 卡片按轮次归属对应回复，实时完成与历史恢复使用相同规则。
- `AgentConversationTimeline` 支持 `onCardPrompt`、`cardsDisabled`，对实时和恢复后的工具结果使用相同展示。`resultCardModel.js` 的工具覆盖、动作键和历史事件投影与小程序保持一致，契约回归测试检查两端覆盖。
- 图片、文件、步骤和审批继续复用 `ImageToolResult`、`ArtifactCard`、`PlanCard`、`AgentApprovalCard`；文件内容和审批参数可展开检查，未知工具有可查看详情的兜底结果卡。

- 个人设置中的语言与回复偏好复用 `src/features/profile/components/LanguagePreferencesPanel.jsx`；个人设置与工作台设置共用该面板。界面语言为中文 / English，Agent 回复偏好为自动 / 中文 / English；切换不重建对话或改变历史消息。

页面开发、重构或评审前先阅读本目录；优先复用已登记组件。新增通用组件或调整其公开 API 时，必须同步更新本文件。

## 迁移说明

共享 UI 新代码统一进入 `src/shared/ui`，按 `primitives`、`overlays`、`forms`、`data-display`、`navigation`、`feedback`、`preview` 分类。`src/components/common` 已完成仓库内迁移并停止新增；当前仅为 LiveDemoSandbox 的用户代码注册表保留 `@/components/common/CustomSelect` 字符串别名，业务源码不得继续使用旧路径。应用级布局归 `src/app`，业务组件归对应 `src/features`。

## 颜色与字体（Design Tokens）

单一真相源：[`src/styles/index.css`](src/styles/index.css) `@theme`（与 [`tailwind.config.js`](tailwind.config.js) 对齐）。

### 颜色原则

- **中性为主**：页面底、卡片、边框、正文用 `canvas` / `surface` / `border` / `ink*`。
- **主题色只做点缀**：`accent`（随明暗主题切换的中性强调色）仅用于头像、徽标、主 CTA、链接、焦点环、选中细态；禁止大面积 `bg-accent` / `bg-primary` 铺底。
- **新代码优先 `accent`**；`primary` 是 accent 的兼容别名，勿再扩展新的 `primary-*` 用法。
- **状态色**：`success` / `warning` / `danger` / `info`（可用 `*-soft` 底、`*-fg` 字）。

| Token                                               | 用途     |
| --------------------------------------------------- | -------- |
| `accent` / `accent-soft` / `accent-fg`              | 主题点缀 |
| `ink` / `ink-secondary` / `ink-muted` / `ink-faint` | 文字层级 |
| `canvas` / `surface` / `surface-muted`              | 背景     |
| `border` / `border-strong`                          | 描边     |
| `success` / `warning` / `danger` / `info`           | 状态     |

禁止：业务里随意写 `sky-*`、`#36f`、硬编码灰阶 hex（演示页故意多彩的样本除外）。

### PC 端视觉与几何规范

- 桌面根字号固定为 `100%`，尊重浏览器字号设置；不随屏幕宽度放大整套控件。中文显式回退 PingFang SC / Microsoft YaHei。
- 颜色必须引用语义 token。`canvas` 是主内容面，`surface` 是侧栏/辅助面，`surface-muted` 是悬停/选中面；不再给普通下拉选项和表单写死紫色。
- 按钮保持现有 32 / 36 / 40 / 44px 高度；普通输入框最小 40px（多行输入可增长），紧凑输入 36px。保持共享 Button / formStyles / CustomSelect 的尺寸一致。
- 几何 token：`radius-control` 12px、`radius-card` 16px、`radius-panel` 20px、`radius-dialog` 24px；菜单外层 12px + 内边距 4px，对应菜单项 8px 圆角。同心规则用于紧贴嵌套，不强制套到卡片中的独立按钮。
- 间距使用 4 / 8 / 12 / 16 / 24 / 32px；同组更紧、跨组更松。卡片以细边框区分，浮层和弹窗使用 `shadow-float` / `shadow-dialog`，不叠加多层重阴影。
- 分页使用无边框 Chevron 前后翻页与中性浅底当前页（`aria-current="page"`），单页隐藏导航并保留条数/每页数量；避免把分页设计成主 CTA。
- 保留明暗主题、键盘操作和 reduced-motion；按当前产品偏好，控件不显示额外聚焦光圈/描边；错误、警告、成功仍使用语义状态色。

### 字体原则

- **全项目统一 `font-sans` / `font-chat` → Plus Jakarta Sans**（UI 与 Agent 对话一致，仅字号字重不同）
- 代码：`font-mono` → JetBrains Mono（仅代码块/行内代码使用，界面文字一律不用等宽字体）
- 字号 → 字重规范（`text-<token>` 自带字号、行高与默认字重，勿再写 `text-[9px]` / `text-[10px]` / `text-[11px]` / 裸 `text-sm font-bold`）：

| Token          | 字号 | 行高 | 字重 | 用途                   |
| -------------- | ---- | ---- | ---- | ---------------------- |
| `text-display` | 24px | 1.3  | 700  | 页面主标题             |
| `text-heading` | 18px | 1.35 | 700  | 区块标题               |
| `text-title`   | 16px | 1.4  | 600  | 卡片/面板标题          |
| `text-body`    | 14px | 1.5  | 400  | 正文（默认）           |
| `text-caption` | 12px | 1.45 | 400  | 辅助说明               |
| `text-micro`   | 11px | 1.4  | 400  | 表格标签、徽标、元信息 |

- 字重阶梯：`font-medium`(500) 辅助文字、`font-semibold`(600) 正文强调、`font-bold`(700) 标题。
- 标题、段落一律用 `div` / `span` + 上述 token 类名，不用 `h1-h6` / `p` 标签。

## 通用交互

| 组件                   | 路径                                         | 适用场景                                                       | 关键 API / 说明                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ---------------------- | -------------------------------------------- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CustomSelect`         | `@shared/ui/forms/CustomSelect`              | 单选枚举、状态和权限切换                                       | `options: { value, label }[]`、`value`、`onChange`、`size: md/sm/xs`（`sm` 为紧凑表单高度，匹配 `h-9`；`xs` 为小字号紧凑下拉，适合多列表单）；支持键盘、点击外部关闭与自动向上展开。禁止新写原生 `select`。旧路径 `@components/common/CustomSelect` 仅作兼容出口。                                                                                                                                                                                                                                                                                             |
| `TimezoneSelect`       | `@shared/ui/forms/TimezoneSelect`            | 所有定时类功能（定时邮箱、定时发文等）的时区选择               | 基于 `CustomSelect`；`value`、`onChange`、`size: md/sm`；预置 10 个常用 IANA 时区并实时计算 UTC 偏移；`value` 不在预置列表时以原文展示（兼容历史数据）。禁止在业务里另写时区下拉或自由输入时区文本。旧路径仅作兼容出口。                                                                                                                                                                                                                                                                                                                                       |
| `FormField`            | `@shared/ui/forms/FormField`                 | 表单区块（label + 控件 + 可选提示）                            | `label`（为空则省略）、`htmlFor`、`hint`（辅助说明）、`className`（网格定位）、`children`。配合 `@shared/ui/forms/formStyles` 的 `formInputCls` / `formInputSmCls` 使用，禁止在业务里另写 label/input 样式常量。旧路径仅作兼容出口。                                                                                                                                                                                                                                                                                                                           |
| `PasswordInput`        | `@shared/ui/forms/PasswordInput`             | 登录改密与后台 API 密钥/凭据输入                               | 原生密码输入封装；`size: md/sm`、`leading`（前置图标）、`maskedHint`（未编辑时在下方展示已保存密钥的首尾脱敏摘要）、`wrapperClassName`、其余 props 透传给 `input`。内置右侧 `Eye` / `EyeOff` 本地输入显隐切换并隐藏浏览器原生重复眼睛图标，禁用态自动回退遮罩。                                                                                                                                                                                                                                                                                                 |
| `TimeInput`            | `@shared/ui/forms/TimeInput`                 | HH:mm 时间输入（定时触发时间等）                               | 原生 `type="time"` 封装；`size: md/sm`、`openOnClick`（点击整块呼出选择器）、其余 props 透传；`step` 固定 60。禁止新写 `type="time"` 裸输入。旧路径仅作兼容出口。                                                                                                                                                                                                                                                                                                                                                                                              |
| `CreatableMultiSelect` | `@shared/ui/forms/CreatableMultiSelect`      | 标签、多选项，且允许输入新项                                   | `value: string[]`、`onChange`、`options`、`placeholder`。旧路径仅作兼容出口。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `Modal`                | `@shared/ui/overlays/Modal`                  | 确认、编辑、表单弹窗                                           | `isOpen`、`onClose`、`title`、`footer`、`width`、`height`（默认 560px）、`bodyScrollable`（默认 true；设为 false 后由弹窗内容自行管理滚动）、`showBackdrop`（默认 true，可关闭视觉蒙版）；弹框固定尺寸并限制在视口内，默认主体内部滚动。已实现 Portal、焦点管理与背景滚动锁定。旧路径仅作兼容出口。                                                                                                                                                                                                                                                                                                                                 |
| `ConfirmModal`         | `@shared/ui/overlays/ConfirmModal`           | 删除、退出登录等二次确认                                       | 基于 `Modal`；`isOpen`、`onClose`、`onConfirm`、`title`、`message`/`children`、`confirmText`、`cancelText`、`confirming`、`danger`（默认 true）。旧路径仅作兼容出口。                                                                                                                                                                                                                                                                                                                                                                                          |
| `Pagination`           | `@shared/ui/navigation/Pagination`           | 列表底部分页                                                   | `page`、`pageSize`、`total`、`pageSizeOptions`（默认 `[5,10,15,20]`）、`onPageChange`、`onPageSizeChange`、`disabled`、`hideWhenEmpty`；文案走 `common.pagination.*`。旧路径仅作兼容出口。                                                                                                                                                                                                                                                                                                                                                                     |
| `DataTable`            | `@shared/ui/data-display/DataTable`          | 分页列表（定时邮箱 / 博客管理 / 定时发文等）                   | `columns: { key, title, width, align, render }[]`、`rows`、`loading`、`error`、`emptyTitle/emptyHint/emptyIcon`、`minWidth`、`paginationDisabled`、分页 props；列表区自带最小高度（220px），表格体随容器高度滚动。**列表页布局铁律：页面容器必须 `flex h-full min-h-0 flex-col overflow-hidden`，把 DataTable 放在 `flex-1 min-h-0` 的包一层里，让表格占满剩余空间、由表格内部滚动（外层 `minWidth` 管横向滚动）**；禁止给页面容器加 `overflow-y-auto` 让整页滚动，表头会因此脱离视口。参考样板：`src/features/blog/pages/BlogPlans.jsx`。旧路径仅作兼容出口。 |
| `Toast`                | `@shared/ui/feedback/Toast`                  | 用户操作结果反馈                                               | Toast 视觉与 Context Contract 属于 Shared；全局 `ToastProvider` 由 `@app/providers/ToastProvider` 组装。优先由 `http.js` 处理请求错误；页面主动提示使用 `@shared/hooks/useToast` 或现有 Toast 上下文，勿自行造 toast。旧路径仅作兼容出口。                                                                                                                                                                                                                                                                                                                     |
| `TourSpotlight`        | `@shared/ui/overlays/TourSpotlight`          | 新功能引导和聚焦提示                                           | `targetConfig`、`onSkip`。旧路径仅作兼容出口。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `DomainRedirectModal`  | `@app/bootstrap/DomainRedirectModal`         | 非官方域名 (dinqor.cn) 访问时的迁移提示弹窗                    | 自挂载组件；仅生产环境且 hostname 非 `dinqor.cn`/`www.dinqor.cn` 且非本地网段时展示，点击「前往 dinqor.cn」跳转新域名；文案走 `common.domainRedirect.*`。                                                                                                                                                                                                                                                                                                                                                                                                      |
| `LoadingSpinner`       | `@shared/ui/feedback/LoadingSpinner`         | 页面或局部加载态                                               | `fullScreen`、`text`、`size: sm/md/lg`。旧路径仅作兼容出口。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `ThreeViewer`          | `@features/img2three/components/ThreeViewer` | legacy nodes、ObjectSculptSpec 与图片浮雕协议的受限 WebGL 预览 | `sceneSpec`、`onReady({exportGlb})`、`onError(error)`；异步构建可取消，勿执行模型返回的 TS。                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `ErrorBoundary`        | `@app/errors/ErrorBoundary`                  | 路由或高风险子树兜底                                           | 使用在页面/模块边界，不替代请求错误处理。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `RowActionsMenu`       | `@shared/ui/overlays/RowActionsMenu`         | 列表行操作按钮组收敛为图标+浮框菜单                            | `actions: { key, label, icon, onClick, disabled, danger, loading }[]`，`size: sm/md/lg`、`align: left/right`；点击图标展开浮框菜单，点击外部 / Esc 关闭，点击菜单项后自动收起并执行操作。菜单经 Portal 挂载到 body 并做视口边界检查：下方空间不足自动向上展开、左右自动收拢进视口、滚动/缩放时重新定位，避免被列表滚动容器裁剪。旧路径仅作兼容出口。                                                                                                                                                                                                           |

## 内容与展示

| 组件                 | 路径                                | 适用场景                                     | 关键 API / 说明                                                                                                                                                                                                                                                                                                                                                                          |
| -------------------- | ----------------------------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CodeBlock`          | `@shared/ui/data-display/CodeBlock` | 代码展示；通过注入能力支持 HTML/SVG 预览切换 | `code` 或 `children`、`language`、`className`、`defaultMode: 'code' \| 'preview'`、`appearance: 'default' \| 'conversation'`、`previewComponent`；工具栏含语言标签、代码/预览切换、复制。业务预览能力由调用方注入。旧路径仅作兼容出口。                                                                                                                                                  |
| `HtmlSandboxPreview` | `@features/htmlPreview`             | 单文件 HTML / SVG 片段的沙箱预览             | `code`、`language`、`minHeight`（默认 280）、`maxHeight`（默认 1200）、`title`；默认由后端托管为独立 origin 页面（`POST /api/blog-html/previews` → iframe `src`），高度经 postMessage 按 origin 校验后自适应；API 不可用时回退 srcdoc + `sandbox="allow-scripts"` 断网沙箱。它拥有预览 API；`CodeBlock` 通过 `previewComponent` 注入，不让 Shared 直接依赖业务接口。旧路径仅作兼容出口。 |
| `BrowserWindow`      | `@shared/ui/preview/BrowserWindow`  | 在文档/案例中模拟浏览器预览                  | 适合演示内容外壳，不用于真实 iframe 安全隔离。旧路径仅作兼容出口。                                                                                                                                                                                                                                                                                                                       |
| `PhaseCard`          | `@shared/ui/data-display/PhaseCard` | 阶段、流程、时间线卡片                       | `phase`、`index`、`color`。旧路径仅作兼容出口。                                                                                                                                                                                                                                                                                                                                          |

## 布局

| 组件                  | 路径                                              | 适用场景                       | 关键 API / 说明                                                                                                                                                                            |
| --------------------- | ------------------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `MainLayout`          | `@app/layouts/MainLayout`                         | 平台主站应用 Shell             | 带全局导航、页脚和主内容出口；它可以组合鉴权和通知等产品能力；工作室独立编辑器页不要嵌入。旧路径已移除，业务代码不得继续使用。                                                             |
| `ContentLayout`       | `@shared/ui/data-display/ContentLayout`           | 标题 + 描述 + 场景演示型内容页 | `item`、`scenarios`、`renderDemoSection`、`basePath`、`extraHeaderButtons`；详见其目录 README。旧路径仅作兼容出口。                                                                        |
| `EnhancedDemoSection` | `@shared/ui/data-display/ContentLayout`           | 需要案例与代码展示的内容区块   | `title`、`desc`、`children`、`code`。旧路径仅作兼容出口。                                                                                                                                  |
| `SidebarLayout`       | `@shared/ui/navigation/SidebarLayout`             | 左侧导航 + 右侧内容的模块页    | 传入导航项和内容渲染，适合组件库、知识库等。旧路径仅作兼容出口。                                                                                                                           |
| `BlogLayout`          | `@features/blog/layouts/BlogLayout`               | 博客相关路由                   | 已集成博客侧栏及移动端行为。                                                                                                                                                               |
| `WorkspaceShell`      | `@features/workspace/components/WorkspaceShell`   | PC 工作台的整页骨架            | `sidebar` 传入左侧栏，`children` 作为右侧圆角内容框插槽；使用黑白灰局部 token 覆盖，保持全屏高度与内容内部滚动。                                        |
| `WorkspaceSidebar`    | `@features/workspace/components/WorkspaceSidebar` | PC 工作台左侧导航与对话列表    | `userInfo`、`sessions`、`activeConversationId`、`onNewConversation`、`onSelectConversation`、`onTogglePin`、`onOpenSettings`；包含新建对话、图片、插件、可折叠历史（置顶和最近对话），以及底部账户入口。 |

## 业务能力（优先复用现有页面片段）

| 能力              | 入口路径                                                              | 使用说明                                                                                                                                                   |
| ----------------- | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Studio 文件树     | `@features/studio/components/CompilerFileExplorer` 的 `FileTreeNodes` | 源码浏览树；配合 Studio 文件内容接口使用。                                                                                                                 |
| Studio 顶部栏     | `@features/studio/components/StudioTopBar`                            | 全屏 Studio 页左上角 logo（点击返回上一页）+ 标题 + 右侧操作区；`backLabel` 自定义返回文案、`showBack` 隐藏返回按钮、`fallbackTo` 兜底路由（无历史时用）。 |
| 多平台账号绑定页 | `@features/platformIntegrations/components/PlatformConnectionsPanel` | 设置页中的多平台绑定目录；CSDN / 掘金提供一键发文，其余平台显示为账号绑定。 |
| 平台账号授权卡片 | `@features/platformIntegrations/components/LocalPlatformAuthorizationPanel` | 浏览器扩展绑定卡片；接收 `platform`、对应的 `service` 和可选授权成功后的 `extraActions`。 |
| Studio 公开源码页 | `@features/studio/pages/PublicSourcePage`                             | 公开项目的匿名源码浏览与下载入口，不另建重复页面。                                                                                                         |
| 博客卡片          | `@features/blog/components/BlogCard`                                  | 博客列表、推荐区使用，输入为 `blog`。                                                                                                                      |
| 博客侧栏          | `@features/blog/components/BlogSidebar`                               | 博客布局内导航，输入 `onNavigate`。                                                                                                                        |
| 在线组件工作台    | `@features/components/components/share/*`                             | 包括 `ShareHeader`、`ShareSidebar`、`ShareDrawer`、`ShareModals`；仅用于组件分享工作台。                                                                   |

## 基础服务与注册表

| 能力         | 路径                                           | 何时使用                                            |
| ------------ | ---------------------------------------------- | --------------------------------------------------- |
| HTTP 客户端  | `@api/http`                                    | 所有网络请求和下载；禁止新建 axios 或使用 `fetch`。 |
| 组件页面注册 | `@features/components/registries/pageRegistry` | 增加组件文档/说明页时登记。                         |
| 图标注册     | `@features/components/registries/iconRegistry` | 增加可配置图标时登记。                              |
| Demo 注册    | `@features/components/registries/demoRegistry` | 增加组件 Demo 时登记。                              |

## 小程序共享组件

小程序目录：`xander-lab-miniprogram/src`。页面优先使用以下基础能力；视觉基座统一从 `styles/tokens.scss` 取值，不在页面新增任意色值、字号或间距。

| 能力                 | 路径                                                     | 适用场景                            | 关键 API / 说明                                                                                                                                                      |
| -------------------- | -------------------------------------------------------- | ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 小程序 Design Tokens | `xander-lab-miniprogram/src/styles/tokens.scss`          | 全部小程序页面与组件                | 提供 canvas / surface / ink / accent / semantic colors、4-32px 间距、11-24px 字阶与 44px 控件高度；禁止渐变。                                                        |
| `NavBar`             | `xander-lab-miniprogram/src/components/NavBar`           | 自定义导航栏页面                    | `title`、`showBack`、`onBack`、`left`、`background`、`color`；自动适配状态栏和小程序胶囊区域；胶囊旁不放置操作项；无上一级页面时返回键显示专属 icon 并兜底回对话页。 |
| `TabBar`             | `xander-lab-miniprogram/src/components/TabBar`           | 对话 / 计划 / 博客 / 我的四个主页面 | `active` 指定当前图标 key；内置底部安全区和 44px 点击区域。                                                                                                          |
| `Button`             | `xander-lab-miniprogram/src/components/ui/Button`        | 主操作、次操作、弱操作、危险操作    | `variant: primary / secondary / ghost / danger`、`size: md / sm`、`block`；其余原生 Taro Button 属性透传。                                                           |
| `PageState`          | `xander-lab-miniprogram/src/components/ui/PageState`     | 加载、空态、错误态                  | `kind: empty / loading / error`、`icon`、`title`、`description`、`action`；组件不内置业务文案。                                                                      |
| `SectionHeader`      | `xander-lab-miniprogram/src/components/ui/SectionHeader` | 页面区块标题和右侧操作              | `title`、`description`、`action`；透明布局，不创建额外卡片容器。                                                                                                     |
| `ListRow`            | `xander-lab-miniprogram/src/components/ui/ListRow`       | 设置项、菜单项、信息列表            | `leading`、`title`、`description`、`meta`、`trailing`、`onClick`；默认无卡片边框。                                                                                   |

## 开发决策顺序

1. 先在本目录按交互、布局和业务能力查找候选组件。
2. 阅读候选组件源码与同类页面的实际调用，确认 API 和样式边界。
3. 只有现有组件无法满足且无法合理扩展时，才新增组件；新增后更新本目录。
4. 样式一律使用上文 Design Tokens；评审时拒绝新增随意色值与任意字号。

AgentComposer 支持可选 `quickActions`（`key` / `icon` / `iconClassName`），首页可复用输入框展示不同任务入口。AgentArtifactPanel 支持 `editable`，在右侧编辑标题与 Markdown，通过 `onCreateDraft({ title, content })` 调用真实服务保存草稿（工作台保持当前对话，`draftPostId` 恢复已保存内容）；未开启时保持原预览行为。

工作区上下文：文章根据实际 `blog_generate` 工具结果展开；AgentArtifactPanel 的 `onEditingChange` 防止生成新文章时覆盖尚在编辑的内容，编辑支持摘要、分类、标签。发布面板仅支持当前 Workers 的 CSDN/掘金，以已保存的 `postId` 发起会话审批。记忆入口仅展示真实 `recall_memory` 返回的内容，文件入口复用附件上传服务。

- `Button` 支持 `debounceMs`（默认 0）：首次点击立即执行，指定间隔内拦截重复点击与表单默认提交；异步写入仍需业务级 pending 锁，并通过 `loading` 展示 spinner。
- `Modal` 固定高度受动态视口限制；主体使用 `min-h-0 flex-1` 内部滚动。多弹框共享背景滚动锁，只有最上层处理 Escape / Tab。

Agent 生图进度复用 `src/features/agent/components/AgentMessageParts.jsx` 的 `ImageToolProgressPanel`，接收 `message` 与 `progress`（0–100）展示预估进度；实时事件沿用 `tool_start` / `tool_progress` / `tool_result` / `tool_error`。

`ImageToolResult`（`src/features/agent/components/ImageToolResult.jsx`）接收 `url`、`title`、可选 `storageStatus`（`saving` / `failed`）；支持受限光栅 Data URL 临时预览和正式素材地址，复用 Modal 放大。临时 `image_preview` 在 `tool_result` 到达时被替换；上传失败时保留当前页面预览。

答题卡 `QuizCardStack` 支持 `submission`（原始 `submit_quiz` 结构），历史恢复时展示已提交答案与真实完成数量；`answered` 控制提交锁定。业务卡片字段统一通过 `cardFieldValue(field, t)` 本地化掌握度与布尔值，空字段不展示。

- `PresentationCanvas` / `PresentationCanvasEditor`（agent 内部）：按页面元素直接显示文字、形状、SVG 与图片。支持选择、拖动、缩放、文字/字体/颜色编辑、图层、上传替换、撤销重做；只有保存才调用原版本修订接口。字体和图片加载完成后显示画布；历史非 canvas 页面继续兼容原预览。
- PPT 聊天交付由 `presentationTimeline` 按轮次归并：制作期间保留自然进度与活动状态，最终回复后显示唯一交付卡，重连结果按任务去重。

## Admin operational pages

- `features/admin/components/OperationsUI.jsx` is admin-private composition:
  period selector, metric card, metadata status, retry panel, and daily chart
  with expandable accessible table. It is not a second shared UI system.
- `/admin/overview`, `/usage`, `/orders`, `/tasks`, `/mail`, `/users/:id` reuse
  Button, CustomSelect, FormField, DataTable, ConfirmModal and LoadingSpinner.
  Point grants retain an idempotency key on uncertain failures. Mail credentials
  remain write-only. MCP's existing panel uses the full content width in admin
  mode while retaining the user mode reading width.
