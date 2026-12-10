// Driver for the wasm32 browser smoke test page: one server, two modes.
//
// Serves src/index.html + src/index.ts (type-stripped) plus the shared suite
// module (lib/shared/suite.ts, type-stripped), the wasm32 facade
// (prebuilts/wasm32/index.js), the wasm32 bundle (prebuilts/wasm32/bundle),
// and the limit-5 beatmaps over a local HTTP server. The page uses ES modules,
// which browsers refuse to load from file://, so a local HTTP server is required.
//
// Dev mode (default): opens http://127.0.0.1:<port>/ in the default browser
// and keeps serving until Ctrl+C.
// Port: PORT env var, default 4173 (falls back to a random free port if taken).
//
// E2E mode (--e2e): opens the page in headless Chromium (Playwright) and runs
// the SAME suite body as lib/binding.Tests/index.ts (lib/shared/suite.ts) inside
// the browser, asserts the results, and writes test/results/
// results-jsii-browser.json (+ .log), in the same format as the Node suite
// results, so `node lib/binding.Tests/compare.ts node-limit5 jsii-browser`
// works directly.
//
// Usage: node index.ts [--e2e] [--no-open]

import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { stripTypeScriptTypes } from 'node:module';


interface BrowserResult {
    ok: boolean;
    loaded: boolean;
    error?: string;
    passes: number;
    fails: number;
    failed?: unknown[];
    loadMs: number;
    totalMs: number;
    beatmaps: { file: string; stars: number; diff: { od: number }; pp: Record<string, number> }[];
    perFile: { file: string; ms: number; n: number }[];
    byKind: Record<string, unknown>;
    byStage: Record<string, unknown>;
    perFileStages: Record<string, unknown>;
}


const e2e: boolean = process.argv.includes('--e2e');

const testDir = path.dirname(fileURLToPath(import.meta.url));
const root: string = path.resolve(testDir, '..', '..');
const srcDir: string = path.join(testDir, 'src');
const bundleDir: string = path.join(root, 'prebuilts', 'wasm32', 'bundle');
const resultsDir: string = path.join(root, 'test', 'results');
const host: string = '127.0.0.1';

let bundleBytes = 0;

const files: string[] = [];
const samplesDir: string = path.join(root, 'samples');
const beatmaps: { label: string; text: string }[] = [];
const manifest: { files: { label: string; url: string }[] } = { files: [] };

const contentTypes: Record<string, string> = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.json': 'application/json',
};
const server = http.createServer((req: http.IncomingMessage, res: http.ServerResponse) => {
    const urlPath: string = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
    if (servePredefined(urlPath, res)) return;

    const beatmapMatch = urlPath.match(/^\/beatmap\/(\d+)$/);
    if (beatmapMatch) {
        const b = beatmaps[Number(beatmapMatch[1])];
        if (!b) {
            res.writeHead(404).end('not found');
            return;
        }

        res.writeHead(200, { 'content-type': 'text/plain' });
        res.end(b.text);

        return;
    }

    if (urlPath.startsWith('/bundle/')) {
        const file: string = path.join(bundleDir, path.normalize(urlPath.slice('/bundle/'.length)).replace(/^([/\\])+/, ''));
        if (!file.startsWith(bundleDir + path.sep) || !fs.existsSync(file)) {
            res.writeHead(404).end('not found');
            return;
        }

        res.writeHead(200, { 'content-type': contentTypes[path.extname(file)] ?? 'application/octet-stream' });
        fs.createReadStream(file).pipe(res);

        return;
    }

    if (urlPath.endsWith('.ts')) {
        const file: string = path.join(testDir, urlPath.slice(1));
        if (!file.startsWith(testDir + path.sep) || !fs.existsSync(file)) {
            res.writeHead(404).end('not found: ' + urlPath); return;
        }

        res.writeHead(200, { 'content-type': 'text/javascript' });
        res.end(stripTypeScriptTypes(fs.readFileSync(file, 'utf8'), { mode: 'strip' }));

        return;
    }

    res.writeHead(404).end('not found: ' + urlPath);
});


if (!fs.existsSync(path.join(bundleDir, 'lazer-calculator-bundle.wasc'))) {
    throw new Error('bundle missing at ' + bundleDir + ' (build it first: pnpm build)');
}

for (const name of fs.readdirSync(bundleDir)) {
    if (e2e && name.endsWith('.wasm')) {
        throw new Error('unexpected individual wasm file in the bundle: ' + name);
    }

    bundleBytes += fs.statSync(path.join(bundleDir, name)).size;
}

if (fs.existsSync(samplesDir)) {
    for (const f of fs.readdirSync(samplesDir).sort()) {
        if (f.endsWith('.osu')) files.push(path.join(samplesDir, f));
    }
}

files.splice(5);


for (const file of files) {
    beatmaps.push({
        label: path.relative(root, file).split(path.sep).join('/'),
        text: fs.readFileSync(file, 'utf8'),
    });
}

manifest.files = beatmaps.map((f, i) => ({ label: f.label, url: '/beatmap/' + i }));

