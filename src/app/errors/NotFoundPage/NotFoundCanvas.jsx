import React, { useEffect, useRef } from "react";

const REPULSION_RADIUS = 132;
const SPRING_K = 0.068;
const DAMPING = 0.84;
const LINK_DISTANCE = 28;
const MAX_PARTICLES = 560;

function readInkRgb() {
    const isDark = document.documentElement.dataset.theme === "dark";
    return isDark ? [237, 237, 237] : [23, 23, 23];
}

function sampleGlyphParticles(width, height) {
    const off = document.createElement("canvas");
    off.width = Math.max(1, Math.floor(width));
    off.height = Math.max(1, Math.floor(height));
    const ctx = off.getContext("2d");
    if (!ctx) return [];

    const fontSize = Math.min(
        Math.max(width * 0.28, 120),
        Math.min(height * 0.56, 320),
    );
    ctx.clearRect(0, 0, off.width, off.height);
    ctx.fillStyle = "#000";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `800 ${Math.round(fontSize)}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.fillText("404", off.width / 2, off.height * 0.44);

    const imageData = ctx.getImageData(0, 0, off.width, off.height).data;
    let step = Math.max(5, Math.round(fontSize / 26));
    let points = [];

    const collect = (stride) => {
        const list = [];
        for (let y = 0; y < off.height; y += stride) {
            for (let x = 0; x < off.width; x += stride) {
                const alpha = imageData[(y * off.width + x) * 4 + 3];
                if (alpha > 110) {
                    list.push({ x, y });
                }
            }
        }
        return list;
    };

    points = collect(step);
    while (points.length > MAX_PARTICLES && step < 24) {
        step += 1;
        points = collect(step);
    }

    return points.map((pt, idx) => {
        const angle = (idx * 2.39996) % (Math.PI * 2);
        const spread = 24 + (idx % 9) * 14;
        return {
            ox: pt.x,
            oy: pt.y,
            x: pt.x + Math.cos(angle) * spread,
            y: pt.y + Math.sin(angle) * spread,
            vx: 0,
            vy: 0,
            size: idx % 5 === 0 ? 2.1 : 1.45,
            phase: idx * 0.37,
        };
    });
}

/**
 * Pure monochrome interactive 404 physics particle field.
 * - Rasterizes "404" into spring-damped particles
 * - Pointer repulsion + dynamic monochrome topological edges
 * - Click shockwave impulse & subtle engineering grid
 */
const NotFoundCanvas = ({ onTelemetry }) => {
    const canvasRef = useRef(null);
    const telemetryRef = useRef(onTelemetry);

    useEffect(() => {
        telemetryRef.current = onTelemetry;
    }, [onTelemetry]);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return undefined;

        let ctx = null;
        try {
            ctx = canvas.getContext("2d");
        } catch {
            return undefined;
        }
        if (!ctx) return undefined;

        const reducedMotion =
            window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ??
            false;

        let width = 0;
        let height = 0;
        let dpr = 1;
        let particles = [];
        let shockwaves = [];
        let ink = readInkRgb();
        let rafId = 0;
        let lastFrameTime = performance.now();
        let frameCount = 0;
        let lastTelemetryTime = 0;

        const pointer = {
            x: -9999,
            y: -9999,
            active: false,
        };

        const rebuild = () => {
            const rect = canvas.getBoundingClientRect();
            width = Math.max(1, rect.width);
            height = Math.max(1, rect.height);
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            particles = sampleGlyphParticles(width, height);
            if (reducedMotion) {
                for (const p of particles) {
                    p.x = p.ox;
                    p.y = p.oy;
                }
            }
            telemetryRef.current?.({
                nodes: particles.length,
                x: Math.round(width / 2),
                y: Math.round(height / 2),
                active: false,
            });
        };

        const drawFrame = (now) => {
            const dt = Math.min(2, (now - lastFrameTime) / 16.667);
            lastFrameTime = now;
            frameCount += 1;

            ctx.clearRect(0, 0, width, height);
            const [r, g, b] = ink;

            // 1. Subtle architectural crosshair grid
            const gridSize = 48;
            ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.045)`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let gx = (width % gridSize) / 2; gx < width; gx += gridSize) {
                ctx.moveTo(gx, 0);
                ctx.lineTo(gx, height);
            }
            for (
                let gy = (height % gridSize) / 2;
                gy < height;
                gy += gridSize
            ) {
                ctx.moveTo(0, gy);
                ctx.lineTo(width, gy);
            }
            ctx.stroke();

            // 2. Pointer precision reticle & soft monochrome spotlight
            if (pointer.active) {
                const grad = ctx.createRadialGradient(
                    pointer.x,
                    pointer.y,
                    0,
                    pointer.x,
                    pointer.y,
                    REPULSION_RADIUS * 1.65,
                );
                grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.075)`);
                grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
                ctx.fillStyle = grad;
                ctx.fillRect(0, 0, width, height);

                ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.14)`;
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(pointer.x - 16, pointer.y);
                ctx.lineTo(pointer.x + 16, pointer.y);
                ctx.moveTo(pointer.x, pointer.y - 16);
                ctx.lineTo(pointer.x, pointer.y + 16);
                ctx.stroke();

                ctx.beginPath();
                ctx.arc(pointer.x, pointer.y, 26, 0, Math.PI * 2);
                ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.1)`;
                ctx.stroke();
            }

            // 3. Shockwave rings
            for (let i = shockwaves.length - 1; i >= 0; i -= 1) {
                const wave = shockwaves[i];
                wave.radius += 11 * dt;
                wave.alpha *= 0.94;
                if (wave.alpha < 0.01 || wave.radius > Math.max(width, height)) {
                    shockwaves.splice(i, 1);
                    continue;
                }
                ctx.beginPath();
                ctx.arc(wave.x, wave.y, wave.radius, 0, Math.PI * 2);
                ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${wave.alpha.toFixed(3)})`;
                ctx.lineWidth = 1.25;
                ctx.stroke();
            }

            // 4. Spring-damped physics integration
            const t = now * 0.0012;
            const disturbed = [];

            for (let i = 0; i < particles.length; i += 1) {
                const p = particles[i];
                if (!reducedMotion) {
                    const driftX = Math.sin(t + p.phase) * 0.9;
                    const driftY = Math.cos(t * 0.85 + p.phase) * 0.9;
                    let fx = (p.ox + driftX - p.x) * SPRING_K;
                    let fy = (p.oy + driftY - p.y) * SPRING_K;

                    if (pointer.active) {
                        const dx = p.x - pointer.x;
                        const dy = p.y - pointer.y;
                        const distSq = dx * dx + dy * dy;
                        if (distSq > 0.01 && distSq < REPULSION_RADIUS * REPULSION_RADIUS) {
                            const dist = Math.sqrt(distSq);
                            const force =
                                ((REPULSION_RADIUS - dist) / REPULSION_RADIUS) **
                                2 *
                                10.5;
                            fx += (dx / dist) * force;
                            fy += (dy / dist) * force;
                        }
                    }

                    p.vx = (p.vx + fx * dt) * DAMPING;
                    p.vy = (p.vy + fy * dt) * DAMPING;
                    p.x += p.vx * dt;
                    p.y += p.vy * dt;
                }

                const disp = Math.hypot(p.x - p.ox, p.y - p.oy);
                p.disp = disp;
                if (disp > 3.5) disturbed.push(p);
            }

            // 5. Dynamic topological edges among displaced / nearby nodes
            const maxLinkSq = LINK_DISTANCE * LINK_DISTANCE;
            ctx.lineWidth = 0.75;
            for (let i = 0; i < particles.length; i += 1) {
                const a = particles[i];
                // Connect adjacent indices for crisp structural mesh + disturbed filaments
                for (let j = i + 1; j < Math.min(i + 14, particles.length); j += 1) {
                    const bNode = particles[j];
                    const dx = a.x - bNode.x;
                    const dy = a.y - bNode.y;
                    const dSq = dx * dx + dy * dy;
                    if (dSq < maxLinkSq) {
                        const ratio = 1 - Math.sqrt(dSq) / LINK_DISTANCE;
                        const boost = Math.min(
                            0.24,
                            (a.disp + bNode.disp) * 0.004,
                        );
                        const alpha = ratio * (0.12 + boost);
                        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
                        ctx.beginPath();
                        ctx.moveTo(a.x, a.y);
                        ctx.lineTo(bNode.x, bNode.y);
                        ctx.stroke();
                    }
                }
            }

            // Extra long filaments only for energetically displaced particles
            if (disturbed.length > 1) {
                const burstDist = 56;
                const burstSq = burstDist * burstDist;
                for (let i = 0; i < disturbed.length; i += 1) {
                    const a = disturbed[i];
                    for (
                        let j = i + 1;
                        j < Math.min(i + 10, disturbed.length);
                        j += 1
                    ) {
                        const bNode = disturbed[j];
                        const dx = a.x - bNode.x;
                        const dy = a.y - bNode.y;
                        const dSq = dx * dx + dy * dy;
                        if (dSq < burstSq) {
                            const alpha =
                                (1 - Math.sqrt(dSq) / burstDist) * 0.26;
                            ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
                            ctx.beginPath();
                            ctx.moveTo(a.x, a.y);
                            ctx.lineTo(bNode.x, bNode.y);
                            ctx.stroke();
                        }
                    }
                }
            }

            // 6. Render particles with velocity-modulated contrast
            for (let i = 0; i < particles.length; i += 1) {
                const p = particles[i];
                const energy = Math.min(1, (p.disp || 0) / 36);
                const alpha = 0.56 + energy * 0.44;
                const radius = p.size + energy * 0.85;
                ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
                ctx.beginPath();
                ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
                ctx.fill();
            }

            if (now - lastTelemetryTime > 90 && frameCount % 3 === 0) {
                lastTelemetryTime = now;
                telemetryRef.current?.({
                    nodes: particles.length,
                    x: pointer.active
                        ? Math.round(pointer.x)
                        : Math.round(width / 2),
                    y: pointer.active
                        ? Math.round(pointer.y)
                        : Math.round(height / 2),
                    active: pointer.active,
                });
            }

            if (!reducedMotion) {
                rafId = window.requestAnimationFrame(drawFrame);
            }
        };

        const handlePointerMove = (event) => {
            const rect = canvas.getBoundingClientRect();
            pointer.x = event.clientX - rect.left;
            pointer.y = event.clientY - rect.top;
            pointer.active =
                pointer.x >= 0 &&
                pointer.x <= rect.width &&
                pointer.y >= 0 &&
                pointer.y <= rect.height;
        };

        const handlePointerLeave = () => {
            pointer.active = false;
        };

        const handleClick = (event) => {
            if (reducedMotion) return;
            const rect = canvas.getBoundingClientRect();
            const cx = event.clientX - rect.left;
            const cy = event.clientY - rect.top;
            shockwaves.push({ x: cx, y: cy, radius: 12, alpha: 0.34 });
            for (const p of particles) {
                const dx = p.x - cx;
                const dy = p.y - cy;
                const dist = Math.hypot(dx, dy) || 1;
                if (dist < 260) {
                    const impulse = ((260 - dist) / 260) * 18;
                    p.vx += (dx / dist) * impulse;
                    p.vy += (dy / dist) * impulse;
                }
            }
        };

        const themeObserver = new MutationObserver(() => {
            ink = readInkRgb();
            if (reducedMotion) drawFrame(performance.now());
        });
        themeObserver.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ["data-theme"],
        });

        rebuild();
        drawFrame(performance.now());

        const resizeObserver =
            typeof ResizeObserver !== "undefined"
                ? new ResizeObserver(rebuild)
                : null;
        resizeObserver?.observe(canvas);
        window.addEventListener("pointermove", handlePointerMove, {
            passive: true,
        });
        window.addEventListener("pointerleave", handlePointerLeave);
        canvas.addEventListener("click", handleClick);

        return () => {
            window.cancelAnimationFrame(rafId);
            resizeObserver?.disconnect();
            themeObserver.disconnect();
            window.removeEventListener("pointermove", handlePointerMove);
            window.removeEventListener("pointerleave", handlePointerLeave);
            canvas.removeEventListener("click", handleClick);
        };
    }, []);

    return (
        <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="absolute inset-0 h-full w-full cursor-crosshair"
        />
    );
};

export default NotFoundCanvas;
