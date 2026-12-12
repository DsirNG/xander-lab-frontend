# Agent 交互卡片覆盖与验证

Web 与 Taro 小程序采用相同的 `resultCardModel` 投影和动作键。内置工具定义中的 27 个工具、按技能开放的 `publish_post` 均纳入契约检查；动态 MCP 工具使用结果详情卡兜底。

| 类别 | 返回来源 | 两端交互 |
| --- | --- | --- |
| 答题 | `emit_quiz`、`quiz` | 单选、多选、文本、翻页、统一提交、失败重试、历史提交锁定 |
| 审批 | `approval_required` | 查看参数、同意/拒绝、异步锁、恢复待审批状态 |
| 文件 | `emit_artifact`、`artifact` | 多文件选择、文本/源码预览、复制、下载/分享、真实 Word/PDF 打开 |
| 图片 | `image_generate`、`image_resend` | 生成进度、图片预览、历史恢复、失败反馈 |
| 步骤 | `plan_tasks`、`plan` / `planJson` | 步骤状态与说明 |
| 博客任务 | `blog_generate` | 标题、摘要、真实任务正文入口 |
| 文章/发布 | `query_posts`、`query_unsynced_posts`、`create_blog_draft`、`publish_post` | 文章入口、草稿、状态、发布结果；小程序复制外部发布链接 |
| 系列 | `query_plan_series`、`create_plan_series`、`update_plan_series`、`activate_plan_series`、`retry_plan_series` | 全部每日主题、详情、启用、失败重试 |
| 定时计划 | `query_plans`、`schedule_plan`、`update_plan` | 时间/时区、详情、暂停/恢复/取消 |
| 邮件 | `query_email_reminders`、`email_reminder`、`update_email_reminder` | 收件人、发送时间、详情、暂停/恢复/删除 |
| 知识/结果 | `query_knowledge`、`create_knowledge`、`start_knowledge_quiz`、`record_knowledge_quiz` | 知识详情、测验、得分、掌握度、下次复习 |
| 记忆 | `remember`、`recall_memory` | 记忆内容、保存/删除结果、详情 |
| 子任务 | `delegate_subtask` | 目标、进度、结论与完整结果 |

## 传输与恢复

- 普通工具事件采用 `{ tool, result }`；内容写入的 runtime/service 包装在投影边界解包。
- 私有会话快照的 `workspaceResults` 恢复最近 500 条合法工具结果/错误，按 `runVersion` 放回原轮次；`invocationId` 防止重放重复。同名独立调用保持分离。
- 文件和答题卡作为特殊消息单独持久化，不重复展示对应的成功工具事件。图片兼容旧版平铺结果和嵌套 `result`。
- 历史文件的 `attachmentId` 经拥有者校验后批量刷新签名地址。分享页面不增加私有工具结果投影。
- 待审批状态阻止新一轮聊天覆盖当前操作，服务层和数据库条件更新均有保护。
- 个人知识测验将题目持久化为 `quiz`，绑定服务端返回的真实 session ID；旧模型的编号题目会转换成文本作答题。

## 操作语义

卡片上的写操作通过当前对话发送明确工具请求，沿用服务端校验和审批。点击“取消/删除/启用”不会在客户端直接执行后端写接口。旧卡片展示历史状态，最新状态以资源详情/重新查询为准；删除后的结果不再提供失效操作按钮。

小程序外部网址采用复制链接；HTML/代码交付可预览源码与复制/分享，Web 继续使用隔离的 HTML 沙箱预览。小程序 Word/PDF 打开服务器生成的真实二进制文件，不把文本伪装成 Office/PDF 文件。

测试使用模拟服务与本地数据库，不执行真实发布、邮件发送或生产文件上传。浏览器布局检查覆盖 390px 与桌面宽度、深色主题；微信真机与正式环境仍需发布前联调。
