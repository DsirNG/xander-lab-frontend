import { useMemo, useRef, useState, useEffect } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Button from "@shared/ui/primitives/Button";
import PageSkeleton from "@shared/ui/feedback/PageSkeleton";
import CustomSelect from "@shared/ui/forms/CustomSelect";
import FormField from "@shared/ui/forms/FormField";
import ConfirmModal from "@shared/ui/overlays/ConfirmModal";
import { formInputCls } from "@shared/ui/forms/formStyles";
import { adminService } from "../services/adminService";
import { useAdminResource } from "../hooks/useAdminResource";
import {
    OperationsHeader,
    Metric,
    MetricStrip,
    LoadError,
} from "../components/OperationsUI";
function AdminUserDetailPage() {
    const { id } = useParams();
    const [searchParams] = useSearchParams();
    const [direction, setDirection] = useState(searchParams.get("action") === "deduct" ? "deduct" : "grant");
    const actionKey = direction === "deduct" ? "deductPoints" : "grantPoints";
    const { t, i18n } = useTranslation();
    const params = useMemo(() => ({ id }), [id]);
    const { data, loading, error, reload } = useAdminResource(
        adminService.getUserOverview,
        params,
    );
    const [amount, setAmount] = useState(""),
        [reason, setReason] = useState(""),
        [confirm, setConfirm] = useState(false);
    const [pending, setPending] = useState(false),
        [notice, setNotice] = useState("");
    const requestKey = useRef(null),
        lock = useRef(false),
        lifetime = useRef(null);
    useEffect(() => {
        const controller = new AbortController();
        lifetime.current = controller;
        return () => controller.abort();
    }, []);
    const amountMilli = Math.round(Number(amount) * 1000);
    const valid =
        /^\d+(?:\.\d{1,3})?$/.test(amount) &&
        Number.isSafeInteger(amountMilli) &&
        amountMilli > 0 &&
        amountMilli <= 1000000000 &&
        reason.trim().length > 0 &&
        (direction !== "deduct" || amountMilli <= Number(data?.balanceMilli ?? 0));
    const grant = async () => {
        if (lock.current || !valid || !data) return;
        lock.current = true;
        setPending(true);
        setNotice("");
        // Retain the same request identity on an ambiguous timeout; edits create a new intent.
        requestKey.current ||= crypto.randomUUID();
        const signal = lifetime.current.signal;
        try {
            await (direction === "deduct" ? adminService.deductUserPoints : adminService.grantUserPoints)(
                id,
                {
                    amountMilli,
                    reason: reason.trim(),
                    requestId: requestKey.current,
                },
                { _silent: true, signal },
            );
            if (signal.aborted) return;
            requestKey.current = null;
            setAmount("");
            setReason("");
            setNotice(direction === "deduct" ? "deductSuccess" : "grantSuccess");
            setConfirm(false);
            reload();
        } catch {
            if (!signal.aborted) {
                setNotice("grantFailed");
                setConfirm(false);
            }
        } finally {
            lock.current = false;
            if (!signal.aborted) setPending(false);
        }
    };
    if (!data && loading) return <PageSkeleton variant="detail" />;
    return (
        <div className="flex h-full min-h-0 min-w-0 flex-col">
            <OperationsHeader
                title={data?.username || t("admin.ops.userDetail")}
                description={t("admin.ops.userDetailHint")}
                reload={reload}
                loading={loading}
            >
                <Link
                    to="/admin/users"
                    className="inline-flex h-9 items-center rounded-menu-item border border-border bg-surface-elevated px-3 text-caption font-medium text-ink-secondary shadow-subtle transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-ink"
                >
                    {t("admin.ops.backUsers")}
                </Link>
            </OperationsHeader>
            <div className="min-h-0 flex-1 overflow-y-auto">
                {error && (
                    <div className="border-b border-border-subtle p-4 sm:px-6">
                        <LoadError reload={reload} />
                    </div>
                )}
                {data && (
                    <>
                        <MetricStrip flush cols="sm:grid-cols-3">
                            <Metric
                                borderless
                                label={t("admin.ops.balance")}
                                value={data.balanceMilli}
                                format="points"
                            />
                            <Metric
                                borderless
                                label={t("admin.ops.subscriptionPoints")}
                                value={data.subscriptionMilli}
                                format="points"
                            />
                            <Metric
                                borderless
                                label={t("admin.ops.permanentPoints")}
                                value={data.permanentMilli}
                                format="points"
                            />
                        </MetricStrip>
                        <div className="grid divide-y divide-border-subtle xl:grid-cols-12 xl:divide-x xl:divide-y-0">
                            <section className="p-4 sm:p-6 xl:col-span-6">
                                <div className="text-title text-ink">
                                    {t("admin.ops.userDetail")}
                                </div>
                                <dl className="mt-4 divide-y divide-border-subtle">
                                    {[
                                        ["user", `#${data.id}`],
                                        ["email", data.email],
                                        ["tier", data.tier],
                                        [
                                            "tierExpiresAt",
                                            data.tierExpiresAt
                                                ? new Date(
                                                      data.tierExpiresAt,
                                                  ).toLocaleString(
                                                      i18n.language,
                                                  )
                                                : null,
                                        ],
                                        [
                                            "lastBilledAt",
                                            data.lastBilledAt
                                                ? new Date(
                                                      data.lastBilledAt,
                                                  ).toLocaleString(
                                                      i18n.language,
                                                  )
                                                : null,
                                        ],
                                    ].map(([key, value]) => (
                                        <div
                                            key={key}
                                            className="flex flex-wrap justify-between gap-3 py-3 text-caption first:pt-0 last:pb-0"
                                        >
                                            <dt className="text-ink-muted">
                                                {t(`admin.ops.${key}`)}
                                            </dt>
                                            <dd className="break-all font-medium tabular-nums text-ink">
                                                {value ||
                                                    t("admin.ops.notRecorded")}
                                            </dd>
                                        </div>
                                    ))}
                                </dl>
                                <div className="mt-5 flex flex-wrap gap-2 border-t border-border-subtle pt-4 text-caption">
                                    <Link
                                        to={`/admin/usage?userId=${id}`}
                                        className="rounded-menu-item border border-border-subtle bg-surface px-3 py-1.5 font-medium text-ink-secondary transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-ink"
                                    >
                                        {t("admin.ops.usage")}
                                    </Link>
                                    <Link
                                        to={`/admin/orders?userId=${id}`}
                                        className="rounded-menu-item border border-border-subtle bg-surface px-3 py-1.5 font-medium text-ink-secondary transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-ink"
                                    >
                                        {t("admin.ops.orders")}
                                    </Link>
                                    <Link
                                        to={`/admin/tasks?userId=${id}`}
                                        className="rounded-menu-item border border-border-subtle bg-surface px-3 py-1.5 font-medium text-ink-secondary transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-ink"
                                    >
                                        {t("admin.ops.tasks")}
                                    </Link>
                                </div>
                            </section>
                            <form
                                className="space-y-4 p-4 sm:p-6 xl:col-span-6"
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    if (valid && !pending) setConfirm(true);
                                }}
                            >
                                <div className="text-title text-ink">
                                    {t("admin.ops.grantPoints")}
                                </div>
                                <div className="text-caption text-ink-muted">
                                    {t("admin.ops.grantHint")}
                                </div>
                                <FormField
                                    htmlFor="points-direction"
                                    label={t("admin.ops.adjustmentType")}
                                >
                                    <CustomSelect
                                        id="points-direction"
                                        value={direction}
                                        disabled={pending}
                                        placeholder={t(
                                            "admin.ops.adjustmentType",
                                        )}
                                        options={[
                                            {
                                                value: "grant",
                                                label: t(
                                                    "admin.ops.grantPoints",
                                                ),
                                            },
                                            {
                                                value: "deduct",
                                                label: t(
                                                    "admin.ops.deductPoints",
                                                ),
                                            },
                                        ]}
                                        onChange={(nextValue) => {
                                            setDirection(nextValue);
                                            requestKey.current = null;
                                            setNotice("");
                                        }}
                                    />
                                </FormField>
                                <FormField
                                    htmlFor="grant-amount"
                                    label={t("admin.ops.grantAmount")}
                                >
                                    <input
                                        id="grant-amount"
                                        type="number"
                                        min="0.001"
                                        max="1000000"
                                        step="0.001"
                                        required
                                        value={amount}
                                        disabled={pending}
                                        className={formInputCls}
                                        onChange={(event) => {
                                            setAmount(event.target.value);
                                            requestKey.current = null;
                                            setNotice("");
                                        }}
                                    />
                                </FormField>
                                <FormField
                                    htmlFor="grant-reason"
                                    label={t("admin.ops.reason")}
                                >
                                    <input
                                        id="grant-reason"
                                        required
                                        maxLength={200}
                                        value={reason}
                                        disabled={pending}
                                        className={formInputCls}
                                        onChange={(event) => {
                                            setReason(event.target.value);
                                            requestKey.current = null;
                                            setNotice("");
                                        }}
                                    />
                                </FormField>
                                <Button
                                    type="submit"
                                    disabled={!valid || pending}
                                    loading={pending}
                                >
                                    {t(`admin.ops.${actionKey}`)}
                                </Button>
                                {notice && (
                                    <div
                                        role="status"
                                        className={`text-caption ${notice === "grantSuccess" ? "text-success-fg" : "text-danger-fg"}`}
                                    >
                                        {t(`admin.ops.${notice}`)}
                                    </div>
                                )}
                            </form>
                        </div>
                    </>
                )}
            </div>
            <ConfirmModal
                isOpen={confirm}
                onClose={() => {
                    if (!pending) setConfirm(false);
                }}
                onConfirm={grant}
                confirming={pending}
                title={t(`admin.ops.${actionKey}`)}
                danger={direction === "deduct"}
                message={t(direction === "deduct" ? "admin.ops.deductConfirm" : "admin.ops.grantConfirm", {
                    amount,
                    user: data?.username,
                })}
                confirmText={t(`admin.ops.${actionKey}`)}
            />
        </div>
    );
}

export default function AdminUserDetailRoute() {
    const { id } = useParams();
    return <AdminUserDetailPage key={id} />;
}
