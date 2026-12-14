// WebAssembly facade for the @tosuapp/lazer-calculator-web package.
// Loads the WBC1 container from ./bundle/, boots the .NET WebAssembly
// runtime (the dotnet.js glue), and exposes the same API surface as the
// Node binding (binding.d.ts). The module top-level awaits the load, so
// after `import` the named exports are ready to use. Browsers fetch the
// container and the glue; Node (>=18) reads them from disk, so the same
// package works for browser bundling and Node SSR.

// Native-shape adapter over the raw JSII exports of the wasm variant bundle.
// Live instances are opaque handle integers passed as the first argument of
// every call; the raw JSII export members carry exactly the same names as
// the native binding's JS members. The JSII source generator only accepts
// primitive types in export signatures, so DTOs cross as flat typed arrays
// with fixed layouts (see lib/wasm/Internal/Wire.cs), and the adapter does
// the field projection in both directions. Mod objects cross as plain JS
// objects (JSObject parameters) with settings shipped as a JSON string.

const HitResultValues = {
    None: 0, Miss: 1, Meh: 2, Ok: 3, Good: 4, Great: 5, Perfect: 6,
    SmallTickMiss: 7, SmallTickHit: 8, LargeTickMiss: 9, LargeTickHit: 10,
    SmallBonus: 11, LargeBonus: 12, IgnoreMiss: 13, IgnoreHit: 14,
    ComboBreak: 15, SliderTailHit: 16, LegacyComboIncrease: 99,
};

const DIFF_FIELDS = ['overallDifficulty', 'circleSize', 'approachRate', 'drainRate']; // float[4]
const SCORE_FIELDS = [
    'totalScore', 'isLegacyScore', 'accuracy', 'maxCombo', 'sliderEndHits', 'comboBreaks',
    'ignoreHits', 'ignoreMisses', 'largeBonuses', 'smallBonuses', 'largeTickHits',
    'largeTickMisses', 'smallTickHits', 'smallTickMisses', 'perfects', 'greats', 'goods',
    'oks', 'mehs', 'misses',
]; // double[20]
const ATTRS_FIELDS = [
    'stars', 'maxCombo', 'aim', 'speed', 'flashlight', 'sliderFactor', 'speedNoteCount',
    'aimDifficultSliderCount', 'aimTopWeightedSliderFactor', 'aimDifficultStrainCount',
    'speedDifficultStrainCount', 'nCircles', 'nSliders', 'nSpinners',
    'maximumLegacyComboScore', 'nestedScorePerObject', 'reading', 'stamina', 'rhythm',
    'color', 'monoStaminaFactor', 'consistencyFactor',
]; // double[22]
const PERF_FIELDS = [
    'pp', 'aim', 'flashlight', 'speed', 'reading', 'accuracy', 'effectiveMissCount',
    'estimatedUnstableRate', 'speedDeviation', 'ppDifficulty',
]; // double[10]
const STRAIN_FIELDS = ['aim', 'aimWithoutSliders', 'flashlight', 'speed', 'reading', 'color', 'rhythm', 'stamina', 'movement', 'strains'];

const asNum = (v) => (v === true ? 1 : v === false ? 0 : v);
const scoreWire = (s) => SCORE_FIELDS.map((f) => asNum(s[f]));
const attrsWire = (a) => ATTRS_FIELDS.map((f) => asNum(a[f]));
const scoreView = (w) => Object.fromEntries(SCORE_FIELDS.map((f, i) => [f, f === 'isLegacyScore' ? w[i] !== 0 : w[i]]));
const attrsView = (w) => Object.fromEntries(ATTRS_FIELDS.map((f, i) => [f, w[i]]));
const diffView = (w) => Object.fromEntries(DIFF_FIELDS.map((f, i) => [f, w[i]]));
const perfView = (w) => Object.fromEntries(PERF_FIELDS.map((f, i) => [f, w[i]]));

/** Parses the variable-length strains wire: per skill [peakCount, sectionLength, peaks...]. */
const strainsView = (w) => {
    const out = {};
    let i = 0;
    for (const k of STRAIN_FIELDS) {
        const n = w[i];
        const sectionLength = w[i + 1];
        i += 2;
        out[k] = {
            value: n > 0
                ? new Float64Array(ArrayBuffer.isView(w) ? w.subarray(i, i + n) : w.slice(i, i + n))
                : new Float64Array(0),
            sectionLength,
        };
        i += n;
    }
    return out;
};

