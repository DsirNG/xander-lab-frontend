import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    Blocks,
    Check,
    CircleCheck,
    CircleX,
    Loader2,
    Pencil,
    PlugZap,
    Plus,
    RefreshCw,
    Search,
    Server,
    Trash2,
    Wifi,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { agentPluginService } from "@features/agent";
import Button from "@shared/ui/primitives/Button";
import Drawer from "@shared/ui/overlays/Drawer";
import ConfirmModal from "@shared/ui/overlays/ConfirmModal";
import SegmentedTabs from "@shared/ui/navigation/SegmentedTabs";
import FormField from "@shared/ui/forms/FormField";
import { formInputCls, formInputSmCls } from "@shared/ui/forms/formStyles";

const emptyForm = {
    serverKey: "",
    displayName: "",
    endpointUrl: "",
    headers: "",
    enabled: true,
};

const getPluginRows = (skills, servers) => [
    ...skills.map((skill) => ({
        id: `skill:${skill.id ?? skill.skillKey}`,
        name: skill.name || skill.skillKey,
        key: skill.skillKey,
        description: skill.description || "",
        type: "skill",
        icon: Blocks,
    })),
    ...servers.map((server) => ({
        id: `mcp:${server.id ?? server.serverKey}`,
        name: server.displayName || server.serverKey,
        key: server.serverKey,
        description: server.lastError || `${server.tools?.length || 0} tools`,
        type: "mcp",
        status: server.lastStatus,
        icon: Server,
    })),
];