if (!e2e) {
    let port: number = Number(process.env.PORT) || 4173;
    try {
        await listen(port);
    } catch {
        await listen(0);
        const address = server.address();
        port = address === null || typeof address === 'string' ? 0 : address.port;
    }

    const pageUrl: string = 'http://' + host + ':' + port + '/';
    console.log('Serving ' + srcDir + ' at ' + pageUrl + ' (Ctrl+C to stop)');
    if (!process.argv.includes('--no-open')) openBrowser(pageUrl);

    process.on('SIGINT', () => {
        console.log('Stopped.');
        process.exit(0);
    });
} else {
    // E2E mode: Chromium run with assertions.
    const { chromium } = await import('playwright');

    await listen(0);
    const address = server.address();
    const pageUrl: string = 'http://' + host + ':' + (address === null || typeof address === 'string' ? 0 : address.port) + '/';
    console.log('Serving the jsii bundle + limit-5 beatmaps at ' + pageUrl);

    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on('pageerror', error => pageErrors.push(String(error && error.stack || error)));
    page.on('console', message => {
        if (message.type() === 'error') pageErrors.push(message.text());
    });

    const loadStart: number = Date.now();
    await page.goto(pageUrl, { waitUntil: 'load' });
    await page.waitForFunction('window.__e2eDone === true', null, { timeout: 180000 });
    const elapsedSec: string = ((Date.now() - loadStart) / 1000).toFixed(1);

    const result: BrowserResult = await page.evaluate<BrowserResult>('window.__e2eResult');
    const logLines: string[] = await page.evaluate<string[]>('window.__e2eLog');

    await context.close();
    await browser.close();
    server.close();

    const assert = (condition: boolean, message: string): void => {
        if (!condition) throw new Error('E2E assertion failed: ' + message);
    };

    assert(pageErrors.length === 0, 'page errors:\n' + pageErrors.join('\n'));
    assert(result.loaded === true, 'the bundle did not load: ' + (result.error || 'unknown'));
    assert(result.ok === true, 'suite reported failures: ' + JSON.stringify(result['failed'] || []));
    assert(result.fails === 0, 'suite fails: ' + result.fails);
    assert(result.passes === 147, 'expected 147 passed checks (Node limit-5 parity), got ' + result.passes);
    assert(result.beatmaps.length === 5, 'expected 5 beatmaps, got ' + result.beatmaps.length);

    for (const b of result.beatmaps) {
        assert(b.stars > 0, 'stars must be > 0 for ' + b.file);
        assert(Number.isFinite(b.diff.od) && b.diff.od >= 0 && b.diff.od <= 10, 'od for ' + b.file);
        assert(Number.isFinite(b.pp['1']) && b.pp['1'] >= 0, 'pp for ' + b.file);
    }

    assert(logLines.length === 0, 'FAIL log lines: ' + JSON.stringify(logLines));
    fs.mkdirSync(resultsDir, { recursive: true });

    const outPath: string = path.join(resultsDir, 'results-jsii-browser.json');
    fs.writeFileSync(outPath, JSON.stringify({
        tag: 'jsii-browser',
        generatedAt: new Date().toISOString(),
        binding: { path: 'prebuilts/wasm32/bundle (' + fs.readdirSync(bundleDir).length + ' files)', size: bundleBytes },
        passes: result.passes,
        fails: result.fails,
        failed: result['failed'] || [],
        beatmaps: result.beatmaps,
        timings: {
            loadMs: result.loadMs,
            totalMs: result.totalMs,
            perFile: result.perFile,
            byKind: result.byKind,
            byStage: result.byStage,
            perFileStages: result.perFileStages,
        },
    }, null, 2));
    fs.writeFileSync(path.join(resultsDir, 'results-jsii-browser.log'),
        '\n' + result.passes + ' passed, ' + result.fails + ' failed across ' + result.beatmaps.length + ' beatmaps (browser)\n' +
        'binding: ' + bundleBytes + ' bytes\n' +
        'verdict: PASS\n');

    console.log('results written to ' + outPath);
    console.log(JSON.stringify({
        browser: 'chromium (headless)',
        loaded: result.loaded,
        passes: result.passes,
        fails: result.fails,
        loadMs: Math.round(result.loadMs),
        totalMs: Math.round(result.totalMs),
        pageLoadSeconds: Number(elapsedSec),
    }, null, 2));
    console.log('E2E OK');

    process.exit(0);
}


function servePredefined(urlPath: string, res: http.ServerResponse): boolean {
    switch (urlPath) {
        case '/':
            return serveFile(res, path.join(srcDir, 'index.html'));
        case '/facade.js':
            return serveFile(res, path.join(root, 'prebuilts', 'wasm32', 'index.js'));
        case '/manifest.json':
            res.writeHead(200, { 'content-type': 'application/json' });
            res.end(JSON.stringify(manifest));
            return true;
        case '/suite.ts':
            res.writeHead(200, { 'content-type': 'text/javascript' });
            res.end(stripTypeScriptTypes(fs.readFileSync(path.join(root, 'lib', 'shared', 'suite.ts'), 'utf8'), { mode: 'strip' }));
            return true;
        default:
            return false;
    }
}

function serveFile(res: http.ServerResponse, file: string): boolean {
    res.writeHead(200, { 'content-type': contentTypes[path.extname(file)] ?? 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
    return true;
}

function listen(port: number): Promise<void> {
    return new Promise((resolve, reject) => {
        const onError = (err: Error): void => reject(err);

        server.once('error', onError);
        server.listen(port, host, () => {
            server.off('error', onError);
            resolve();
        });
    });
}

function openBrowser(url: string): void {
    const platform: string = process.platform;
    let command: string;
    let args: string[];

    if (platform === 'win32') {
        command = 'cmd';
        args = ['/c', 'start', '', url];
    } else if (platform === 'darwin') {
        command = 'open';
        args = [url];
    } else {
        command = 'xdg-open';
        args = [url];
    }

    const child = spawn(command, args, { stdio: 'ignore', detached: true });
    child.on('error', (err: Error) => {
        console.error('Could not open the browser (' + err.message + '); open ' + url + ' manually.');
    });
    child.unref();
}