function createWasmJsiiLib(exports) {
    const PB = exports.PlayBeatmapJs;
    const GD = exports.GradualDifficultyJs;
    const HW = exports.HitWindowsJs;
    const RT = exports.WasmRuntime;

    if (!PB || typeof PB.parse !== 'function' || !RT || typeof RT.entryAssemblyReady !== 'function') {
        throw new Error('wasm bundle does not export the expected JSII surface');
    }

    const toJsMod = (m) => ({
        Acronym: m.acronym,
        SettingsJson: JSON.stringify(m.settings ? Object.fromEntries(m.settings) : {}),
    });

    class HitWindows {
        constructor(wid) {
            this.wid = wid;
        }
        *allAvailableWindows() {
            // Flat [resultCode, windowMs, ...] wire layout.
            const flat = HW.allAvailableWindows(this.wid);
            for (let i = 0; i < flat.length; i += 2) {
                yield [flat[i], flat[i + 1]];
            }
        }
        windowFor(result) {
            return HW.windowFor(this.wid, result);
        }
        resultFor(offset) {
            return HW.resultFor(this.wid, offset);
        }
    }

    class GradualDifficulty {
        constructor(gid) {
            this.gid = gid;
        }
        advance() {
            return GD.advance(this.gid);
        }
        skipToTime(time) {
            return GD.skipToTime(this.gid, time);
        }
        skip(offset) {
            GD.skip(this.gid, offset);
        }
        skipToEnd() {
            GD.skipToEnd(this.gid);
        }
        createDifficultyAttrs() {
            // Mirrors the Node binding shape: an attrs object whose getData()
            // returns the camelCase DifficultyAttrsData view.
            const view = attrsView(GD.createDifficultyAttrs(this.gid));
            return { getData: () => view };
        }
        getCurrentStrains() {
            return strainsView(GD.getCurrentStrains(this.gid));
        }
        createProgressiveScore(accuracy) {
            return scoreView(GD.createProgressiveScore(this.gid, accuracy));
        }
        calculateProgressiveAccuracy(score) {
            return GD.calculateProgressiveAccuracy(this.gid, scoreWire(score));
        }
    }

    class PlayBeatmap {
        constructor(id, mode) {
            this.id = id;
            this.mode = mode;
        }
        static parse(text) {
            const id = PB.parse(text);
            return new PlayBeatmap(id, PB.mode(id));
        }
        applyMods(mods) {
            PB.applyMods(this.id, (mods ?? []).map(toJsMod));
        }
        isModsRankable(mods) {
            return PB.isModsRankable(this.id, mods === undefined ? undefined : mods.map(toJsMod));
        }
        convert(gameMode) {
            try {
                const id = PB.convert(this.id, gameMode);
                return new PlayBeatmap(id, PB.mode(id));
            } catch {
                return undefined;
            }
        }
        getOriginalBeatmapDifficulty() {
            return diffView(PB.getOriginalBeatmapDifficulty(this.id));
        }
        getBeatmapDifficulty() {
            return diffView(PB.getBeatmapDifficulty(this.id));
        }
        createGradualDifficulty() {
            return new GradualDifficulty(PB.createGradualDifficulty(this.id));
        }
        calculatePerformance(attrs, score) {
            // Node binding parity: the first argument is the DifficultyAttrs
            // instance (with getData()) returned by createDifficultyAttrs().
            const view = attrs && typeof attrs.getData === 'function' ? attrs.getData() : attrs;
            return perfView(PB.calculatePerformance(this.id, attrsWire(view), scoreWire(score)));
        }
        createScore(accuracy) {
            return scoreView(PB.createScore(this.id, accuracy));
        }
        calculateAccuracy(score) {
            return PB.calculateAccuracy(this.id, scoreWire(score));
        }
        createHitWindows() {
            return new HitWindows(PB.createHitWindows(this.id));
        }
    }

    class LazerMod {
        constructor() {
            this.acronym = undefined;
            this.settings = new Map();
        }
    }

    class DifficultyAttrs { }
    class BeatmapDifficultyData { }
    class DifficultyAttrsData { }
    class PeakStrains { }
    class PerformanceAttrsData { }
    class ScoreInfoData { }
    class StrainsData { }

    const disposeAll = () => {
        RT.disposeAll();
    };

    return {
        PlayBeatmap,
        HitWindows,
        LazerMod,
        DifficultyAttrs,
        GradualDifficulty,
        BeatmapDifficultyData,
        DifficultyAttrsData,
        PeakStrains,
        PerformanceAttrsData,
        ScoreInfoData,
        StrainsData,
        OsuHitResult: HitResultValues,
        __disposeAll: disposeAll,
    };
}

// Bundle location: by default ./bundle/ relative to this module's own URL,
// so the package folder can be served like any static site. Bundled apps
// (Vite/webpack), where this facade is inlined into an emitted chunk, set
// globalThis.__LAZER_CALCULATOR_WASM_BUNDLE_URL__ to the hosted bundle folder
// (absolute or root-relative URL; trailing slash optional) before the module
// evaluates — e.g. in a classic <script> or via a bundler define.
const baseOverride =
    typeof globalThis.__LAZER_CALCULATOR_WASM_BUNDLE_URL__ === 'string'
        ? globalThis.__LAZER_CALCULATOR_WASM_BUNDLE_URL__
        : undefined;
const BUNDLE = baseOverride
    ? new URL(baseOverride.endsWith('/') ? baseOverride : baseOverride + '/', import.meta.url)
    : new URL('./bundle/', import.meta.url);
