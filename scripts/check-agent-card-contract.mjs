import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CARD_TOOLS } from "../src/features/agent/components/resultCardModel.js";

// Workspace integration gate, separate from standalone frontend CI.
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const backend = process.argv[2] || resolve(root, "../xander-lab-backend");
const mini = process.argv[3] || resolve(root, "../xander-lab-miniprogram");
const definitions = readFileSync(
    resolve(
        backend,
        "workers/services/agent/src/services/agent-tool-definitions.ts",
    ),
    "utf8",
);
const names = [...definitions.matchAll(/^\s+name: "([a-z_]+)",/gm)].map(
    (match) => match[1],
);
assert.ok(names.length > 0);
for (const name of [...names, "publish_post"])
    assert.ok(CARD_TOOLS[name], `Missing result card: ${name}`);
assert.equal(
    readFileSync(resolve(mini, "src/pages/chat/resultCardModel.js"), "utf8"),
    readFileSync(
        resolve(root, "src/features/agent/components/resultCardModel.js"),
        "utf8",
    ),
    "Web and Mini Program card projections differ",
);
console.log(
    `Verified ${names.length} built-in tools, publication, and identical Web/Mini Program result projections.`,
);
