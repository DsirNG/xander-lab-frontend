import { Link } from "react-router-dom";
import React, { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { KeyRound, Pencil, Plus, RefreshCw, Server, Trash2, Wallet } from "lucide-react";
import Button from "@shared/ui/primitives/Button";
import PageSkeleton from "@shared/ui/feedback/PageSkeleton";
import { formInputCls } from "@shared/ui/forms/formStyles";
import RowActionsMenu from "@shared/ui/overlays/RowActionsMenu";
import ConfirmModal from "@shared/ui/overlays/ConfirmModal";
import { useToast } from "@shared/hooks/useToast";
import { isRequestCancelled } from "@api";
import { adminService } from "../services/adminService";
import ProviderFormModal from "../components/ProviderFormModal";
import { OperationsHeader } from "../components/OperationsUI";

function formatMoney(amount, currency = "USD") {
    if (typeof amount !== "number" || !Number.isFinite(amount)) return "";
    const symbol = currency === "CNY" ? "¥" : "$";
    return `${symbol}${amount.toFixed(2)}`;
}

/**
 * 管理台-模型供应商：CRUD + 启用/停用。
 * API 密钥只进不出，列表仅展示「已配置/未配置」标记。
 */
const AdminModelProvidersPage = () => {
    const { t } = useTranslation();
    const toast = useToast();
    const [search, setSearch] = useState("");
    const [providers, setProviders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [formOpen, setFormOpen] = useState(false);
    const [editingProvider, setEditingProvider] = useState(null);
    const [pendingDelete, setPendingDelete] = useState(null);
    const [busyId, setBusyId] = useState(null);
    const [balances, setBalances] = useState({});

    const fetchBalance = useCallback(async (providerId) => {
        setBalances((prev) => ({
            ...prev,
            [providerId]: { ...prev[providerId], loading: true },
        }));
        try {
            const data = await adminService.getProviderBalance(providerId, {
                _silent: true,
            });
            setBalances((prev) => ({
                ...prev,
                [providerId]: { loading: false, data },
            }));
        } catch (error) {
            if (isRequestCancelled(error)) return;
            setBalances((prev) => ({
                ...prev,
                [providerId]: {
                    loading: false,
                    data: {
                        ok: false,
                        message:
                            error?.response?.data?.message ||
                            t("admin.providers.balanceQueryFailed"),
                    },
                },
            }));
        }
    }, [t]);

    const loadProviders = useCallback(async () => {
        try {
            setLoading(true);
            const data = await adminService.listProviders({ _silent: true });
            const list = data || [];
            setProviders(list);
            list.filter((item) => item.balanceProvider).forEach((item) => {
                void fetchBalance(item.id);
            });
        } catch (error) {
            if (isRequestCancelled(error)) return;
            toast.error(error?.message || t("admin.providers.loadFailed"));
        } finally {
            setLoading(false);
        }
    }, [toast, t, fetchBalance]);

    useEffect(() => {
        loadProviders();
    }, [loadProviders]);

    const openCreate = () => {
        setEditingProvider(null);
        setFormOpen(true);
    };
    const openEdit = (provider) => {
        setEditingProvider(provider);
        setFormOpen(true);
    };

    const toggleEnabled = async (provider) => {
        try {
            setBusyId(provider.id);
            await adminService.setProviderEnabled(
                provider.id,
                !provider.enabled,
            );
            toast.success(
                provider.enabled
                    ? t("admin.providers.disableToast")
                    : t("admin.providers.enableToast"),
            );
            await loadProviders();
        } catch {
            // HTTP 层已统一提示
        } finally {
            setBusyId(null);
        }
    };

    const handleDelete = async () => {
        try {
            setBusyId(pendingDelete.id);
            await adminService.deleteProvider(pendingDelete.id);
            toast.success(t("admin.providers.deleted"));
            setPendingDelete(null);
            await loadProviders();
        } catch {
            // HTTP 层已统一提示（被引用时返回 409）
        } finally {
            setBusyId(null);
        }
    };

    const actions = (provider) => {
        const items = [
            {
                key: "edit",
                label: t("admin.providers.edit"),
                icon: Pencil,
                disabled: busyId === provider.id,
                onClick: () => openEdit(provider),
            },
            {
                key: "toggle",
                label: provider.enabled
                    ? t("admin.providers.disable")
                    : t("admin.providers.enable"),
                loading:
                    busyId === provider.id && pendingDelete?.id !== provider.id,
                onClick: () => toggleEnabled(provider),
            },
            {
                key: "delete",
                label: t("admin.providers.delete"),
                icon: Trash2,
                danger: true,
                disabled: busyId === provider.id,
                onClick: () => setPendingDelete(provider),
            },
        ];
        return items;
    };
    const filtered = providers.filter((provider) =>
        `${provider.name} ${provider.baseUrl}`
            .toLowerCase()
            .includes(search.toLowerCase()),
    );
    if (loading) return <PageSkeleton variant="table" />;

    return (
        <div className="flex h-full min-h-0 min-w-0 w-full flex-col overflow-hidden">
            <OperationsHeader
                title={t("admin.providers.title")}
                description={t("admin.providers.subtitle")}
                reload={loadProviders}
                loading={loading}
            >
                <Link
                    to="/admin/feature-model-configs"
                    className="inline-flex h-9 items-center rounded-lg border border-border bg-surface-elevated px-3 text-caption font-medium text-ink-secondary shadow-subtle transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-ink"
                >
                    {t("admin.configs.title")}
                </Link>
                <Button variant="primary" size="sm" icon={Plus} onClick={openCreate}>
                    {t("admin.providers.add")}
                </Button>
            <Link to="/admin/model-defaults" className="text-caption font-medium text-ink-secondary underline underline-offset-4">{t("admin.settings.titles.models")}</Link>
            </OperationsHeader>

            <div className="flex min-h-0 flex-1 flex-col p-4 sm:p-6">
                <div className="mb-4 shrink-0">
                    <input
                        className={formInputCls}
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder={t("admin.providers.searchPresets")}
                        aria-label={t("admin.providers.searchPresets")}
                    />
                </div>
                <div className="min-h-0 flex-1 space-y-3 overflow-y-auto">
                    {filtered.map((provider) => (
                        <div
                            key={provider.id}
                            className="flex flex-wrap items-center gap-4 rounded-card border border-border bg-surface-elevated p-4 shadow-subtle transition-colors duration-150 hover:border-border-strong sm:p-5"
                        >
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-surface-muted">
                                <Server className="h-5 w-5 text-ink-muted" />
                            </div>
                            <button
                                type="button"
                                onClick={() => openEdit(provider)}
                                className="min-w-0 flex-1 text-left"
                            >
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-body font-semibold text-ink">
                                        {provider.name}
                                    </span>
                                    <span className="rounded-full bg-surface-muted px-2 py-0.5 text-micro text-ink-muted">
                                        {t("admin.providers.modelsTitle", {
                                            count: provider.models?.length ?? 0,
                                        })}
                                    </span>
                                </div>
                                <div className="mt-1 truncate text-caption text-ink-muted">
                                    {provider.baseUrl}
                                </div>
                                {provider.description && (
                                    <div className="mt-1 truncate text-caption text-ink-faint">
                                        {provider.description}
                                    </div>
                                )}
                            </button>
                            {provider.balanceProvider && (() => {
                                const state = balances[provider.id];
                                const bal = state?.data;
                                const isLoading = Boolean(state?.loading);
                                const detailParts = [];
                                if (bal?.ok) {
                                    if (typeof bal.used === "number") {
                                        detailParts.push(
                                            t("admin.providers.balanceUsed", {
                                                amount: formatMoney(bal.used, bal.currency),
                                            }),
                                        );
                                    }
                                    if (typeof bal.requestCount === "number") {
                                        detailParts.push(
                                            t("admin.providers.balanceRequests", {
                                                count: bal.requestCount.toLocaleString(),
                                            }),
                                        );
                                    }
                                }
                                return (
                                    <div className="flex items-center gap-1.5">
                                        <span
                                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-micro font-medium ${
                                                isLoading
                                                    ? "bg-surface-muted text-ink-muted"
                                                    : bal?.ok
                                                        ? "bg-success-soft text-success-fg"
                                                        : bal
                                                            ? "bg-danger/10 text-danger"
                                                            : "bg-surface-muted text-ink-muted"
                                            }`}
                                            title={
                                                bal?.ok
                                                    ? detailParts.join(" · ") || undefined
                                                    : bal?.message || undefined
                                            }
                                        >
                                            <Wallet className="h-3.5 w-3.5" />
                                            {isLoading
                                                ? t("admin.providers.balanceLoading")
                                                : bal?.ok
                                                    ? bal.unlimited
                                                        ? t("admin.providers.balanceUnlimited")
                                                        : formatMoney(bal.remaining, bal.currency)
                                                    : t("admin.providers.balanceQueryFailed")}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => fetchBalance(provider.id)}
                                            disabled={isLoading}
                                            aria-label={t("admin.providers.balanceRefresh")}
                                            title={t("admin.providers.balanceRefresh")}
                                            className="inline-flex h-6 w-6 items-center justify-center rounded-control text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink disabled:opacity-50"
                                        >
                                            <RefreshCw
                                                className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`}
                                            />
                                        </button>
                                    </div>
                                );
                            })()}
                            <span
                                className={`rounded-full px-2 py-0.5 text-micro font-medium ${provider.enabled ? "bg-success-soft text-success-fg" : "bg-surface-muted text-ink-faint"}`}
                            >
                                {t(
                                    provider.enabled
                                        ? "admin.providers.statusEnabled"
                                        : "admin.providers.statusDisabled",
                                )}
                            </span>
                            <span
                                className="inline-flex items-center gap-1.5"
                                title={
                                    provider.apiKeyHint
                                        ? `${t("admin.providers.keyConfigured")}: ${provider.apiKeyHint}`
                                        : t(
                                              provider.apiKeyConfigured
                                                  ? "admin.providers.keyConfigured"
                                                  : "admin.providers.keyMissing",
                                          )
                                }
                            >
                                <KeyRound
                                    className={`h-4 w-4 ${provider.apiKeyConfigured ? "text-success-fg" : "text-ink-faint"}`}
                                />
                                {provider.apiKeyHint ? (
                                    <span className="hidden rounded bg-surface-muted px-1.5 py-0.5 font-mono text-micro text-ink-muted sm:inline">
                                        {provider.apiKeyHint}
                                    </span>
                                ) : null}
                            </span>
                            <RowActionsMenu
                                actions={actions(provider)}
                                align="right"
                            />
                        </div>
                    ))}
                    {!filtered.length && (
                        <div className="rounded-card border border-dashed border-border p-10 text-center text-body text-ink-muted">
                            {t(
                                providers.length
                                    ? "admin.providers.noMatches"
                                    : "admin.providers.empty",
                            )}
                        </div>
                    )}
                </div>
            </div>

            <ProviderFormModal
                isOpen={formOpen}
                provider={editingProvider}
                providers={providers}
                onClose={() => setFormOpen(false)}
                onSaved={loadProviders}
            />

            <ConfirmModal
                isOpen={Boolean(pendingDelete)}
                onClose={() => setPendingDelete(null)}
                onConfirm={handleDelete}
                confirming={busyId === pendingDelete?.id}
                title={t("admin.providers.deleteTitle")}
                message={t("admin.providers.deleteMessage", {
                    name: pendingDelete?.name,
                })}
                confirmText={t("common.delete")}
                cancelText={t("common.cancel")}
            />
        </div>
    );
};

export default AdminModelProvidersPage;
