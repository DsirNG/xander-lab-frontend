import React, { useRef } from "react";
import PropTypes from "prop-types";
import { motion, useReducedMotion } from "framer-motion";

const CELL_COUNT = 6;

/**
 * 6-cell tactile monochrome OTP verification code input.
 * Supports auto-advance, backspace stepping, arrow navigation, and full-code paste.
 */
const OtpCodeInput = ({
    id,
    name = "code",
    value = "",
    onChange,
    ariaLabel,
    disabled = false,
}) => {
    const inputsRef = useRef([]);
    const reduceMotion = useReducedMotion();
    const digits = Array.from({ length: CELL_COUNT }, (_, idx) =>
        value[idx] && /\d/.test(value[idx]) ? value[idx] : "",
    );

    const emit = (nextDigits) => {
        onChange?.(nextDigits.join("").replace(/\D/g, "").slice(0, CELL_COUNT));
    };

    const focusCell = (index) => {
        const clamped = Math.max(0, Math.min(CELL_COUNT - 1, index));
        inputsRef.current[clamped]?.focus();
        inputsRef.current[clamped]?.select();
    };

    const handleCellChange = (index, raw) => {
        const clean = raw.replace(/\D/g, "");
        if (!clean) {
            const next = [...digits];
            next[index] = "";
            emit(next);
            return;
        }
        if (clean.length > 1) {
            const next = [...digits];
            for (let offset = 0; offset < clean.length && index + offset < CELL_COUNT; offset += 1) {
                next[index + offset] = clean[offset];
            }
            emit(next);
            focusCell(Math.min(CELL_COUNT - 1, index + clean.length));
            return;
        }
        const next = [...digits];
        next[index] = clean;
        emit(next);
        if (index < CELL_COUNT - 1) focusCell(index + 1);
    };

    const handleKeyDown = (index, event) => {
        if (event.key === "Backspace") {
            if (digits[index]) {
                const next = [...digits];
                next[index] = "";
                emit(next);
            } else if (index > 0) {
                event.preventDefault();
                const next = [...digits];
                next[index - 1] = "";
                emit(next);
                focusCell(index - 1);
            }
        } else if (event.key === "ArrowLeft" && index > 0) {
            event.preventDefault();
            focusCell(index - 1);
        } else if (event.key === "ArrowRight" && index < CELL_COUNT - 1) {
            event.preventDefault();
            focusCell(index + 1);
        }
    };

    const handlePaste = (event) => {
        const pasted = (event.clipboardData?.getData("text") || "")
            .replace(/\D/g, "")
            .slice(0, CELL_COUNT);
        if (!pasted) return;
        event.preventDefault();
        const next = Array.from({ length: CELL_COUNT }, (_, idx) => pasted[idx] || "");
        emit(next);
        focusCell(Math.min(CELL_COUNT - 1, pasted.length));
    };

    const isComplete = value.length === CELL_COUNT;

    return (
        <div
            className="grid grid-cols-6 gap-2"
            onPaste={handlePaste}
            role="group"
            aria-label={ariaLabel}
        >
            {digits.map((digit, index) => (
                <motion.div
                    key={index}
                    animate={
                        reduceMotion || !digit
                            ? { scale: 1 }
                            : { scale: [0.92, 1.05, 1] }
                    }
                    transition={{ duration: 0.18, ease: "easeOut" }}
                    className="relative"
                >
                    <input
                        ref={(el) => {
                            inputsRef.current[index] = el;
                        }}
                        id={index === 0 ? id : undefined}
                        name={index === 0 ? name : undefined}
                        type="text"
                        inputMode="numeric"
                        autoComplete={index === 0 ? "one-time-code" : "off"}
                        maxLength={CELL_COUNT}
                        disabled={disabled}
                        required={index === 0}
                        value={digit}
                        aria-label={`${ariaLabel || "OTP"} ${index + 1}`}
                        onChange={(event) =>
                            handleCellChange(index, event.target.value)
                        }
                        onKeyDown={(event) => handleKeyDown(index, event)}
                        onFocus={(event) => event.target.select()}
                        className={`h-12 w-full rounded-xl border bg-surface/80 text-center font-mono text-heading font-semibold tabular-nums text-ink outline-none transition-all duration-150 focus:border-ink focus:bg-surface-elevated focus:shadow-[0_0_0_3px_var(--color-focus-ring)] disabled:opacity-50 ${
                            isComplete
                                ? "border-border-strong bg-surface-elevated"
                                : digit
                                  ? "border-border-strong"
                                  : "border-border hover:border-border-strong"
                        }`}
                    />
                    {!digit ? (
                        <span
                            aria-hidden="true"
                            className="pointer-events-none absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink-faint/45"
                        />
                    ) : null}
                </motion.div>
            ))}
        </div>
    );
};

OtpCodeInput.propTypes = {
    id: PropTypes.string,
    name: PropTypes.string,
    value: PropTypes.string,
    onChange: PropTypes.func.isRequired,
    ariaLabel: PropTypes.string,
    disabled: PropTypes.bool,
};

export default OtpCodeInput;
