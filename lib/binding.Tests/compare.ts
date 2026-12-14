// Parity check between two binding suite result files (lib/binding.Tests/index.ts).
//
// Single file on purpose: no imports beyond Node builtins, and the result-file
// shape is declared locally, so the tool stays standalone (moved from
// test/compare-results.mjs).
//
// Usage: node lib/binding.Tests/compare.ts [a-tag] [b-tag] [--tol <n>]
//   <a-tag> <b-tag>  name the result files test/results/results-<tag>.json
//                    (defaults: node-limit5 wasm-limit5)
//   --tol <n>        max allowed absolute delta for any numeric field (default 1e-9)
//
// Exit code: 0 = parity OK, 1 = missing file, pass/fail count mismatch,
// beatmap/file mismatch, or any numeric delta above tolerance.
import { readFileSync } from "node:fs";
import path from "node:path";


interface mod_result {
    stars: number;
    pp: number;
}

interface beatmap_record {
    file: string;
    diff: Record<string, number>;
    stars: number;
    pp: Record<string, number>;
    acc: Record<string, number>;
    mods: Record<string, mod_result>;
}

interface results_file {
    tag: string;
    passes: number;
    fails: number;
    beatmaps: beatmap_record[];
    timings: { totalMs: number };
}


const RATES: string[] = ["1", "0.95", "0.9", "0.8", "0.5"];


const args = parse_args();
const a = load_results(args.a_tag);
const b = load_results(args.b_tag);

let mismatches = 0;
const max_delta: Record<string, number> = {
    diff_field: 0,
    stars: 0,
    pp: 0,
    acc: 0,
    mod_stars: 0,
    mod_pp: 0,
};


if (a.passes !== b.passes) flag("passes: " + a.passes + " vs " + b.passes);
if (a.fails !== b.fails) flag("fails: " + a.fails + " vs " + b.fails);
if (a.beatmaps.length !== b.beatmaps.length) flag("beatmap count: " + a.beatmaps.length + " vs " + b.beatmaps.length);

for (let i = 0; i < Math.min(a.beatmaps.length, b.beatmaps.length); i++) {
    compare_beatmap(i);
}

console.log("A = " + args.a_tag + ": " + a.passes + " passed, " + a.fails + " failed, total " + ((a.timings?.totalMs ?? 0) / 1000).toFixed(2) + " s");
console.log("B = " + args.b_tag + ": " + b.passes + " passed, " + b.fails + " failed, total " + ((b.timings?.totalMs ?? 0) / 1000).toFixed(2) + " s");

if ((a.timings?.totalMs ?? 0) > 0) {
    console.log("total ratio B/A: x" + ((b.timings?.totalMs ?? 0) / (a.timings?.totalMs ?? 0)).toFixed(1));
}

console.log("tolerance: " + args.tol.toExponential(2));
console.log("max diff-field (OD/CS/AR/DR) delta: " + max_delta.diff_field.toExponential(2));
console.log("max stars delta:        " + max_delta.stars.toExponential(2));
console.log("max mod stars delta:    " + max_delta.mod_stars.toExponential(2));
console.log("max pp delta:           " + max_delta.pp.toExponential(2));
console.log("max mod pp delta:       " + max_delta.mod_pp.toExponential(2));
console.log("max acc delta:          " + max_delta.acc.toExponential(2));
console.log(mismatches === 0 ? "PARITY: OK" : "PARITY: FAILED (" + mismatches + " mismatch(es))");

process.exit(mismatches > 0 ? 1 : 0);


function die(message: string): never {
    console.error("compare: " + message);
    process.exit(1);
}


function parse_args(): { a_tag: string; b_tag: string; tol: number } {
    const argv: string[] = process.argv.slice(2);
    const positional: string[] = [];
    let tol = 1e-9;

    for (let i = 0; i < argv.length; i++) {
        if (argv[i] === "--tol") {
            const v: number = Number(argv[++i]);
            if (!Number.isFinite(v) || v < 0) die("--tol requires a non-negative number");
            tol = v;
        } else {
            positional.push(argv[i]);
        }
    }
    if (positional.length > 2) die("usage: node compare.ts [a-tag] [b-tag] [--tol <n>]");

    return { a_tag: positional[0] ?? "node-limit5", b_tag: positional[1] ?? "wasm-limit5", tol };
}


function load_results(tag: string): results_file {
    const file_path: string = path.join(path.resolve(import.meta.dirname, "..", "..", "test", "results"), "results-" + tag + ".json");

    try {
        return JSON.parse(readFileSync(file_path, "utf8")) as results_file;
    } catch (e) {
        die("cannot read " + file_path + ": " + (e as Error).message);
    }
}


function flag(detail: string): void {
    mismatches++;
    console.log("MISMATCH: " + detail);
}


function compare_field(cat: string, label: string, x: number, y: number): void {
    const d: number = Math.abs(x - y);

    max_delta[cat] = Math.max(max_delta[cat], d);
    if (!Number.isFinite(d) || d > args.tol) {
        flag(label + ": " + x + " vs " + y + " (delta " + (Number.isFinite(d) ? d.toExponential(2) : "NaN") + ")");
    }
}


function compare_beatmap(i: number): void {
    const x: beatmap_record = a.beatmaps[i];
    const y: beatmap_record = b.beatmaps[i];

    if (x.file !== y.file) {
        flag("beatmap #" + i + " file: " + x.file + " vs " + y.file);
        return;
    }

    for (const k of ["od", "cs", "ar", "dr"]) {
        compare_field("diff_field", x.file + " diff." + k, x.diff[k] ?? NaN, y.diff[k] ?? NaN);
    }
    compare_field("stars", x.file + " stars", x.stars, y.stars);
    for (const r of RATES) {
        compare_field("pp", x.file + " pp." + r, x.pp[r] ?? NaN, y.pp[r] ?? NaN);
        compare_field("acc", x.file + " acc." + r, x.acc[r] ?? NaN, y.acc[r] ?? NaN);
    }
    for (const k of [...new Set([...Object.keys(x.mods), ...Object.keys(y.mods)])]) {
        const mx: mod_result = x.mods[k];
        const my: mod_result = y.mods[k];
        if (!mx || !my) {
            flag(x.file + " mod " + k + " present in only one result");
            continue;
        }
        compare_field("mod_stars", x.file + " mod " + k + " stars", mx.stars, my.stars);
        compare_field("mod_pp", x.file + " mod " + k + " pp", mx.pp, my.pp);
    }
}
