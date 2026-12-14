using Microsoft.JavaScript.NodeApi;
using osu.Game.Rulesets.Catch.Difficulty;
using osu.Game.Rulesets.Difficulty;
using osu.Game.Rulesets.Mania.Difficulty;
using osu.Game.Rulesets.Osu.Difficulty;
using osu.Game.Rulesets.Taiko.Difficulty;
using binding.Data;

namespace binding;

[JSExport]
[method: JSExport(false)]
public class DifficultyAttrs(DifficultyAttributes inner)
{
    [JSExport(false)]
    public DifficultyAttributes Inner { get; init; } = inner;

    public DifficultyAttrsData GetData() => DifficultyAttrsData.FromAttrs(Inner);

    /// <summary>
    /// Reconstructs the ruleset's difficulty attributes from a data object
    /// produced for a beatmap of the given legacy gamemode id (mode).
    /// </summary>
    internal static DifficultyAttributes FromData(DifficultyAttrsData data, int mode) => mode switch
    {
        0 => new OsuDifficultyAttributes
        {
            StarRating = data.Stars,
            MaxCombo = data.MaxCombo,
            AimDifficulty = data.Aim,
            SpeedDifficulty = data.Speed,
            ReadingDifficulty = data.Reading,
            FlashlightDifficulty = data.Flashlight,
            SliderFactor = data.SliderFactor,
            SpeedNoteCount = data.SpeedNoteCount,
            AimDifficultSliderCount = data.AimDifficultSliderCount,
            AimTopWeightedSliderFactor = data.AimTopWeightedSliderFactor,
            AimDifficultStrainCount = data.AimDifficultStrainCount,
            SpeedDifficultStrainCount = data.SpeedDifficultStrainCount,
            HitCircleCount = data.NCircles,
            SliderCount = data.NSliders,
            SpinnerCount = data.NSpinners,
            MaximumLegacyComboScore = data.MaximumLegacyComboScore,
            NestedScorePerObject = data.NestedScorePerObject,
        },
        1 => new TaikoDifficultyAttributes
        {
            StarRating = data.Stars,
            MaxCombo = data.MaxCombo,
            StaminaDifficulty = data.Stamina,
            RhythmDifficulty = data.Rhythm,
            ColourDifficulty = data.Color,
            ReadingDifficulty = data.Reading,
            MonoStaminaFactor = data.MonoStaminaFactor,
            ConsistencyFactor = data.ConsistencyFactor,
        },
        2 => new CatchDifficultyAttributes
        {
            StarRating = data.Stars,
            MaxCombo = data.MaxCombo,
        },
        _ => new ManiaDifficultyAttributes
        {
            StarRating = data.Stars,
            MaxCombo = data.MaxCombo,
        },
    };
}
