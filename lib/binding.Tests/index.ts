// Binding test suite: .node (native AOT) and .wasm (JSII variant bundle).
// Moved from test/full.test.mjs.
//
// Exercises every exported API surface (binding.d.ts) over all example
// beatmaps, and captures per-beatmap numeric values so two builds can be
// compared exactly (baseline vs current set of changes).
//
// Usage: node lib/binding.Tests/index.ts <tag> [--wasm] [--limit <n>] [files...]
//   <tag> names the results file: test/results/results-<tag>.json
//   [files...]  explicit .osu paths (repo-root relative or absolute) override
//               the samples scan; the tag is the first non-file
//               argument (default 'run').
//   --wasm runs the suite against the shipped wasm32
//          facade (prebuilts/wasm32/index.js), which boots the variant
//          bundle (prebuilts/wasm32/bundle, built by the repo build) and
//          exposes the same binding surface as the native binding through
//          System.Runtime.InteropServices.JavaScript.
//   --limit <n> runs only the first <n> beatmaps (samples first) - for quick
//               smoke checks of a build.
// Exit code: 0 = all passed, 1 = failures (or binding missing).
//
// The actual checks live in lib/shared/suite.ts (runSuite), which is also what the
// browser e2e (lib/wasm.Tests/src/index.ts) runs in Chromium, so Node and
// browser runs exercise the identical suite body.
import { existsSync, readdirSync, readFileSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { performance } from 'node:perf_hooks';

import { runSuite, fmtMs } from '../shared/suite.ts';


const tStart: number = performance.now();

const root: string = path.resolve(import.meta.dirname, '..', '..');
const bindingPath: string = path.join(root, 'lib/native/dist/binding.node');
const resultsDir: string = path.join(root, 'test/results');

const rawArgs: string[] = process.argv.slice(2);
const wasmMode: boolean = rawArgs.includes('--wasm');
const limitIdx: number = rawArgs.indexOf('--limit');
const limit: number = limitIdx >= 0 ? parseInt(rawArgs[limitIdx + 1], 10) : Infinity;
const explicitFiles: string[] = [];
let tag: string = 'run';
let logPath: string;

const samplesDir: string = path.join(root, 'samples');
let files: string[] = [];

let lib: any;
let bindingInfo: { path: string; size: number };
let runtime: any = null;
let loadMs: number;


for (const [i, a] of rawArgs.entries()) {
    if (a.startsWith('--')) continue;
    if (limitIdx >= 0 && i === limitIdx + 1) continue;

    const p: string = path.isAbsolute(a) ? a : path.join(root, a);
    if (a.endsWith('.osu') && existsSync(p)) explicitFiles.push(p);
    else if (tag === 'run') tag = a;
}


mkdirSync(resultsDir, { recursive: true });
logPath = path.join(resultsDir, 'results-' + tag + '.log');
writeFileSync(logPath, '');

if (explicitFiles.length > 0) {
    files = explicitFiles;
    console.log('explicit file selection: ' + files.length + ' beatmap(s)');
} else {
    if (existsSync(samplesDir)) {
        for (const f of readdirSync(samplesDir).sort()) {
            if (f.endsWith('.osu')) files.push(path.join(samplesDir, f));
        }
    }
}

if (Number.isFinite(limit) && limit > 0 && files.length > limit) {
    files.splice(limit);
    console.log('limit: first ' + limit + ' beatmaps only (quick smoke run)');
}

if (files.length === 0) {
    console.error('no beatmaps found under samples/ - cannot run full suite');
    process.exit(1);
}

if (wasmMode) {
    const bundleDir: string = path.join(root, 'prebuilts', 'wasm32', 'bundle');
    if (!existsSync(path.join(bundleDir, 'lazer-calculator-bundle.wasc'))) {
        console.error('wasm bundle missing at ' + bundleDir + ' (build it first: pnpm build)');
        process.exit(1);
    }

    lib = await import('../../prebuilts/wasm32/index.js');
    runtime = lib;

    let bundleBytes = 0;
    let bundleFiles = 0;

    const walk = (dir: string): void => {
        for (const e of readdirSync(dir, { withFileTypes: true })) {
            const p: string = path.join(dir, e.name);
            if (e.isDirectory()) {
                walk(p);
            } else {
                bundleBytes += statSync(p).size;
                bundleFiles++;
            }
        }
    };
    walk(bundleDir);

    bindingInfo = { path: 'prebuilts/wasm32/bundle (' + bundleFiles + ' files)', size: bundleBytes };
    console.log('binding: ' + bindingInfo.path + ' (' + bundleBytes + ' bytes)');
    console.log('beatmaps: ' + files.length);
} else {
    if (!existsSync(bindingPath)) {
        console.error('binding.node missing at ' + bindingPath + ' (run pnpm build)');
        process.exit(1);
    }

    console.log('binding: ' + bindingPath + ' (' + statSync(bindingPath).size + ' bytes)');
    console.log('beatmaps: ' + files.length);

    lib = createRequire(import.meta.url)(bindingPath);
    bindingInfo = { path: 'lib/native/dist/binding.node', size: statSync(bindingPath).size };
}

loadMs = performance.now() - tStart;
console.log('load/import: ' + fmtMs(loadMs));

finalizeSuite(runSuite({
    lib,
    files: files.map(f => ({ label: path.relative(root, f).replace(/\\/g, '/'), text: readFileSync(f, 'utf8') })),
    report: (line: string) => console.log(line),
    log: (line: string) => writeFileSync(logPath, line + '\n', { flag: 'a' }),
    disposeAll: typeof lib.disposeAll === 'function' ? lib.disposeAll : undefined,
}));


function finalizeSuite(suite: ReturnType<typeof runSuite>): void {
    const { passes, fails, failed, timing } = suite;
    const totalMs: number = performance.now() - tStart;
    const perFileRows = [...timing.perFile.entries()].sort((a, b) => b[1].ms - a[1].ms);
    const byKindRows = [...timing.byKind.entries()].sort((a, b) => b[1].ms - a[1].ms);
    const byStageRows = [...timing.byStage.entries()].sort((a, b) => b[1].ms - a[1].ms);
    const results = {
        tag,
        generatedAt: new Date().toISOString(),
        binding: bindingInfo,
        passes,
        fails,
        failed: failed.map(f => f.name + ': ' + f.error),
        beatmaps: suite.records,
        timings: {
            loadMs,
            totalMs,
            perFile: perFileRows.map(([label, s]) => ({ file: label, ms: s.ms, n: s.n })),
            byKind: Object.fromEntries(byKindRows),
            byStage: Object.fromEntries(byStageRows),
            perFileStages: Object.fromEntries(
                [...timing.perFileStages.entries()].filter(([label]) => label !== '<preamble>').map(
                    ([label, fs]) => [label, Object.fromEntries([...fs.entries()].sort((a, b) => b[1].ms - a[1].ms))]
                )
            ),
        },
    };

    console.log('');
    console.log(passes + ' passed, ' + fails + ' failed across ' + files.length + ' beatmaps');
    if (failed.length > 0) {
        for (const f of failed) console.error('  - ' + f.name + ': ' + f.error);
    }

    console.log('timings: total ' + fmtMs(totalMs) + ' (load/import ' + fmtMs(loadMs) + ')');
    console.log('slowest beatmaps:');
    for (const [label, s] of perFileRows.slice(0, 8)) {
        if (label === '<preamble>') continue;
        console.log('  ' + fmtMs(s.ms) + '  (' + s.n + ' checks)  ' + label);
    }

    console.log('slowest operations (total / count / avg):');
    for (const [kind, s] of byKindRows.slice(0, 10)) {
        console.log('  ' + fmtMs(s.ms) + ' / ' + s.n + ' / ' + fmtMs(s.ms / s.n) + '  ' + kind);
    }

    console.log('slowest stages (total / count / avg):');
    for (const [stage, s] of byStageRows.slice(0, 20)) {
        console.log('  ' + fmtMs(s.ms) + ' / ' + s.n + ' / ' + fmtMs(s.ms / s.n) + '  ' + stage);
    }

    for (const [label] of perFileRows.slice(0, 3)) {
        if (label === '<preamble>') continue;

        const fs = timing.perFileStages.get(label);
        if (!fs) continue;

        console.log('stages in ' + label + ':');
        for (const [stage, st] of [...fs.entries()].sort((a, b) => b[1].ms - a[1].ms).slice(0, 10)) {
            console.log('  ' + fmtMs(st.ms) + ' / ' + st.n + '  ' + stage);
        }
    }

    try {
        mkdirSync(resultsDir, { recursive: true });
        const outPath: string = path.join(resultsDir, 'results-' + tag + '.json');
        writeFileSync(outPath, JSON.stringify(results, null, 2));
        writeFileSync(logPath,
            '\n' + passes + ' passed, ' + fails + ' failed across ' + files.length + ' beatmaps\n' +
            'binding: ' + results.binding.size + ' bytes\n' +
            'verdict: ' + (fails > 0 ? 'FAILED' : 'PASS') + '\n', { flag: 'a' });
        console.log('results written to ' + outPath);
    } catch (e) {
        console.error('failed to write results: ' + (e as Error).message);
    }

    // In wasm mode the .NET entry point blocks the runtime forever; exit it
    // explicitly before terminating the process.
    if (wasmMode && runtime) {
        try {
            runtime.exit(0);
        } catch { }
    }

    process.exit(fails > 0 ? 1 : 0);
}
