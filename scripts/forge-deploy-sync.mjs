// LAB-855 (port of LAB-795.3): mark the Forge items a push to main ships as Deployed. Run by forge-deploy-sync.yml.
//
// Every commit in the push is read (not only the head), for every Forge project whose code ships
// from this repo. Done cards go through POST /api/forge/items/backfill-deployed, which records the
// commit as evidence and attaches nothing to the open session.
//
// Env: BRL_API_TOKEN, BEFORE and AFTER (the push's commit range), LAB_URL (optional).

import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { deployKeys, skippedKeys } from "./forge-deploy-keys.mjs";

// inSession: also flip a card still In Session (merge is the deploy).
export const PROJECTS = [{ prefix: "WIQD", id: "why-i-quit-drinking", inSession: true }];

const prNumber = (message) =>
  (/\(#(\d+)\)\s*$/.exec(message.split("\n", 1)[0]) ?? /^Merge pull request #(\d+)/.exec(message))?.[1];

// A squash merge keeps the branch's commit messages, not the PR description, so a "Closes KEY"
// written in the PR body is only on the PR itself. Append it before the keys are read.
// Only lines that START with the keyword are taken, so a passing "the follow-up closes KEY"
// in a description marks nothing.
const keywordLines = (body) =>
  String(body).split(/\r?\n/).filter((l) => /^\s*(?:[-*]\s+)?(?:closes|deploys)\b/i.test(l)).join("\n");

export function withPrBodies(commits, readBody, log = console.log) {
  let ok = true;
  const read = commits.map((c) => {
    const pr = prNumber(c.message);
    if (!pr) return c;
    try {
      return { ...c, message: `${c.message}\n\n${keywordLines(readBody(pr))}` };
    } catch (e) {
      ok = false;
      log(`::error title=Forge deploy sync FAILED::PR #${pr} body not read (${String(e?.message ?? e).split("\n")[0]})`);
      return c;
    }
  });
  return { commits: read, ok };
}

const readPrBody = (pr) => execFileSync("gh", ["pr", "view", pr, "--json", "body", "--jq", ".body"], { encoding: "utf8" });

/** commits: [{ sha, date, message }], oldest first. Returns one batch per project that has keys. */
export function plan(commits) {
  return PROJECTS.map((project) => {
    const items = new Map();
    for (const c of commits) {
      const pr = prNumber(c.message);
      const evidence = `commit ${c.sha.slice(0, 12)}${pr ? `, PR #${pr}` : ""}`;
      for (const key of deployKeys(c.message, project.prefix)) items.set(key, { key, published_at: c.date, evidence });
    }
    return { project, items: [...items.values()] };
  }).filter((b) => b.items.length > 0);
}

/** Returns true when every call succeeded. A card that is not ready is a warning, not a failure. */
export async function sync(batches, { base, token, fetchImpl = fetch, log = console.log }) {
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  let ok = true;
  const fail = (what, detail) => {
    ok = false;
    log(`::error title=Forge deploy sync FAILED::${what} (${detail})`);
  };
  const call = async (path, method, body) => {
    try {
      const res = await fetchImpl(`${base}/api/forge/${path}`, { method, headers, body: JSON.stringify(body) });
      const text = await res.text();
      return res.ok ? { body: JSON.parse(text) } : { error: `HTTP ${res.status} ${text.slice(0, 300)}` };
    } catch (e) {
      return { error: String(e?.message ?? e) };
    }
  };

  for (const { project, items } of batches) {
    for (let i = 0; i < items.length; i += 250) {
      const chunk = items.slice(i, i + 250);
      const res = await call("items/backfill-deployed", "POST", { project_id: project.id, items: chunk });
      if (res.error) {
        fail(`${chunk.map((c) => c.key).join(" ")} not marked Deployed`, res.error);
        continue;
      }
      for (const key of res.body.moved ?? []) log(`✓ ${key} → Deployed`);
      for (const { key, reason } of res.body.skipped ?? []) {
        if (reason === "category_Deployed") log(`= ${key} is already Deployed`);
        else if (reason === "category_In Session" && project.inSession) {
          const patch = await call(`items/${key}`, "PATCH", { category: "Deployed" });
          if (patch.error) fail(`${key} not marked Deployed`, patch.error);
          else log(`✓ ${key} → Deployed (was In Session)`);
        } else log(`::warning title=Forge deploy sync::${key} left as is (${reason})`);
      }
    }
  }
  return ok;
}

// The push range; only the head commit when the old tip is unknown (new branch or force push).
function readCommits(before, after) {
  const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
  const read = (...range) =>
    git("log", "--first-parent", "--reverse", "-z", "--format=%H%n%cI%n%B", ...range)
      .split("\0")
      .filter(Boolean)
      .map((rec) => {
        const [sha, date, ...message] = rec.split("\n");
        return { sha, date, message: message.join("\n") };
      });
  if (before && !/^0+$/.test(before)) {
    try {
      return read(`${before}..${after}`);
    } catch {
      console.log(`::warning title=Forge deploy sync::${before} is not in the checkout, reading only ${after}`);
    }
  }
  return read("-1", after);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { BRL_API_TOKEN: token, BEFORE, AFTER = "HEAD", LAB_URL = "https://lab.buttonrocklabs.com" } = process.env;
  if (!token) {
    console.log("::warning title=Forge deploy sync SKIPPED::BRL_API_TOKEN is not set, so no Forge item was marked Deployed. Set the repo secret to re-enable.");
    process.exit(0);
  }
  const { commits, ok: bodiesRead } = withPrBodies(readCommits(BEFORE, AFTER), readPrBody);
  for (const c of commits) {
    for (const p of PROJECTS) {
      for (const k of skippedKeys(c.message, p.prefix)) console.log(`skipped ${k}: mentioned in body only`);
    }
  }
  const batches = plan(commits);
  if (!batches.length) console.log("No card keys in a PR title or after Closes/Deploys. Nothing to mark.");
  if (!(await sync(batches, { base: LAB_URL, token })) || !bodiesRead) process.exit(1);
}
