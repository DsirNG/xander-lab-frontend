const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const BASE32_LOOKUP = new Map(
    [...BASE32_ALPHABET].map((char, index) => [char, index]),
);

/** Encodes raw Uint8Array secret bytes (e.g. from Google Authenticator Migration Protobuf) into RFC 4648 Base32. */
export const encodeBytesToBase32 = (bytes) => {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength === 0) return "";
    let bits = 0;
    let value = 0;
    let output = "";
    for (const byte of bytes) {
        value = (value << 8) | byte;
        bits += 8;
        while (bits >= 5) {
            bits -= 5;
            output += BASE32_ALPHABET[(value >>> bits) & 0x1f];
        }
    }
    if (bits > 0) {
        output += BASE32_ALPHABET[(value << (5 - bits)) & 0x1f];
    }
    return output;
};

/** Cleans and validates a Base32 TOTP secret string. */
export const normalizeBase32Secret = (raw) => {
    const cleaned = String(raw || "")
        .trim()
        .replace(/[\s-]+/g, "")
        .replace(/=+$/g, "")
        .toUpperCase();
    if (cleaned.length < 8 || cleaned.length > 256) {
        return null;
    }
    for (const ch of cleaned) {
        if (!BASE32_LOOKUP.has(ch)) return null;
    }
    const byteLength = Math.floor((cleaned.length * 5) / 8);
    return byteLength >= 5 ? cleaned : null;
};

/** Formats a Base32 secret into 4-character groups for readable copying. */
export const formatBase32Groups = (secret) =>
    String(secret || "")
        .replace(/\s+/g, "")
        .toUpperCase()
        .replace(/(.{4})(?=.)/g, "$1 ");

/** Formats a 6/7/8-digit OTP code with a subtle middle space (e.g. "123 456"). */
export const formatOtpCode = (code) => {
    const str = String(code || "");
    if (str.length === 6) return `${str.slice(0, 3)} ${str.slice(3)}`;
    if (str.length === 8) return `${str.slice(0, 4)} ${str.slice(4)}`;
    if (str.length === 7) return `${str.slice(0, 3)} ${str.slice(3)}`;
    return str;
};

const normalizeAlgorithm = (alg) => {
    const upper = String(alg || "SHA1")
        .trim()
        .toUpperCase()
        .replace(/^HMAC-/, "")
        .replace(/-/g, "");
    if (upper === "SHA256" || upper === "SHA512") return upper;
    return "SHA1";
};

const normalizeDigits = (digits) => {
    const num = Number(digits || 6);
    if (num === 7 || num === 8) return num;
    return 6;
};

const normalizePeriod = (period) => {
    const num = Number(period || 30);
    if (Number.isInteger(num) && num >= 10 && num <= 120) return num;
    return 30;
};

/** Parses a standard `otpauth://totp/...` URI into a normalized account draft. */
export const parseStandardOtpauthUri = (uriText) => {
    let parsed;
    try {
        parsed = new URL(String(uriText || "").trim());
    } catch {
        return { error: "invalid_uri" };
    }
    if (parsed.protocol !== "otpauth:") {
        return { error: "invalid_uri" };
    }

    const host = parsed.hostname.toLowerCase();
    let rawLabelPath = parsed.pathname;
    if (!host && rawLabelPath.toLowerCase().startsWith("//totp/")) {
        rawLabelPath = rawLabelPath.slice("//totp".length);
    } else if (
        host === "hotp" ||
        rawLabelPath.toLowerCase().startsWith("//hotp")
    ) {
        return { error: "unsupported_hotp" };
    } else if (host !== "totp") {
        return { error: "invalid_type" };
    }

    let decodedLabel = "";
    try {
        decodedLabel = decodeURIComponent(
            rawLabelPath.replace(/^\/+/, ""),
        ).trim();
    } catch {
        return { error: "invalid_label" };
    }

    const secret = normalizeBase32Secret(parsed.searchParams.get("secret"));
    if (!secret) {
        return { error: "invalid_secret" };
    }

    const explicitIssuer = (parsed.searchParams.get("issuer") || "").trim();
    let labelIssuer = "";
    let accountName = decodedLabel;
    const colonIndex = decodedLabel.indexOf(":");
    if (colonIndex >= 0) {
        labelIssuer = decodedLabel.slice(0, colonIndex).trim();
        accountName = decodedLabel.slice(colonIndex + 1).trim();
    }

    const issuer = (explicitIssuer || labelIssuer).slice(0, 80);
    const finalAccount = (accountName || issuer || "Account").slice(0, 120);

    return {
        account: {
            issuer,
            accountName: finalAccount,
            secret,
            algorithm: normalizeAlgorithm(parsed.searchParams.get("algorithm")),
            digits: normalizeDigits(parsed.searchParams.get("digits")),
            period: normalizePeriod(parsed.searchParams.get("period")),
        },
    };
};