const CONTAINER_URL = new URL('lazer-calculator-bundle.wasc', BUNDLE);
const DOTNET_JS_URL = new URL('dotnet.js', BUNDLE);
const ASSEMBLY_NAME = 'lazer-calculator-wasm';

// WBC1 container format (see scripts/built-wasm.ts): magic 0x57 0x42 0x43 0x31,
// version u32 (=1), count u32, then per entry nameLen u32, name bytes,
// dataLen u32, data bytes (little-endian).

/** Parses the WBC1 container bytes into a Map of name -> Uint8Array. */
function parseContainer(bytes) {
    const buf = ArrayBuffer.isView(bytes)
        ? new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)
        : new Uint8Array(bytes);
    const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    if (buf.byteLength < 12 || buf[0] !== 0x57 || buf[1] !== 0x42 || buf[2] !== 0x43 || buf[3] !== 0x31) {
        throw new Error('invalid WebAssembly container (bad magic)');
    }
    if (view.getUint32(4, true) !== 1) {
        throw new Error('unsupported container version');
    }

    const count = view.getUint32(8, true);
    const decoder = new TextDecoder();
    const container = new Map();
    let offset = 12;
    for (let i = 0; i < count; i++) {
        if (offset + 4 > buf.byteLength) throw new Error('truncated container (name length)');
        const nameLength = view.getUint32(offset, true);
        offset += 4;
        if (offset + nameLength + 4 > buf.byteLength) throw new Error('truncated container (name/data length)');
        const name = decoder.decode(buf.subarray(offset, offset + nameLength));
        offset += nameLength;
        const dataLength = view.getUint32(offset, true);
        offset += 4;
        if (offset + dataLength > buf.byteLength) throw new Error(`truncated container entry "${name}"`);
        container.set(name, buf.subarray(offset, offset + dataLength));
        offset += dataLength;
    }

    if (offset !== buf.byteLength) throw new Error('container has trailing bytes');
    return container;
}

async function readContainer() {
    if (typeof process !== 'undefined' && process.versions?.node) {
        const { readFile } = await import('node:fs/promises');
        const { fileURLToPath } = await import('node:url');
        return readFile(fileURLToPath(CONTAINER_URL));
    }

    const response = await fetch(CONTAINER_URL.href);
    if (!response.ok) {
        throw new Error(`could not load the WebAssembly container at ${CONTAINER_URL.href} (${response.status})`);
    }

    return new Uint8Array(await response.arrayBuffer());
}

async function load() {
    const container = parseContainer(await readContainer());

    const mod = await import(DOTNET_JS_URL.href);
    const dotnet = mod.dotnet;
    if (!dotnet) {
        throw new Error('bundle does not export "dotnet"; rebuild the package');
    }

    const builder = dotnet.withConfig
        ? dotnet.withConfig({ diagnosticTracing: false })
        : dotnet;

    builder.withResourceLoader((type, name, defaultUri) => {
        if (type === 'dotnetjs') return defaultUri;

        const bytes = name ? container.get(name) : undefined;
        if (!bytes) return undefined; // fall back to the default URL

        const contentType = name.endsWith('.json') ? 'application/json' : 'application/wasm';
        return Promise.resolve(new Response(bytes, { headers: { 'Content-Type': contentType } }));
    });

    const runtime = await builder.create();

    const exports = (await runtime.getAssemblyExports(ASSEMBLY_NAME)) || {};
    const binding = exports.binding || {};
    if (typeof binding.WasmRuntime?.entryAssemblyReady !== 'function'
        || typeof binding.PlayBeatmapJs?.parse !== 'function') {
        throw new Error(`assembly "${ASSEMBLY_NAME}" did not export the expected JSII surface`);
    }

    let entryFailed = null;
    runtime.runMain().catch((error) => { entryFailed = error; });

    const deadline = Date.now() + 30000;
    for (; ;) {
        if (entryFailed) throw entryFailed;
        if (binding.WasmRuntime.entryAssemblyReady()) return { binding, runtime };
        if (Date.now() > deadline) {
            throw new Error('the WebAssembly entry point did not start in time');
        }
        await new Promise((resolve) => setTimeout(resolve, 5));
    }
}

const { binding, runtime } = await load();
const api = createWasmJsiiLib(binding);

export const PlayBeatmap = api.PlayBeatmap;
export const HitWindows = api.HitWindows;
export const LazerMod = api.LazerMod;
export const DifficultyAttrs = api.DifficultyAttrs;
export const GradualDifficulty = api.GradualDifficulty;
export const BeatmapDifficultyData = api.BeatmapDifficultyData;
export const DifficultyAttrsData = api.DifficultyAttrsData;
export const PeakStrains = api.PeakStrains;
export const PerformanceAttrsData = api.PerformanceAttrsData;
export const ScoreInfoData = api.ScoreInfoData;
export const StrainsData = api.StrainsData;
export const OsuHitResult = api.OsuHitResult;

/** Frees every live calculator instance in the runtime. */
export function disposeAll() {
    api.__disposeAll();
}

export function exit() {
    try {
        runtime.exit(0);
    } catch { }
}
