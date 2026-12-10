using System.Collections.Generic;
using osu.Game.Beatmaps.Formats;
using osu.Game.Rulesets;

namespace binding.Internal;

/// <summary>
/// Deterministic <see cref="RulesetStore"/> exposing the four official legacy
/// rulesets without reflection-based assembly scanning.
///
/// The default fallback store (<c>AssemblyRulesetStore</c>) discovers rulesets
/// by scanning loaded assemblies. In the trimmed WebAssembly bundle that
/// discovery is unreliable, the legacy <c>Mode:</c> lookup fails, and the
/// beatmap decoder silently swallows the failure (logging it instead of
/// propagating it) — every beatmap would then parse as osu!standard.
/// Registering this store from <c>PlayBeatmap</c>'s static constructor removes
/// that failure mode in both the native and WebAssembly builds.
/// </summary>
internal sealed class CalculatorRulesetStore : RulesetStore
{
    private static readonly RulesetInfo[] s_rulesetInfos =
    [
        Rulesets.osuRuleset.RulesetInfo,
        Rulesets.taikoRuleset.RulesetInfo,
        Rulesets.catchRuleset.RulesetInfo,
        Rulesets.maniaRuleset.RulesetInfo,
    ];

    public CalculatorRulesetStore()
        : base(null)
    {
    }

    public override IEnumerable<RulesetInfo> AvailableRulesets => s_rulesetInfos;
}
