import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
    ExternalLink,
    QrCode,
    Rocket,
    SlidersHorizontal,
    Sparkles,
    Upload,
} from "lucide-react";
import Button from "@shared/ui/primitives/Button";
import LoadingSpinner from "@shared/ui/feedback/LoadingSpinner";
import FormField from "@shared/ui/forms/FormField";
import PasswordInput from "@shared/ui/forms/PasswordInput";
import DataTable from "@shared/ui/data-display/DataTable";
import { formInputCls } from "@shared/ui/forms/formStyles";
import { useAdminResource } from "../hooks/useAdminResource";
import { adminService } from "../services/adminService";
import {
    AdminTabs,
    LoadError,
    OperationsHeader,
    StatusLabel,
} from "../components/OperationsUI";

const emptyParams = {};
const ACTIVE_STATUSES = new Set(["QUEUED", "RUNNING"]);

function resolveRequestError(error, fallback) {
    return (
        error?.data?.message ||
        error?.response?.data?.message ||
        (typeof error?.message === "string" && error.message.trim()) ||
        fallback
    );
}

export default function AdminMiniprogramReleasePage() {
    const { t, i18n } = useTranslation();
    const [activeTab, setActiveTab] = useState("console");
    const settings = useAdminResource(
        adminService.getMiniprogramReleaseSettings,
        emptyParams,
    );
    const [page, setPage] = useState(1);
    const [size, setSize] = useState(10);
    const jobParams = useMemo(() => ({ page, size }), [page, size]);
    const jobs = useAdminResource(
        adminService.listMiniprogramReleaseJobs,
        jobParams,
    );

    const [draft, setDraft] = useState(null);
    const [privateKey, setPrivateKey] = useState("");
    const [clearPrivateKey, setClearPrivateKey] = useState(false);
    const [githubToken, setGithubToken] = useState("");
    const [clearGithubToken, setClearGithubToken] = useState(false);
    const [saving, setSaving] = useState(false);
    const [generatingQr, setGeneratingQr] = useState(false);
    const [saveNotice, setSaveNotice] = useState("");
    const [saveError, setSaveError] = useState("");

    const [branch, setBranch] = useState("");
    const [version, setVersion] = useState("1.0.0");
    const [robot, setRobot] = useState("1");
    const [description, setDescription] = useState("");
    const [triggeringAction, setTriggeringAction] = useState("");
    const [triggerNotice, setTriggerNotice] = useState("");
    const [triggerError, setTriggerError] = useState("");
    const [selectedQrJob, setSelectedQrJob] = useState(null);

    const saveLock = useRef(false);
    const triggerLock = useRef(false);
    const lifetime = useRef(null);

    useEffect(() => {
        const controller = new AbortController();
        lifetime.current = controller;
        return () => controller.abort();
    }, []);

    useEffect(() => {
        if (!settings.data) return;
        setBranch((prev) => prev || settings.data.defaultBranch || "master");
        setRobot((prev) => prev || String(settings.data.defaultRobot || 1));
    }, [settings.data]);

    const records = useMemo(() => jobs.data?.records || [], [jobs.data]);
    const hasActiveJob = records.some((row) => ACTIVE_STATUSES.has(row.status));

    // Poll only while a release job is actively queued or running.
    useEffect(() => {
        if (!hasActiveJob) return undefined;
        const timer = window.setInterval(() => {
            jobs.reload();
        }, 6000);
        return () => window.clearInterval(timer);
    }, [hasActiveJob, jobs]);

    const latestPreviewJob = useMemo(() => {
        if (selectedQrJob?.qrcodeDataUrl) return selectedQrJob;
        return (
            records.find(
                (row) => row.action === "preview" && row.qrcodeDataUrl,
            ) || null
        );
    }, [records, selectedQrJob]);

    const value = draft || settings.data;
    const dirty = Boolean(
        draft ||
            privateKey.trim() ||
            clearPrivateKey ||
            githubToken.trim() ||
            clearGithubToken,
    );

    const handlePrivateKeyFile = (event) => {
        const file = event.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === "string") {
                setPrivateKey(reader.result.trim());
                setClearPrivateKey(false);
            }
        };
        reader.readAsText(file);
        event.target.value = "";
    };

    const handleExperienceQrFile = (event) => {
        const file = event.target.files?.[0];
        if (!file || !value) return;
        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === "string") {
                setDraft({
                    ...value,
                    experienceQrcodeDataUrl: reader.result,
                });
            }
        };
        reader.readAsDataURL(file);
        event.target.value = "";
    };

    const saveSettings = async (event) => {
        event.preventDefault();
        if (saveLock.current || !value || !dirty) return;
        saveLock.current = true;
        setSaving(true);
        setSaveNotice("");
        setSaveError("");
        const signal = lifetime.current?.signal;
        try {
            await adminService.saveMiniprogramReleaseSettings(
                {
                    appid: value.appid,
                    githubRepo: value.githubRepo,
                    githubWorkflow: value.githubWorkflow,
                    defaultBranch: value.defaultBranch,
                    defaultRobot: Number(value.defaultRobot || 1),
                    callbackBaseUrl: value.callbackBaseUrl || "",
                    experienceQrcodeDataUrl:
                        value.experienceQrcodeDataUrl ?? "",
                    ...(privateKey.trim()
                        ? { privateKey: privateKey.trim() }
                        : {}),
                    clearPrivateKey,
                    ...(githubToken.trim()
                        ? { githubToken: githubToken.trim() }
                        : {}),
                    clearGithubToken,
                },
                { _silent: true, signal },
            );
            if (signal?.aborted) return;
            setDraft(null);
            setPrivateKey("");
            setClearPrivateKey(false);
            setGithubToken("");
            setClearGithubToken(false);
            setSaveNotice(t("admin.miniprogramRelease.saved"));
            settings.reload();
        } catch (error) {
            if (!signal?.aborted) {
                setSaveError(
                    resolveRequestError(
                        error,
                        t("admin.miniprogramRelease.saveFailed"),
                    ),
                );
            }
        } finally {
            saveLock.current = false;
            if (!signal?.aborted) setSaving(false);
        }
    };

    const autoGenerateTrialQr = async () => {
        if (saveLock.current || !value) return;
        saveLock.current = true;
        setGeneratingQr(true);
        setSaveNotice("");
        setSaveError("");
        const signal = lifetime.current?.signal;
        try {
            await adminService.saveMiniprogramReleaseSettings(
                {
                    appid: value.appid,
                    githubRepo: value.githubRepo,
                    githubWorkflow: value.githubWorkflow,
                    defaultBranch: value.defaultBranch,
                    defaultRobot: Number(value.defaultRobot || 1),
                    callbackBaseUrl: value.callbackBaseUrl || "",
                    generateExperienceQrcode: true,
                },
                { _silent: true, signal },
            );
            if (signal?.aborted) return;
            if (draft) {
                const restDraft = { ...draft };
                delete restDraft.experienceQrcodeDataUrl;
                setDraft(restDraft);
            }
            setSaveNotice(t("admin.miniprogramRelease.qrGenerated"));
            settings.reload();
        } catch (error) {
            if (!signal?.aborted) {
                setSaveError(
                    resolveRequestError(
                        error,
                        t("admin.miniprogramRelease.qrGenerateFailed"),
                    ),
                );
            }
        } finally {
            saveLock.current = false;
            if (!signal?.aborted) setGeneratingQr(false);
        }
    };

    const triggerRelease = async (action) => {
        if (triggerLock.current || !settings.data) return;
        triggerLock.current = true;
        setTriggeringAction(action);
        setTriggerNotice("");
        setTriggerError("");
        const signal = lifetime.current?.signal;
        try {
            await adminService.triggerMiniprogramReleaseJob(
                {
                    action,
                    branch: branch.trim() || settings.data.defaultBranch,
                    robot: Number(robot || settings.data.defaultRobot || 1),
                    ...(action === "upload" ? { version: version.trim() } : {}),
                    ...(description.trim()
                        ? { description: description.trim() }
                        : {}),
                },
                { _silent: true, signal },
            );
            if (signal?.aborted) return;
            setTriggerNotice(
                t(
                    action === "preview"
                        ? "admin.miniprogramRelease.previewTriggered"
                        : "admin.miniprogramRelease.uploadTriggered",
                ),
            );
            setPage(1);
            jobs.reload();
        } catch (error) {
            if (!signal?.aborted) {
                setTriggerError(
                    resolveRequestError(
                        error,
                        t("admin.miniprogramRelease.triggerFailed"),
                    ),
                );
                // Dispatch failure still persists a FAILED job row with summary in D1.
                setPage(1);
                jobs.reload();
            }
        } finally {
            triggerLock.current = false;
            if (!signal?.aborted) setTriggeringAction("");
        }
    };

    if (!settings.data && settings.loading) {
        return <LoadingSpinner fullScreen />;
    }

    const readyToTrigger = Boolean(
        settings.data?.privateKeyConfigured &&
            settings.data?.githubTokenConfigured,
    );

    const columns = [
        {
            key: "action",
            title: t("admin.miniprogramRelease.actionCol"),
            render: (row) =>
                t(
                    row.action === "preview"
                        ? "admin.miniprogramRelease.actionPreview"
                        : "admin.miniprogramRelease.actionUpload",
                ),
        },
        {
            key: "branch",
            title: t("admin.miniprogramRelease.branch"),
            render: (row) => (
                <span className="font-mono text-caption">{row.branch}</span>
            ),
        },
        {
            key: "version",
            title: t("admin.miniprogramRelease.versionRobot"),
            render: (row) => (
                <span className="font-mono tabular-nums text-ink-secondary">
                    {row.version
                        ? `v${row.version} · R${row.robot}`
                        : `R${row.robot}`}
                </span>
            ),
        },
        {
            key: "status",
            title: t("admin.ops.state"),
            render: (row) => <StatusLabel value={row.status} />,
        },
        {
            key: "summary",
            title: t("admin.miniprogramRelease.summaryCol"),
            render: (row) => (
                <div
                    className="max-w-xs truncate"
                    title={row.summary || row.description}
                >
                    {row.summary || row.description || "—"}
                </div>
            ),
        },
        {
            key: "createdAt",
            title: t("admin.ops.createdAt"),
            render: (row) => (
                <span className="tabular-nums text-ink-muted">
                    {new Date(row.createdAt).toLocaleString(i18n.language)}
                </span>
            ),
        },
        {
            key: "links",
            title: t("admin.miniprogramRelease.resultCol"),
            sticky: "right",
            render: (row) => (
                <div className="flex items-center gap-2">
                    {row.qrcodeDataUrl && (
                        <Button
                            variant="outline"
                            size="sm"
                            icon={QrCode}
                            onClick={() => setSelectedQrJob(row)}
                        >
                            {t("admin.miniprogramRelease.viewQr")}
                        </Button>
                    )}
                    {row.githubRunUrl && (
                        <a
                            href={row.githubRunUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-caption font-medium text-ink-secondary transition-colors hover:text-ink hover:underline underline-offset-4"
                        >
                            <ExternalLink className="h-3.5 w-3.5" />
                            {t("admin.miniprogramRelease.viewLog")}
                        </a>
                    )}
                    {!row.qrcodeDataUrl && !row.githubRunUrl && "—"}
                </div>
            ),
        },
    ];

    const tabs = [
        {
            value: "console",
            label: t("admin.miniprogramRelease.triggerTitle"),
            icon: Rocket,
        },
        {
            value: "settings",
            label: t("admin.miniprogramRelease.settingsTitle"),
            icon: SlidersHorizontal,
        },
    ];

    return (
        <div className="flex h-full min-h-0 min-w-0 flex-col">
            <OperationsHeader
                title={t("admin.miniprogramRelease.title")}
                description={t("admin.miniprogramRelease.subtitle")}
                reload={() => {
                    settings.reload();
                    jobs.reload();
                }}
                loading={settings.loading || jobs.loading}
                subbar={
                    <AdminTabs
                        layoutId="mp-release-tabs"
                        value={activeTab}
                        onChange={setActiveTab}
                        tabs={tabs}
                    />
                }
            />

            <div className="min-h-0 flex-1 overflow-y-auto">
                {settings.error && (
                    <div className="border-b border-border-subtle p-4 sm:px-6">
                        <LoadError reload={settings.reload} />
                    </div>
                )}

                {/* Tab 1: Release Console + QR Dock + Release History Table */}
                {activeTab === "console" && (
                    <div className="flex min-h-full flex-col">
                        <section className="grid border-b border-border-subtle xl:grid-cols-12">
                            <div className="space-y-4 p-4 sm:p-6 xl:col-span-7">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <div className="text-caption font-semibold text-ink">
                                            {t(
                                                "admin.miniprogramRelease.triggerTitle",
                                            )}
                                        </div>
                                        <div className="mt-0.5 text-micro text-ink-muted">
                                            {t(
                                                "admin.miniprogramRelease.triggerHint",
                                            )}
                                        </div>
                                    </div>
                                    {value?.appid && (
                                        <span className="rounded-full bg-surface-muted px-2.5 py-0.5 font-mono text-micro text-ink-secondary">
                                            {value.appid}
                                        </span>
                                    )}
                                </div>

                                <div className="grid gap-3.5 sm:grid-cols-3">
                                    <FormField
                                        htmlFor="mp-release-branch"
                                        label={t(
                                            "admin.miniprogramRelease.branch",
                                        )}
                                    >
                                        <input
                                            id="mp-release-branch"
                                            className={`${formInputCls} font-mono`}
                                            value={branch}
                                            disabled={Boolean(triggeringAction)}
                                            onChange={(e) =>
                                                setBranch(e.target.value)
                                            }
                                        />
                                    </FormField>
                                    <FormField
                                        htmlFor="mp-release-version"
                                        label={t(
                                            "admin.miniprogramRelease.version",
                                        )}
                                    >
                                        <input
                                            id="mp-release-version"
                                            className={`${formInputCls} font-mono`}
                                            placeholder="1.0.1"
                                            value={version}
                                            disabled={Boolean(triggeringAction)}
                                            onChange={(e) =>
                                                setVersion(e.target.value)
                                            }
                                        />
                                    </FormField>
                                    <FormField
                                        htmlFor="mp-release-robot"
                                        label={t(
                                            "admin.miniprogramRelease.robot",
                                        )}
                                    >
                                        <input
                                            id="mp-release-robot"
                                            type="number"
                                            min={1}
                                            max={30}
                                            className={`${formInputCls} tabular-nums`}
                                            value={robot}
                                            disabled={Boolean(triggeringAction)}
                                            onChange={(e) =>
                                                setRobot(e.target.value)
                                            }
                                        />
                                    </FormField>
                                </div>

                                <FormField
                                    htmlFor="mp-release-desc"
                                    label={t(
                                        "admin.miniprogramRelease.description",
                                    )}
                                >
                                    <input
                                        id="mp-release-desc"
                                        className={formInputCls}
                                        maxLength={120}
                                        placeholder={t(
                                            "admin.miniprogramRelease.descriptionPlaceholder",
                                        )}
                                        value={description}
                                        disabled={Boolean(triggeringAction)}
                                        onChange={(e) =>
                                            setDescription(e.target.value)
                                        }
                                    />
                                </FormField>

                                <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                                    <Button
                                        type="button"
                                        variant="ink"
                                        size="sm"
                                        icon={QrCode}
                                        loading={triggeringAction === "preview"}
                                        disabled={
                                            !readyToTrigger ||
                                            Boolean(triggeringAction)
                                        }
                                        onClick={() =>
                                            triggerRelease("preview")
                                        }
                                    >
                                        {t(
                                            "admin.miniprogramRelease.generatePreview",
                                        )}
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        icon={Rocket}
                                        loading={triggeringAction === "upload"}
                                        disabled={
                                            !readyToTrigger ||
                                            Boolean(triggeringAction)
                                        }
                                        onClick={() => triggerRelease("upload")}
                                    >
                                        {t(
                                            "admin.miniprogramRelease.uploadTrial",
                                        )}
                                    </Button>
                                    {!readyToTrigger && (
                                        <span className="text-caption text-warning-fg">
                                            {t(
                                                "admin.miniprogramRelease.setupRequired",
                                            )}
                                        </span>
                                    )}
                                </div>

                                {triggerNotice && (
                                    <div
                                        role="status"
                                        className="text-caption text-success-fg"
                                    >
                                        {triggerNotice}
                                    </div>
                                )}
                                {triggerError && (
                                    <div
                                        role="alert"
                                        className="text-caption text-danger-fg"
                                    >
                                        {triggerError}
                                    </div>
                                )}

                                <div className="text-micro text-ink-faint">
                                    {t(
                                        "admin.miniprogramRelease.wechatLimitNotice",
                                    )}
                                </div>
                            </div>

                            {/* QR Code Dock */}
                            <div className="flex flex-col justify-between gap-4 border-t border-border-subtle bg-surface/50 p-4 sm:p-6 xl:col-span-5 xl:border-l xl:border-t-0">
                                <div>
                                    <div className="text-caption font-semibold text-ink">
                                        {t(
                                            "admin.miniprogramRelease.qrPanelTitle",
                                        )}
                                    </div>
                                    <div className="mt-0.5 text-micro text-ink-muted">
                                        {t(
                                            "admin.miniprogramRelease.qrPanelHint",
                                        )}
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div className="flex flex-col items-center rounded-control border border-border-subtle bg-canvas p-3 text-center">
                                        <div className="mb-2 text-micro font-medium text-ink">
                                            {t(
                                                "admin.miniprogramRelease.previewQrLabel",
                                            )}
                                        </div>
                                        {latestPreviewJob?.qrcodeDataUrl ? (
                                            <>
                                                <img
                                                    src={
                                                        latestPreviewJob.qrcodeDataUrl
                                                    }
                                                    alt={t(
                                                        "admin.miniprogramRelease.previewQrLabel",
                                                    )}
                                                    className="h-28 w-28 rounded object-contain"
                                                />
                                                <div className="mt-1.5 font-mono text-micro text-ink-faint">
                                                    {latestPreviewJob.branch}
                                                </div>
                                            </>
                                        ) : (
                                            <div className="flex h-28 w-28 items-center justify-center rounded bg-surface-muted p-2 text-micro text-ink-faint">
                                                {t(
                                                    "admin.miniprogramRelease.noPreviewQr",
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex flex-col items-center rounded-control border border-border-subtle bg-canvas p-3 text-center">
                                        <div className="mb-2 text-micro font-medium text-ink">
                                            {t(
                                                "admin.miniprogramRelease.trialQrLabel",
                                            )}
                                        </div>
                                        {value?.experienceQrcodeDataUrl ? (
                                            <img
                                                src={
                                                    value.experienceQrcodeDataUrl
                                                }
                                                alt={t(
                                                    "admin.miniprogramRelease.trialQrLabel",
                                                )}
                                                className="h-28 w-28 rounded object-contain"
                                            />
                                        ) : (
                                            <div className="flex h-28 w-28 items-center justify-center rounded bg-surface-muted p-2 text-micro text-ink-faint">
                                                {t(
                                                    "admin.miniprogramRelease.noTrialQr",
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </section>

                        {/* Release Jobs History Table */}
                        <section className="flex min-h-[340px] flex-1 flex-col gap-3 p-4 sm:p-6">
                            <div className="flex shrink-0 items-center justify-between gap-3">
                                <div className="text-caption font-semibold text-ink">
                                    {t("admin.miniprogramRelease.historyTitle")}
                                </div>
                                {hasActiveJob && (
                                    <span className="text-micro text-ink-muted">
                                        {t(
                                            "admin.miniprogramRelease.pollingHint",
                                        )}
                                    </span>
                                )}
                            </div>
                            {jobs.error && <LoadError reload={jobs.reload} />}
                            <div className="min-h-0 flex-1">
                                <DataTable
                                    columns={columns}
                                    rows={records}
                                    loading={jobs.loading}
                                    emptyTitle={t("admin.ops.empty")}
                                    emptyHint={t(
                                        "admin.miniprogramRelease.emptyHint",
                                    )}
                                    minWidth="760px"
                                    page={page}
                                    pageSize={size}
                                    total={jobs.data?.total || 0}
                                    onPageChange={setPage}
                                    onPageSizeChange={(nextSize) => {
                                        setSize(nextSize);
                                        setPage(1);
                                    }}
                                    paginationDisabled={jobs.loading}
                                />
                            </div>
                        </section>
                    </div>
                )}

                {/* Tab 2: Cloud Release Settings & Secrets — borderless 2-col hairline split */}
                {activeTab === "settings" && value && (
                    <form
                        onSubmit={saveSettings}
                        className="grid divide-y divide-border-subtle xl:grid-cols-2 xl:divide-x xl:divide-y-0"
                    >
                        <div className="space-y-4 p-4 sm:p-6">
                            <div className="text-caption font-semibold text-ink">
                                {t("admin.miniprogramRelease.settingsTitle")}
                            </div>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <FormField
                                    htmlFor="mp-appid"
                                    label={t("admin.miniprogramRelease.appid")}
                                >
                                    <input
                                        id="mp-appid"
                                        className={`${formInputCls} font-mono`}
                                        required
                                        value={value.appid}
                                        disabled={saving || settings.loading}
                                        onChange={(e) =>
                                            setDraft({
                                                ...value,
                                                appid: e.target.value,
                                            })
                                        }
                                    />
                                </FormField>
                                <FormField
                                    htmlFor="mp-github-repo"
                                    label={t(
                                        "admin.miniprogramRelease.githubRepo",
                                    )}
                                >
                                    <input
                                        id="mp-github-repo"
                                        className={`${formInputCls} font-mono`}
                                        required
                                        value={value.githubRepo}
                                        disabled={saving || settings.loading}
                                        onChange={(e) =>
                                            setDraft({
                                                ...value,
                                                githubRepo: e.target.value,
                                            })
                                        }
                                    />
                                </FormField>
                            </div>
                            <div className="grid gap-4 sm:grid-cols-3">
                                <FormField
                                    htmlFor="mp-workflow"
                                    label={t(
                                        "admin.miniprogramRelease.githubWorkflow",
                                    )}
                                >
                                    <input
                                        id="mp-workflow"
                                        className={`${formInputCls} font-mono`}
                                        required
                                        value={value.githubWorkflow}
                                        disabled={saving || settings.loading}
                                        onChange={(e) =>
                                            setDraft({
                                                ...value,
                                                githubWorkflow: e.target.value,
                                            })
                                        }
                                    />
                                </FormField>
                                <FormField
                                    htmlFor="mp-default-branch"
                                    label={t(
                                        "admin.miniprogramRelease.defaultBranch",
                                    )}
                                >
                                    <input
                                        id="mp-default-branch"
                                        className={`${formInputCls} font-mono`}
                                        required
                                        value={value.defaultBranch}
                                        disabled={saving || settings.loading}
                                        onChange={(e) =>
                                            setDraft({
                                                ...value,
                                                defaultBranch: e.target.value,
                                            })
                                        }
                                    />
                                </FormField>
                                <FormField
                                    htmlFor="mp-default-robot"
                                    label={t(
                                        "admin.miniprogramRelease.defaultRobot",
                                    )}
                                >
                                    <input
                                        id="mp-default-robot"
                                        type="number"
                                        min={1}
                                        max={30}
                                        className={`${formInputCls} tabular-nums`}
                                        required
                                        value={value.defaultRobot}
                                        disabled={saving || settings.loading}
                                        onChange={(e) =>
                                            setDraft({
                                                ...value,
                                                defaultRobot: Number(
                                                    e.target.value,
                                                ),
                                            })
                                        }
                                    />
                                </FormField>
                            </div>
                            <FormField
                                htmlFor="mp-callback-url"
                                label={t(
                                    "admin.miniprogramRelease.callbackBaseUrl",
                                )}
                                hint={t(
                                    "admin.miniprogramRelease.callbackBaseUrlHint",
                                )}
                            >
                                <input
                                    id="mp-callback-url"
                                    className={`${formInputCls} font-mono`}
                                    placeholder="https://api.dinqor.com"
                                    value={value.callbackBaseUrl || ""}
                                    disabled={saving || settings.loading}
                                    onChange={(e) =>
                                        setDraft({
                                            ...value,
                                            callbackBaseUrl: e.target.value,
                                        })
                                    }
                                />
                            </FormField>
                            <FormField
                                htmlFor="mp-trial-qr"
                                label={t(
                                    "admin.miniprogramRelease.experienceQrInput",
                                )}
                                hint={t(
                                    "admin.miniprogramRelease.experienceQrHint",
                                )}
                            >
                                <div className="flex flex-wrap items-center gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        icon={Sparkles}
                                        loading={generatingQr}
                                        disabled={
                                            saving ||
                                            generatingQr ||
                                            settings.loading
                                        }
                                        onClick={autoGenerateTrialQr}
                                    >
                                        {t(
                                            "admin.miniprogramRelease.autoGenerateQr",
                                        )}
                                    </Button>
                                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-control border border-border px-3 py-2 text-caption text-ink transition-colors hover:bg-surface-muted">
                                        <Upload className="h-4 w-4" />
                                        {t(
                                            "admin.miniprogramRelease.uploadQrImage",
                                        )}
                                        <input
                                            id="mp-trial-qr"
                                            type="file"
                                            accept="image/png,image/jpeg,image/webp"
                                            className="sr-only"
                                            onChange={handleExperienceQrFile}
                                        />
                                    </label>
                                    {value.experienceQrcodeDataUrl && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            onClick={() =>
                                                setDraft({
                                                    ...value,
                                                    experienceQrcodeDataUrl: "",
                                                })
                                            }
                                        >
                                            {t(
                                                "admin.miniprogramRelease.clearQr",
                                            )}
                                        </Button>
                                    )}
                                </div>
                            </FormField>
                        </div>

                        <div className="space-y-4 bg-surface/40 p-4 sm:p-6">
                            <div className="text-caption font-semibold text-ink">
                                {t("admin.miniprogramRelease.secretsTitle")}
                            </div>
                            <FormField
                                htmlFor="mp-private-key"
                                label={t(
                                    "admin.miniprogramRelease.privateKey",
                                )}
                                hint={t(
                                    "admin.miniprogramRelease.privateKeyHint",
                                )}
                            >
                                <div className="space-y-2">
                                    <textarea
                                        id="mp-private-key"
                                        rows={4}
                                        className={`${formInputCls} font-mono text-micro`}
                                        value={privateKey}
                                        disabled={
                                            saving ||
                                            clearPrivateKey ||
                                            settings.loading
                                        }
                                        placeholder={t(
                                            value.privateKeyConfigured
                                                ? "admin.miniprogramRelease.keySaved"
                                                : "admin.miniprogramRelease.keyMissing",
                                        )}
                                        onChange={(e) =>
                                            setPrivateKey(e.target.value)
                                        }
                                    />
                                    {!privateKey &&
                                    !clearPrivateKey &&
                                    value.privateKeyHint ? (
                                        <div className="flex flex-wrap items-center gap-1.5 text-micro text-ink-muted">
                                            <span>
                                                {t(
                                                    "common.passwordInput.currentHint",
                                                )}
                                            </span>
                                            <span className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-ink-secondary">
                                                {value.privateKeyHint}
                                            </span>
                                        </div>
                                    ) : null}
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <label className="inline-flex cursor-pointer items-center gap-2 rounded-control border border-border px-3 py-1.5 text-micro text-ink transition-colors hover:bg-surface-muted">
                                            <Upload className="h-3.5 w-3.5" />
                                            {t(
                                                "admin.miniprogramRelease.importKeyFile",
                                            )}
                                            <input
                                                type="file"
                                                accept=".key,.pem,.txt"
                                                className="sr-only"
                                                onChange={handlePrivateKeyFile}
                                            />
                                        </label>
                                        <label className="flex cursor-pointer items-center gap-2 text-caption text-ink-muted">
                                            <input
                                                type="checkbox"
                                                className="h-4 w-4 rounded border-border accent-ink"
                                                checked={clearPrivateKey}
                                                disabled={
                                                    saving || settings.loading
                                                }
                                                onChange={(e) => {
                                                    setClearPrivateKey(
                                                        e.target.checked,
                                                    );
                                                    if (e.target.checked)
                                                        setPrivateKey("");
                                                }}
                                            />
                                            {t(
                                                "admin.miniprogramRelease.clearPrivateKey",
                                            )}
                                        </label>
                                    </div>
                                </div>
                            </FormField>

                            <FormField
                                htmlFor="mp-github-token"
                                label={t(
                                    "admin.miniprogramRelease.githubToken",
                                )}
                                hint={t(
                                    "admin.miniprogramRelease.githubTokenHint",
                                )}
                            >
                                <PasswordInput
                                    id="mp-github-token"
                                    autoComplete="new-password"
                                    spellCheck={false}
                                    value={githubToken}
                                    disabled={
                                        saving ||
                                        clearGithubToken ||
                                        settings.loading
                                    }
                                    maskedHint={
                                        !clearGithubToken
                                            ? value.githubTokenHint
                                            : null
                                    }
                                    placeholder={t(
                                        value.githubTokenConfigured
                                            ? "admin.miniprogramRelease.tokenSaved"
                                            : "admin.miniprogramRelease.tokenMissing",
                                    )}
                                    onChange={(e) =>
                                        setGithubToken(e.target.value)
                                    }
                                />
                            </FormField>
                            <label className="flex cursor-pointer items-center gap-2 text-caption text-ink-muted">
                                <input
                                    type="checkbox"
                                    className="h-4 w-4 rounded border-border accent-ink"
                                    checked={clearGithubToken}
                                    disabled={saving || settings.loading}
                                    onChange={(e) => {
                                        setClearGithubToken(e.target.checked);
                                        if (e.target.checked)
                                            setGithubToken("");
                                    }}
                                />
                                {t("admin.miniprogramRelease.clearGithubToken")}
                            </label>

                            {!value.encryptionReady && (
                                <div className="rounded-control bg-warning-soft px-3 py-2 text-caption text-warning-fg">
                                    {t("admin.ops.encryptionMissing")}
                                </div>
                            )}

                            <div className="flex items-center gap-3 border-t border-border-subtle pt-4">
                                <Button
                                    type="submit"
                                    variant="ink"
                                    size="sm"
                                    loading={saving}
                                    disabled={
                                        !dirty ||
                                        settings.loading ||
                                        ((Boolean(privateKey.trim()) ||
                                            Boolean(githubToken.trim())) &&
                                            !value.encryptionReady)
                                    }
                                >
                                    {t("common.save")}
                                </Button>
                                {saveNotice && (
                                    <span
                                        role="status"
                                        className="text-caption text-success-fg"
                                    >
                                        {saveNotice}
                                    </span>
                                )}
                                {saveError && (
                                    <span
                                        role="alert"
                                        className="text-caption text-danger-fg"
                                    >
                                        {saveError}
                                    </span>
                                )}
                            </div>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
}
