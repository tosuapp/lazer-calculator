using binding;
using binding.Internal;
using NUnit.Framework;
using osu.Game.Beatmaps;
using osu.Game.Beatmaps.Formats;
using osu.Game.IO;
using osu.Game.IO.Archives;
using osu.Game.Rulesets.Difficulty;
using osu.Game.Rulesets.Mods;
using osu.Game.Tests.Resources;

namespace native.Tests;

[TestFixture]
public class GradualDifficultyTests
{
    private static IEnumerable<IBeatmap> TestBeatmaps()
    {
        using var archive = new ZipArchiveReader(TestResources.GetTestBeatmapStream(true));
        var decoder = new LegacyBeatmapDecoder();
        foreach (var name in archive.Filenames)
        {
            if (!name.EndsWith(".osu")) continue;

            using var reader = new LineBufferedReader(archive.GetStream(name));
            yield return decoder.Decode(reader);
        }
    }

    private static IEnumerable<DifficultyAttributes> CalculateGradual(PlayBeatmap playBeatmap)
    {
        var gradual = playBeatmap.CreateGradualDifficulty();
        while (gradual.Advance())
        {
            yield return gradual.CreateDifficultyAttrs().Inner;
        }
    }

    private static IEnumerable<DifficultyAttributes> CalculateTimed(PlayBeatmap playBeatmap)
    {
        return playBeatmap.ruleset
            .CreateDifficultyCalculator(new FlatWorkingBeatmap(playBeatmap.Beatmap))
            .CalculateTimed(playBeatmap.Mods)
            .Select(timed => timed.Attributes);
    }

    [Test, Parallelizable(ParallelScope.Children)]
    [TestCaseSource(nameof(TestBeatmaps))]
    public void TestWithTimed(IBeatmap beatmap)
    {
        var playBeatmap = PlayBeatmap.FromBeatmap(beatmap);

        Assert.That(
            CalculateTimed(playBeatmap),
            Is.EqualTo(CalculateGradual(playBeatmap)).UsingPropertiesComparer(),
            "Difficulty does not match without mods"
        );

        var ruleset = playBeatmap.ruleset;
        var testMods = ruleset.GetModsFor(ModType.DifficultyIncrease)
            .Concat(ruleset.GetModsFor(ModType.DifficultyReduction))
            .Concat(ruleset.GetModsFor(ModType.System));

        foreach (var mod in testMods)
        {
            playBeatmap.ApplyMods([mod]);

            Assert.That(
                CalculateTimed(playBeatmap),
                Is.EqualTo(CalculateGradual(playBeatmap))
                    .UsingPropertiesComparer(config => config.Excluding("Mods")),
                $"Difficulty does not match with mod {mod.Name} ({mod.Acronym})"
            );
        }
    }

    [Test]
    public void TestSkipToEndWithObjectEndingAfterLast()
    {
        // The second note ends after the last one.
        const string content = """
            osu file format v14

            [General]
            Mode: 3

            [Difficulty]
            CircleSize:4

            [HitObjects]
            64,192,1000,1,0,0:0:0:0:
            192,192,1100,128,0,3000:0:0:0:0:
            320,192,1200,1,0,0:0:0:0:
            448,192,1300,1,0,0:0:0:0:
            64,192,1400,1,0,0:0:0:0:
            """;

        var playBeatmap = PlayBeatmap.Parse(content);
        var gradual = playBeatmap.CreateGradualDifficulty();
        gradual.SkipToEnd();

        var expected = playBeatmap.ruleset
            .CreateDifficultyCalculator(new FlatWorkingBeatmap(playBeatmap.Beatmap))
            .Calculate();

        Assert.That(gradual.CreateDifficultyAttrs().Inner.StarRating, Is.EqualTo(expected.StarRating));
    }
}