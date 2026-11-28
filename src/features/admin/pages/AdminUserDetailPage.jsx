import { useMemo, useRef, useState, useEffect } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Button from "@shared/ui/primitives/Button";
import LoadingSpinner from "@shared/ui/feedback/LoadingSpinner";
import FormField from "@shared/ui/forms/FormField";
import ConfirmModal from "@shared/ui/overlays/ConfirmModal";
import { formInputCls } from "@shared/ui/forms/formStyles";
import { adminService } from "../services/adminService";
import { useAdminResource } from "../hooks/useAdminResource";
import {
    OperationsHeader,
    Metric,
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
    if (!data && loading) return <LoadingSpinner fullScreen />;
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
                    className="text-caption text-ink underline"
                >
                    {t("admin.ops.backUsers")}
                </Link>
            </OperationsHeader>
            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-4 sm:p-6">
                {error && <LoadError reload={reload} />}
                {data && (
                    <>
                        <div className="grid gap-3 sm:grid-cols-3">
                            <Metric
                                label={t("admin.ops.balance")}
                                value={data.balanceMilli}
                                format="points"
                            />
                            <Metric
                                label={t("admin.ops.subscriptionPoints")}
                                value={data.subscriptionMilli}
                                format="points"
                            />
                            <Metric
                                label={t("admin.ops.permanentPoints")}
                                value={data.permanentMilli}
                                format="points"
                            />
                        </div>
                        <div className="grid items-start gap-6 xl:grid-cols-2">
                            <section className="rounded-card border border-border p-5">
                                <div className="text-title text-ink">
                                    {t("admin.ops.userDetail")}
                                </div>
                                <dl className="mt-4 space-y-3">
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
                                            className="flex flex-wrap justify-between gap-3 text-caption"
                                        >
                                            <dt className="text-ink-muted">
                                                {t(`admin.ops.${key}`)}
                                            </dt>
                                            <dd className="break-all text-ink">
                                                {value ||
                                                    t("admin.ops.notRecorded")}
                                            </dd>
                                        </div>
                                    ))}
                                </dl>
                                <div className="mt-5 flex flex-wrap gap-4 text-caption text-ink underline">
                                    <Link to={`/admin/usage?userId=${id}`}>
                                        {t("admin.ops.usage")}
                                    </Link>
                                    <Link to={`/admin/orders?userId=${id}`}>
                                        {t("admin.ops.orders")}
                                    </Link>
                                    <Link to={`/admin/tasks?userId=${id}`}>
                                        {t("admin.ops.tasks")}
                                    </Link>
                                </div>
                            </section>
                            <form
                                className="space-y-4 rounded-card border border-border p-5"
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
                                    <select id="points-direction" className={formInputCls} value={direction} disabled={pending}
                                        onChange={(event) => { setDirection(event.target.value); requestKey.current = null; setNotice(""); }}>
                                        <option value="grant">{t("admin.ops.grantPoints")}</option>
                                        <option value="deduct">{t("admin.ops.deductPoints")}</option>
                                    </select>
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
