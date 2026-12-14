using System.Reflection;
using System.Runtime.InteropServices.JavaScript;
using System.Threading;
using System.Threading.Tasks;
using binding.Internal;

namespace binding;

/// <summary>
/// Bundle entry point + lifecycle exports.
/// </summary>
public static partial class WasmRuntime
{
    /// <summary>
    /// Entry point of the WebAssembly bundle. Running the entry point makes the runtime
    /// register this assembly as the entry assembly, which osu!lazer's runtime info and
    /// logger initialization require. The bundle is driven from JavaScript through the
    /// export layers, so the entry point simply waits until the runtime is shut down.
    /// </summary>
    public static async Task Main()
    {
        await Task.Delay(Timeout.Infinite).ConfigureAwait(false);
    }

    /// <summary>
    /// Reports whether the entry point has started (the runtime has registered the entry
    /// assembly). The JavaScript loader waits for this before exposing the exports.
    /// </summary>
    [JSExport] public static bool entryAssemblyReady() => Assembly.GetEntryAssembly() != null;

    /// <summary>
    /// Releases every live handle (beatmaps, gradual calculators, hit windows).
    /// </summary>
    [JSExport] public static void disposeAll() => Handles.Clear();
}
