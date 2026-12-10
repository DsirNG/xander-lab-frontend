import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
    Cloud,
    Database,
    ExternalLink,
    Globe,
    Layers,
    Link2,
    Pencil,
    Plus,
    RefreshCw,
    Trash2,
} from "lucide-react";
import Button from "@shared/ui/primitives/Button";
import Modal from "@shared/ui/overlays/Modal";
import ConfirmModal from "@shared/ui/overlays/ConfirmModal";
import FormField from "@shared/ui/forms/FormField";
import PasswordInput from "@shared/ui/forms/PasswordInput";
import CustomSelect from "@shared/ui/forms/CustomSelect";
import { formInputCls } from "@shared/ui/forms/formStyles";
import { adminService } from "../services/adminService";

function quotaBarColor(ratio) {
    if (ratio == null) return "bg-ink-faint";
    if (ratio >= 85) return "bg-danger";
    if (ratio >= 70) return "bg-warning";
    return "bg-success";
}

function statusPill(status) {
    if (status === "ready") {
        return { pill: "bg-success-soft text-success-fg", dot: "bg-success" };
    }
    if (status === "degraded" || status === "pending") {
        return { pill: "bg-warning-soft text-warning-fg", dot: "bg-warning" };
    }
    return { pill: "bg-danger-soft text-danger-fg", dot: "bg-danger" };
}