const decodeBase64Flexible = (raw) => {
    const normalized = String(raw || "")
        .trim()
        .replace(/\s+/g, "+")
        .replace(/-/g, "+")
        .replace(/_/g, "/");
    const padded = normalized.padEnd(
        Math.ceil(normalized.length / 4) * 4,
        "=",
    );
    const binary = atob(padded);
    return Uint8Array.from(binary, (c) => c.charCodeAt(0));
};

const readVarint = (bytes, startOffset) => {
    let result = 0n;
    let shift = 0n;
    let cursor = startOffset;
    while (cursor < bytes.byteLength) {
        const byte = bytes[cursor];
        cursor += 1;
        result |= BigInt(byte & 0x7f) << shift;
        if ((byte & 0x80) === 0) {
            return { value: Number(result), nextOffset: cursor };
        }
        shift += 7n;
        if (shift > 70n) {
            throw new Error("Malformed protobuf varint");
        }
    }
    throw new Error("Truncated protobuf varint");
};

const skipField = (bytes, offset, wireType) => {
    if (wireType === 0) {
        return readVarint(bytes, offset).nextOffset;
    }
    if (wireType === 1) {
        if (offset + 8 > bytes.byteLength) throw new Error("Truncated fixed64");
        return offset + 8;
    }
    if (wireType === 2) {
        const { value: length, nextOffset } = readVarint(bytes, offset);
        if (length < 0 || nextOffset + length > bytes.byteLength) {
            throw new Error("Truncated length-delimited field");
        }
        return nextOffset + length;
    }
    if (wireType === 5) {
        if (offset + 4 > bytes.byteLength) throw new Error("Truncated fixed32");
        return offset + 4;
    }
    throw new Error(`Unsupported protobuf wire type: ${wireType}`);
};

const parseOtpParametersProto = (bytes) => {
    const utf8 = new TextDecoder("utf-8", { fatal: false });
    let secretBytes = null;
    let name = "";
    let issuer = "";
    let algorithmEnum = 1;
    let digitsEnum = 1;
    let otpTypeEnum = 2;

    let offset = 0;
    while (offset < bytes.byteLength) {
        const tagInfo = readVarint(bytes, offset);
        offset = tagInfo.nextOffset;
        const fieldNumber = tagInfo.value >>> 3;
        const wireType = tagInfo.value & 0x07;

        if (fieldNumber === 1 && wireType === 2) {
            const lenInfo = readVarint(bytes, offset);
            const end = lenInfo.nextOffset + lenInfo.value;
            if (end > bytes.byteLength) throw new Error("Truncated secret");
            secretBytes = bytes.subarray(lenInfo.nextOffset, end);
            offset = end;
        } else if (fieldNumber === 2 && wireType === 2) {
            const lenInfo = readVarint(bytes, offset);
            const end = lenInfo.nextOffset + lenInfo.value;
            if (end > bytes.byteLength) throw new Error("Truncated name");
            name = utf8.decode(bytes.subarray(lenInfo.nextOffset, end)).trim();
            offset = end;
        } else if (fieldNumber === 3 && wireType === 2) {
            const lenInfo = readVarint(bytes, offset);
            const end = lenInfo.nextOffset + lenInfo.value;
            if (end > bytes.byteLength) throw new Error("Truncated issuer");
            issuer = utf8
                .decode(bytes.subarray(lenInfo.nextOffset, end))
                .trim();
            offset = end;
        } else if (fieldNumber === 4 && wireType === 0) {
            const val = readVarint(bytes, offset);
            algorithmEnum = val.value;
            offset = val.nextOffset;
        } else if (fieldNumber === 5 && wireType === 0) {
            const val = readVarint(bytes, offset);
            digitsEnum = val.value;
            offset = val.nextOffset;
        } else if (fieldNumber === 6 && wireType === 0) {
            const val = readVarint(bytes, offset);
            otpTypeEnum = val.value;
            offset = val.nextOffset;
        } else {
            offset = skipField(bytes, offset, wireType);
        }
    }

    // OTP_TYPE_HOTP = 1; OTP_TYPE_TOTP = 2 (or 0 unspecified -> default TOTP)
    if (otpTypeEnum === 1) {
        return { hotpSkipped: true };
    }

    const base32Secret = secretBytes ? encodeBytesToBase32(secretBytes) : "";
    const normalizedSecret = normalizeBase32Secret(base32Secret);
    if (!normalizedSecret) {
        return { invalidSkipped: true };
    }

    let resolvedIssuer = issuer;
    let resolvedAccount = name;
    const colonIdx = name.indexOf(":");
    if (colonIdx >= 0) {
        const prefix = name.slice(0, colonIdx).trim();
        const rest = name.slice(colonIdx + 1).trim();
        if (!resolvedIssuer) resolvedIssuer = prefix;
        if (rest) resolvedAccount = rest;
    }

    const algorithm =
        algorithmEnum === 2
            ? "SHA256"
            : algorithmEnum === 3
              ? "SHA512"
              : "SHA1";
    const digits =
        digitsEnum === 2 || digitsEnum === 8
            ? 8
            : digitsEnum === 3 || digitsEnum === 7
              ? 7
              : 6;

    return {
        account: {
            issuer: resolvedIssuer.slice(0, 80),
            accountName: (resolvedAccount || resolvedIssuer || "Account").slice(
                0,
                120,
            ),
            secret: normalizedSecret,
            algorithm,
            digits,
            period: 30,
        },
    };
};

