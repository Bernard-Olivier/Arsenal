using System.Text.RegularExpressions;

namespace Arsenal.Domain.Steam;

/// <summary>A user-entered Steam identity, classified by how it must be resolved.</summary>
public abstract partial record SteamIdentity
{
    /// <summary>
    /// The whitespace JavaScript's <c>trim()</c> removes. Plain <see cref="string.Trim()"/> differs
    /// in two characters: it also removes U+0085 and keeps U+FEFF.
    /// </summary>
    private const string Whitespace =
        "\t\n\v\f\r \u00A0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200A"
        + "\u2028\u2029\u202F\u205F\u3000\uFEFF";

    /// <summary>Only the nested records can derive from this type.</summary>
    private SteamIdentity()
    {
    }

    /// <summary>The input is already a SteamID64.</summary>
    /// <param name="SteamId">The 17-digit SteamID64.</param>
    public sealed record SteamId64(string SteamId) : SteamIdentity;

    /// <summary>The input is a vanity name that Steam still has to resolve.</summary>
    /// <param name="VanityName">The custom profile name.</param>
    public sealed record Vanity(string VanityName) : SteamIdentity;

    /// <summary>Checks whether a value is a well-formed 17-digit SteamID64.</summary>
    /// <param name="value">The text to check.</param>
    public static bool IsSteamId64(string value) => SteamId64Pattern().IsMatch(value);

    /// <summary>Removes the surrounding whitespace JavaScript's <c>trim()</c> would remove.</summary>
    /// <param name="value">The text to trim.</param>
    public static string Trim(string value) => value.AsSpan().Trim(Whitespace).ToString();

    /// <summary>
    /// Classifies user input as a Steam identity. Accepts a bare SteamID64, a bare vanity name, or
    /// a steamcommunity.com <c>/id/{vanity}</c> or <c>/profiles/{steamid64}</c> address.
    /// </summary>
    /// <param name="input">Raw text the user typed; surrounding whitespace is ignored.</param>
    /// <returns>The identity, or <see langword="null"/> when the input fits none of the accepted forms.</returns>
    public static SteamIdentity? Parse(string input)
    {
        var trimmed = Trim(input);

        var urlMatch = ProfileUrlPattern().Match(trimmed);
        if (!urlMatch.Success)
        {
            return ParseSteamId64(trimmed) ?? ParseVanityName(trimmed);
        }

        var value = urlMatch.Groups["value"].Value;
        return urlMatch.Groups["section"].Value.Equals("profiles", StringComparison.OrdinalIgnoreCase)
            ? ParseSteamId64(value)
            : ParseVanityName(value);
    }

    /// <summary>Reads a value as a SteamID64, or returns <see langword="null"/> when it isn't one.</summary>
    /// <param name="value">The text to read.</param>
    private static SteamIdentity? ParseSteamId64(string value) =>
        IsSteamId64(value) ? new SteamId64(value) : null;

    /// <summary>Reads a value as a vanity name, or returns <see langword="null"/> when it isn't a valid one.</summary>
    /// <param name="value">The text to read.</param>
    private static SteamIdentity? ParseVanityName(string value) =>
        VanityNamePattern().IsMatch(value) ? new Vanity(value) : null;

    // `\z` rather than `$`, which also matches before a final newline, and `[0-9]` rather than
    // `\d`, which also matches non-Latin digits.

    /// <summary>Matches a 17-digit SteamID64.</summary>
    [GeneratedRegex(@"^[0-9]{17}\z")]
    private static partial Regex SteamId64Pattern();

    /// <summary>Matches a valid Steam vanity (custom profile) name.</summary>
    [GeneratedRegex(@"^[A-Za-z0-9_-]{2,32}\z")]
    private static partial Regex VanityNamePattern();

    /// <summary>Matches steamcommunity.com vanity and SteamID64 profile addresses.</summary>
    [GeneratedRegex(
        @"^(?:https?://)?(?:www\.)?steamcommunity\.com/(?<section>id|profiles)/(?<value>[^/?#]+)/?\z",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex ProfileUrlPattern();
}
