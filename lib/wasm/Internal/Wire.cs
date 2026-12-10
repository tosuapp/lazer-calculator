using System.Collections.Generic;
using System.Linq;
using System.Runtime.InteropServices.JavaScript;
using System.Text.Json;
using System.Text.Json.Serialization;
using binding;
using binding.Data;

namespace binding.Internal;

/// <summary>
/// Wire formats shared with the JS adapter (lib/shared/wasm-jsii-loader.mjs).
/// The JSII source generator only supports primitive/JSObject types as export
/// signatures (arbitrary managed objects are rejected at compile time and
/// object proxies expose no readable properties on the JS side), so DTOs
/// cross the boundary as flat typed arrays with fixed layouts.
/// </summary>
internal static class Wire
{
    // BeatmapDifficultyData: [overallDifficulty, circleSize, approachRate, drainRate]
    public static double[] Difficulty(BeatmapDifficultyData d) =>
        [d.OverallDifficulty, d.CircleSize, d.ApproachRate, d.DrainRate];

    // ScoreInfoData (20 values, in order):
    // 0 totalScore, 1 isLegacyScore (0/1), 2 accuracy, 3 maxCombo, 4 sliderEndHits,
    // 5 comboBreaks, 6 ignoreHits, 7 ignoreMisses, 8 largeBonuses, 9 smallBonuses,
    // 10 largeTickHits, 11 largeTickMisses, 12 smallTickHits, 13 smallTickMisses,
    // 14 perfects, 15 greats, 16 goods, 17 oks, 18 mehs, 19 misses
    public static double[] Score(ScoreInfoData s) =>
    [
        s.TotalScore, s.IsLegacyScore ? 1 : 0, s.Accuracy, s.MaxCombo, s.SliderEndHits,
        s.ComboBreaks, s.IgnoreHits, s.IgnoreMisses, s.LargeBonuses, s.SmallBonuses,
        s.LargeTickHits, s.LargeTickMisses, s.SmallTickHits, s.SmallTickMisses,
        s.Perfects, s.Greats, s.Goods, s.Oks, s.Mehs, s.Misses,
    ];

    public static ScoreInfoData Score(double[] w) => new()
    {
        TotalScore = (long)w[0],
        IsLegacyScore = w[1] != 0,
        Accuracy = w[2],
        MaxCombo = (int)w[3],
        SliderEndHits = (int)w[4],
        ComboBreaks = (int)w[5],
        IgnoreHits = (int)w[6],
        IgnoreMisses = (int)w[7],
        LargeBonuses = (int)w[8],
        SmallBonuses = (int)w[9],
        LargeTickHits = (int)w[10],
        LargeTickMisses = (int)w[11],
        SmallTickHits = (int)w[12],
        SmallTickMisses = (int)w[13],
        Perfects = (int)w[14],
        Greats = (int)w[15],
        Goods = (int)w[16],
        Oks = (int)w[17],
        Mehs = (int)w[18],
        Misses = (int)w[19],
    };

    // DifficultyAttrsData (22 values, in order):
    // 0 stars, 1 maxCombo, 2 aim, 3 speed, 4 flashlight, 5 sliderFactor,
    // 6 speedNoteCount, 7 aimDifficultSliderCount, 8 aimTopWeightedSliderFactor,
    // 9 aimDifficultStrainCount, 10 speedDifficultStrainCount, 11 nCircles,
    // 12 nSliders, 13 nSpinners, 14 maximumLegacyComboScore, 15 nestedScorePerObject,
    // 16 reading, 17 stamina, 18 rhythm, 19 color, 20 monoStaminaFactor,
    // 21 consistencyFactor
    public static double[] Attrs(DifficultyAttrsData d) =>
    [
        d.Stars, d.MaxCombo, d.Aim, d.Speed, d.Flashlight, d.SliderFactor, d.SpeedNoteCount,
        d.AimDifficultSliderCount, d.AimTopWeightedSliderFactor, d.AimDifficultStrainCount,
        d.SpeedDifficultStrainCount, d.NCircles, d.NSliders, d.NSpinners,
        d.MaximumLegacyComboScore, d.NestedScorePerObject, d.Reading, d.Stamina, d.Rhythm,
        d.Color, d.MonoStaminaFactor, d.ConsistencyFactor,
    ];

