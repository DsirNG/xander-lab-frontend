import { useTranslation } from "react-i18next";
import Drawer from "@shared/ui/overlays/Drawer";
import Button from "@shared/ui/primitives/Button";

const Row = ({ label, children }) => (
    <div className="flex items-start justify-between gap-6 py-2.5 text-caption">
        <span className="shrink-0 text-ink-muted">{label}</span>
        <span className="break-all text-right font-medium tabular-nums text-ink">
            {children || "—"}
        </span>
    </div>
);

/**
 * 执行记录详情抽屉
 */
const RunDetailModal = ({ isOpen, run, onClose }) => {
    const { t } = useTranslation();
    if (!run) return null;

    const error =
        run.errorMessage ||
        (run.reviewPass === false ? run.reviewReason : "") ||
        run.csdnErrorMessage ||
        run.juejinErrorMessage ||
        run.wechatMpErrorMessage;

    return (
        <Drawer
            isOpen={isOpen}
            onClose={onClose}
            title={t("blogPlans.runDetailTitle")}
            width="max-w-lg"
            footer={
                <Button variant="outline" size="sm" onClick={onClose}>
                    {t("common.close")}
                </Button>
            }
        >
            <div className="divide-y divide-border-subtle">
                <Row label={t("blogPlans.status")}>
                    {t(`blogPlans.runStatus.${run.status}`) || run.status}
                </Row>
                <Row label={t("blogPlans.triggerType")}>
                    {run.triggerType === "MANUAL"
                        ? t("blogPlans.triggerManual")
                        : t("blogPlans.triggerAuto")}
                </Row>
                <Row label={t("blogPlans.scheduledAt")}>
                    {run.scheduledAt
                        ? new Date(run.scheduledAt).toLocaleString()
                        : "—"}
                </Row>
                <Row label={t("blogPlans.startedAt")}>
                    {run.startedAt
                        ? new Date(run.startedAt).toLocaleString()
                        : "—"}
                </Row>
                <Row label={t("blogPlans.finishedAt")}>
                    {run.finishedAt
                        ? new Date(run.finishedAt).toLocaleString()
                        : "—"}
                </Row>
                <Row label={t("blogPlans.agentTaskId")}>
                    <span className="font-mono text-micro text-ink-secondary">
                        {run.agentTaskId || "—"}
                    </span>
                </Row>
                <Row label={t("blogPlans.reviewResult")}>
                    {run.reviewPass == null
                        ? "—"
                        : run.reviewPass
                          ? t("blogPlans.reviewPassed")
                          : t("blogPlans.reviewRejected")}
                </Row>
                {run.reviewPass === false && run.reviewReason && (
                    <Row label={t("blogPlans.reviewReason")}>
                        {run.reviewReason}
                    </Row>
                )}
                <Row label="CSDN">{run.csdnStatus || "—"}</Row>
                {run.csdnExternalId && (
                    <Row label={t("blogPlans.csdnExternalId")}>
                        {run.csdnExternalId}
                    </Row>
                )}
                {run.csdnErrorCode && (
                    <Row label={t("blogPlans.csdnErrorCode")}>
                        {run.csdnErrorCode}
                    </Row>
                )}
                <Row label={t("blogPlans.juejin")}>
                    {run.juejinStatus || "—"}
                </Row>
                {run.juejinExternalId && (
                    <Row label={t("blogPlans.juejinExternalId")}>
                        {run.juejinExternalId}
                    </Row>
                )}
                {run.juejinErrorCode && (
                    <Row label={t("blogPlans.juejinErrorCode")}>
                        {run.juejinErrorCode}
                    </Row>
                )}
                <Row label={t("profile.platformConnections.platforms.wechat_mp")}>
                    {run.wechatMpStatus || "—"}
                </Row>
                {run.wechatMpExternalId && (
                    <Row label={t("blogPlans.wechatMpExternalId")}>
                        {run.wechatMpExternalId}
                    </Row>
                )}
                {run.wechatMpErrorCode && (
                    <Row label={t("blogPlans.wechatMpErrorCode")}>
                        {run.wechatMpErrorCode}
                    </Row>
                )}
                {run.localPostId && (
                    <Row label={t("blogPlans.localPost")}>
                        <a
                            href="/app?view=articles"
                            className="text-ink hover:text-brand hover:underline underline-offset-4"
                        >
                            #{run.localPostId}
                        </a>
                    </Row>
                )}
                {run.csdnUrl && (
                    <Row label={t("blogPlans.csdnLink")}>
                        <a
                            href={run.csdnUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-ink hover:text-brand hover:underline underline-offset-4"
                        >
                            CSDN
                        </a>
                    </Row>
                )}
                {run.juejinUrl && (
                    <Row label={t("blogPlans.juejinLink")}>
                        <a
                            href={run.juejinUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-ink hover:text-brand hover:underline underline-offset-4"
                        >
                            {t("blogPlans.juejin")}
                        </a>
                    </Row>
                )}
                {run.wechatMpUrl && (
                    <Row label={t("blogPlans.wechatMpLink")}>
                        <a
                            href={run.wechatMpUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-ink hover:text-brand hover:underline underline-offset-4"
                        >
                            {t("profile.platformConnections.platforms.wechat_mp")}
                        </a>
                    </Row>
                )}
                {error && (
                    <Row label={t("blogPlans.error")}>
                        <span className="text-danger-fg">{error}</span>
                    </Row>
                )}
            </div>
        </Drawer>
    );
};

export default RunDetailModal;
