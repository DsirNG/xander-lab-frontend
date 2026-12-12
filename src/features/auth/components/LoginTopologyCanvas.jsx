import React, { useEffect, useRef } from "react";

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const SPHERE_NODES = 96;
const GRID_COUNT = 21;

function readInkRgb() {
    const isDark = document.documentElement.dataset.theme === "dark";
    return isDark ? [237, 237, 237] : [23, 23, 23];
}

function buildFibonacciSphere(count) {
    const points = [];
    for (let i = 0; i < count; i += 1) {
        const y = 1 - (i / (count - 1)) * 2;
        const radius = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = GOLDEN_ANGLE * i;
        points.push({
            x: Math.cos(theta) * radius,
            y,
            z: Math.sin(theta) * radius,
        });
    }
    const edges = [];
    const maxChordSq = 0.56 * 0.56;
    for (let i = 0; i < count; i += 1) {
        const a = points[i];
        for (let j = i + 1; j < count; j += 1) {
            const b = points[j];
            const dx = a.x - b.x;
            const dy = a.y - b.y;
            const dz = a.z - b.z;
            if (dx * dx + dy * dy + dz * dz < maxChordSq) {
                edges.push([i, j]);
            }
        }
    }
    return { points, edges };
}

function rotatePoint(x, y, z, rx, ry) {
    const cosY = Math.cos(ry);
    const sinY = Math.sin(ry);
    const x1 = x * cosY - z * sinY;
    const z1 = x * sinY + z * cosY;

    const cosX = Math.cos(rx);
    const sinX = Math.sin(rx);
    const y2 = y * cosX - z1 * sinX;
    const z2 = y * sinX + z1 * cosX;

    return { x: x1, y: y2, z: z2 };
}

const SPHERE = buildFibonacciSphere(SPHERE_NODES);

/**
 * Pure monochrome zero-dependency 3D projection canvas for LoginPage:
 * - Parametric 3D wave terrain wireframe
 * - Floating Fibonacci geodesic lattice sphere + dual orbital rings
 * - Reactive physics states: idle / privacy (password focus shield) / qr / loading (warp spin)
 * - Synced with card flips, typing impulses, and auth errors
 */
