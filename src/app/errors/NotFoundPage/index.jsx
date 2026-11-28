import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Home } from "lucide-react";
import useBack from "@shared/hooks/useBack";
import Button from "@shared/ui/primitives/Button";
import NotFoundCanvas from "./NotFoundCanvas";
import styles from "./NotFoundPage.module.css";

const padCoord = (value) => String(Math.max(0, value || 0)).padStart(4, "0");

/**
 * 404 页面
 * 纯单色物理粒子场交互 + 极简精密信息浮层
 */
const NotFoundPage = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const handleGoBack = useBack("/app");
    const showMissingPath = pathname && pathname !== "/404";
    const [telemetry, setTelemetry] = useState({
        nodes: 0,
        x: 0,
        y: 0,
        active: false,
    });

    const handlePanelPointerMove = (event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        event.currentTarget.style.setProperty(
            "--mx",
            `${event.clientX - rect.left}px`,
        );
        event.currentTarget.style.setProperty(
            "--my",
            `${event.clientY - rect.top}px`,
        );
    };

    return (
        <main className={styles.page}>
            <NotFoundCanvas onTelemetry={setTelemetry} />
            <div className={styles.vignette} aria-hidden="true" />

            {/* Corner precision engineering readouts (monochrome symbols/numbers only) */}
            <div
                aria-hidden="true"
                className={`${styles.hudCorner} left-5 top-5 hidden sm:flex sm:items-center sm:gap-2`}
            >
                <span className="h-1.5 w-1.5 rounded-full bg-ink-muted" />
                <span>DINQOR // 404</span>
            </div>
            <div
                aria-hidden="true"
                className={`${styles.hudCorner} right-5 top-5 hidden tabular-nums sm:block`}
            >
                {`X:${padCoord(telemetry.x)}  Y:${padCoord(telemetry.y)}`}
            </div>
            <div
                aria-hidden="true"
                className={`${styles.hudCorner} bottom-5 left-5 hidden tabular-nums md:block`}
            >
                {`N:${String(telemetry.nodes).padStart(3, "0")}  K:0.068  ζ:0.84`}
            </div>

            <div className="relative z-10 w-full px-4 pb-10 pt-56 sm:px-6 sm:pb-14 sm:pt-72">
                <section
                    onPointerMove={handlePanelPointerMove}
                    className={`${styles.panel} mx-auto p-6 text-center sm:p-8`}
                >
                    <div className={styles.panelGlow} aria-hidden="true" />
                    <div className="relative z-10">
                        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-border-subtle bg-surface/90 px-3 py-1 font-mono text-micro font-semibold tracking-[0.2em] text-ink-muted select-none">
                            <span
                                className="h-1.5 w-1.5 rounded-full bg-ink"
                                aria-hidden="true"
                            />
                            <span>404</span>
                        </div>
                        <div className="text-display tracking-tight text-ink">
                            {t("common.pageNotFound", "页面未找到")}
                        </div>
                        <div className="mt-2.5 text-body leading-relaxed text-ink-muted">
                            {t(
                                "common.pageNotFoundDesc",
                                "您访问的页面不存在或已被移动。",
                            )}
                        </div>
                        {showMissingPath ? (
                            <div
                                className="mt-4 inline-block max-w-full truncate rounded-control border border-border-subtle bg-surface/90 px-3 py-1.5 font-mono text-caption text-ink-secondary"
                                title={pathname}
                            >
                                {pathname}
                            </div>
                        ) : null}
                        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                            <Button
                                onClick={() => navigate("/app")}
                                size="md"
                                icon={Home}
                            >
                                {t("common.backHome", "返回首页")}
                            </Button>
                            <Button
                                onClick={handleGoBack}
                                variant="outline"
                                size="md"
                                icon={ArrowLeft}
                            >
                                {t("common.goBack", "返回")}
                            </Button>
                        </div>
                    </div>
                </section>
            </div>
        </main>
    );
};

export default NotFoundPage;
