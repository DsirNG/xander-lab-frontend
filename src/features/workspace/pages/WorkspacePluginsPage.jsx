import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    Blocks,
    Brain,
    Check,
    CircleCheck,
    CircleX,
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
import PageSkeleton from "@shared/ui/feedback/PageSkeleton";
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

const emptyMemoryForm = {
    memoryKey: "",
    kind: "PREFERENCE",
    content: "",
    tags: "",
};

const MEMORY_KIND_I18N = {
    PROFILE: "workspace.pluginsPage.kindProfile",
    PREFERENCE: "workspace.pluginsPage.kindPreference",
    LESSON: "workspace.pluginsPage.kindLesson",
    FACT: "workspace.pluginsPage.kindFact",
    PROJECT: "workspace.pluginsPage.kindProject",
};

const getPluginRows = (skills, servers, memories) => [
    ...skills.map((skill) => ({
        id: `skill:${skill.id ?? skill.skillKey}`,
        rawId: skill.id,
        name: skill.name || skill.skillKey,
        key: skill.skillKey,
        description: skill.description || "",
        type: "skill",
        icon: Blocks,
    })),
    ...servers.map((server) => ({
        id: `mcp:${server.id ?? server.serverKey}`,
        rawId: server.id,
        name: server.displayName || server.serverKey,
        key: server.serverKey,
        description: server.lastError || `${server.tools?.length || 0} tools`,
        type: "mcp",
        status: server.lastStatus,
        icon: Server,
    })),
    ...memories.map((memory) => ({
        id: `memory:${memory.memoryKey}`,
        rawId: memory.id,
        name: memory.memoryKey,
        key: memory.memoryKey,
        kind: memory.kind || "FACT",
        tags: memory.tags || "",
        description: memory.content || "",
        type: "memory",
        icon: Brain,
    })),
];

