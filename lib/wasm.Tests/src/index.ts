// Browser e2e page for the wasm32 package.
//
// Loads the shipped wasm32 facade (prebuilts/wasm32/index.js, served by the
// driver as /facade.js) directly in the browser — no backend server, no
// Node — and runs the SAME suite body that lib/binding.Tests/index.ts runs
// under Node (lib/shared/suite.ts) over the limit-5 beatmaps served by the
// driver (lib/wasm.Tests/index.ts). Exposes the result on window.__e2eResult.
// Ships as TypeScript; the driver serves it type-stripped, because browsers
// run plain JavaScript.


interface E2eResult {
    ok?: boolean;
    error?: string;
    loaded?: boolean;
    passes?: number;
    fails?: number;
    failed?: unknown[];
    loadMs?: number;
    totalMs?: number;
    beatmaps?: unknown[];
    perFile?: { file: string; ms: number; n: number }[];
    byKind?: Record<string, unknown>;
    byStage?: Record<string, unknown>;
    perFileStages?: Record<string, unknown>;
    startedAt?: string;
    finishedAt?: string;
}

declare global {
    interface Window {
        __e2eResult?: E2eResult;
        __e2eLog?: string[];
        __e2eDone?: boolean;
    }
}


// The driver (lib/wasm.Tests/index.ts) serves these specifiers over HTTP:
// /facade.js from prebuilts/wasm32/index.js and /suite.ts (type-stripped)
// from lib/shared/suite.ts. They are not files of this package, so the
// specifiers stay non-literal for the type checker. The page module lives
// in src/, so the URLs are root-absolute rather than relative.
const facadeUrl: string = '/facade.js';
const suiteUrl: string = '/suite.ts';
const suiteModule = await import(suiteUrl);

const statusEl = document.getElementById('status')!;
const resultsEl = document.getElementById('results')!;
const logLines: string[] = [];
const tStart: number = performance.now();
const results: E2eResult = { startedAt: new Date().toISOString() };


if (!statusEl || !resultsEl) throw new Error('index.html is missing the status/results elements');

try {
    const facade = await import(facadeUrl);
    results.loaded = true;

    const loadMs: number = performance.now() - tStart;
    results.loadMs = loadMs;

    console.log('load/import: ' + suiteModule.fmtMs(loadMs));

    const manifest = await(await fetch('/manifest.json')).json();
    const files: { label: string; text: string }[] = [];
    for (const f of manifest.files) {
        const text: string = await(await fetch(f.url)).text();
        files.push({ label: f.label, text });
    }
    console.log('beatmaps: ' + files.length);

    const suite = suiteModule.runSuite({
        lib: facade,
        files,
        report: (line: string) => { console.log(line); },
        log: (line: string) => { logLines.push(line); },
        disposeAll: facade.disposeAll,
    });

    results.passes = suite.passes;
    results.fails = suite.fails;
    results['failed'] = suite['failed'];
    results.totalMs = performance.now() - tStart;
    results.beatmaps = suite.records;
    results.perFile = [...suite.timing.perFile.entries()].sort((a: [string, { ms: number; n: number }], b: [string, { ms: number; n: number }]) => b[1].ms - a[1].ms)
        .map(([file, s]: [string, { ms: number; n: number }]) => ({ file, ms: s.ms, n: s.n }));
    results.byKind = Object.fromEntries(suite.timing.byKind);
    results.byStage = Object.fromEntries(suite.timing.byStage);
    results.perFileStages = Object.fromEntries(
        [...suite.timing.perFileStages.entries()].filter(([label]: [string, unknown]) => label !== '<preamble>').map(
            ([label, m]: [string, Map<string, number>]) => [label, Object.fromEntries(m)]
        )
    );
    results.ok = suite.fails === 0;
} catch (error) {
    results.ok = false;
    results.error = error instanceof Error && error.stack ? error.stack : String(error);
}

results.finishedAt = new Date().toISOString();
setStatus(
    results.ok ? 'Suite passed in the browser.' : 'Suite failed in the browser.',
    results.ok ? 'ok' : 'error'
);

resultsEl.textContent = JSON.stringify({
    ok: results.ok,
    loaded: results.loaded,
    passes: results.passes,
    fails: results.fails,
    error: results.error,
    loadMs: results.loadMs,
    totalMs: results.totalMs,
}, null, 2);

window.__e2eResult = results;
window.__e2eLog = logLines;
window.__e2eDone = true;


function setStatus(text: string, kind: string): void {
    statusEl.textContent = text;
    statusEl.className = kind === 'error' ? 'error' : kind === 'ok' ? 'ok' : '';
}
