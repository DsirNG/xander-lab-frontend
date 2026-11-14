# Agent PPT

聊天工具结果 `create_presentation` / `get_presentation` / `revise_presentation_slide` 由 `PresentationResultCard` 显示。点击后在当前聊天地址添加 `presentation=<task-id>`，`AgentPresentationDialog` 恢复当前用户的任务。初次加载、错误、运行中、取消及修改状态独立管理。轮询仅在窗口打开且任务仍运行时每三秒执行；关闭时取消请求并清除定时器。

接口统一经过 `agentPresentationService` 与 `@api`。下载与预览使用查询接口实时刷新的签名 URL，附件 ID 是持久身份。修改表单保留原标题、备注、来源和布局，只提交选定页。写请求携带 expectedVersion 和随机 requestId，前端同步锁防止连续提交，后端校验版本及幂等键。保存失败保留草稿。

复用 Button / LoadingSpinner / formStyles，中英文维护 `presentation` 命名空间。`AgentPresentationDialog` 保留原导入名，但已改为聊天右侧的非模态预览面板：桌面占剩余工作区的 60%，窄屏覆盖聊天区，手机缩略图横向排列。画布同时按可用宽高缩放以显示完整页面；支持缩略图、前后翻页、方向键、Home/End、原生全屏和下载。键盘事件仅在面板内响应，不干扰聊天输入。关闭后将焦点交还原控件，同一聊天中再次打开保留页码。编辑期间禁止关闭和切页，必须保存成功或明确放弃草稿。面板与文章预览互斥显示，切换对话清除旧 PPT 路由参数。

窗口允许后台任务继续，关闭窗口后重新打开同一卡片可检查结果。历史版本保存在后端，可通过 Agent 的 get_presentation(version) 查询；当前 Web 编辑器显示最新版本。成品卡封面和标题是一个预览入口，下载独立放置；只有查询确认完成后才显示成品预览和下载链接。

渲染服务部署与功能限制见后端 `ppt-renderer/README.md`。仅部署 Web 无法启用 PPT 工具；需先配置并发布渲染器、Agent Durable Object 和 Gateway。

聊天中的 PPT 卡片会自动查询最新进度，无需先打开预览弹框。完成后显示完成提示和直接下载入口；修改或重试会同步回卡片并恢复进度更新。回到窗口会重新读取状态和签名链接，网络失败提供同步失败提示和刷新入口。原始模型回复保留提交时的记录，当前交付状态以实时任务卡片为准。