    public static DifficultyAttrsData Attrs(double[] w) => new()
    {
        Stars = w[0],
        MaxCombo = (int)w[1],
        Aim = w[2],
        Speed = w[3],
        Flashlight = w[4],
        SliderFactor = w[5],
        SpeedNoteCount = w[6],
        AimDifficultSliderCount = w[7],
        AimTopWeightedSliderFactor = w[8],
        AimDifficultStrainCount = w[9],
        SpeedDifficultStrainCount = w[10],
        NCircles = (int)w[11],
        NSliders = (int)w[12],
        NSpinners = (int)w[13],
        MaximumLegacyComboScore = w[14],
        NestedScorePerObject = w[15],
        Reading = w[16],
        Stamina = w[17],
        Rhythm = w[18],
        Color = w[19],
        MonoStaminaFactor = w[20],
        ConsistencyFactor = w[21],
    };

    // PerformanceAttrsData (10 values, in order):
    // 0 pp, 1 aim, 2 flashlight, 3 speed, 4 reading, 5 accuracy, 6 effectiveMissCount,
    // 7 estimatedUnstableRate, 8 speedDeviation, 9 ppDifficulty
    public static double[] Performance(PerformanceAttrsData p) =>
        [p.Pp, p.Aim, p.Flashlight, p.Speed, p.Reading, p.Accuracy, p.EffectiveMissCount, p.EstimatedUnstableRate, p.SpeedDeviation, p.PpDifficulty];

    // StrainsData: for each of the 10 skills (in order) emit
    // [peakCount, sectionLength, peaks...]; a skill that does not apply to the
    // ruleset emits [0, 0] and no peaks.
    public static double[] Strains(StrainsData s)
    {
        var skills = new[]
        {
            PeakEntry.Create(s.Aim), PeakEntry.Create(s.AimWithoutSliders), PeakEntry.Create(s.Flashlight),
            PeakEntry.Create(s.Speed), PeakEntry.Create(s.Reading), PeakEntry.Create(s.Color),
            PeakEntry.Create(s.Rhythm), PeakEntry.Create(s.Stamina), PeakEntry.Create(s.Movement), PeakEntry.Create(s.Strains),
        };
        var total = skills.Sum(k => k is null ? 2 : k.Count + 2);
        var flat = new double[total];
        var i = 0;
        foreach (var skill in skills)
        {
            if (skill is null)
            {
                flat[i++] = 0;
                flat[i++] = 0;
            }
            else
            {
                flat[i++] = skill.Count;
                flat[i++] = skill.SectionLength;
                for (var k = 0; k < skill.Count; k++)
                {
                    flat[i++] = skill.Peaks[k];
                }
            }
        }
        return flat;
    }

    private sealed class PeakEntry
    {
        public double[] Peaks { get; }
        public int SectionLength { get; }
        public int Count => Peaks.Length;

        private PeakEntry(PeakStrains strains)
        {
            Peaks = strains.Value.ToArray();
            SectionLength = strains.SectionLength;
        }

        public static PeakEntry? Create(PeakStrains strains) =>
            strains.Value.IsEmpty ? null : new PeakEntry(strains);
    }

    public static LazerMod Mod(JSObject o) => new()
    {
        Acronym = o.GetPropertyAsString("Acronym") ?? "",
        // Mod settings keys are arbitrary, and JSObject cannot enumerate keys from the
        // managed side, so the adapter ships settings as a JSON string parsed by the
        // source-generated context.
        Settings = ParseSettings(o.GetPropertyAsString("SettingsJson")),
    };

    private static Dictionary<string, object> ParseSettings(string? json)
    {
        if (string.IsNullOrEmpty(json))
        {
            return new Dictionary<string, object>();
        }

        var parsed = JsonSerializer.Deserialize<ModSettingsJson>(json, SettingsJsonContext.Default.ModSettingsJson);
        var settings = parsed?.Settings;
        return settings is null
            ? new Dictionary<string, object>()
            : settings.Where(kv => kv.Value is not null).ToDictionary(kv => kv.Key, kv => kv.Value!);
    }
}

/// <summary>
/// Payload for the mod settings JSON string.
/// </summary>
internal sealed class ModSettingsJson
{
    public Dictionary<string, object?> Settings { get; set; } = new();
}

[JsonSerializable(typeof(ModSettingsJson))]
internal partial class SettingsJsonContext : JsonSerializerContext
{
}