const WorkspacePluginsPage = () => {
    const { t } = useTranslation();
    const [searchParams, setSearchParams] = useSearchParams();
    const [skills, setSkills] = useState([]);
    const [servers, setServers] = useState([]);
    const [query, setQuery] = useState("");
    const [activeTab, setActiveTab] = useState("all");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [formOpen, setFormOpen] = useState(false);
    const [form, setForm] = useState(emptyForm);
    const [editingServer, setEditingServer] = useState(null);
    const [pendingRemove, setPendingRemove] = useState(null);
    const [removing, setRemoving] = useState(false);
    const [error, setError] = useState("");
    const [testingId, setTestingId] = useState(null);
    const loadRequestRef = useRef(0);

    const loadPlugins = useCallback(async () => {
        const requestId = ++loadRequestRef.current;
        setLoading(true);
        setError("");
        const [skillsResult, serversResult] = await Promise.allSettled([
            agentPluginService.listSkills(),
            agentPluginService.listMcpServers(),
        ]);
        if (requestId !== loadRequestRef.current) return;
        if (skillsResult.status === "fulfilled") {
            setSkills(
                Array.isArray(skillsResult.value) ? skillsResult.value : [],
            );
        }
        if (serversResult.status === "fulfilled") {
            setServers(
                Array.isArray(serversResult.value) ? serversResult.value : [],
            );
        }
        const failures = [
            skillsResult.status === "rejected"
                ? skillsResult.reason?.message ||
                  t("workspace.pluginsPage.skillsLoadFailed", "技能加载失败")
                : null,
            serversResult.status === "rejected"
                ? serversResult.reason?.message ||
                  t(
                      "workspace.pluginsPage.serversLoadFailed",
                      "MCP 服务加载失败",
                  )
                : null,
        ].filter(Boolean);
        if (failures.length) setError(failures.join("；"));
        setLoading(false);
    }, [t]);

    useEffect(() => {
        loadPlugins();
        return () => {
            loadRequestRef.current += 1;
        };
    }, [loadPlugins]);

    const probeServer = useCallback(
        async (server) => {
            if (!server?.id || testingId) return;
            setTestingId(server.id);
            setError("");
            try {
                const updated = await agentPluginService.probeMcpServer(
                    server.id,
                );
                setServers((current) =>
                    current.map((item) =>
                        item.id === updated?.id ? updated : item,
                    ),
                );
                if (
                    updated?.lastError &&
                    /OAuth|认证请求头无法解密/.test(updated.lastError)
                ) {
                    try {
                        const authorization =
                            await agentPluginService.startMcpOAuth(server.id);
                        if (authorization?.authorizationUrl) {
                            window.location.assign(
                                authorization.authorizationUrl,
                            );
                        } else {
                            setError(
                                t(
                                    "workspace.pluginsPage.oauthUnavailable",
                                    "当前 API 未提供 MCP OAuth 授权接口，请使用静态请求头或部署 OAuth 接口。",
                                ),
                            );
                        }
                    } catch (oauthStartError) {
                        setError(
                            oauthStartError.status === 404
                                ? t(
                                      "workspace.pluginsPage.oauthUnavailable",
                                      "当前 API 未提供 MCP OAuth 授权接口，请使用静态请求头或部署 OAuth 接口。",
                                  )
                                : oauthStartError.message ||
                                      t(
                                          "workspace.pluginsPage.oauthFailed",
                                          "MCP OAuth 授权失败，请重试",
                                      ),
                        );
                    }
                }
            } catch (probeError) {
                setError(
                    probeError.message ||
                        t(
                            "workspace.pluginsPage.testFailed",
                            "MCP 连接测试失败，请重试",
                        ),
                );
            } finally {
                setTestingId(null);
            }
        },
        [t, testingId],
    );

    useEffect(() => {
        const state = searchParams.get("state");
        const code = searchParams.get("code");
        if (!state || !code) return undefined;
        let active = true;
        const clearOAuthParams = () => {
            setSearchParams(
                (current) => {
                    const next = new URLSearchParams(current);
                    next.delete("state");
                    next.delete("code");
                    return next;
                },
                { replace: true },
            );
        };
        agentPluginService
            .completeMcpOAuth({ state, code })
            .then(async (result) => {
                if (!active) return;
                const serverId = Number(result?.serverId);
                const latest = await agentPluginService.listMcpServers();
                if (!active) return;
                setServers(Array.isArray(latest) ? latest : []);
                const server = Array.isArray(latest)
                    ? latest.find((item) => item.id === serverId)
                    : null;
                clearOAuthParams();
                if (server?.enabled !== false) await probeServer(server);
            })
            .catch((oauthError) => {
                if (!active) return;
                clearOAuthParams();
                setError(
                    oauthError.status === 404
                        ? t(
                              "workspace.pluginsPage.oauthUnavailable",
                              "当前 API 未提供 MCP OAuth 授权接口，请使用静态请求头或部署 OAuth 接口。",
                          )
                        : oauthError.message ||
                              t(
                                  "workspace.pluginsPage.oauthFailed",
                                  "MCP OAuth 授权失败，请重试",
                              ),
                );
            });
        return () => {
            active = false;
        };
    }, [probeServer, searchParams, setSearchParams, t]);

    const allRows = useMemo(
        () => getPluginRows(skills, servers),
        [servers, skills],
    );

    const rows = useMemo(
        () =>
            allRows.filter((plugin) => {
                const matchesTab =
                    activeTab === "all" || plugin.type === activeTab;
                const text =
                    `${plugin.name} ${plugin.key} ${plugin.description}`.toLowerCase();
                return matchesTab && text.includes(query.trim().toLowerCase());
            }),
        [activeTab, allRows, query],
    );

    const submitMcp = async (event) => {
        event.preventDefault();
        setSaving(true);
        setError("");
        try {
            const payload = {
                serverKey: form.serverKey,
                displayName: form.displayName,
                endpointUrl: form.endpointUrl,
                enabled: form.enabled,
            };
            if (form.headers.trim()) {
                const headers = JSON.parse(form.headers);
                if (
                    !headers ||
                    Array.isArray(headers) ||
                    typeof headers !== "object"
                ) {
                    throw new Error(
                        t(
                            "workspace.pluginsPage.headersInvalid",
                            "请求头必须是 JSON 对象",
                        ),
                    );
                }
                payload.headers = headers;
            }
            const saved = editingServer
                ? await agentPluginService.updateMcpServer(
                      editingServer.id,
                      payload,
                  )
                : await agentPluginService.createMcpServer(payload);
            setForm(emptyForm);
            setFormOpen(false);
            setEditingServer(null);
            await loadPlugins();
            if (saved?.enabled !== false) await probeServer(saved);
        } catch (submitError) {
            setError(
                submitError.message || t("workspace.pluginsPage.saveFailed"),
            );
        } finally {
            setSaving(false);
        }
    };

    const openEditForm = (server) => {
        setEditingServer(server);
        setForm({
            serverKey: server.serverKey || "",
            displayName: server.displayName || "",
            endpointUrl: server.endpointUrl || "",
            headers: "",
            enabled: server.enabled !== false,
        });
        setFormOpen(true);
        setError("");
    };

    const closeForm = () => {
        if (saving) return;
        setFormOpen(false);
        setEditingServer(null);
        setForm(emptyForm);
    };

    const confirmRemoveServer = async () => {
        if (!pendingRemove || removing) return;
        setRemoving(true);
        try {
            await agentPluginService.deleteMcpServer(pendingRemove.id);
            setPendingRemove(null);
            await loadPlugins();
        } catch (removeError) {
            setError(
                removeError.message || t("workspace.pluginsPage.saveFailed"),
            );
            setPendingRemove(null);
        } finally {
            setRemoving(false);
        }
    };

    return (
        <div className="mx-auto flex h-full min-h-0 w-full max-w-6xl flex-col overflow-hidden bg-canvas px-4 pb-5 pt-2 sm:px-8">
            <header className="flex shrink-0 flex-wrap items-end justify-between gap-4 pb-4">
                <div className="min-w-0">
                    <div className="flex items-center gap-2.5">
                        <div className="text-display font-semibold tracking-tight text-ink">
                            {t("workspace.pluginsPage.title")}
                        </div>
                        <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-micro font-medium tabular-nums text-ink-muted">
                            {rows.length}
                        </span>
                    </div>
                    <div className="mt-1 text-caption text-ink-muted">
                        {t("workspace.pluginsPage.subtitle")}
                    </div>
                </div>
                <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto">
                    <label className="relative flex min-w-0 flex-1 items-center sm:w-56 sm:flex-none">
                        <Search
                            className="pointer-events-none absolute left-3.5 h-3.5 w-3.5 text-ink-faint"
                            aria-hidden="true"
                        />
                        <input
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            placeholder={t("workspace.pluginsPage.search")}
                            aria-label={t("workspace.pluginsPage.search")}
                            className={`${formInputSmCls} rounded-full pl-9`}
                        />
                    </label>
                    <Button
                        variant="ghost"
                        size="sm"
                        icon={RefreshCw}
                        loading={loading}
                        onClick={loadPlugins}
                        title={t("common.refresh", "刷新")}
                        aria-label={t("common.refresh", "刷新")}
                        className="rounded-full"
                    />
                    <Button
                        variant="ink"
                        size="sm"
                        icon={Plus}
                        className="rounded-full px-4"
                        onClick={() => {
                            if (formOpen) closeForm();
                            else {
                                setEditingServer(null);
                                setForm(emptyForm);
                                setFormOpen(true);
                            }
                        }}
                    >
                        {t("workspace.pluginsPage.add")}
                    </Button>
                </div>
            </header>

            <div className="flex shrink-0 items-center justify-between pb-4">
                <SegmentedTabs
                    layoutId="workspace-plugins-tabs"
                    value={activeTab}
                    onChange={setActiveTab}
                    items={[
                        {
                            value: "all",
                            label: t("workspace.pluginsPage.all"),
                            count: allRows.length,
                        },
                        {
                            value: "skill",
                            label: t("workspace.pluginsPage.skill"),
                            count: skills.length,
                        },
                        {
                            value: "mcp",
                            label: t("workspace.pluginsPage.mcp"),
                            count: servers.length,
                        },
                    ]}
                />
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto pb-4">
                {error ? (
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-control border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-caption text-danger-fg">
                        <span>{error}</span>
                        {rows.length === 0 ? (
                            <Button
                                variant="dangerOutline"
                                size="xs"
                                icon={RefreshCw}
                                onClick={loadPlugins}
                            >
                                {t("blog.agentImages.retry", "重新加载")}
                            </Button>
                        ) : null}
                    </div>
                ) : null}

                <div>
                    {loading ? (
                        <div className="flex min-h-48 items-center justify-center text-ink-muted">
                            <Loader2 className="h-5 w-5 animate-spin" />
                        </div>
                    ) : rows.length ? (
                        <div className="grid grid-cols-1 gap-3.5 pt-4 xl:grid-cols-2">
                            {rows.map((plugin) => {
                                const Icon = plugin.icon;
                                const server =
                                    plugin.type === "mcp"
                                        ? servers.find(
                                              (item) =>
                                                  `mcp:${item.id ?? item.serverKey}` ===
                                                  plugin.id,
                                          )
                                        : null;
                                const status =
                                    server?.enabled === false
                                        ? "DISABLED"
                                        : server?.lastStatus;
                                const isTesting = server?.id === testingId;
                                const StatusIcon =
                                    status === "OK"
                                        ? CircleCheck
                                        : status === "FAILED"
                                          ? CircleX
                                          : Wifi;
                                const statusLabel =
                                    status === "OK"
                                        ? t(
                                              "workspace.pluginsPage.connected",
                                              "已连接",
                                          )
                                        : status === "FAILED"
                                          ? t(
                                                "workspace.pluginsPage.connectionFailed",
                                                "连接失败",
                                            )
                                          : status === "DISABLED"
                                            ? t(
                                                  "workspace.pluginsPage.disabled",
                                                  "已停用",
                                              )
                                            : t(
                                                  "workspace.pluginsPage.notTested",
                                                  "未测试",
                                              );
                                return (
                                    <div
                                        key={plugin.id}
                                        className="flex min-h-24 min-w-0 flex-wrap items-center gap-4 rounded-card border border-border bg-surface-elevated p-4 shadow-subtle transition-colors duration-150 hover:border-border-strong"
                                    >
                                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-control bg-surface-muted text-ink-secondary">
                                            <Icon
                                                className="h-5 w-5"
                                                aria-hidden="true"
                                            />
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <div className="flex min-w-0 flex-wrap items-center gap-2">
                                                <span className="min-w-0 truncate text-body font-semibold text-ink">
                                                    {plugin.name}
                                                </span>
                                                <span className="rounded-md bg-surface-muted px-1.5 py-0.5 text-micro uppercase text-ink-faint">
                                                    {plugin.type}
                                                </span>
                                                {plugin.type === "mcp" ? (
                                                    <span
                                                        className={`rounded-md px-1.5 py-0.5 text-micro font-medium ${server?.enabled === false ? "bg-surface-muted text-ink-faint" : "bg-success-soft text-success-fg"}`}
                                                    >
                                                        {server?.enabled ===
                                                        false
                                                            ? t(
                                                                  "workspace.pluginsPage.disabled",
                                                                  "已停用",
                                                              )
                                                            : t(
                                                                  "workspace.pluginsPage.enabledShort",
                                                                  "已启用",
                                                              )}
                                                    </span>
                                                ) : null}
                                            </div>
                                            <div
                                                className={`mt-1 truncate text-caption ${status === "FAILED" ? "text-danger-fg" : "text-ink-muted"}`}
                                                title={
                                                    plugin.description ||
                                                    plugin.key
                                                }
                                            >
                                                {plugin.description ||
                                                    plugin.key}
                                            </div>
                                            {plugin.type === "mcp" ? (
                                                <div
                                                    className={`mt-1 inline-flex items-center gap-1 text-micro font-medium ${status === "OK" ? "text-success-fg" : status === "FAILED" ? "text-danger-fg" : "text-ink-faint"}`}
                                                >
                                                    <StatusIcon
                                                        className="h-3.5 w-3.5"
                                                        aria-hidden="true"
                                                    />
                                                    {isTesting
                                                        ? t(
                                                              "workspace.pluginsPage.testing",
                                                              "测试中…",
                                                          )
                                                        : statusLabel}
                                                </div>
                                            ) : null}
                                        </div>
                                        {plugin.type === "mcp" ? (
                                            <div className="flex shrink-0 items-center gap-1">
                                                <Button
                                                    variant="outline"
                                                    size="xs"
                                                    icon={PlugZap}
                                                    loading={isTesting}
                                                    disabled={
                                                        Boolean(testingId) ||
                                                        server?.enabled ===
                                                            false
                                                    }
                                                    onClick={() =>
                                                        probeServer(server)
                                                    }
                                                    title={t(
                                                        "workspace.pluginsPage.testConnection",
                                                        "测试连接",
                                                    )}
                                                    aria-label={t(
                                                        "workspace.pluginsPage.testConnection",
                                                        "测试连接",
                                                    )}
                                                >
                                                    {t(
                                                        "workspace.pluginsPage.test",
                                                        "测试",
                                                    )}
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="xs"
                                                    icon={Pencil}
                                                    onClick={() =>
                                                        openEditForm(server)
                                                    }
                                                    title={t(
                                                        "workspace.pluginsPage.edit",
                                                        "编辑",
                                                    )}
                                                    aria-label={t(
                                                        "workspace.pluginsPage.edit",
                                                        "编辑",
                                                    )}
                                                />
                                                <Button
                                                    variant="ghost"
                                                    size="xs"
                                                    icon={Trash2}
                                                    className="text-ink-muted hover:bg-danger-soft hover:text-danger"
                                                    onClick={() =>
                                                        setPendingRemove(server)
                                                    }
                                                    title={t(
                                                        "workspace.pluginsPage.remove",
                                                    )}
                                                    aria-label={t(
                                                        "workspace.pluginsPage.remove",
                                                    )}
                                                />
                                            </div>
                                        ) : (
                                            <Check
                                                className="h-4 w-4 shrink-0 text-ink-faint"
                                                aria-hidden="true"
                                            />
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    ) : error ? null : (
                        <div className="flex min-h-48 flex-col items-center justify-center text-center">
                            <Blocks
                                className="h-8 w-8 text-ink-faint"
                                aria-hidden="true"
                            />
                            <div className="mt-3 text-body font-semibold text-ink">
                                {t("workspace.pluginsPage.empty")}
                            </div>
                            <div className="mt-1 max-w-sm text-caption text-ink-muted">
                                {t("workspace.pluginsPage.emptyHint")}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            <Drawer
                isOpen={formOpen}
                onClose={closeForm}
                title={
                    editingServer
                        ? t("workspace.pluginsPage.edit", "编辑 MCP 服务")
                        : t("workspace.pluginsPage.add", "添加 MCP 服务")
                }
                width="max-w-lg"
                footer={
                    <>
                        <Button
                            variant="ghost"
                            disabled={saving}
                            onClick={closeForm}
                        >
                            {t("common.cancel", "取消")}
                        </Button>
                        <Button
                            type="submit"
                            form="workspace-mcp-form"
                            variant="ink"
                            icon={Check}
                            loading={saving}
                        >
                            {t("common.save", "保存")}
                        </Button>
                    </>
                }
            >
                <form
                    id="workspace-mcp-form"
                    onSubmit={submitMcp}
                    className="space-y-4"
                >
                    <FormField
                        label={t("workspace.pluginsPage.serverKey")}
                        htmlFor="mcp-server-key"
                    >
                        <input
                            id="mcp-server-key"
                            required
                            pattern="^[a-z][a-z0-9-]{1,19}$"
                            disabled={Boolean(editingServer) || saving}
                            value={form.serverKey}
                            onChange={(event) =>
                                setForm({
                                    ...form,
                                    serverKey: event.target.value,
                                })
                            }
                            placeholder={t("workspace.pluginsPage.serverKey")}
                            className={formInputCls}
                        />
                    </FormField>

                    <FormField
                        label={t("workspace.pluginsPage.displayName")}
                        htmlFor="mcp-display-name"
                    >
                        <input
                            id="mcp-display-name"
                            required
                            disabled={saving}
                            value={form.displayName}
                            onChange={(event) =>
                                setForm({
                                    ...form,
                                    displayName: event.target.value,
                                })
                            }
                            placeholder={t("workspace.pluginsPage.displayName")}
                            className={formInputCls}
                        />
                    </FormField>

                    <FormField
                        label={t("workspace.pluginsPage.endpointUrl")}
                        htmlFor="mcp-endpoint-url"
                    >
                        <input
                            id="mcp-endpoint-url"
                            required
                            type="url"
                            disabled={saving}
                            value={form.endpointUrl}
                            onChange={(event) =>
                                setForm({
                                    ...form,
                                    endpointUrl: event.target.value,
                                })
                            }
                            placeholder={t("workspace.pluginsPage.endpointUrl")}
                            className={formInputCls}
                        />
                    </FormField>

                    <details className="rounded-card border border-border-subtle bg-surface p-3.5">
                        <summary className="cursor-pointer text-caption font-semibold text-ink-secondary">
                            {t(
                                "workspace.pluginsPage.advancedHeaders",
                                "高级兼容：手动请求头（仅用于静态 Token 服务）",
                            )}
                        </summary>
                        <div className="mt-3">
                            <textarea
                                value={form.headers}
                                disabled={saving}
                                onChange={(event) =>
                                    setForm({
                                        ...form,
                                        headers: event.target.value,
                                    })
                                }
                                rows={3}
                                spellCheck={false}
                                placeholder={'{"Authorization":"Bearer ..."}'}
                                className={`${formInputCls} resize-y font-mono text-caption`}
                            />
                            <span className="mt-1.5 block text-micro text-ink-muted">
                                {t(
                                    "workspace.pluginsPage.headersHint",
                                    editingServer
                                        ? "留空保留现有请求头；OAuth 服务不应在这里填写 Token。"
                                        : "OAuth 服务请使用授权流程；只有明确要求静态请求头的服务才使用此项。",
                                )}
                            </span>
                        </div>
                    </details>

                    <label className="flex cursor-pointer items-center gap-2 text-caption font-medium text-ink">
                        <input
                            type="checkbox"
                            checked={form.enabled}
                            disabled={saving}
                            onChange={(event) =>
                                setForm({
                                    ...form,
                                    enabled: event.target.checked,
                                })
                            }
                            className="h-4 w-4 rounded border-border accent-accent"
                        />
                        <span>
                            {t(
                                "workspace.pluginsPage.enabled",
                                "启用此 MCP 服务",
                            )}
                        </span>
                    </label>
                </form>
            </Drawer>

            <ConfirmModal
                isOpen={Boolean(pendingRemove)}
                onClose={() => !removing && setPendingRemove(null)}
                onConfirm={confirmRemoveServer}
                confirming={removing}
                title={t("workspace.pluginsPage.remove")}
                message={t(
                    "workspace.pluginsPage.removeConfirm",
                    "确定移除此 MCP 服务吗？",
                )}
                confirmText={t("common.delete")}
                cancelText={t("common.cancel")}
                danger
            />
        </div>
    );
};

export default WorkspacePluginsPage;
