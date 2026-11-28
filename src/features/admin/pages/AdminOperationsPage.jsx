import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import LoadingSpinner from "@shared/ui/feedback/LoadingSpinner";
import DataTable from "@shared/ui/data-display/DataTable";
import CustomSelect from "@shared/ui/forms/CustomSelect";
import { formInputSmCls } from "@shared/ui/forms/formStyles";
import { adminService } from "../services/adminService";
import { useAdminResource } from "../hooks/useAdminResource";
import {
    Metric,
    OperationsHeader,
    PeriodSelect,
    LoadError,
    StatusLabel,
} from "../components/OperationsUI";
const empty = {};
const billingLoader = (params, config) =>
    params.enabled
        ? adminService.getBillingSettings(params, config)
        : Promise.resolve(null);
const loader = ({ owner, ...params }, config) =>
    adminService.operations(owner, params, config);
export default function AdminOperationsPage({ kind }) {
    const { t, i18n } = useTranslation();
    const [search, setSearch] = useSearchParams();
    const [days, setDays] = useState(30),
        [page, setPage] = useState(1),
        [size, setSize] = useState(20);
    const userId = search.get("userId") || "";
    const owner =
        kind === "usage"
            ? "ledger"
            : kind === "orders"
              ? "payment"
              : search.get("owner") === "agent"
                ? "agent"
                : "content";
    const scope =
        owner === "agent" && search.get("scope") === "search"
            ? "search"
            : "all";
    const params = useMemo(
        () => ({
            owner,
            scope,
            days,
            page,
            size,
            ...(userId ? { userId } : {}),
        }),
        [owner, scope, days, page, size, userId],
    );
    const { data, loading, error, reload } = useAdminResource(loader, params);
    const billingParams = useMemo(
        () => (kind === "usage" ? { enabled: true } : empty),
        [kind],
    );
    const billing = useAdminResource(billingLoader, billingParams);
    const number = (value) =>
        value === null || value === undefined
            ? "—"
            : new Intl.NumberFormat(i18n.language, {
                  maximumFractionDigits: 3,
              }).format(value);
    const when = (value) =>
        value ? new Date(value).toLocaleString(i18n.language) : "—";
    const columns = [
        {
            key: "id",
            title: t("admin.ops.recordId"),
            render: (row) => (
                <span
                    className="block max-w-64 truncate"
                    title={String(row.id)}
                >
                    {row.id}
                </span>
            ),
        },
        {
            key: "userId",
            title: t("admin.ops.user"),
            render: (row) =>
                row.userId ? (
                    <Link
                        className="underline"
                        to={`/admin/users/${row.userId}`}
                    >
                        {row.username || `#${row.userId}`}
                    </Link>
                ) : (
                    "—"
                ),
        },
        {
            key: "kind",
            title: t("admin.ops.kind"),
            render: (row) => row.bizType || row.kind,
        },
        ...(kind === "usage"
            ? [
                  {
                      key: "amount",
                      title: t("admin.ops.points"),
                      render: (row) => number(row.amount / 1000),
                  },
                  {
                      key: "balanceAfter",
                      title: t("admin.ops.balance"),
                      render: (row) => number(row.balanceAfter / 1000),
                  },
                  {
                      key: "model",
                      title: t("admin.ops.model"),
                      render: (row) => row.model || "—",
                  },
                  {
                      key: "tokens",
                      title: t("admin.ops.tokens"),
                      render: (row) =>
                          `${number(row.inputTokens)} / ${number(row.outputTokens)}`,
                  },
                  {
                      key: "remark",
                      title: t("admin.ops.reason"),
                      render: (row) => (
                          <span
                              className="block max-w-56 truncate"
                              title={row.remark || ""}
                          >
                              {row.remark || "—"}
                          </span>
                      ),
                  },
              ]
            : [
                  ...(kind === "orders"
                      ? [
                            {
                                key: "amountCents",
                                title: t("admin.ops.amountCents"),
                                render: (row) => number(row.amountCents),
                            },
                        ]
                      : []),
                  {
                      key: "status",
                      title: t("admin.ops.state"),
                      render: (row) => <StatusLabel value={row.status} />,
                  },
              ]),
        {
            key: "createdAt",
            title: t("admin.ops.createdAt"),
            render: (row) => when(row.createdAt),
        },
    ];
    if (!data && loading) return <LoadingSpinner fullScreen />;
    return (
        <div className="flex h-full min-h-0 min-w-0 flex-col">
            <OperationsHeader
                title={t(`admin.ops.${kind}`)}
                description={t(`admin.ops.${kind}Hint`)}
                reload={reload}
                loading={loading}
            >
                <label className="text-caption text-ink-muted">
                    <span className="sr-only">{t("admin.ops.userFilter")}</span>
                    <input
                        aria-label={t("admin.ops.userFilter")}
                        type="number"
                        min="1"
                        placeholder={t("admin.ops.userFilter")}
                        className={`${formInputSmCls} w-36`}
                        value={userId}
                        onChange={(event) => {
                            const next = new URLSearchParams(search);
                            if (event.target.value)
                                next.set("userId", event.target.value);
                            else next.delete("userId");
                            setSearch(next, { replace: true });
                            setPage(1);
                        }}
                    />
                </label>
                {kind === "tasks" && (
                    <div className="w-36">
                        <CustomSelect
                            value={owner}
                            onChange={(value) => {
                                const next = new URLSearchParams(search);
                                next.set("owner", value);
                                setSearch(next);
                                setPage(1);
                            }}
                            options={["content", "agent"].map((value) => ({
                                value,
                                label: t(`admin.ops.owner.${value}`),
                            }))}
                        />
                    </div>
                )}
                <PeriodSelect
                    days={days}
                    onChange={(value) => {
                        setDays(value);
                        setPage(1);
                    }}
                />
            </OperationsHeader>
            <div className="flex min-h-0 flex-1 flex-col gap-4 p-4 sm:p-6">
                {error ? <LoadError reload={reload} /> : null}
                {kind === "usage" && (
                    <div className="shrink-0 space-y-3">
                        {billing.error && <LoadError reload={billing.reload} />}
                        <div className="grid gap-3 sm:grid-cols-3">
                            <Metric
                                label={t("admin.ops.registerGrant")}
                                value={billing.data?.grantRegister}
                                format="points"
                            />
                            <Metric
                                label={t("admin.ops.minimumBalance")}
                                value={billing.data?.preCheckMinBalance}
                                format="points"
                            />
                            <Metric
                                label={t("admin.ops.reminderCost")}
                                value={billing.data?.flat?.["email-reminder"]}
                                format="points"
                            />
                        </div>
                        <div className="text-micro text-ink-muted">
                            {t("admin.ops.billingConfigHint")}{" "}
                            {billing.data &&
                                t(
                                    billing.data.enabled
                                        ? "admin.ops.billingEnabled"
                                        : "admin.ops.billingDisabled",
                                )}
                        </div>
                    </div>
                )}
                {data?.summary && (
                    <div className="flex shrink-0 flex-wrap gap-x-6 gap-y-2 text-caption text-ink-secondary">
                        {Object.entries(data.summary).map(([key, value]) => (
                            <span key={key}>
                                {t(`admin.ops.summary.${key}`)}:{" "}
                                <strong>{number(value)}</strong>
                            </span>
                        ))}
                    </div>
                )}
                <div className="min-h-0 flex-1">
                    <DataTable
                        rowKey={(row) => `${row.kind || row.bizType}:${row.id}`}
                        columns={columns}
                        rows={data?.records || []}
                        loading={loading}
                        emptyTitle={t("admin.ops.empty")}
                        emptyHint={t("admin.ops.emptyHint")}
                        minWidth="1000px"
                        page={page}
                        pageSize={size}
                        total={data?.total || 0}
                        onPageChange={setPage}
                        onPageSizeChange={(value) => {
                            setSize(value);
                            setPage(1);
                        }}
                        paginationDisabled={loading}
                    />
                </div>
                <div className="shrink-0 text-micro text-ink-faint">
                    {t("admin.ops.utcHint")}
                </div>
            </div>
        </div>
    );
}
