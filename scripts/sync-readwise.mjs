import process from "node:process";
import {
  loadState,
  syncExportToVault,
} from "./lib/sync-core.mjs";

const EXPORT_URL = "https://readwise.io/api/v2/export/";

function parseArgs(argv) {
  return {
    fullSync: argv.includes("--full"),
    dryRun: argv.includes("--dry-run"),
  };
}

async function getReadwiseToken() {
  if (process.env.READWISE_TOKEN) {
    return process.env.READWISE_TOKEN;
  }

  const { ensureValidToken } = await import("@readwise/cli/dist/auth.js");
  const { token } = await ensureValidToken();
  return token;
}

async function fetchExportPage({ token, updatedAfter, pageCursor }) {
  const url = new URL(EXPORT_URL);
  url.searchParams.set("includeDeleted", "true");
  if (updatedAfter) {
    url.searchParams.set("updatedAfter", updatedAfter);
  }
  if (pageCursor) {
    url.searchParams.set("pageCursor", pageCursor);
  }

  const response = await fetch(url, {
    headers: {
      Authorization: `Token ${token}`,
    },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Readwise export failed (${response.status}): ${body.slice(0, 400)}`);
  }

  return response.json();
}

async function fetchAllExportResults({ token, updatedAfter }) {
  const results = [];
  let pageCursor = null;

  while (true) {
    const page = await fetchExportPage({
      token,
      updatedAfter,
      pageCursor,
    });
    results.push(...(page.results ?? []));

    if (!page.nextPageCursor) {
      return results;
    }

    pageCursor = page.nextPageCursor;
  }
}

async function main() {
  const vaultRoot = process.cwd();
  const { fullSync, dryRun } = parseArgs(process.argv.slice(2));
  const syncStartedAt = new Date().toISOString();
  const state = await loadState(vaultRoot);
  const updatedAfter = fullSync ? null : state.lastSuccessfulSyncAt;
  const token = await getReadwiseToken();

  console.log(
    `Starting ${fullSync || !state.lastSuccessfulSyncAt ? "full" : "incremental"} sync${dryRun ? " (dry-run)" : ""}...`,
  );

  const exportResults = await fetchAllExportResults({
    token,
    updatedAfter,
  });

  const summary = await syncExportToVault({
    vaultRoot,
    exportResults,
    syncStartedAt,
    fullSync,
    dryRun,
  });

  console.log(`Sources seen: ${summary.sourcesSeen}`);
  console.log(`Idea notes written: ${summary.activeNotesWritten}`);
  console.log(`Deleted notes marked: ${summary.deletedNotesMarked}`);
  console.log(`Source notes written: ${summary.sourceNotesWritten}`);
  console.log(`Source notes removed: ${summary.sourceNotesRemoved}`);
  console.log(`Skipped deleted highlights without local notes: ${summary.skippedDeletedHighlights}`);
  if (!dryRun) {
    console.log(`Sync cursor advanced to: ${syncStartedAt}`);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
