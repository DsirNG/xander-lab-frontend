import Button from "@shared/ui/primitives/Button";
import { useEffect, useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useToast } from "@shared/hooks/useToast";
import PageSkeleton from "@shared/ui/feedback/PageSkeleton";
import LocalPlatformAuthorizationPanel from "./LocalPlatformAuthorizationPanel";
import { getPlatformLogoSrc } from "../platformLogos";
import {
    csdnService,
    createPlatformConnectionService,
    getPlatformConnectionStatuses,
    juejinService,
} from "../services/publishingService";

const EXTENSION_DOWNLOAD_URL =
    import.meta.env.VITE_PLATFORM_EXTENSION_DOWNLOAD_URL ||
    "https://api-ppt.dsircity.top/downloads/dinqorai-platform-connector.zip";

const PLATFORM_DEFINITIONS = [
    { id: "csdn", publishing: true },
    { id: "juejin", publishing: true },
    { id: "wechat_mp" },
    { id: "weibo" },
    { id: "zhihu" },
    { id: "baijiahao" },
    { id: "cnblogs" },
    { id: "douyin", formats: ["longArticle", "imageText"] },
    { id: "xiaohongshu", formats: ["longArticle", "imageText"] },
    { id: "toutiao" },
    { id: "51cto" },
    { id: "jianshu" },
    { id: "segmentfault" },
    { id: "oschina" },
    { id: "bilibili" },
    { id: "tencent_dev" },
    { id: "aliyun_dev" },
].map((item) => ({
    ...item,
    logoSrc: getPlatformLogoSrc(item.id),
    service:
        item.id === "csdn"
            ? csdnService
            : item.id === "juejin"
              ? juejinService
              : createPlatformConnectionService(item.id),
}));

const JuejinCatalogAction = () => {
    const { t } = useTranslation();
    const toast = useToast();
    const [syncing, setSyncing] = useState(false);

    const syncCatalog = async () => {
        setSyncing(true);
        try {
            await juejinService.syncCatalog();
            toast.success(t("profile.juejin.catalogSynced"));
        } catch (error) {
            toast.error(error?.message || t("profile.juejin.catalogSyncFailed"));
        } finally {
            setSyncing(false);
        }
    };

    return (
        <Button
            variant="outline"
            size="sm"
            icon={RefreshCw}
            onClick={syncCatalog}
            loading={syncing}
            className="rounded-full"
        >
            {t("profile.juejin.syncCatalog")}
        </Button>
    );
};

const PlatformConnectionsPanel = () => {
    const { t } = useTranslation();
    const [statuses, setStatuses] = useState(null);
    const [profiles, setProfiles] = useState({});

    useEffect(() => {
        let active = true;
        getPlatformConnectionStatuses()
            .then((result) => {
                if (active) {
                    setStatuses(result?.connections || {});
                    setProfiles(result?.profiles || {});
                }
            })
            .catch(() => {
                if (active) {
                    setStatuses(
                        Object.fromEntries(
                            PLATFORM_DEFINITIONS.map(({ id }) => [
                                id,
                                "UNAVAILABLE",
                            ]),
                        ),
                    );
                }
            });
        return () => {
            active = false;
        };
    }, []);

    return (
        <section className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <div className="text-title font-semibold tracking-tight text-ink">
                        {t("profile.platformConnections.title")}
                    </div>
                    <div className="mt-1 text-caption text-ink-muted">
                        {t("profile.platformConnections.extensionRequired")}
                    </div>
                </div>
                <div className="flex flex-wrap items-start gap-2">
                    <a
                        href={EXTENSION_DOWNLOAD_URL}
                        download="dinqorai-platform-connector.zip"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full bg-brand px-3 py-1 text-caption font-medium text-brand-contrast transition-opacity hover:opacity-90"
                    >
                        <Download className="h-3.5 w-3.5 shrink-0" />
                        {t("profile.platformConnections.downloadExtension")}
                    </a>
                    <details className="group">
                        <summary className="cursor-pointer list-none rounded-full border border-border-subtle bg-surface/60 px-3 py-1 text-caption font-medium text-ink-secondary transition-colors hover:border-border-strong hover:text-ink">
                            {t("profile.platformConnections.securityDetails")}
                        </summary>
                        <div className="mt-2.5 max-w-md space-y-2 rounded-card border border-border-subtle bg-surface p-3.5 text-left text-caption leading-5 text-ink-muted shadow-subtle">
                            <div>
                                {t("profile.platformConnections.extensionHint")}
                            </div>
                            <div>
                                {t("profile.platformConnections.installGuide")}
                            </div>
                            <div>
                                {t("profile.platformConnections.securityNote")}
                            </div>
                        </div>
                    </details>
                </div>
            </div>
            {statuses === null ? (
                <PageSkeleton variant="cards" compact />
            ) : (
                <div className="grid gap-3.5 sm:grid-cols-2">
                    {PLATFORM_DEFINITIONS.map((platform) => (
                        <LocalPlatformAuthorizationPanel
                            key={platform.id}
                            platform={platform.id}
                            service={platform.service}
                            displayName={t(
                                `profile.platformConnections.platforms.${platform.id}`,
                            )}
                            logoSrc={platform.logoSrc}
                            initialStatus={
                                statuses[platform.id] || "NOT_AUTHORIZED"
                            }
                            initialProfile={profiles[platform.id] || null}
                            compact
                            commonCopy
                            allowProfileRefresh={platform.id === "wechat_mp"}
                            extraActions={
                                platform.id === "juejin"
                                    ? () => <JuejinCatalogAction />
                                    : undefined
                            }
                        />
                    ))}
                </div>
            )}
        </section>
    );
};

export default PlatformConnectionsPanel;