/**
 * Decodes Google Authenticator's `otpauth-migration://offline?data=...` batch QR URI
 * directly in the browser without external servers.
 */
export const parseGoogleMigrationUri = (uriText) => {
    let dataParam = "";
    try {
        const trimmed = String(uriText || "").trim();
        if (!trimmed.toLowerCase().startsWith("otpauth-migration://")) {
            return { error: "invalid_migration_uri" };
        }
        const queryIndex = trimmed.indexOf("?");
        if (queryIndex < 0) return { error: "missing_migration_data" };
        const params = new URLSearchParams(trimmed.slice(queryIndex + 1));
        dataParam = params.get("data") || "";
    } catch {
        return { error: "invalid_migration_uri" };
    }

    if (!dataParam) {
        return { error: "missing_migration_data" };
    }

    let payloadBytes;
    try {
        payloadBytes = decodeBase64Flexible(dataParam);
    } catch {
        return { error: "invalid_migration_payload" };
    }

    const accounts = [];
    let skippedHotpCount = 0;

    try {
        let offset = 0;
        while (offset < payloadBytes.byteLength) {
            const tag = readVarint(payloadBytes, offset);
            offset = tag.nextOffset;
            const fieldNumber = tag.value >>> 3;
            const wireType = tag.value & 0x07;

            if (fieldNumber === 1 && wireType === 2) {
                const len = readVarint(payloadBytes, offset);
                const end = len.nextOffset + len.value;
                if (end > payloadBytes.byteLength) {
                    throw new Error("Truncated OtpParameters message");
                }
                const entry = parseOtpParametersProto(
                    payloadBytes.subarray(len.nextOffset, end),
                );
                if (entry.hotpSkipped) skippedHotpCount += 1;
                else if (entry.account) accounts.push(entry.account);
                offset = end;
            } else {
                offset = skipField(payloadBytes, offset, wireType);
            }
        }
    } catch {
        return { error: "invalid_migration_payload" };
    }

    if (accounts.length === 0) {
        return {
            error:
                skippedHotpCount > 0 ? "only_hotp_tokens" : "empty_migration",
            skippedHotpCount,
        };
    }

    return { accounts, skippedHotpCount };
};

/**
 * Unified parser supporting:
 * 1) `otpauth-migration://offline?data=...` (Google Authenticator batch transfer QR)
 * 2) Single or multi-line `otpauth://totp/...` URIs (Google / Microsoft / standard websites)
 * 3) Raw Base32 setup key string
 */
export const parseAuthenticatorPayload = (rawText) => {
    const trimmed = String(rawText || "").trim();
    if (!trimmed) return { error: "empty" };

    const lines = trimmed
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

    const accounts = [];
    let skippedHotpCount = 0;

    for (const line of lines) {
        const lower = line.toLowerCase();
        if (lower.startsWith("otpauth-migration://")) {
            const res = parseGoogleMigrationUri(line);
            if (res.error && lines.length === 1) return res;
            if (res.accounts) accounts.push(...res.accounts);
            if (res.skippedHotpCount) skippedHotpCount += res.skippedHotpCount;
        } else if (lower.startsWith("otpauth://")) {
            const res = parseStandardOtpauthUri(line);
            if (res.error === "unsupported_hotp") {
                skippedHotpCount += 1;
                if (lines.length === 1) return res;
            } else if (res.error && lines.length === 1) {
                return res;
            } else if (res.account) {
                accounts.push(res.account);
            }
        } else if (lines.length === 1) {
            const bareSecret = normalizeBase32Secret(line);
            if (bareSecret) {
                return {
                    bareSecret,
                    accounts: [],
                    skippedHotpCount: 0,
                };
            }
            return { error: "unrecognized_format" };
        }
    }

    if (accounts.length === 0) {
        return {
            error:
                skippedHotpCount > 0
                    ? "unsupported_hotp"
                    : "unrecognized_format",
            skippedHotpCount,
        };
    }

    return { accounts, skippedHotpCount };
};