const WorkspacePluginsPage = () => {
    const { t } = useTranslation();
    const [searchParams, setSearchParams] = useSearchParams();
    const [skills, setSkills] = useState([]);
    const [servers, setServers] = useState([]);
    const [memories, setMemories] = useState([]);
    const [query, setQuery] = useState("");
    const [activeTab, setActiveTab] = useState("all");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [formOpen, setFormOpen] = useState(false);
    const [form, setForm] = useState(emptyForm);
    const [editingServer, setEditingServer] = useState(null);
    const [memoryFormOpen, setMemoryFormOpen] = useState(false);
    const [memoryForm, setMemoryForm] = useState(emptyMemoryForm);
    const [editingMemory, setEditingMemory] = useState(null);
    const [pendingRemove, setPendingRemove] = useState(null);
    const [removing, setRemoving] = useState(false);
    const [error, setError] = useState("");
    const [testingId, setTestingId] = useState(null);
    const loadRequestRef = useRef(0);

    const loadPlugins = useCallback(async () => {
        const requestId = ++loadRequestRef.current;
        setLoading(true);
        setError("");
        const [skillsResult, serversResult, memoriesResult] =
            await Promise.allSettled([
                agentPluginService.listSkills(),
                agentPluginService.listMcpServers(),
                agentPluginService.listMemories(),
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
        if (memoriesResult.status === "fulfilled") {
            setMemories(
                Array.isArray(memoriesResult.value) ? memoriesResult.value : [],
            );
        }
        const failures = [
            skillsResult.status === "rejected"
                ? skillsResult.reason?.message ||
                  t("workspace.pluginsPage.skillsLoadFailed")
                : null,
            serversResult.status === "rejected"
                ? serversResult.reason?.message ||
                  t("workspace.pluginsPage.serversLoadFailed")
                : null,
            memoriesResult.status === "rejected"
                ? memoriesResult.reason?.message ||
                  t("workspace.pluginsPage.memoriesLoadFailed")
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
                                t("workspace.pluginsPage.oauthUnavailable"),
                            );
                        }
                    } catch (oauthStartError) {
                        setError(
                            oauthStartError.status === 404
                                ? t("workspace.pluginsPage.oauthUnavailable")
                                : oauthStartError.message ||
                                      t("workspace.pluginsPage.oauthFailed"),
                        );
                    }
                }
            } catch (probeError) {
                setError(
                    probeError.message || t("workspace.pluginsPage.testFailed"),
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
                        ? t("workspace.pluginsPage.oauthUnavailable")
                        : oauthError.message ||
                              t("workspace.pluginsPage.oauthFailed"),
                );
            });
        return () => {
            active = false;
        };
    }, [probeServer, searchParams, setSearchParams, t]);

    const allRows = useMemo(
        () => getPluginRows(skills, servers, memories),
        [memories, servers, skills],
    );

    const rows = useMemo(
        () =>
            allRows.filter((plugin) => {
                const matchesTab =
                    activeTab === "all" || plugin.type === activeTab;
                const text =
                    `${plugin.name} ${plugin.key} ${plugin.description} ${plugin.tags || ""}`.toLowerCase();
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
                    throw new Error(t("workspace.pluginsPage.headersInvalid"));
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

    const submitMemory = async (event) => {
        event.preventDefault();
        setSaving(true);
        setError("");
        try {
            const payload = {
                memoryKey: memoryForm.memoryKey.trim(),
                kind: memoryForm.kind,
                content: memoryForm.content.trim(),
                tags: memoryForm.tags.trim(),
            };
            if (editingMemory) {
                await agentPluginService.updateMemory(
                    editingMemory.memoryKey,
                    payload,
                );
            } else {
                await agentPluginService.createMemory(payload);
            }
            setMemoryForm(emptyMemoryForm);
            setMemoryFormOpen(false);
            setEditingMemory(null);
            await loadPlugins();
        } catch (submitError) {
            setError(
                submitError.message ||
                    t("workspace.pluginsPage.memorySaveFailed"),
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

    const openEditMemory = (memory) => {
        setEditingMemory(memory);
        setMemoryForm({
            memoryKey: memory.memoryKey || "",
            kind: memory.kind || "FACT",
            content: memory.content || "",
            tags: memory.tags || "",
        });
        setMemoryFormOpen(true);
        setError("");
    };

    const closeForm = () => {
        if (saving) return;
        setFormOpen(false);
        setEditingServer(null);
        setForm(emptyForm);
    };

    const closeMemoryForm = () => {
        if (saving) return;
        setMemoryFormOpen(false);
        setEditingMemory(null);
        setMemoryForm(emptyMemoryForm);
    };

    const confirmRemoveItem = async () => {
        if (!pendingRemove || removing) return;
        setRemoving(true);
        try {
            if (pendingRemove.removeType === "memory") {
                await agentPluginService.deleteMemory(pendingRemove.memoryKey);
            } else if (pendingRemove.removeType === "skill") {
                await agentPluginService.archiveSkill(pendingRemove.id);
            } else {
                await agentPluginService.deleteMcpServer(pendingRemove.id);
            }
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

    const removeConfirmMessage =
        pendingRemove?.removeType === "memory"
            ? t("workspace.pluginsPage.removeMemoryConfirm")
            : pendingRemove?.removeType === "skill"
              ? t("workspace.pluginsPage.removeSkillConfirm")
              : t("workspace.pluginsPage.removeConfirm");

    return (
        <div className="mx-auto flex h-full min-h-0 w-full max-w-7xl flex-col overflow-hidden bg-canvas px-4 pb-5 pt-2 sm:px-8 2xl:max-w-[1440px] 2xl:px-10 3xl:max-w-[1800px] 3xl:px-12">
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
                        title={t("common.refresh")}
                        aria-label={t("common.refresh")}
                        className="rounded-full"
                    />
                    <Button
                        variant="ink"
                        size="sm"
                        icon={Plus}
                        className="rounded-full px-4"
                        onClick={() => {
                            if (activeTab === "memory") {
                                if (memoryFormOpen) closeMemoryForm();
                                else {
                                    setEditingMemory(null);
                                    setMemoryForm(emptyMemoryForm);
                                    setMemoryFormOpen(true);
                                }
                            } else if (formOpen) {
                                closeForm();
                            } else {
                                setEditingServer(null);
                                setForm(emptyForm);
                                setFormOpen(true);
                            }
                        }}
                    >
                        {activeTab === "memory"
                            ? t("workspace.pluginsPage.addMemory")
                            : t("workspace.pluginsPage.add")}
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
                        {
                            value: "memory",
                            label: t("workspace.pluginsPage.memory"),
                            count: memories.length,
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
                                {t("blog.agentImages.retry")}
                            </Button>
                        ) : null}
                    </div>
                ) : null}

                <div>
                    {loading ? (
                        <PageSkeleton variant="cards" compact className="pt-4" />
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
                                const memory =
                                    plugin.type === "memory"
                                        ? memories.find(
                                              (item) =>
                                                  `memory:${item.memoryKey}` ===
                                                  plugin.id,
                                          )
                                        : null;
                                const skill =
                                    plugin.type === "skill"
                                        ? skills.find(
                                              (item) =>
                                                  `skill:${item.id ?? item.skillKey}` ===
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
                                        ? t("workspace.pluginsPage.connected")
                                        : status === "FAILED"
                                          ? t(
                                                "workspace.pluginsPage.connectionFailed",
                                            )
                                          : status === "DISABLED"
                                            ? t(
                                                  "workspace.pluginsPage.disabled",
                                              )
                                            : t(
                                                  "workspace.pluginsPage.notTested",
                                              );
                                const memoryKindKey =
                                    MEMORY_KIND_I18N[plugin.kind] ||
                                    "workspace.pluginsPage.kindFact";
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
                                                    {plugin.type === "memory"
                                                        ? t(memoryKindKey)
                                                        : plugin.type}
                                                </span>
                                                {plugin.type === "mcp" ? (
                                                    <span
                                                        className={`rounded-md px-1.5 py-0.5 text-micro font-medium ${server?.enabled === false ? "bg-surface-muted text-ink-faint" : "bg-success-soft text-success-fg"}`}
                                                    >
                                                        {server?.enabled ===
                                                        false
                                                            ? t(
                                                                  "workspace.pluginsPage.disabled",
                                                              )
                                                            : t(
                                                                  "workspace.pluginsPage.enabledShort",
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
                                                    )}
                                                    aria-label={t(
                                                        "workspace.pluginsPage.testConnection",
                                                    )}
                                                >
                                                    {t(
                                                        "workspace.pluginsPage.test",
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
                                                    )}
                                                    aria-label={t(
                                                        "workspace.pluginsPage.edit",
                                                    )}
                                                />
                                                <Button
                                                    variant="ghost"
                                                    size="xs"
                                                    icon={Trash2}
                                                    className="text-ink-muted hover:bg-danger-soft hover:text-danger"
                                                    onClick={() =>
                                                        setPendingRemove({
                                                            ...server,
                                                            removeType: "mcp",
                                                        })
                                                    }
                                                    title={t(
                                                        "workspace.pluginsPage.remove",
                                                    )}
                                                    aria-label={t(
                                                        "workspace.pluginsPage.remove",
                                                    )}
                                                />
                                            </div>
                                        ) : plugin.type === "memory" && memory ? (
                                            <div className="flex shrink-0 items-center gap-1">
                                                <Button
                                                    variant="ghost"
                                                    size="xs"
                                                    icon={Pencil}
                                                    onClick={() =>
                                                        openEditMemory(memory)
                                                    }
                                                    title={t(
                                                        "workspace.pluginsPage.editMemory",
                                                    )}
                                                    aria-label={t(
                                                        "workspace.pluginsPage.editMemory",
                                                    )}
                                                />
                                                <Button
                                                    variant="ghost"
                                                    size="xs"
                                                    icon={Trash2}
                                                    className="text-ink-muted hover:bg-danger-soft hover:text-danger"
                                                    onClick={() =>
                                                        setPendingRemove({
                                                            ...memory,
                                                            removeType:
                                                                "memory",
                                                        })
                                                    }
                                                    title={t(
                                                        "workspace.pluginsPage.remove",
                                                    )}
                                                    aria-label={t(
                                                        "workspace.pluginsPage.remove",
                                                    )}
                                                />
                                            </div>
                                        ) : skill?.id ? (
                                            <div className="flex shrink-0 items-center gap-1">
                                                <Check
                                                    className="h-4 w-4 shrink-0 text-ink-faint"
                                                    aria-hidden="true"
                                                />
                                                <Button
                                                    variant="ghost"
                                                    size="xs"
                                                    icon={Trash2}
                                                    className="text-ink-muted hover:bg-danger-soft hover:text-danger"
                                                    onClick={() =>
                                                        setPendingRemove({
                                                            ...skill,
                                                            removeType: "skill",
                                                        })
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
                        ? t("workspace.pluginsPage.edit")
                        : t("workspace.pluginsPage.add")
                }
                width="max-w-lg"
                footer={
                    <>
                        <Button
                            variant="ghost"
                            disabled={saving}
                            onClick={closeForm}
                        >
                            {t("common.cancel")}
                        </Button>
                        <Button
                            type="submit"
                            form="workspace-mcp-form"
                            variant="ink"
                            icon={Check}
                            loading={saving}
                        >
                            {t("common.save")}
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
                            {t("workspace.pluginsPage.advancedHeaders")}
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
                                {t("workspace.pluginsPage.headersHint")}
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
                        <span>{t("workspace.pluginsPage.enabled")}</span>
                    </label>
                </form>
            </Drawer>

            <Drawer
                isOpen={memoryFormOpen}
                onClose={closeMemoryForm}
                title={
                    editingMemory
                        ? t("workspace.pluginsPage.editMemory")
                        : t("workspace.pluginsPage.addMemory")
                }
                width="max-w-lg"
                footer={
                    <>
                        <Button
                            variant="ghost"
                            disabled={saving}
                            onClick={closeMemoryForm}
                        >
                            {t("common.cancel")}
                        </Button>
                        <Button
                            type="submit"
                            form="workspace-memory-form"
                            variant="ink"
                            icon={Check}
                            loading={saving}
                        >
                            {t("common.save")}
                        </Button>
                    </>
                }
            >
                <form
                    id="workspace-memory-form"
                    onSubmit={submitMemory}
                    className="space-y-4"
                >
                    <FormField
                        label={t("workspace.pluginsPage.memoryKey")}
                        htmlFor="agent-memory-key"
                    >
                        <input
                            id="agent-memory-key"
                            required
                            maxLength={120}
                            disabled={Boolean(editingMemory) || saving}
                            value={memoryForm.memoryKey}
                            onChange={(event) =>
                                setMemoryForm({
                                    ...memoryForm,
                                    memoryKey: event.target.value,
                                })
                            }
                            placeholder="writing-style"
                            className={formInputCls}
                        />
                    </FormField>

                    <FormField
                        label={t("workspace.pluginsPage.memoryKind")}
                        htmlFor="agent-memory-kind"
                    >
                        <select
                            id="agent-memory-kind"
                            disabled={saving}
                            value={memoryForm.kind}
                            onChange={(event) =>
                                setMemoryForm({
                                    ...memoryForm,
                                    kind: event.target.value,
                                })
                            }
                            className={formInputCls}
                        >
                            <option value="PREFERENCE">
                                {t("workspace.pluginsPage.kindPreference")}
                            </option>
                            <option value="LESSON">
                                {t("workspace.pluginsPage.kindLesson")}
                            </option>
                            <option value="PROFILE">
                                {t("workspace.pluginsPage.kindProfile")}
                            </option>
                            <option value="PROJECT">
                                {t("workspace.pluginsPage.kindProject")}
                            </option>
                            <option value="FACT">
                                {t("workspace.pluginsPage.kindFact")}
                            </option>
                        </select>
                    </FormField>

                    <FormField
                        label={t("workspace.pluginsPage.memoryContent")}
                        htmlFor="agent-memory-content"
                    >
                        <textarea
                            id="agent-memory-content"
                            required
                            rows={4}
                            maxLength={2000}
                            disabled={saving}
                            value={memoryForm.content}
                            onChange={(event) =>
                                setMemoryForm({
                                    ...memoryForm,
                                    content: event.target.value,
                                })
                            }
                            placeholder={t(
                                "workspace.pluginsPage.memoryContent",
                            )}
                            className={`${formInputCls} resize-y`}
                        />
                    </FormField>

                    <FormField
                        label={t("workspace.pluginsPage.memoryTags")}
                        htmlFor="agent-memory-tags"
                    >
                        <input
                            id="agent-memory-tags"
                            maxLength={300}
                            disabled={saving}
                            value={memoryForm.tags}
                            onChange={(event) =>
                                setMemoryForm({
                                    ...memoryForm,
                                    tags: event.target.value,
                                })
                            }
                            placeholder={t(
                                "workspace.pluginsPage.memoryTagsHint",
                            )}
                            className={formInputCls}
                        />
                    </FormField>
                </form>
            </Drawer>

            <ConfirmModal
                isOpen={Boolean(pendingRemove)}
                onClose={() => !removing && setPendingRemove(null)}
                onConfirm={confirmRemoveItem}
                confirming={removing}
                title={t("workspace.pluginsPage.remove")}
                message={removeConfirmMessage}
                confirmText={t("common.delete")}
                cancelText={t("common.cancel")}
                danger
            />
        </div>
    );
};

export default WorkspacePluginsPage;
