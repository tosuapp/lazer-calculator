// Portable core of the lazer-calculator binding test suite.
//
// Used by:
//  - lib/binding.Tests/index.ts (Node: native binding.node / wasm JSON bridge /
//    wasm JSII variant)
//  - the browser e2e page (lib/wasm.Tests/src/index.ts) that runs the SAME
//    checks in Chromium to verify the JSII variant in a real browser; the
//    driver (lib/wasm.Tests/index.ts) serves this file type-stripped as
//    /suite.ts, because browsers run plain JavaScript.
//
// No Node-specific APIs: the host injects everything through ctx:
//   ctx.lib           - the binding surface under test
//   ctx.files         - [{ label, text }] beatmaps to run (already selected)
//   ctx.report(line)  - where 'ok   <check>' / 'FAIL <check>' lines go
//   ctx.log(line)     - failure log lines (Node: results .log file; browser: array)
//   ctx.disposeAll()  - optional; called after each beatmap to release handles
//
// Returns { passes, fails, failed, records, timing } with the same shapes the
// results JSON uses (perFile/byKind/byStage/perFileStages Maps).


interface TimingAccumulator {
    ms: number;
    n: number;
}

export interface SuiteCtx {
    lib: Record<string, any>;
    files: { label: string; text: string }[];
    report: (line: string) => void;
    log: (line: string) => void;
    disposeAll?: () => void;
}

interface ModCapture {
    stars: number;
    pp: number;
    rankable: boolean;
}

export interface SuiteRecord {
    file: string;
    mode: number;
    n: number;
    diff: { od: number; cs: number; ar: number; dr: number };
    stars: number;
    maxCombo: number;
    missWindow: number;
    greatWindow: number;
    progressiveAcc: number | null;
    strainsBeforeEndThrows: boolean | null;
    pp: Record<number, number>;
    acc: Record<number, number>;
    mods: Record<string, ModCapture>;
}

export interface SuiteResult {
    passes: number;
    fails: number;
    failed: { name: string; error: string }[];
    records: SuiteRecord[];
    timing: {
        perFile: Map<string, TimingAccumulator>;
        byKind: Map<string, TimingAccumulator>;
        byStage: Map<string, TimingAccumulator>;
        perFileStages: Map<string, Map<string, TimingAccumulator>>;
    };
}


export function fmtMs(ms: number): string {
    return ms >= 100 ? ms.toFixed(0) + ' ms' : ms.toFixed(1) + ' ms';
}


