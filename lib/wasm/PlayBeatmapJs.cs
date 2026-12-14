using System;
using System.Linq;
using System.Runtime.InteropServices.JavaScript;
using binding.Internal;

namespace binding;

/// <summary>
/// JSII export layer for the PlayBeatmap surface (mirrors the Node binding's API).
/// </summary>
/// <remarks>
/// Instance handles are opaque integers; methods are static JSII exports.
/// Member names are the Node binding's JS names verbatim: the JSII source
/// generator preserves C# member names, while the NodeApi generator
/// lowercases the leading letter of each C# name, so this layer carries the
/// lowercase form directly to keep the two JS APIs named the same.
/// The containing type must be partial for the JSII source generator.
/// </remarks>
public static partial class PlayBeatmapJs
{
    [JSExport] public static int parse(string content) => Handles.Alloc(PlayBeatmap.Parse(content));

    [JSExport] public static int mode(int id) => Handles.Get<PlayBeatmap>(id).Mode;

    [JSExport] public static void applyMods(int id, JSObject[] mods) =>
        Handles.Get<PlayBeatmap>(id).ApplyMods(mods.Select(Wire.Mod).ToArray());

    [JSExport] public static bool isModsRankable(int id, JSObject[]? mods) =>
        Handles.Get<PlayBeatmap>(id).IsModsRankable(mods is null ? null : mods.Select(Wire.Mod).ToArray());

    [JSExport] public static int convert(int id, int gameMode)
    {
        var converted = Handles.Get<PlayBeatmap>(id).Convert(gameMode)
            ?? throw new ArgumentException($"Invalid game mode {gameMode}.");
        return Handles.Alloc(converted);
    }

    [JSExport] public static double[] getOriginalBeatmapDifficulty(int id) =>
        Wire.Difficulty(Handles.Get<PlayBeatmap>(id).GetOriginalBeatmapDifficulty());

    [JSExport] public static double[] getBeatmapDifficulty(int id) =>
        Wire.Difficulty(Handles.Get<PlayBeatmap>(id).GetBeatmapDifficulty());

    [JSExport] public static int createGradualDifficulty(int id) =>
        Handles.Alloc(Handles.Get<PlayBeatmap>(id).CreateGradualDifficulty());

    [JSExport] public static double[] calculatePerformance(int id, double[] attrs, double[] score)
    {
        var beatmap = Handles.Get<PlayBeatmap>(id);
        var difficultyAttrs = new DifficultyAttrs(DifficultyAttrs.FromData(Wire.Attrs(attrs), beatmap.Mode));
        return Wire.Performance(beatmap.CalculatePerformance(difficultyAttrs, Wire.Score(score)));
    }

    [JSExport] public static double[] createScore(int id, double accuracy) =>
        Wire.Score(Handles.Get<PlayBeatmap>(id).CreateScore(accuracy));

    [JSExport] public static double calculateAccuracy(int id, double[] score) =>
        Handles.Get<PlayBeatmap>(id).CalculateAccuracy(Wire.Score(score));

    [JSExport] public static int createHitWindows(int id) =>
        Handles.Alloc(Handles.Get<PlayBeatmap>(id).CreateHitWindows());

    [JSExport] public static void dispose(int id) => Handles.Remove(id);
}
