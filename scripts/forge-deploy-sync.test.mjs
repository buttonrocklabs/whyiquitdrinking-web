// LAB-855: the deploy sync flips only the WIQD cards a push ships, through the backfill endpoint.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { deployKeys } from "./forge-deploy-keys.mjs";
import { plan, sync, withPrBodies } from "./forge-deploy-sync.mjs";

const commit = (message, sha = "abcdef1234567890") => ({ sha, date: "2026-12-24T12:00:00-07:00", message });

test("title and Closes/Deploys keys ship; body mentions and dotted child keys do not", () => {
  assert.deepEqual(deployKeys("WIQD-1: x (#1)\n\nbefore WIQD-2 ships", "WIQD"), ["WIQD-1"]);
  assert.deepEqual(deployKeys("WIQD-78.1/.3: child lines (#2)\n\nCloses WIQD-78.1", "WIQD"), []);
  assert.deepEqual(deployKeys("Merge pull request #7 from x/y\n\nWIQD-9: retry\n\nsee WIQD-1", "WIQD"), ["WIQD-9"]);
});

test("plan: WIQD keys from every commit of a push, with sha and PR as evidence; other prefixes ignored", () => {
  const batches = plan([commit("WIQD-3: a (#11)", "1111111aaaaaaaaa"), commit("Tidy (#12)\n\nDeploys WIQD-4, LAB-5")]);
  assert.deepEqual(batches.map((b) => [b.project.id, b.items.map((i) => i.key)]), [["why-i-quit-drinking", ["WIQD-3", "WIQD-4"]]]);
  assert.equal(batches[0].items[0].evidence, "commit 1111111aaaaa, PR #11");
});

function fakeLab(skipped, status = 200) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push([init.method, url.split("/api/forge/")[1], body]);
    const moved = (body.items ?? []).map((i) => i.key).filter((k) => !skipped.some((s) => s.key === k));
    return new Response(JSON.stringify({ ok: true, moved, skipped }), { status });
  };
  return { calls, fetchImpl };
}

test("sync: backfill POST, then PATCH only for cards still In Session", async () => {
  const lab = fakeLab([{ key: "WIQD-1", reason: "category_In Session" }, { key: "WIQD-2", reason: "category_Idea" }]);
  const logs = [];
  const ok = await sync(plan([commit("WIQD-1 WIQD-2 WIQD-3")]), { base: "http://lab", token: "t", fetchImpl: lab.fetchImpl, log: (l) => logs.push(l) });
  assert.equal(ok, true);
  assert.deepEqual(lab.calls.map((c) => c.slice(0, 2)), [["POST", "items/backfill-deployed"], ["PATCH", "items/WIQD-1"]]);
  assert.equal(lab.calls[0][2].project_id, "why-i-quit-drinking");
  assert.ok(logs.some((l) => l.includes("WIQD-2 left as is")));
});

test("sync: a refused call fails the job", async () => {
  const lab = fakeLab([], 403);
  assert.equal(await sync(plan([commit("WIQD-1: x")]), { base: "http://lab", token: "t", fetchImpl: lab.fetchImpl, log: () => {} }), false);
});

test("CLI: a missing token exits 0 with a warning annotation", () => {
  const env = { ...process.env };
  delete env.BRL_API_TOKEN;
  const run = spawnSync(process.execPath, [fileURLToPath(new URL("./forge-deploy-sync.mjs", import.meta.url))], { env, encoding: "utf8" });
  assert.equal(run.status, 0);
  assert.match(run.stdout, /^::warning title=Forge deploy sync SKIPPED::/);
});

test("a Closes line in the PR body counts, though the squash commit does not carry it", () => {
  const { commits, ok } = withPrBodies([commit("Tidy the page (#7)")], (pr) => (pr === "7" ? "Closes WIQD-4" : ""));
  assert.equal(ok, true);
  assert.deepEqual(plan(commits)[0].items.map((i) => i.key), ["WIQD-4"]);
});

test("an unreadable PR body fails the run but keeps the commit", () => {
  const { commits, ok } = withPrBodies([commit("WIQD-5: x (#8)")], () => { throw new Error("HTTP 403"); }, () => {});
  assert.equal(ok, false);
  assert.deepEqual(plan(commits)[0].items.map((i) => i.key), ["WIQD-5"]);
});

test("only a PR body line that starts with the keyword counts", () => {
  const body = "The follow-up closes WIQD-6.\nThis never deploys WIQD-7.\n- Closes WIQD-8";
  const { commits } = withPrBodies([commit("Tidy (#9)")], () => body);
  assert.deepEqual(plan(commits)[0].items.map((i) => i.key), ["WIQD-8"]);
});
