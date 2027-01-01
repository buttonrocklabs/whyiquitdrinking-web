// LAB-443: which Forge items does a merged PR actually ship?
//
// forge-deploy-sync.yml flips items to Deployed from the merge commit message on main. The old
// inline grep took EVERY key anywhere in the message, so a key mentioned in passing in a squash
// body ("before X and Y ship") was flipped to Deployed with no code behind it.
//
// Rule (pure, no I/O): a key counts only when it is
//   1. in the PR title (the first line of a squash merge, or the first body line of a plain
//      "Merge pull request #N" commit), or
//   2. listed after an explicit Closes / Deploys keyword anywhere in the message,
//      for example "Closes LAB-1, LAB-2" (keyword is case-insensitive; the list may be
//      separated by commas, "and" or "&").
// Keys with another prefix are ignored, and so is every other mention in the body.
//
// CLI (used by the workflow): message on stdin, prefix as argv[2]. Prints one key per line on stdout;
// each key that was mentioned but not counted is reported on stderr as "mentioned in body only".

import { pathToFileURL } from "node:url";

// LAB-795.3: a dotted reference (LAB-795.3) is a child line on an epic card. It never ships the epic itself.
const NUM = "\\d+(?!\\d|\\.\\d)";
const KEY = `[A-Z][A-Z0-9]*-${NUM}`;
const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function prefixKeys(text, prefix) {
  const re = new RegExp(`\\b${escapeRegExp(prefix)}-${NUM}\\b`, "g");
  return text.match(re) ?? [];
}

// Keys listed straight after a Closes/Deploys keyword. The list is read with a generic key shape
// (so "Closes SM-12, LAB-2" does not stop at SM-12), then filtered to the prefix by the caller.
function keywordKeys(message) {
  const out = [];
  const keyword = /\b(?:closes|deploys)\b/gi;
  const list = new RegExp(`^[ \\t]*:?[ \\t]*(${KEY}(?:[ \\t]*(?:,|&|\\band\\b)[ \\t]*${KEY})*)`);
  let m;
  while ((m = keyword.exec(message)) !== null) {
    const hit = list.exec(message.slice(m.index + m[0].length));
    if (hit) out.push(...(hit[1].match(new RegExp(KEY, "g")) ?? []));
  }
  return out;
}

const unique = (xs) => [...new Set(xs)];

/** The PR title: the first line, or for a plain "Merge pull request #N" commit the first body line. */
function titleOf(text) {
  const [first, ...rest] = text.split("\n");
  if (!first.startsWith("Merge pull request #")) return first;
  return rest.find((line) => line.trim()) ?? "";
}

/** Keys (of `prefix`) the merge ships: first-line keys, then keys after Closes/Deploys. */
export function deployKeys(message, prefix) {
  const text = String(message ?? "").replace(/\r\n?/g, "\n");
  const afterKeyword = keywordKeys(text).filter((k) => k.startsWith(`${prefix}-`));
  return unique([...prefixKeys(titleOf(text), prefix), ...afterKeyword]);
}

/** Keys (of `prefix`) the message mentions but the merge does not ship. */
export function skippedKeys(message, prefix) {
  const text = String(message ?? "").replace(/\r\n?/g, "\n");
  const shipped = new Set(deployKeys(text, prefix));
  return unique(prefixKeys(text, prefix)).filter((k) => !shipped.has(k));
}

async function readStdin() {
  const chunks = [];
  for await (const c of process.stdin) chunks.push(c);
  return Buffer.concat(chunks).toString("utf8");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const prefix = process.argv[2];
  if (!prefix) {
    console.error("usage: node scripts/forge-deploy-keys.mjs <PREFIX> < message");
    process.exit(2);
  }
  const message = await readStdin();
  for (const k of skippedKeys(message, prefix)) console.error(`skipped ${k}: mentioned in body only`);
  for (const k of deployKeys(message, prefix)) console.log(k);
}
