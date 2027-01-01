using System.Globalization;

namespace Arsenal.Domain.Steam;

/// <summary>Describes how long ago someone went offline.</summary>
public static class OfflineDuration
{
    /// <summary>Unit names with their length in seconds, longest first.</summary>
    private static readonly (string Label, long Seconds)[] Units =
    [
        ("year", 60 * 60 * 24 * 365),
        ("month", 60 * 60 * 24 * 30),
        ("day", 60 * 60 * 24),
        ("hour", 60 * 60),
        ("minute", 60),
    ];

    /// <summary>
    /// Formats the time since a logoff as, for example, "3 hours" or "1 day". Rounds down to the
    /// largest whole unit; anything under a minute, or in the future, is "just now".
    /// </summary>
    /// <param name="lastLogoff">Unix time in seconds of the last logoff.</param>
    /// <param name="now">The current time.</param>
    public static string Format(long lastLogoff, DateTimeOffset now)
    {
        var elapsedSeconds = now.ToUnixTimeSeconds() - lastLogoff;

        foreach (var (label, seconds) in Units)
        {
            var value = elapsedSeconds / seconds;
            if (value >= 1)
            {
                return string.Create(CultureInfo.InvariantCulture, $"{value} {label}{(value == 1 ? "" : "s")}");
            }
        }

        return "just now";
    }
}
