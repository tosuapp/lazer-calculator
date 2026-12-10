using System.Collections.Generic;
using System.Linq;
using System.Threading;
using osu.Game.Beatmaps;
using osu.Game.Rulesets;
using osu.Game.Rulesets.Mods;
using osu.Game.Rulesets.UI;

namespace binding.Internal;

/// <summary>
/// A <see cref="FlatWorkingBeatmap"/> that produces the playable beatmap synchronously.
///
/// The base <see cref="WorkingBeatmap"/> implementation loads the beatmap on a thread
/// pool task (<c>TaskCreationOptions.LongRunning</c>) and blocks waiting for the
/// result. Blocking on pending tasks is not possible on single-threaded WebAssembly
/// (the wait fails with <c>PlatformNotSupportedException</c> and the beatmap getter
/// swallows the error and returns null), so this subclass performs the same
/// conversion directly against the already decoded beatmap instead.
/// </summary>
internal sealed class SyncWorkingBeatmap : FlatWorkingBeatmap
{
    internal SyncWorkingBeatmap(IBeatmap beatmap)
        : base(beatmap)
    {
        WorkingBeatmapLoad.SeedSynchronousLoad(this, beatmap);
    }

    /// <summary>
    /// The decoded beatmap. Exposed so callers do not have to use the async
    /// <see cref="WorkingBeatmap.Beatmap"/> property, which cannot complete on WebAssembly.
    /// </summary>
    internal IBeatmap ParsedBeatmap => GetBeatmap() ?? new Beatmap();

    public override IBeatmap GetPlayableBeatmap(IRulesetInfo ruleset, IReadOnlyList<Mod> mods, CancellationToken token)
    {
        // Synchronous equivalent of WorkingBeatmap.GetPlayableBeatmap: identical to
        // the base implementation except the beatmap is taken from the decoded
        // instance instead of the async load property.
        var beatmap = ParsedBeatmap;

        var rulesetInstance = ruleset.CreateInstance();

        if (rulesetInstance == null)
            throw new RulesetLoadException("Creating ruleset instance failed when attempting to create playable beatmap.");

        IBeatmapConverter converter = CreateBeatmapConverter(beatmap, rulesetInstance);

        // Check if the beatmap can be converted
        if (beatmap.HitObjects.Count > 0 && !converter.CanConvert())
            throw new BeatmapInvalidForRulesetException($"{nameof(Beatmap)} can not be converted for the ruleset (ruleset: {ruleset.InstantiationInfo}, converter: {converter}).");

        // Apply conversion mods
        foreach (var mod in mods.OfType<IApplicableToBeatmapConverter>())
        {
            token.ThrowIfCancellationRequested();
            mod.ApplyToBeatmapConverter(converter);
        }

        // Convert
        IBeatmap converted = converter.Convert(token);

        // Apply conversion mods to the result
        foreach (var mod in mods.OfType<IApplicableAfterBeatmapConversion>())
        {
            token.ThrowIfCancellationRequested();
            mod.ApplyToBeatmap(converted);
        }

        // Apply difficulty mods
        if (mods.Any(m => m is IApplicableToDifficulty))
        {
            foreach (var mod in mods.OfType<IApplicableToDifficulty>())
            {
                token.ThrowIfCancellationRequested();
                mod.ApplyToDifficulty(converted.Difficulty);
            }
        }

        var processor = rulesetInstance.CreateBeatmapProcessor(converted);

        if (processor != null)
        {
            foreach (var mod in mods.OfType<IApplicableToBeatmapProcessor>())
                mod.ApplyToBeatmapProcessor(processor);

            processor.PreProcess();
        }

        // Compute default values for hitobjects, including creating nested hitobjects in-case they're needed
        foreach (var obj in converted.HitObjects)
        {
            token.ThrowIfCancellationRequested();
            obj.ApplyDefaults(converted.ControlPointInfo, converted.Difficulty, token);
        }

        foreach (var mod in mods.OfType<IApplicableToHitObject>())
        {
            foreach (var obj in converted.HitObjects)
            {
                token.ThrowIfCancellationRequested();
                mod.ApplyToHitObject(obj);
            }
        }

        processor?.PostProcess();

        foreach (var mod in mods.OfType<IApplicableToBeatmap>())
        {
            token.ThrowIfCancellationRequested();
            mod.ApplyToBeatmap(converted);
        }

        return converted;
    }
}