const LoginTopologyCanvas = ({
    pulseSignal = 0,
    flipSignal = 0,
    errorSignal = 0,
    visualState = "idle",
    onTelemetry,
}) => {
    const canvasRef = useRef(null);
    const telemetryRef = useRef(onTelemetry);
    const visualStateRef = useRef(visualState);
    const impulseRef = useRef(null);
    const flipRef = useRef(null);

    useEffect(() => {
        telemetryRef.current = onTelemetry;
    }, [onTelemetry]);

    useEffect(() => {
        visualStateRef.current = visualState;
    }, [visualState]);

    useEffect(() => {
        if (pulseSignal > 0) {
            impulseRef.current?.(0, 0, 0.72);
        }
    }, [pulseSignal]);

    useEffect(() => {
        if (flipSignal > 0) {
            flipRef.current?.(1);
        }
    }, [flipSignal]);

    useEffect(() => {
        if (errorSignal > 0) {
            flipRef.current?.(-1.35);
            impulseRef.current?.(0, 0, 1.35);
        }
    }, [errorSignal]);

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
        let ink = readInkRgb();
        let rafId = 0;
        let angleY = 0.45;
        let spinBoost = 0;
        let smoothScale = 1.04;
        let smoothRingRadius = 1.48;
        let lastTime = performance.now();
        let lastHud = 0;

        const pointer = {
            targetX: 0,
            targetY: 0,
            smoothX: 0,
            smoothY: 0,
        };

        const ripples = [];

        impulseRef.current = (gx = 0, gz = 0, strength = 0.9) => {
            if (reducedMotion) return;
            spinBoost = Math.max(
                -0.09,
                Math.min(0.09, spinBoost + 0.015 * strength),
            );
            ripples.push({
                gx,
                gz,
                born: performance.now(),
                strength,
            });
            if (ripples.length > 6) ripples.shift();
        };

        flipRef.current = (direction = 1) => {
            if (reducedMotion) return;
            spinBoost = Math.max(
                -0.14,
                Math.min(0.14, spinBoost + 0.085 * direction),
            );
            ripples.push({
                gx: 0,
                gz: 0,
                born: performance.now(),
                strength: 1.15,
            });
            if (ripples.length > 6) ripples.shift();
        };

        const resize = () => {
            const rect = canvas.getBoundingClientRect();
            width = Math.max(1, rect.width);
            height = Math.max(1, rect.height);
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };

        const project = (x, y, z, cx, cy, fov, cameraDist) => {
            const depth = z + cameraDist;
            if (depth <= 0.1) return null;
            const scale = fov / depth;
            return {
                sx: cx + x * scale,
                sy: cy + y * scale,
                scale,
                z,
            };
        };

        const render = (now) => {
            const dt = Math.min(2, (now - lastTime) / 16.667);
            lastTime = now;

            const state = visualStateRef.current;
            const targetScale =
                state === "privacy"
                    ? 0.82
                    : state === "loading"
                      ? 1.12
                      : state === "qr"
                        ? 0.96
                        : 1.04;
            const targetRing =
                state === "privacy"
                    ? 1.18
                    : state === "qr"
                      ? 1.62
                      : 1.48;
            const baseSpin =
                state === "loading"
                    ? 0.036
                    : state === "privacy"
                      ? 0.0014
                      : state === "qr"
                        ? 0.0075
                        : 0.0038;

            if (!reducedMotion) {
                pointer.smoothX +=
                    (pointer.targetX - pointer.smoothX) * 0.06 * dt;
                pointer.smoothY +=
                    (pointer.targetY - pointer.smoothY) * 0.06 * dt;
                smoothScale += (targetScale - smoothScale) * 0.08 * dt;
                smoothRingRadius +=
                    (targetRing - smoothRingRadius) * 0.08 * dt;
                angleY += (baseSpin + spinBoost) * dt;
                spinBoost *= Math.pow(0.92, dt);
            } else {
                smoothScale = targetScale;
                smoothRingRadius = targetRing;
            }

            ctx.clearRect(0, 0, width, height);
            const [r, g, b] = ink;
            const cx = width * 0.5;
            const cy = height * 0.48;
            const minDim = Math.min(width, height);
            const fov = minDim * 1.12;
            const cameraDist = 4.6;
            const t = now * 0.001;

            for (let i = ripples.length - 1; i >= 0; i -= 1) {
                if (now - ripples[i].born > 3600) ripples.splice(i, 1);
            }

            // 1. Subtle monochrome coordinate matrix dots
            const step = 44;
            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.14)`;
            for (let gx = (width % step) / 2; gx < width; gx += step) {
                for (let gy = (height % step) / 2; gy < height; gy += step) {
                    ctx.fillRect(gx - 0.5, gy - 0.5, 1, 1);
                }
            }

            // 2. Parametric 3D Wave Terrain
            const terrainRotX = 0.62 + pointer.smoothY * 0.16;
            const terrainRotY = -0.35 + pointer.smoothX * 0.24;
            const terrainHalf = 2.65;
            const terrainYOffset = 1.08;
            const waveAmp = state === "privacy" ? 0.55 : 1;
            const projectedGrid = [];

            for (let row = 0; row < GRID_COUNT; row += 1) {
                const gz =
                    -terrainHalf +
                    (row / (GRID_COUNT - 1)) * (terrainHalf * 2);
                const rowPts = [];
                for (let col = 0; col < GRID_COUNT; col += 1) {
                    const gx =
                        -terrainHalf +
                        (col / (GRID_COUNT - 1)) * (terrainHalf * 2);
                    const distCenter = Math.hypot(gx, gz);
                    let wave =
                        (Math.sin(gx * 1.45 + t * 0.9) *
                            Math.cos(gz * 1.35 - t * 0.65) *
                            0.16 +
                            Math.exp(-distCenter * distCenter * 0.35) *
                                Math.cos(distCenter * 3.1 - t * 1.7) *
                                0.22) *
                        waveAmp;

                    for (const rip of ripples) {
                        const age = (now - rip.born) * 0.001;
                        const rd = Math.hypot(gx - rip.gx, gz - rip.gz);
                        const front = age * 2.4;
                        const envelope = Math.exp(
                            -((rd - front) * (rd - front)) * 3.2 - age * 0.95,
                        );
                        wave +=
                            Math.sin((rd - front) * 9.5) *
                            envelope *
                            0.36 *
                            rip.strength;
                    }

                    const rot = rotatePoint(
                        gx,
                        terrainYOffset - wave,
                        gz,
                        terrainRotX,
                        terrainRotY,
                    );
                    const pt = project(
                        rot.x,
                        rot.y,
                        rot.z,
                        cx,
                        cy + minDim * 0.08,
                        fov,
                        cameraDist,
                    );
                    rowPts.push(pt);
                }
                projectedGrid.push(rowPts);
            }

            ctx.lineWidth = 0.75;
            for (let row = 0; row < GRID_COUNT; row += 1) {
                for (let col = 0; col < GRID_COUNT; col += 1) {
                    const p = projectedGrid[row][col];
                    if (!p) continue;
                    const depthFade = Math.max(
                        0.03,
                        Math.min(0.24, (2.4 - p.z) * 0.055),
                    );
                    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${depthFade.toFixed(3)})`;
                    if (col + 1 < GRID_COUNT && projectedGrid[row][col + 1]) {
                        const next = projectedGrid[row][col + 1];
                        ctx.beginPath();
                        ctx.moveTo(p.sx, p.sy);
                        ctx.lineTo(next.sx, next.sy);
                        ctx.stroke();
                    }
                    if (row + 1 < GRID_COUNT && projectedGrid[row + 1][col]) {
                        const down = projectedGrid[row + 1][col];
                        ctx.beginPath();
                        ctx.moveTo(p.sx, p.sy);
                        ctx.lineTo(down.sx, down.sy);
                        ctx.stroke();
                    }
                }
            }

            // 3. Floating 3D Fibonacci Geodesic Sphere + Dual Orbital Rings
            const sphereScale =
                smoothScale +
                Math.sin(t * 1.1) * 0.02 +
                Math.abs(spinBoost) * 1.2;
            const sphereCy = cy - minDim * 0.06;
            const sphereRx = 0.32 + pointer.smoothY * 0.35;
            const sphereRy = angleY + pointer.smoothX * 0.45;

            const drawOrbitRing = (
                radius,
                tiltX,
                tiltZ,
                phaseOffset,
                alpha,
            ) => {
                const segs = 72;
                ctx.beginPath();
                for (let s = 0; s <= segs; s += 1) {
                    const a = (s / segs) * Math.PI * 2;
                    const ox = Math.cos(a) * radius;
                    const oy = 0;
                    const oz = Math.sin(a) * radius;
                    const y1 = oy * Math.cos(tiltX) - oz * Math.sin(tiltX);
                    const z1 = oy * Math.sin(tiltX) + oz * Math.cos(tiltX);
                    const x2 = ox * Math.cos(tiltZ) - y1 * Math.sin(tiltZ);
                    const y2 = ox * Math.sin(tiltZ) + y1 * Math.cos(tiltZ);
                    const rot = rotatePoint(
                        x2,
                        y2,
                        z1,
                        sphereRx,
                        sphereRy * 0.65 + phaseOffset,
                    );
                    const p = project(
                        rot.x,
                        rot.y,
                        rot.z,
                        cx,
                        sphereCy,
                        fov,
                        cameraDist,
                    );
                    if (!p) continue;
                    if (s === 0) ctx.moveTo(p.sx, p.sy);
                    else ctx.lineTo(p.sx, p.sy);
                }
                ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
                ctx.lineWidth = state === "privacy" ? 1.15 : 0.9;
                ctx.stroke();

                const beaconSpeed = state === "loading" ? 2.6 : 0.95;
                const beaconAngle = t * beaconSpeed + phaseOffset;
                const bx = Math.cos(beaconAngle) * radius;
                const bz = Math.sin(beaconAngle) * radius;
                const by1 = -bz * Math.sin(tiltX);
                const bz1 = bz * Math.cos(tiltX);
                const bx2 = bx * Math.cos(tiltZ) - by1 * Math.sin(tiltZ);
                const by2 = bx * Math.sin(tiltZ) + by1 * Math.cos(tiltZ);
                const brot = rotatePoint(
                    bx2,
                    by2,
                    bz1,
                    sphereRx,
                    sphereRy * 0.65 + phaseOffset,
                );
                const bp = project(
                    brot.x,
                    brot.y,
                    brot.z,
                    cx,
                    sphereCy,
                    fov,
                    cameraDist,
                );
                if (bp) {
                    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.88)`;
                    ctx.beginPath();
                    ctx.arc(bp.sx, bp.sy, 2.6, 0, Math.PI * 2);
                    ctx.fill();
                }
            };

            drawOrbitRing(
                smoothRingRadius,
                state === "qr" ? 0.35 : 1.12,
                0.35,
                0,
                state === "privacy" ? 0.28 : 0.16,
            );
            drawOrbitRing(
                smoothRingRadius + 0.18,
                state === "qr" ? -0.35 : -0.82,
                -0.58,
                1.8,
                state === "privacy" ? 0.18 : 0.1,
            );

            const projectedNodes = SPHERE.points.map((pt) => {
                const rot = rotatePoint(
                    pt.x * sphereScale,
                    pt.y * sphereScale,
                    pt.z * sphereScale,
                    sphereRx,
                    sphereRy,
                );
                return project(
                    rot.x,
                    rot.y,
                    rot.z,
                    cx,
                    sphereCy,
                    fov,
                    cameraDist,
                );
            });

            ctx.lineWidth = 0.7;
            for (const [i, j] of SPHERE.edges) {
                const a = projectedNodes[i];
                const bNode = projectedNodes[j];
                if (!a || !bNode) continue;
                const avgZ = (a.z + bNode.z) * 0.5;
                const depthNorm = Math.max(0, Math.min(1, (1.2 - avgZ) / 2.4));
                const alpha = 0.04 + depthNorm * 0.24;
                ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
                ctx.beginPath();
                ctx.moveTo(a.sx, a.sy);
                ctx.lineTo(bNode.sx, bNode.sy);
                ctx.stroke();
            }

            const sorted = projectedNodes
                .filter(Boolean)
                .sort((a, bNode) => bNode.z - a.z);
            for (const node of sorted) {
                const depthNorm = Math.max(
                    0,
                    Math.min(1, (1.2 - node.z) / 2.4),
                );
                const alpha = 0.16 + depthNorm * 0.78;
                const radius = 0.95 + depthNorm * 1.55;
                ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
                ctx.beginPath();
                ctx.arc(node.sx, node.sy, radius, 0, Math.PI * 2);
                ctx.fill();
            }

            if (now - lastHud > 120) {
                lastHud = now;
                const deg = (rad) =>
                    (((rad * 180) / Math.PI) % 360 + 360) % 360;
                telemetryRef.current?.({
                    theta: deg(sphereRy).toFixed(1).padStart(5, "0"),
                    phi: deg(sphereRx).toFixed(1).padStart(5, "0"),
                    vertices: SPHERE_NODES + GRID_COUNT * GRID_COUNT,
                });
            }

            if (!reducedMotion) {
                rafId = window.requestAnimationFrame(render);
            }
        };

        const handlePointerMove = (event) => {
            const nx = (event.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
            const ny =
                (event.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
            pointer.targetX = Math.max(-1, Math.min(1, nx));
            pointer.targetY = Math.max(-1, Math.min(1, ny));
        };

        const handleCanvasClick = (event) => {
            const rect = canvas.getBoundingClientRect();
            const nx =
                ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
            const ny =
                ((event.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
            impulseRef.current?.(nx * 1.8, ny * 1.8, 1.15);
        };

        const themeObserver = new MutationObserver(() => {
            ink = readInkRgb();
            if (reducedMotion) render(performance.now());
        });
        themeObserver.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ["data-theme"],
        });

        resize();
        render(performance.now());

        const resizeObserver =
            typeof ResizeObserver !== "undefined"
                ? new ResizeObserver(resize)
                : null;
        resizeObserver?.observe(canvas);
        window.addEventListener("pointermove", handlePointerMove, {
            passive: true,
        });
        canvas.addEventListener("click", handleCanvasClick);

        return () => {
            window.cancelAnimationFrame(rafId);
            resizeObserver?.disconnect();
            themeObserver.disconnect();
            window.removeEventListener("pointermove", handlePointerMove);
            canvas.removeEventListener("click", handleCanvasClick);
        };
    }, []);

    return (
        <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="h-full w-full cursor-crosshair"
        />
    );
};

export default LoginTopologyCanvas;
