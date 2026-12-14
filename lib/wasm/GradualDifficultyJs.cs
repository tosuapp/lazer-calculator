using System.Runtime.InteropServices.JavaScript;
using binding.Internal;

namespace binding;

/// <summary>
/// JSII export layer for the GradualDifficulty surface (mirrors the Node binding's API).
/// </summary>
/// <remarks>
/// Instance handles are opaque integers; methods are static JSII exports;
/// member names are the Node binding's JS names verbatim (see PlayBeatmapJs).
/// The containing type must be partial for the JSII source generator.
/// </remarks>
public static partial class GradualDifficultyJs
{
    [JSExport] public static bool advance(int gid) => Handles.Get<GradualDifficulty>(gid).Advance();

    [JSExport] public static int skipToTime(int gid, double time) =>
        Handles.Get<GradualDifficulty>(gid).SkipToTime(time);

    [JSExport] public static void skip(int gid, int offset) =>
        Handles.Get<GradualDifficulty>(gid).Skip(offset);

    [JSExport] public static void skipToEnd(int gid) =>
        Handles.Get<GradualDifficulty>(gid).SkipToEnd();

    [JSExport] public static double[] createDifficultyAttrs(int gid) =>
        Wire.Attrs(Handles.Get<GradualDifficulty>(gid).CreateDifficultyAttrs().GetData());

    [JSExport] public static double calculateProgressiveAccuracy(int gid, double[] score) =>
        Handles.Get<GradualDifficulty>(gid).CalculateProgressiveAccuracy(Wire.Score(score));

    [JSExport] public static double[] createProgressiveScore(int gid, double accuracy) =>
        Wire.Score(Handles.Get<GradualDifficulty>(gid).CreateProgressiveScore(accuracy));

    [JSExport] public static double[] getCurrentStrains(int gid) =>
        Wire.Strains(Handles.Get<GradualDifficulty>(gid).GetCurrentStrains());

    [JSExport] public static void dispose(int gid) => Handles.Remove(gid);
}
