using Arsenal.Domain.Steam;

namespace Arsenal.UnitTests;

/// <summary>Tests for the text describing how long ago someone went offline.</summary>
public sealed class OfflineDurationTests
{
    private const long Now = 1_700_100_000;
    private const long Minute = 60;
    private const long Hour = 60 * Minute;
    private const long Day = 24 * Hour;

    [Theory]
    [InlineData(0, "just now")]
    [InlineData(30, "just now")]
    [InlineData(59, "just now")]
    [InlineData(Minute, "1 minute")]
    [InlineData(Hour - 1, "59 minutes")]
    [InlineData(Hour, "1 hour")]
    [InlineData(3 * Hour, "3 hours")]
    [InlineData(2 * Day, "2 days")]
    [InlineData(2 * Day + 23 * Hour, "2 days")]
    [InlineData(30 * Day, "1 month")]
    [InlineData(364 * Day, "12 months")]
    [InlineData(365 * Day, "1 year")]
    [InlineData(800 * Day, "2 years")]
    public void Rounds_down_to_the_largest_whole_unit(long secondsAgo, string expected) =>
        Assert.Equal(expected, OfflineDuration.Format(Now - secondsAgo, DateTimeOffset.FromUnixTimeSeconds(Now)));

    [Theory]
    [InlineData(60)]
    [InlineData(2 * Day)]
    public void A_logoff_in_the_future_is_just_now(long secondsAhead) =>
        Assert.Equal("just now", OfflineDuration.Format(Now + secondsAhead, DateTimeOffset.FromUnixTimeSeconds(Now)));
}
