using System;
using System.Collections.Generic;

namespace binding.Internal;

/// <summary>
/// Opaque handle table for live core instances (beatmaps, gradual calculators, hit windows).
/// </summary>
internal static class Handles
{
    private static readonly Dictionary<int, object> Items = new();
    private static int Next = 1;

    public static int Alloc<T>(T item)
    {
        var id = Next++;
        Items[id] = item;
        return id;
    }

    public static T Get<T>(int id) =>
        Items.TryGetValue(id, out var item) ? (T)item! : throw new ArgumentException($"Unknown handle id {id}.");

    public static void Remove(int id) => Items.Remove(id);

    public static void Clear() => Items.Clear();
}
