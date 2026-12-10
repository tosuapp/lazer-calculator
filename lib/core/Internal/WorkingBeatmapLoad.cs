using System.Reflection;
using System.Threading.Tasks;
using osu.Game.Beatmaps;

namespace binding.Internal;

/// <summary>
/// Patches the asynchronous beatmap load of vendored <see cref="WorkingBeatmap"/>
/// implementations so that the beatmap is available synchronously.
/// </summary>
/// <remarks>
/// <see cref="WorkingBeatmap.Beatmap"/> loads its beatmap on a thread pool task
/// (<see cref="TaskCreationOptions.LongRunning"/>) and blocks waiting for the
/// result. On single-threaded WebAssembly a pending task can never be waited on
/// (the wait fails with <c>PlatformNotSupportedException</c>, which the getter
/// swallows and turns into a null beatmap).
///
/// The private <c>beatmapLoadTask</c> field is seeded with an already completed
/// task in the constructors of the working beatmap subclasses used by this
/// package, so every code path that reads <see cref="WorkingBeatmap.Beatmap"/>
/// gets the decoded beatmap immediately.
/// </remarks>
internal static class WorkingBeatmapLoad
{
    /// <summary>
    /// Replaces the working beatmap's load task with a completed task that yields
    /// the given beatmap.
    /// </summary>
    public static void SeedSynchronousLoad(WorkingBeatmap workingBeatmap, IBeatmap beatmap)
    {
        var field = typeof(WorkingBeatmap).GetField(
            "beatmapLoadTask",
            BindingFlags.NonPublic | BindingFlags.Instance);
        field?.SetValue(workingBeatmap, Task.FromResult(beatmap));
    }
}
