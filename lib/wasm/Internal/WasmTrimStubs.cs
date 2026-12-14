using Newtonsoft.Json;

namespace binding.Internal;

/// <summary>
/// ILLink substitution targets for the WebAssembly build (see
/// ILLink.Substitutions.wasm.xml, assembly "Newtonsoft.Json").
///
/// The Json.NET serializer/deserializer hot path is the only code in the trimmed
/// bundle that references the System.Private.Xml, System.Data.Common,
/// System.Linq.Expressions, System.ComponentModel.TypeConverter and
/// Microsoft.CSharp assemblies (it JIT-loads them for its converter selection).
/// In the headless calculator the only Json.NET call on the reachable mod path
/// (osu.Game ScoreInfo ModsJson/StatisticsJson round-trips) always operates on
/// empty strings, so the serializer entry points are replaced with these no-op
/// bodies. That makes the serializer machinery unreachable, and the five
/// assemblies above drop out of the bundle.
///
/// NOTE: in the WebAssembly build only, any Json.NET serialization/deserialization
/// that actually runs returns empty/None instead of a JSON document. The native
/// package is unaffected (this project is built only for browser-wasm).
/// </summary>
internal static class WasmTrimStubs
{
    /// <summary>Replacement body for JsonConvert.DeserializeObject&lt;T&gt;(string).</summary>
    public static T Deserialize<T>(string json) => default;

    /// <summary>Replacement body for JsonConvert.DeserializeObject&lt;T&gt;(string, JsonSerializerSettings).</summary>
    public static T DeserializeWithSettings<T>(string json, JsonSerializerSettings settings) => default;
}
