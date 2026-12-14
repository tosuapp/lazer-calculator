using Microsoft.JavaScript.NodeApi;
using osu.Game.Rulesets.Difficulty;
using osu.Game.Rulesets.Osu.Difficulty;
using osu.Game.Rulesets.Taiko.Difficulty;

namespace binding.Data;

[JSExport]
public readonly struct DifficultyAttrsData
{
    #region Common values
    public required double Stars { get; init; }

    public required int MaxCombo { get; init; }
    #endregion

    #region osu!
    public double Aim { get; init; }
    public double Speed { get; init; }
    public double Flashlight { get; init; }
    public double SliderFactor { get; init; }
    public double SpeedNoteCount { get; init; }
    public double AimDifficultSliderCount { get; init; }
    public double AimTopWeightedSliderFactor { get; init; }
    public double AimDifficultStrainCount { get; init; }
    public double SpeedDifficultStrainCount { get; init; }
    public int NCircles { get; init; }
    public int NSliders { get; init; }
    public int NSpinners { get; init; }
    public double MaximumLegacyComboScore { get; init; }
    public double NestedScorePerObject { get; init; }
    #endregion

    #region osu! and osu!taiko
    public double Reading { get; init; }
    #endregion

    #region osu!taiko
    public double Stamina { get; init; }
    public double Rhythm { get; init; }
    public double Color { get; init; }
    public double MonoStaminaFactor { get; init; }
    public double ConsistencyFactor { get; init; }
    #endregion

    #region osu!catch
    #endregion
    #region osu!mania
    #endregion


    private static DifficultyAttrsData FromMod(OsuDifficultyAttributes attrs) => new()
    {
        Stars = attrs.StarRating,
        MaxCombo = attrs.MaxCombo,
        Aim = attrs.AimDifficulty,
        Speed = attrs.SpeedDifficulty,
        Reading = attrs.ReadingDifficulty,
        Flashlight = attrs.FlashlightDifficulty,
        SliderFactor = attrs.SliderFactor,
        SpeedNoteCount = attrs.SpeedNoteCount,
        AimDifficultSliderCount = attrs.AimDifficultSliderCount,
        AimTopWeightedSliderFactor = attrs.AimTopWeightedSliderFactor,
        AimDifficultStrainCount = attrs.AimDifficultStrainCount,
        SpeedDifficultStrainCount = attrs.SpeedDifficultStrainCount,
        MaximumLegacyComboScore = attrs.MaximumLegacyComboScore,
        NestedScorePerObject = attrs.NestedScorePerObject,

        NCircles = attrs.HitCircleCount,
        NSliders = attrs.SliderCount,
        NSpinners = attrs.SpinnerCount,
    };

    private static DifficultyAttrsData FromMod(TaikoDifficultyAttributes attrs) => new()
    {
        Stars = attrs.StarRating,
        MaxCombo = attrs.MaxCombo,
        Stamina = attrs.StaminaDifficulty,
        Rhythm = attrs.RhythmDifficulty,
        Color = attrs.ColourDifficulty,
        Reading = attrs.ReadingDifficulty,
        MonoStaminaFactor = attrs.MonoStaminaFactor,
        ConsistencyFactor = attrs.ConsistencyFactor,
    };

    internal static DifficultyAttrsData FromAttrs(DifficultyAttributes attrs) => attrs switch
    {
        OsuDifficultyAttributes mod => FromMod(mod),
        TaikoDifficultyAttributes mod => FromMod(mod),

        _ => new()
        {
            Stars = attrs.StarRating,
            MaxCombo = attrs.MaxCombo,
        }
    };
}