export function runSuite(ctx: SuiteCtx): SuiteResult {
    const { lib, files, report, log, disposeAll } = ctx;

    let passes = 0;
    let fails = 0;
    const failed: { name: string; error: string }[] = [];

    const perFile = new Map<string, TimingAccumulator>();
    const byKind = new Map<string, TimingAccumulator>();
    let currentFile = '<preamble>';

    const recordTiming = (name: string, ms: number): void => {
        const i = name.lastIndexOf(': ');
        const kind = i >= 0 ? name.slice(i + 2) : name;
        const f = perFile.get(currentFile) ?? { ms: 0, n: 0 };
        f.ms += ms; f.n++; perFile.set(currentFile, f);
        const k = byKind.get(kind) ?? { ms: 0, n: 0 };
        k.ms += ms; k.n++; byKind.set(kind, k);
    };

    const byStage = new Map<string, TimingAccumulator>();
    const perFileStages = new Map<string, Map<string, TimingAccumulator>>();

    const timed = <T>(stage: string, fn: () => T): T => {
        const t0 = performance.now();
        const out = fn();
        const dt = performance.now() - t0;
        let s = byStage.get(stage);
        if (!s) { s = { ms: 0, n: 0 }; byStage.set(stage, s); }
        s.ms += dt; s.n++;
        let fs = perFileStages.get(currentFile);
        if (!fs) { fs = new Map(); perFileStages.set(currentFile, fs); }
        let f = fs.get(stage);
        if (!f) { f = { ms: 0, n: 0 }; fs.set(stage, f); }
        f.ms += dt; f.n++;
        return out;
    };

    const assert = (cond: boolean, msg?: string): void => {
        if (!cond) throw new Error(msg ?? 'assertion failed');
    };

    const check = <V>(name: string, fn: () => V): V | undefined => {
        const t0 = performance.now();
        try {
            const v = fn();
            passes++;
            const dt = performance.now() - t0;
            recordTiming(name, dt);
            report('  ok   ' + name + '  [' + fmtMs(dt) + ']');
            return v;
        } catch (e) {
            fails++;
            const dt = performance.now() - t0;
            recordTiming(name, dt);
            const msg = String((e instanceof Error && e.message) ?? e);
            failed.push({ name, error: msg });
            log('FAIL ' + name + '  ::  ' + msg);
            report('  FAIL ' + name + '  ::  ' + msg);
            return undefined;
        }
    };

    const mustThrow = (name: string, fn: () => void, msgPart?: string): void => {
        check(name, () => {
            let threw = false;
            try {
                fn();
            } catch (e) {
                threw = true;
                if (msgPart) {
                    const errText = String((e instanceof Error && e.message) ?? e);
                    assert(errText.includes(msgPart), 'wrong error: ' + errText);
                }
            }
            assert(threw, 'expected throw');
        });
    };

    const DIFF_FIELDS: string[] = ['overallDifficulty', 'circleSize', 'approachRate', 'drainRate'];
    const SCORE_FIELDS: string[] = [
        'totalScore', 'accuracy', 'maxCombo', 'sliderEndHits', 'comboBreaks',
        'ignoreHits', 'ignoreMisses', 'largeBonuses', 'smallBonuses',
        'largeTickHits', 'largeTickMisses', 'smallTickHits', 'smallTickMisses',
        'perfects', 'greats', 'goods', 'oks', 'mehs', 'misses',
    ];
    const PERF_FIELDS: string[] = [
        'pp', 'aim', 'flashlight', 'speed', 'reading', 'accuracy',
        'effectiveMissCount', 'estimatedUnstableRate', 'speedDeviation', 'ppDifficulty',
    ];
    const ATTRS_FIELDS: string[] = [
        'stars', 'maxCombo', 'aim', 'speed', 'flashlight', 'sliderFactor',
        'speedNoteCount', 'aimDifficultSliderCount', 'aimTopWeightedSliderFactor',
        'aimDifficultStrainCount', 'speedDifficultStrainCount', 'nCircles', 'nSliders',
        'nSpinners', 'maximumLegacyComboScore', 'nestedScorePerObject', 'reading',
        'stamina', 'rhythm', 'color', 'monoStaminaFactor', 'consistencyFactor',
    ];
    const STRAIN_FIELDS: string[] = [
        'aim', 'aimWithoutSliders', 'flashlight', 'speed', 'reading', 'color',
        'rhythm', 'stamina', 'movement', 'strains',
    ];
    const EXPECTED_EXPORTS: string[] = [
        'PlayBeatmap', 'HitWindows', 'LazerMod', 'DifficultyAttrs', 'GradualDifficulty',
        'BeatmapDifficultyData', 'DifficultyAttrsData', 'PeakStrains',
        'PerformanceAttrsData', 'ScoreInfoData', 'StrainsData', 'OsuHitResult',
    ];
    const MISS = 1;
    const GREAT = 5;
    const PERFECT = 6;

    report('exports: ' + Object.keys(lib).sort().join(', '));

    check('exports: all expected present', () => {
        for (const k of EXPECTED_EXPORTS) assert(lib[k] !== undefined, 'missing export: ' + k);
    });

    check('exports: OsuHitResult enum values', () => {
        for (const [k, v] of Object.entries({
            None: 0, Miss: 1, Meh: 2, Ok: 3, Good: 4, Great: 5, Perfect: 6,
            SmallTickMiss: 7, SmallTickHit: 8, LargeTickMiss: 9, LargeTickHit: 10,
            SmallBonus: 11, LargeBonus: 12, IgnoreMiss: 13, IgnoreHit: 14,
            ComboBreak: 15, SliderTailHit: 16, LegacyComboIncrease: 99,
        })) {
            assert(lib.OsuHitResult[k] === v, k + '=' + lib.OsuHitResult[k] + ' expected ' + v);
        }
    });

    check('exports: LazerMod constructible', () => {
        const m = new lib.LazerMod();
        m.acronym = 'DT';
        m.settings = new Map();
        assert(m.acronym === 'DT');
    });

    const MINIMAL = (m: number): string =>
        '[General]\nMode: ' + m + '\nVersion: 14\n\n[Metadata]\n\n[Difficulty]\n\n[Events]\n\n[TimingPoints]\n\n[HitObjects]\n100,100,0,0,\n';

    mustThrow('parse: empty content throws', () => timed('parse', () => lib.PlayBeatmap.parse('')), 'Unknown file format');

    check('parse: arbitrary garbage yields empty mode-0 beatmap', () => {
        const pb = timed('parse', () => lib.PlayBeatmap.parse('this is not a beatmap'));
        assert(pb.mode === 0, 'mode ' + pb.mode);
        const d = timed('getBeatmapDifficulty', () => pb.getBeatmapDifficulty());
        for (const k of DIFF_FIELDS) assert(Number.isFinite(d[k]), k);
    });

    check('parse: minimal map with explicit mode', () => {
        assert(timed('parse', () => lib.PlayBeatmap.parse(MINIMAL(2))).mode === 2);
        assert(timed('parse', () => lib.PlayBeatmap.parse(MINIMAL(0))).mode === 0);
    });

    check('parse: unknown mode (99) falls back to mode 0', () => {
        const pb = timed('parse', () => lib.PlayBeatmap.parse(MINIMAL(99)));
        assert(pb.mode === 0, 'mode ' + pb.mode);
    });

    const records: SuiteRecord[] = [];

    const countHitObjects = (text: string): number => {
        const m = text.match(/\[HitObjects\][\s\S]*$/);
        if (!m) return 0;
        return m[0].split(/\r?\n/).slice(1).filter(l => l.trim() !== '').length;
    };

    const MODS_BY_MODE: Record<number, string[]> = {
        0: ['DT', 'HT', 'HD', 'HR', 'EZ', 'SD', 'FL', 'NC', 'MR', 'AS'],
        1: ['DT', 'HT', 'EZ', 'SD', 'CS', 'SR', 'SW'],
        2: ['DT', 'HT', 'EZ', 'SD', 'FL', 'FF', 'MF'],
        3: ['DT', 'HT', 'EZ', 'SD', 'CS', 'IN', 'HO'],
    };

    for (const file of files) {
        const label = file.label;
        currentFile = label;

        const text = file.text;
        const modeLine = text.match(/^Mode[ :=]*(\d+)/m);
        const mode = modeLine ? Number(modeLine[1]) : -1;

        const pb = check(label + ': parse mode', () => {
            const p = timed('parse', () => lib.PlayBeatmap.parse(text));
            assert(p.mode === mode, 'mode ' + p.mode + ' != expected ' + mode);
            assert(mode >= 0 && mode <= 3, 'unexpected mode ' + mode);
            return p;
        });

        const diffR = check(label + ': difficulty fields (adjusted + original)', () => {
            const b = timed('getBeatmapDifficulty', () => pb.getBeatmapDifficulty());
            const o = timed('getOriginalBeatmapDifficulty', () => pb.getOriginalBeatmapDifficulty());
            for (const d of [b, o]) {
                for (const k of DIFF_FIELDS) {
                    assert(typeof d[k] === 'number' && Number.isFinite(d[k]) && d[k] >= 0 && d[k] <= 10, k + '=' + d[k]);
                }
            }
            return [b, o];
        });
        const base = diffR && diffR[0];

        const hwR = check(label + ': hit windows', () => {
            const hw = timed('createHitWindows', () => pb.createHitWindows());
            const wins = [...hw.allAvailableWindows()];
            const missWindow = timed('hitWindowFor', () => hw.windowFor(MISS));
            const greatWindow = timed('hitWindowFor', () => hw.windowFor(GREAT));
            assert(Array.isArray(wins) && wins.length >= 1, 'windows ' + JSON.stringify(wins));
            for (const [r, w] of wins) assert(Number.isFinite(r) && Number.isFinite(w), 'pair ' + JSON.stringify([r, w]));
            const pairMiss = wins.find(p => p[0] === MISS);
            assert(pairMiss && pairMiss[1] === missWindow, 'pair/windowFor mismatch');
            if (mode === 0) {
                assert(missWindow === 400, 'miss window ' + missWindow);
                assert(greatWindow > 0 && greatWindow <= 80, 'great window ' + greatWindow);
            } else {
                assert(missWindow >= 0, 'miss window ' + missWindow);
                assert(greatWindow >= 0, 'great window ' + greatWindow);
            }
            return [hw, missWindow, greatWindow];
        });
        const missWindow = hwR && hwR[1];
        const greatWindow = hwR && hwR[2];

        check(label + ': hit windows resultFor', () => {
            if (missWindow === 0) return;

            const r0 = timed('hitResultFor', () => (hwR && hwR[0]).resultFor(0));
            const expected = mode === 2 || mode === 3 ? PERFECT : GREAT;
            assert(r0 === expected, 'resultFor(0)=' + r0 + ' expected ' + expected);
        });

        const gradR = check(label + ': gradual difficulty to end', () => {
            const g = timed('createGradual', () => pb.createGradualDifficulty());
            timed('skipToEnd', () => g.skipToEnd());
            const attrs = timed('createDifficultyAttrs', () => g.createDifficultyAttrs());
            const data = timed('attrsGetData', () => attrs.getData());
            for (const k of ATTRS_FIELDS) assert(Number.isFinite(data[k]), k + '=' + data[k]);
            assert(data.stars >= 0, 'stars=' + data.stars);
            assert(data.maxCombo >= 1, 'maxCombo=' + data.maxCombo);
            return { attrs, data };
        });
        const attrs = gradR && gradR.attrs;
        const data = gradR && gradR.data;

        const RATES = [1, 0.95, 0.9, 0.8, 0.5];
        const pp: Record<number, number> = {};
        const acc: Record<number, number> = {};

        const scores = check(label + ': score(1) shape', () => {
            const scores: Record<number, any> = {};
            for (const r of RATES) {
                scores[r] = timed('createScore', () => pb.createScore(r));
            }
            const s = scores[1];
            for (const k of SCORE_FIELDS) {
                assert(typeof s[k] === 'number' && Number.isFinite(s[k]), k + '=' + s[k]);
            }
            assert(s.misses === 0, 'misses=' + s.misses);
            assert(s.mehs === 0, 'mehs=' + s.mehs);
            assert(s.comboBreaks === 0, 'comboBreaks=' + s.comboBreaks);
            return scores;
        });

        // osu!standard accuracy model (lib/core/Internal/AccuracyCalculator.cs):
        //   acc = (6G + 2Ok + Meh + 3S + 0.6T) / (6N + 3S + 0.6T)
        // where S/T are the beatmap's slider-tail and large-tick counts. The
        // score simulator (ScoreSimulator.cs) targets ratio r over the 6N
        // non-tail terms only, and all tails/ticks count as hit, so the measured
        // accuracy sits ABOVE the target by the fixed C = 3S + 0.6T contribution:
        // acc = (A_r + C) / (B + C) with B = 6N. C is derived from the 0.9 score
        // so the 0.8/0.5 upper bounds below stay non-circular.
        let B: number | null = null;
        let C: number | null = null;

        for (const r of RATES) {
            // createScore produces the score closest to the target. The simulated
            // counts exclude tick/bonus scoring, so the measured accuracy skews
            // ABOVE the target on maps with many slider tails/ticks (deviations
            // up to ~0.21 observed at target 0.5); undershoot is bounded by
            // hit-result rounding (~0.01). The exact values are captured per
            // beatmap for cross-build parity comparison.
            check(label + ': accuracy roundtrip ' + r, () => {
                const s = scores[r];
                const got = timed('calculateAccuracy', () => pb.calculateAccuracy(s));
                pp[r] = timed('calculatePerformance', () => pb.calculatePerformance(attrs, s)).pp;
                acc[r] = got;
                if (r === 1) assert(Math.abs(got - 1) < 1e-6, 'acc ' + got + ' vs 1');
                else if (mode === 0 && r === 0.9) {
                    B = 6 * scores[1].greats; // simulator's totalResultCount = top-level objects
                    C = (got * B - (6 * s.greats + 2 * s.oks + s.mehs)) / (1 - got);
                    assert(got >= r - 0.01, 'acc ' + got + ' below ' + r);
                    assert(got <= r + 0.15, 'acc ' + got + ' above ' + r + ' + 0.15');
                } else if (mode === 0 && C !== null) {
                    const ub = (r * B + C) / (B + C);
                    assert(got >= r - 0.01, 'acc ' + got + ' below ' + r);
                    assert(got <= ub + 0.02, 'acc ' + got + ' above tick-bounded ' + ub.toFixed(4));
                } else {
                    assert(got >= r - 0.01, 'acc ' + got + ' below ' + r);
                    assert(got <= r + 0.15, 'acc ' + got + ' above ' + r + ' + 0.15');
                }
            });
        }

        check(label + ': performance attrs + pp monotonic', () => {
            const p1 = timed('calculatePerformance', () => pb.calculatePerformance(attrs, scores[1]));
            for (const k of PERF_FIELDS) assert(Number.isFinite(p1[k]), k + '=' + p1[k]);
            if (mode === 0) assert(p1.pp > 0, 'pp must be positive for osu!standard');
            assert(pp[1] >= pp[0.95], 'pp(1) < pp(0.95)');
            assert(pp[0.95] >= pp[0.9], 'pp(0.95) < pp(0.9)');
            assert(pp[0.9] >= pp[0.8], 'pp(0.9) < pp(0.8)');
            assert(pp[0.8] >= pp[0.5], 'pp(0.8) < pp(0.5)');
            for (const r of RATES) assert(pp[r] >= 0, 'pp(' + r + ') negative');
            assert(acc[1] > acc[0.95], 'acc(1) <= acc(0.95)');
            assert(acc[0.95] > acc[0.9], 'acc(0.95) <= acc(0.9)');
            assert(acc[0.9] > acc[0.8], 'acc(0.9) <= acc(0.8)');
            assert(acc[0.8] > acc[0.5], 'acc(0.8) <= acc(0.5)');
            if (mode === 0 && C !== null) {
                const ub05 = (0.5 * B + C) / (B + C);
                assert(acc[1] - acc[0.5] >= (1 - ub05) - 0.02,
                    'acc gap(1 vs 0.5)=' + (acc[1] - acc[0.5]) + ' below tick-bounded minimum ' + ((1 - ub05) - 0.02).toFixed(4));
            } else {
                assert(acc[1] - acc[0.5] >= 0.3, 'acc gap(1 vs 0.5)=' + (acc[1] - acc[0.5]));
            }
        });

        check(label + ': gradual skip API', () => {
            const g2 = timed('createGradual', () => pb.createGradualDifficulty());
            const t = timed('skipToTime', () => g2.skipToTime(0));
            assert(typeof t === 'number' && Number.isFinite(t) && t >= 0, 'skipToTime ' + t);
            timed('gradualSkip', () => g2.skip(0));
            timed('skipToEnd', () => g2.skipToEnd());
            assert(timed('advance', () => g2.advance()) === false, 'advance after skipToEnd');
        });

        // Progressive accuracy convention differs per ruleset in this vendor
        // revision: osu!standard and mania return a ratio (1), taiko and fruits
        // return a percentage (100) for a perfect score.
        const PROG_ACC_EXPECTED = mode === 1 || mode === 2 ? 100 : 1;
        let progressiveAcc: number | null = null;
        check(label + ': gradual progressive score/accuracy', () => {
            const g3 = timed('createGradual', () => pb.createGradualDifficulty());
            assert(timed('advance', () => g3.advance()) === true, 'first advance');
            const s = timed('createProgressiveScore', () => g3.createProgressiveScore(100));
            for (const k of SCORE_FIELDS) assert(typeof s[k] === 'number' && Number.isFinite(s[k]), k + '=' + s[k]);
            progressiveAcc = timed('calculateProgressiveAccuracy', () => g3.calculateProgressiveAccuracy(s));
            assert(Number.isFinite(progressiveAcc) && Math.abs(progressiveAcc - PROG_ACC_EXPECTED) < 1e-6,
                'progressive acc ' + progressiveAcc + ' expected ' + PROG_ACC_EXPECTED);
        });

        check(label + ': strains at end', () => {
            const g4 = timed('createGradual', () => pb.createGradualDifficulty());
            timed('skipToEnd', () => g4.skipToEnd());
            const st = timed('getCurrentStrains', () => g4.getCurrentStrains());
            for (const k of STRAIN_FIELDS) {
                const ps = st[k];
                assert(ps !== undefined && ps !== null, 'missing strain ' + k);
                const v = ps.value;
                const arr: any = ArrayBuffer.isView(v) ? v : (Array.isArray(v) ? v : null);
                assert(arr !== null, 'value not array-like for ' + k);
                for (let i = 0; i < arr.length; i++) assert(Number.isFinite(arr[i]), k + '[' + i + ']=' + arr[i]);
                assert(typeof ps.sectionLength === 'number' && Number.isFinite(ps.sectionLength) && ps.sectionLength >= 0,
                    'sectionLength=' + ps.sectionLength);
            }
        });


        let strainsBeforeEndThrows: boolean | null = null;
        check(label + ': strains before end (capture)', () => {
            const g5 = timed('createGradual', () => pb.createGradualDifficulty());
            assert(timed('advance', () => g5.advance()) === true, 'first advance');
            try {
                const st = timed('getCurrentStrains', () => g5.getCurrentStrains());
                strainsBeforeEndThrows = false;
                for (const k of STRAIN_FIELDS) assert(st[k] !== undefined && st[k] !== null, 'missing strain ' + k);
            } catch {
                strainsBeforeEndThrows = true;
            }
        });


        const modsCapture: Record<string, ModCapture> = {};
        for (const acronym of MODS_BY_MODE[mode]) {
            check(label + ': mod ' + acronym, () => {
                const q = timed('parse', () => lib.PlayBeatmap.parse(text));
                timed('applyMods', () => q.applyMods([{ acronym, settings: new Map() }]));
                const d = timed('getBeatmapDifficulty', () => q.getBeatmapDifficulty());
                for (const k of DIFF_FIELDS) assert(Number.isFinite(d[k]), k + '=' + d[k]);
                const r1 = timed('isModsRankable', () => q.isModsRankable());
                const r2 = timed('isModsRankable', () => q.isModsRankable([{ acronym, settings: new Map() }]));
                assert(typeof r1 === 'boolean', 'isModsRankable()');
                assert(typeof r2 === 'boolean', 'isModsRankable(mods)');
                const s = timed('createScore', () => q.createScore(1));
                const gq = timed('createGradual', () => q.createGradualDifficulty());
                timed('skipToEnd', () => gq.skipToEnd());
                const dq = timed('createDifficultyAttrs', () => gq.createDifficultyAttrs()).getData();
                assert(Number.isFinite(dq.stars), 'stars=' + dq.stars);
                const p = timed('calculatePerformance',
                    () => q.calculatePerformance(timed('createDifficultyAttrs', () => gq.createDifficultyAttrs()), s));
                assert(Number.isFinite(p.pp) && p.pp >= 0, 'pp=' + p.pp);
                modsCapture[acronym] = { stars: dq.stars, pp: p.pp, rankable: r1 };
            });
        }

        check(label + ': unknown mod (ZZZ)', () => {
            const q = timed('parse', () => lib.PlayBeatmap.parse(text));
            timed('applyMods', () => q.applyMods([{ acronym: 'ZZZ', settings: new Map() }]));
            assert(timed('isModsRankable', () => q.isModsRankable()) === false, 'unknown mod must not be rankable');
            const d = timed('getBeatmapDifficulty', () => q.getBeatmapDifficulty());
            const o = timed('getOriginalBeatmapDifficulty', () => q.getOriginalBeatmapDifficulty());
            for (const k of DIFF_FIELDS) assert(Math.abs(d[k] - o[k]) < 1e-9, k + ' changed by unknown mod');
        });

        if (mode === 0) {
            check(label + ': mod difficulty scaling', () => {
                const b = timed('getBeatmapDifficulty', () => pb.getBeatmapDifficulty());
                const get = (a: string) => {
                    const q = timed('parse', () => lib.PlayBeatmap.parse(text));
                    timed('applyMods', () => q.applyMods([{ acronym: a, settings: new Map() }]));
                    return timed('getBeatmapDifficulty', () => q.getBeatmapDifficulty());
                };

                const band = (name: string, actual: number, expected: number): void =>
                    assert(Math.abs(actual - expected) <= 1e-4, name + '=' + actual + ' expected ' + expected);

                const hr = get('HR');
                const hrRatio: Record<string, number> = { overallDifficulty: 1.4, circleSize: 1.3, approachRate: 1.4, drainRate: 1.4 };
                for (const k of DIFF_FIELDS) {
                    band('HR ' + k, hr[k], Math.min(10, b[k] * hrRatio[k]));
                    if (b[k] > 0 && b[k] < 10) assert(hr[k] > b[k], 'HR ' + k + '=' + hr[k] + ' not > ' + b[k]);
                }

                const ez = get('EZ');
                for (const k of DIFF_FIELDS) {
                    band('EZ ' + k, ez[k], b[k] * 0.5);
                    if (b[k] > 0) assert(ez[k] < b[k], 'EZ ' + k + '=' + ez[k] + ' not < ' + b[k]);
                }

                const dt = get('DT');
                const ht = get('HT');
                for (const k of ['circleSize', 'drainRate']) {
                    assert(Math.abs(dt[k] - b[k]) < 1e-6, 'DT ' + k + '=' + dt[k] + ' changed');
                    assert(Math.abs(ht[k] - b[k]) < 1e-6, 'HT ' + k + '=' + ht[k] + ' changed');
                }

                for (const k of ['overallDifficulty', 'approachRate']) {
                    if (b[k] > 0) {
                        assert(dt[k] >= b[k] + 1e-6, 'DT ' + k + '=' + dt[k] + ' did not increase');
                        assert(ht[k] <= b[k] - 1e-6, 'HT ' + k + '=' + ht[k] + ' did not decrease');
                    } else {
                        assert(dt[k] >= 0 && ht[k] >= 0, k);
                    }
                }
            });
        }

        if (mode === 0) {
            check(label + ': DT hit window scaling', () => {
                const q = timed('parse', () => lib.PlayBeatmap.parse(text));
                const hw1 = timed('createHitWindows', () => q.createHitWindows());
                const before = timed('hitWindowFor', () => hw1.windowFor(GREAT));
                const beforeMiss = timed('hitWindowFor', () => hw1.windowFor(MISS));
                timed('applyMods', () => q.applyMods([{ acronym: 'DT', settings: new Map() }]));

                const hw2 = timed('createHitWindows', () => q.createHitWindows());
                const after = timed('hitWindowFor', () => hw2.windowFor(GREAT));
                const afterMiss = timed('hitWindowFor', () => hw2.windowFor(MISS));

                assert(after <= before, 'great window did not shrink: ' + after + ' > ' + before);
                assert(afterMiss === beforeMiss, 'miss window changed: ' + afterMiss);
            });
        }

        check(label + ': convert to all other modes', () => {
            for (const target of [0, 1, 2, 3]) {
                if (target === mode) continue;
                const c = timed('convert', () => pb.convert(target));
                assert(c !== undefined && c.mode === target, 'convert to ' + target + ' gave ' + (c && c.mode));
                const d = timed('getBeatmapDifficulty', () => c.getBeatmapDifficulty());
                for (const k of DIFF_FIELDS) assert(Number.isFinite(d[k]), 'convert ' + target + ' ' + k);
            }

            assert(timed('convert', () => pb.convert(99)) === undefined, 'convert 99');
            assert(timed('convert', () => pb.convert(-1)) === undefined, 'convert -1');
        });

        check(label + ': convert drops mods', () => {
            const q = timed('parse', () => lib.PlayBeatmap.parse(text));
            timed('applyMods', () => q.applyMods([{ acronym: 'HR', settings: new Map() }]));

            const target = mode === 0 ? 1 : 0;
            const c = timed('convert', () => q.convert(target));
            assert(c !== undefined && c.mode === target);

            const adj = timed('getBeatmapDifficulty', () => c.getBeatmapDifficulty());
            const o = timed('getOriginalBeatmapDifficulty', () => c.getOriginalBeatmapDifficulty());
            for (const k of DIFF_FIELDS) {
                assert(Math.abs(adj[k] - o[k]) < 1e-9, 'converted ' + k + ' ' + adj[k] + ' != ' + o[k]);
            }
        });

        records.push({
            file: label,
            mode,
            n: countHitObjects(text),
            diff: {
                od: base.overallDifficulty,
                cs: base.circleSize,
                ar: base.approachRate,
                dr: base.drainRate,
            },
            stars: data.stars,
            maxCombo: data.maxCombo,
            missWindow,
            greatWindow,
            progressiveAcc,
            strainsBeforeEndThrows,
            pp,
            acc,
            mods: modsCapture,
        });

        // Wasm mode: release this beatmap's handles (beatmaps, graduals, converts)
        // so the linear memory stays bounded across the full suite. The native
        // binding has no dispose API; this is a no-op there.
        if (typeof disposeAll === 'function') disposeAll();
        currentFile = '<preamble>';
    }

    return {
        passes,
        fails,
        failed,
        records,
        timing: { perFile, byKind, byStage, perFileStages },
    };
}
