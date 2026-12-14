using System.Linq;
using System.Runtime.InteropServices.JavaScript;
using binding.Internal;

namespace binding;

/// <summary>
/// JSII export layer for the HitWindows surface (mirrors the Node binding's API).
/// AllAvailableWindows returns a flat [resultCode, windowMs, ...] array.
/// </summary>
/// <remarks>
/// Instance handles are opaque integers; methods are static JSII exports;
/// member names are the Node binding's JS names verbatim (see PlayBeatmapJs).
/// The containing type must be partial for the JSII source generator.
/// </remarks>
public static partial class HitWindowsJs
{
    [JSExport] public static double[] allAvailableWindows(int wid)
    {
        var windows = Handles.Get<HitWindows>(wid).AllAvailableWindows().ToList();
        var flat = new double[windows.Count * 2];
        for (var i = 0; i < windows.Count; i++)
        {
            flat[i * 2] = (double)windows[i].Item1;
            flat[i * 2 + 1] = windows[i].Item2;
        }
        return flat;
    }

    [JSExport] public static double windowFor(int wid, int result) =>
        Handles.Get<HitWindows>(wid).WindowFor((OsuHitResult)result);

    [JSExport] public static int resultFor(int wid, double offset) =>
        (int)Handles.Get<HitWindows>(wid).ResultFor(offset);

    [JSExport] public static void dispose(int wid) => Handles.Remove(wid);
}
