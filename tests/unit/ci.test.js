import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// CI runs the browser suite in Playwright's own container image, which carries
// the browser build the pinned @playwright/test expects, so the two versions
// have to move together.
const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const workflow = read(".github/workflows/ci.yml");
const pinned = JSON.parse(read("package.json")).devDependencies["@playwright/test"];

test("the browser job runs in Playwright's image at the pinned version and installs no browser", () => {
  assert.match(pinned, /^\d+\.\d+\.\d+$/, "@playwright/test is pinned to an exact version");
  const images = [
    ...workflow.matchAll(/^\s*image: mcr\.microsoft\.com\/playwright:v(\S+)-noble$/gm),
  ].map((m) => m[1]);
  assert.deepEqual(
    images,
    [pinned],
    `the workflow names Playwright's image once, at v${pinned}-noble`,
  );
  assert.doesNotMatch(
    workflow,
    /playwright install/,
    "the image carries the browser, so no step installs one",
  );
});

const jobs = workflow
  .split(/^jobs:$/m)[1]
  .split(/^ {2}(?=[a-z]+:$)/m)
  .slice(1);

test("every job of the workflow is bounded in time", () => {
  assert.deepEqual(
    jobs.map((job) => job.split(":")[0]),
    ["lint", "python", "browser", "upload", "deploy"],
  );
  for (const job of jobs)
    assert.match(job, /^ {4}timeout-minutes: [1-9]\d*$/m, `${job.split(":")[0]} has no bound`);
});

test("the site is uploaded once, in a job of its own the deploy waits on", () => {
  const uploads = jobs.filter((job) => job.includes("actions/upload-pages-artifact@"));
  assert.deepEqual(
    uploads.map((job) => job.split(":")[0]),
    ["upload"],
  );
  assert.match(jobs.at(-1), /^ {4}needs: \[.*\bupload\b.*\]$/m, "the deploy waits on the upload");
});

test("the deploy ends by purging the edge's copies of the code, a refused purge failing no deploy", () => {
  const steps = workflow
    .split(/^ {2}deploy:$/m)[1]
    .split(/^ {6}- /m)
    .slice(1);
  const live = steps.findIndex((step) => /^uses: actions\/deploy-pages@/.test(step));
  assert.equal(live, steps.length - 2, "the purge is the one step after the deployment");
  const purge = steps.at(-1);
  assert.match(purge, /^ {8}run: python3 tools\/purge_edge\.py$/m);
  assert.match(purge, /^ {8}continue-on-error: true$/m);
  for (const secret of ["CF_ZONE_ID", "CF_PURGE_TOKEN"])
    assert.match(purge, new RegExp(`^ {10}${secret}: \\$\\{\\{ secrets\\.${secret} \\}\\}$`, "m"));
  assert.match(read("tools/purge_edge.py"), /CF_ZONE_ID/);
});