function formatBytesMb(bytes) {
    if (bytes == null) return "—";
    if (bytes < 1024 * 1024) {
        return `${(bytes / 1024).toFixed(1)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function domainKindBadge(kind) {
    if (kind === "workerCustom" || kind === "pagesCustom") {
        return "bg-success-soft text-success-fg";
    }
    if (kind === "external" || kind === "gateway") {
        return "bg-brand/10 text-brand";
    }
    return "bg-surface-muted text-ink-muted";
}

export default function CloudflareAccountsPanel({
    formatNumber,
    servers = [],
}) {
    const { t, i18n } = useTranslation();
    const [accounts, setAccounts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [syncingId, setSyncingId] = useState(null);
    const [editor, setEditor] = useState(null);
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState("");
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const loadAccounts = useCallback(async () => {
        setLoading(true);
        setLoadError("");
        try {
            const res = await adminService.getCloudflareAccounts({
                _silent: true,
            });
            setAccounts(Array.isArray(res?.accounts) ? res.accounts : []);
        } catch (err) {
            setLoadError(
                err?.response?.data?.message ||
                    t("admin.servicesHub.cfAccounts.loadFailed"),
            );
        } finally {
            setLoading(false);
        }
    }, [t]);

    useEffect(() => {
        loadAccounts();
    }, [loadAccounts]);

    const openCreate = () => {
        setFormError("");
        setEditor({
            id: null,
            label: "",
            accountId: "",
            accountEmail: "",
            planTier: "free",
            apiToken: "",
        });
    };

    const openEdit = (acct) => {
        setFormError("");
        setEditor({
            id: acct.id,
            label: acct.label || "",
            accountId: acct.accountId || "",
            accountEmail: acct.accountEmail || "",
            planTier: acct.planTier || "free",
            apiToken: "",
        });
    };

    const handleSave = async (event) => {
        event.preventDefault();
        if (!editor || saving) return;
        setSaving(true);
        setFormError("");
        try {
            const payload = {
                label: editor.label.trim(),
                accountEmail: editor.accountEmail.trim(),
                planTier: editor.planTier,
                ...(editor.accountId.trim()
                    ? { accountId: editor.accountId.trim() }
                    : {}),
                ...(editor.apiToken.trim()
                    ? { apiToken: editor.apiToken.trim() }
                    : {}),
            };
            if (editor.id) {
                await adminService.updateCloudflareAccount(editor.id, payload, {
                    _silent: true,
                });
            } else {
                await adminService.createCloudflareAccount(payload, {
                    _silent: true,
                });
            }
            setEditor(null);
            await loadAccounts();
        } catch (err) {
            setFormError(
                err?.response?.data?.message ||
                    t("admin.servicesHub.cfAccounts.saveFailed"),
            );
        } finally {
            setSaving(false);
        }
    };

    const handleSync = async (id) => {
        if (syncingId) return;
        setSyncingId(id);
        setLoadError("");
        try {
            await adminService.syncCloudflareAccount(id, { _silent: true });
            await loadAccounts();
        } catch (err) {
            setLoadError(
                err?.response?.data?.message ||
                    t("admin.servicesHub.cfAccounts.syncFailed"),
            );
        } finally {
            setSyncingId(null);
        }
    };

    const handleDelete = async () => {
        if (!deleteTarget || deleting) return;
        setDeleting(true);
        try {
            await adminService.deleteCloudflareAccount(deleteTarget.id, {
                _silent: true,
            });
            setDeleteTarget(null);
            await loadAccounts();
        } catch (err) {
            setLoadError(
                err?.response?.data?.message ||
                    t("admin.servicesHub.cfAccounts.deleteFailed"),
            );
        } finally {
            setDeleting(false);
        }
    };

    const formatCompact = (value) => {
        if (value == null) return "—";
        return formatNumber ? formatNumber(value) : String(value);
    };

    const domainEntries = useMemo(() => {
        const byDomain = new Map();
        const addEntry = (entry) => {
            const key = entry.domain.toLowerCase();
            const existing = byDomain.get(key);
            if (!existing) {
                byDomain.set(key, entry);
                return;
            }
            const priority = {
                workerCustom: 1,
                pagesCustom: 2,
                gateway: 3,
                external: 4,
                pagesDefault: 5,
                workerInternal: 6,
            };
            if ((priority[entry.kind] ?? 9) < (priority[existing.kind] ?? 9)) {
                byDomain.set(key, {
                    ...entry,
                    target: existing.target && existing.target !== entry.target
                        ? `${entry.target} · ${existing.target}`
                        : entry.target,
                });
            }
        };

        for (const acct of accounts) {
            const snap = acct.snapshot;
            if (!snap) continue;
            const source = acct.label || acct.accountName || acct.accountId;
            for (const wd of snap.workerDomains || []) {
                if (!wd?.hostname) continue;
                addEntry({
                    domain: wd.hostname,
                    kind: "workerCustom",
                    target: t("admin.servicesHub.cfAccounts.domainOverview.workerTarget", {
                        name: wd.service,
                    }),
                    source,
                });
            }
            for (const page of snap.pages || []) {
                const rawDomains = Array.isArray(page.domains) && page.domains.length > 0
                    ? page.domains
                    : page.subdomain
                      ? [page.subdomain]
                      : [];
                for (const dom of rawDomains) {
                    if (!dom) continue;
                    const isDefault = dom.toLowerCase().endsWith(".pages.dev");
                    addEntry({
                        domain: dom,
                        kind: isDefault ? "pagesDefault" : "pagesCustom",
                        target: t("admin.servicesHub.cfAccounts.domainOverview.pagesTarget", {
                            name: page.name,
                        }),
                        source,
                    });
                }
            }
        }

        for (const srv of servers || []) {
            const host = typeof srv?.host === "string" ? srv.host.trim() : "";
            if (!host || host === "localhost" || host.startsWith("127.0.0.1")) continue;
            const lower = host.toLowerCase();
            const serviceLabels = (srv.services || [])
                .map((s) => s.displayName || s.name)
                .filter(Boolean);
            const target = serviceLabels.join(", ") || srv.provider || "—";
            const kind = lower.endsWith(".workers.dev")
                ? "workerInternal"
                : srv.kind === "external_server"
                  ? "external"
                  : "gateway";
            addEntry({
                domain: host,
                kind,
                target,
                source: t("admin.servicesHub.cfAccounts.domainOverview.clusterSource"),
            });
        }

        const order = {
            workerCustom: 1,
            pagesCustom: 2,
            gateway: 3,
            external: 4,
            pagesDefault: 5,
            workerInternal: 6,
        };
        return Array.from(byDomain.values()).sort(
            (a, b) =>
                (order[a.kind] ?? 9) - (order[b.kind] ?? 9) ||
                a.domain.localeCompare(b.domain),
        );
    }, [accounts, servers, t]);

    return (
        <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <Cloud
                        className="h-4 w-4 text-ink-muted"
                        aria-hidden="true"
                    />
                    <h2 className="text-subtitle font-semibold text-ink">
                        {t("admin.servicesHub.cfAccounts.title")}
                    </h2>
                    <span className="rounded-full bg-surface-muted px-2 py-0.5 text-micro font-medium text-ink-muted">
                        {accounts.length}
                    </span>
                </div>
                <div className="flex items-center gap-2">
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        icon={Plus}
                        onClick={openCreate}
                    >
                        {t("admin.servicesHub.cfAccounts.add")}
                    </Button>
                </div>
            </div>

            {loadError && (
                <div
                    role="alert"
                    className="rounded-control bg-danger-soft px-3 py-2 text-caption text-danger-fg"
                >
                    {loadError}
                </div>
            )}

            {loading && accounts.length === 0 ? (
                <div className="rounded-card border border-border bg-surface-elevated p-5 text-caption text-ink-muted">
                    {t("admin.servicesHub.cfAccounts.loading")}
                </div>
            ) : accounts.length === 0 ? (
                <div className="flex flex-col items-start justify-between gap-3 rounded-card border border-dashed border-border bg-surface-elevated p-5 sm:flex-row sm:items-center">
                    <div className="space-y-1">
                        <div className="text-body font-medium text-ink">
                            {t("admin.servicesHub.cfAccounts.emptyTitle")}
                        </div>
                        <p className="text-caption text-ink-muted">
                            {t("admin.servicesHub.cfAccounts.emptyHint")}
                        </p>
                    </div>
                    <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        icon={Plus}
                        onClick={openCreate}
                    >
                        {t("admin.servicesHub.cfAccounts.add")}
                    </Button>
                </div>
            ) : (
                <div className="grid gap-4 lg:grid-cols-2">
                    {accounts.map((acct) => {
                        const pill = statusPill(acct.status);
                        const snap = acct.snapshot;
                        const quota = snap?.quota;
                        const quotaBars = quota
                            ? [
                                  {
                                      key: "workersReq",
                                      label: t(
                                          "admin.servicesHub.cfAccounts.quota.workersRequests",
                                      ),
                                      used: quota.workersRequestsToday,
                                      limit: quota.workersRequestsLimit,
                                      usedText: formatCompact(
                                          quota.workersRequestsToday,
                                      ),
                                      limitText: formatCompact(
                                          quota.workersRequestsLimit,
                                      ),
                                  },
                                  {
                                      key: "d1Read",
                                      label: t(
                                          "admin.servicesHub.cfAccounts.quota.d1RowsRead",
                                      ),
                                      used: quota.d1RowsReadToday,
                                      limit: quota.d1RowsReadLimit,
                                      usedText: formatCompact(
                                          quota.d1RowsReadToday,
                                      ),
                                      limitText: formatCompact(
                                          quota.d1RowsReadLimit,
                                      ),
                                  },
                                  {
                                      key: "d1Write",
                                      label: t(
                                          "admin.servicesHub.cfAccounts.quota.d1RowsWritten",
                                      ),
                                      used: quota.d1RowsWrittenToday,
                                      limit: quota.d1RowsWrittenLimit,
                                      usedText: formatCompact(
                                          quota.d1RowsWrittenToday,
                                      ),
                                      limitText: formatCompact(
                                          quota.d1RowsWrittenLimit,
                                      ),
                                  },
                                  {
                                      key: "d1Storage",
                                      label: t(
                                          "admin.servicesHub.cfAccounts.quota.d1Storage",
                                      ),
                                      used: quota.d1StorageBytes,
                                      limit: quota.d1StorageLimitBytes,
                                      usedText: formatBytesMb(
                                          quota.d1StorageBytes,
                                      ),
                                      limitText: formatBytesMb(
                                          quota.d1StorageLimitBytes,
                                      ),
                                  },
                              ]
                            : [];

                        return (
                            <div
                                key={acct.id}
                                className="flex flex-col justify-between rounded-card border border-border bg-surface-elevated p-4 shadow-subtle"
                            >
                                <div className="space-y-3">
                                    {/* Header */}
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="text-body font-semibold text-ink">
                                                    {acct.label}
                                                </span>
                                                <span className="rounded bg-surface-muted px-1.5 py-0.5 text-micro text-ink-muted">
                                                    {t(
                                                        `admin.servicesHub.cfAccounts.plans.${acct.planTier}`,
                                                    )}
                                                </span>
                                                <span
                                                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-micro font-medium ${pill.pill}`}
                                                >
                                                    <span
                                                        className={`h-1.5 w-1.5 rounded-full ${pill.dot}`}
                                                    />
                                                    {t(
                                                        `admin.servicesHub.cfAccounts.statuses.${acct.status}`,
                                                    )}
                                                </span>
                                            </div>
                                            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-micro text-ink-muted">
                                                {acct.accountName && (
                                                    <span>
                                                        {acct.accountName}
                                                    </span>
                                                )}
                                                {acct.accountEmail && (
                                                    <span>
                                                        · {acct.accountEmail}
                                                    </span>
                                                )}
                                                <span className="font-mono text-ink-faint">
                                                    · {acct.accountId}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="flex shrink-0 items-center gap-1">
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="ghost"
                                                icon={RefreshCw}
                                                loading={syncingId === acct.id}
                                                disabled={Boolean(syncingId)}
                                                aria-label={t(
                                                    "admin.servicesHub.cfAccounts.sync",
                                                )}
                                                onClick={() =>
                                                    handleSync(acct.id)
                                                }
                                            />
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="ghost"
                                                icon={Pencil}
                                                aria-label={t(
                                                    "admin.servicesHub.cfAccounts.edit",
                                                )}
                                                onClick={() => openEdit(acct)}
                                            />
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="ghost"
                                                icon={Trash2}
                                                aria-label={t(
                                                    "admin.servicesHub.cfAccounts.delete",
                                                )}
                                                onClick={() =>
                                                    setDeleteTarget(acct)
                                                }
                                            />
                                        </div>
                                    </div>

                                    {acct.lastError && (
                                        <div className="rounded-md bg-warning-soft px-2.5 py-1.5 text-micro text-warning-fg">
                                            {acct.lastError}
                                        </div>
                                    )}

                                    {/* 4 Quota Progress Bars */}
                                    {quotaBars.length > 0 && (
                                        <div className="grid gap-2.5 rounded-lg border border-border-subtle bg-surface p-3 sm:grid-cols-2">
                                            {quotaBars.map((bar) => {
                                                const ratio =
                                                    bar.used != null &&
                                                    bar.limit > 0
                                                        ? Math.round(
                                                              (bar.used /
                                                                  bar.limit) *
                                                                  1000,
                                                          ) / 10
                                                        : null;
                                                return (
                                                    <div
                                                        key={bar.key}
                                                        className="space-y-1"
                                                    >
                                                        <div className="flex items-center justify-between gap-2 text-micro">
                                                            <span className="text-ink-muted">
                                                                {bar.label}
                                                            </span>
                                                            <span className="font-mono text-ink-secondary">
                                                                {bar.usedText} /{" "}
                                                                {bar.limitText}
                                                                {ratio != null
                                                                    ? ` (${ratio}%)`
                                                                    : ""}
                                                            </span>
                                                        </div>
                                                        <div className="h-1.5 overflow-hidden rounded-full bg-surface-muted">
                                                            <div
                                                                className={`h-full rounded-full transition-all ${quotaBarColor(ratio)}`}
                                                                style={{
                                                                    width: `${Math.max(0, Math.min(100, ratio ?? 0))}%`,
                                                                }}
                                                            />
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}

                                    {/* Workers / Pages / D1 Inventory */}
                                    {snap && (
                                        <div className="space-y-2 text-micro">
                                            {snap.workers?.length > 0 && (
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <span className="inline-flex items-center gap-1 font-medium text-ink-muted">
                                                        <Layers className="h-3.5 w-3.5" />
                                                        Workers (
                                                        {snap.workers.length}):
                                                    </span>
                                                    {snap.workers.map((w) => (
                                                        <span
                                                            key={w.name}
                                                            className="rounded border border-border-subtle bg-surface px-2 py-0.5 font-mono text-ink-secondary"
                                                        >
                                                            {w.name}
                                                        </span>
                                                    ))}
                                                </div>
                                            )}

                                            {snap.workerDomains?.length > 0 && (
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <span className="inline-flex items-center gap-1 font-medium text-ink-muted">
                                                        <Link2 className="h-3.5 w-3.5" />
                                                        {t(
                                                            "admin.servicesHub.cfAccounts.domainsLabel",
                                                        )}{" "}
                                                        (
                                                        {
                                                            snap.workerDomains
                                                                .length
                                                        }
                                                        ):
                                                    </span>
                                                    {snap.workerDomains.map(
                                                        (wd) => (
                                                            <span
                                                                key={`${wd.hostname}-${wd.service}`}
                                                                className="rounded border border-success/30 bg-success-soft/60 px-2 py-0.5 font-mono text-success-fg"
                                                            >
                                                                {wd.hostname} →{" "}
                                                                {wd.service}
                                                            </span>
                                                        ),
                                                    )}
                                                </div>
                                            )}

                                            {snap.workersSubdomain && (
                                                <div className="text-micro text-ink-faint">
                                                    {t(
                                                        "admin.servicesHub.cfAccounts.workersSubdomain",
                                                        {
                                                            subdomain:
                                                                snap.workersSubdomain,
                                                        },
                                                    )}
                                                </div>
                                            )}

                                            {snap.pages?.length > 0 && (
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <span className="inline-flex items-center gap-1 font-medium text-ink-muted">
                                                        <Globe className="h-3.5 w-3.5" />
                                                        Pages (
                                                        {snap.pages.length}):
                                                    </span>
                                                    {snap.pages.map((p) => (
                                                        <span
                                                            key={p.name}
                                                            className="rounded border border-border-subtle bg-surface px-2 py-0.5 font-mono text-ink-secondary"
                                                        >
                                                            {p.name}
                                                            {p.domains?.length >
                                                            0
                                                                ? ` (${p.domains.join(", ")})`
                                                                : p.subdomain
                                                                  ? ` (${p.subdomain})`
                                                                  : ""}
                                                        </span>
                                                    ))}
                                                </div>
                                            )}

                                            {snap.d1Databases?.length > 0 && (
                                                <div className="space-y-1">
                                                    <div className="inline-flex items-center gap-1 font-medium text-ink-muted">
                                                        <Database className="h-3.5 w-3.5" />
                                                        D1 (
                                                        {
                                                            snap.d1Databases
                                                                .length
                                                        }
                                                        ):
                                                    </div>
                                                    <div className="grid gap-1.5 sm:grid-cols-2">
                                                        {snap.d1Databases.map(
                                                            (db) => (
                                                                <div
                                                                    key={db.id}
                                                                    className="flex items-center justify-between gap-2 rounded border border-border-subtle bg-surface px-2.5 py-1.5"
                                                                >
                                                                    <span className="truncate font-mono text-ink">
                                                                        {
                                                                            db.name
                                                                        }
                                                                    </span>
                                                                    <span className="shrink-0 font-mono text-ink-faint">
                                                                        {formatBytesMb(
                                                                            db.fileSizeBytes,
                                                                        )}
                                                                        {db.rowsReadToday !=
                                                                        null
                                                                            ? ` · R:${formatCompact(db.rowsReadToday)} W:${formatCompact(db.rowsWrittenToday)}`
                                                                            : ""}
                                                                    </span>
                                                                </div>
                                                            ),
                                                        )}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>

                                <div className="mt-4 flex items-center justify-between border-t border-border-subtle pt-2.5 text-micro text-ink-faint">
                                    <span>
                                        {t(
                                            "admin.servicesHub.cfAccounts.syncedAt",
                                            {
                                                time: acct.lastSyncedAt
                                                    ? new Date(
                                                          acct.lastSyncedAt,
                                                      ).toLocaleString(
                                                          i18n.language,
                                                      )
                                                    : "—",
                                            },
                                        )}
                                    </span>
                                    {quota?.dateUtc && (
                                        <span>UTC {quota.dateUtc}</span>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Domain Usage Overview */}
            {!loading && (accounts.length > 0 || domainEntries.length > 0) && (
                <div className="rounded-card border border-border bg-surface-elevated p-4 shadow-subtle">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <Link2
                                className="h-4 w-4 text-ink-muted"
                                aria-hidden="true"
                            />
                            <h3 className="text-body font-semibold text-ink">
                                {t(
                                    "admin.servicesHub.cfAccounts.domainOverview.title",
                                )}
                            </h3>
                            <span className="rounded-full bg-surface-muted px-2 py-0.5 text-micro font-medium text-ink-muted">
                                {domainEntries.length}
                            </span>
                        </div>
                        <p className="text-micro text-ink-faint">
                            {t(
                                "admin.servicesHub.cfAccounts.domainOverview.subtitle",
                            )}
                        </p>
                    </div>
                    {domainEntries.length === 0 ? (
                        <div className="mt-3 text-caption text-ink-muted">
                            {t(
                                "admin.servicesHub.cfAccounts.domainOverview.empty",
                            )}
                        </div>
                    ) : (
                        <div className="mt-3 overflow-x-auto">
                            <table className="w-full min-w-[540px] border-collapse text-left text-micro">
                                <thead>
                                    <tr className="border-b border-border-subtle text-ink-muted">
                                        <th className="py-2 pr-3 font-medium">
                                            {t(
                                                "admin.servicesHub.cfAccounts.domainOverview.columns.domain",
                                            )}
                                        </th>
                                        <th className="py-2 pr-3 font-medium">
                                            {t(
                                                "admin.servicesHub.cfAccounts.domainOverview.columns.kind",
                                            )}
                                        </th>
                                        <th className="py-2 pr-3 font-medium">
                                            {t(
                                                "admin.servicesHub.cfAccounts.domainOverview.columns.target",
                                            )}
                                        </th>
                                        <th className="py-2 font-medium">
                                            {t(
                                                "admin.servicesHub.cfAccounts.domainOverview.columns.source",
                                            )}
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border-subtle">
                                    {domainEntries.map((entry) => (
                                        <tr
                                            key={`${entry.kind}-${entry.domain}`}
                                            className="hover:bg-surface/60"
                                        >
                                            <td className="py-2 pr-3 font-mono text-ink">
                                                <a
                                                    href={`https://${entry.domain}`}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="inline-flex items-center gap-1 hover:text-brand hover:underline"
                                                >
                                                    <span>{entry.domain}</span>
                                                    <ExternalLink
                                                        className="h-3 w-3 shrink-0 text-ink-faint"
                                                        aria-hidden="true"
                                                    />
                                                </a>
                                            </td>
                                            <td className="py-2 pr-3">
                                                <span
                                                    className={`inline-flex rounded-full px-2 py-0.5 font-medium ${domainKindBadge(entry.kind)}`}
                                                >
                                                    {t(
                                                        `admin.servicesHub.cfAccounts.domainOverview.kinds.${entry.kind}`,
                                                    )}
                                                </span>
                                            </td>
                                            <td className="py-2 pr-3 font-mono text-ink-secondary">
                                                {entry.target}
                                            </td>
                                            <td className="py-2 text-ink-muted">
                                                {entry.source}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {/* Add / Edit Modal */}
            <Modal
                isOpen={Boolean(editor)}
                onClose={() => !saving && setEditor(null)}
                title={
                    editor?.id
                        ? t("admin.servicesHub.cfAccounts.editTitle")
                        : t("admin.servicesHub.cfAccounts.addTitle")
                }
                width="max-w-xl"
                closeOnOutsideClick={!saving}
                hideCloseButton={saving}
            >
                {editor && (
                    <form onSubmit={handleSave} className="space-y-4">
                        <div className="rounded-lg bg-surface-muted p-3 text-micro text-ink-secondary">
                            <div className="font-medium text-ink">
                                {t("admin.servicesHub.cfAccounts.tokenGuideTitle")}
                            </div>
                            <p className="mt-1">
                                {t("admin.servicesHub.cfAccounts.tokenGuideBody")}
                            </p>
                        </div>

                        <FormField
                            label={t("admin.servicesHub.cfAccounts.fields.label")}
                            required
                        >
                            <input
                                className={formInputCls}
                                value={editor.label}
                                required
                                maxLength={80}
                                placeholder={t(
                                    "admin.servicesHub.cfAccounts.placeholders.label",
                                )}
                                onChange={(e) =>
                                    setEditor((prev) => ({
                                        ...prev,
                                        label: e.target.value,
                                    }))
                                }
                            />
                        </FormField>

                        <FormField
                            label={t(
                                "admin.servicesHub.cfAccounts.fields.accountEmail",
                            )}
                        >
                            <input
                                className={formInputCls}
                                value={editor.accountEmail}
                                maxLength={120}
                                placeholder={t(
                                    "admin.servicesHub.cfAccounts.placeholders.accountEmail",
                                )}
                                onChange={(e) =>
                                    setEditor((prev) => ({
                                        ...prev,
                                        accountEmail: e.target.value,
                                    }))
                                }
                            />
                        </FormField>

                        {!editor.id && (
                            <FormField
                                label={t(
                                    "admin.servicesHub.cfAccounts.fields.accountId",
                                )}
                            >
                                <input
                                    className={formInputCls}
                                    value={editor.accountId}
                                    maxLength={64}
                                    placeholder={t(
                                        "admin.servicesHub.cfAccounts.placeholders.accountId",
                                    )}
                                    onChange={(e) =>
                                        setEditor((prev) => ({
                                            ...prev,
                                            accountId: e.target.value,
                                        }))
                                    }
                                />
                            </FormField>
                        )}

                        <FormField
                            label={t(
                                "admin.servicesHub.cfAccounts.fields.planTier",
                            )}
                        >
                            <CustomSelect
                                value={editor.planTier}
                                onChange={(val) =>
                                    setEditor((prev) => ({
                                        ...prev,
                                        planTier: val,
                                    }))
                                }
                                options={[
                                    {
                                        value: "free",
                                        label: t(
                                            "admin.servicesHub.cfAccounts.plans.free",
                                        ),
                                    },
                                    {
                                        value: "paid",
                                        label: t(
                                            "admin.servicesHub.cfAccounts.plans.paid",
                                        ),
                                    },
                                ]}
                            />
                        </FormField>

                        <FormField
                            label={t(
                                "admin.servicesHub.cfAccounts.fields.apiToken",
                            )}
                            required={!editor.id}
                        >
                            <PasswordInput
                                value={editor.apiToken}
                                required={!editor.id}
                                maxLength={512}
                                autoComplete="new-password"
                                placeholder={
                                    editor.id
                                        ? t(
                                              "admin.servicesHub.cfAccounts.placeholders.apiTokenKeep",
                                          )
                                        : t(
                                              "admin.servicesHub.cfAccounts.placeholders.apiToken",
                                          )
                                }
                                onChange={(e) =>
                                    setEditor((prev) => ({
                                        ...prev,
                                        apiToken: e.target.value,
                                    }))
                                }
                            />
                        </FormField>

                        {formError && (
                            <div
                                role="alert"
                                className="rounded-control bg-danger-soft px-3 py-2 text-caption text-danger-fg"
                            >
                                {formError}
                            </div>
                        )}

                        <div className="flex justify-end gap-2 pt-2">
                            <Button
                                type="button"
                                variant="ghost"
                                disabled={saving}
                                onClick={() => setEditor(null)}
                            >
                                {t("common.cancel")}
                            </Button>
                            <Button
                                type="submit"
                                variant="primary"
                                loading={saving}
                            >
                                {t("common.save")}
                            </Button>
                        </div>
                    </form>
                )}
            </Modal>

            <ConfirmModal
                isOpen={Boolean(deleteTarget)}
                onClose={() => !deleting && setDeleteTarget(null)}
                onConfirm={handleDelete}
                confirming={deleting}
                title={t("admin.servicesHub.cfAccounts.deleteTitle")}
                message={t("admin.servicesHub.cfAccounts.deleteConfirm", {
                    label: deleteTarget?.label || "",
                })}
                confirmVariant="danger"
            />
        </section>
    );
}
