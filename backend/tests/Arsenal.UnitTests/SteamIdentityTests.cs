using Arsenal.Domain.Steam;

namespace Arsenal.UnitTests;

/// <summary>Tests for reading user input as a Steam identity.</summary>
public sealed class SteamIdentityTests
{
    private const string SteamId = "10000000000000001";

    [Fact]
    public void A_17_digit_id_is_a_steam_id() => Assert.True(SteamIdentity.IsSteamId64(SteamId));

    [Theory]
    [InlineData("1000000000000001")]
    [InlineData("100000000000000001")]
    [InlineData("1000000000000000a")]
    [InlineData("example-user")]
    [InlineData("10000000000000001\n")]
    [InlineData("１０００００００００００００００１")]
    [InlineData("١٠٠٠٠٠٠٠٠٠٠٠٠٠٠٠١")]
    public void Anything_else_is_not_a_steam_id(string value) => Assert.False(SteamIdentity.IsSteamId64(value));

    [Theory]
    [InlineData(SteamId)]
    [InlineData($"  {SteamId}  ")]
    [InlineData($"\t{SteamId}\n")]
    [InlineData($"https://steamcommunity.com/profiles/{SteamId}")]
    [InlineData($"http://www.steamcommunity.com/profiles/{SteamId}/")]
    [InlineData($"HTTPS://SteamCommunity.com/Profiles/{SteamId}")]
    public void Reads_a_steam_id(string input) =>
        Assert.Equal(new SteamIdentity.SteamId64(SteamId), SteamIdentity.Parse(input));

    [Theory]
    [InlineData("example-user")]
    [InlineData("\uFEFFexample-user\uFEFF")]
    [InlineData("\u00A0\u2003\u2028example-user\u3000\v\f\r\n")]
    [InlineData("https://steamcommunity.com/id/example-user/")]
    [InlineData("steamcommunity.com/id/example-user")]
    [InlineData("STEAMCOMMUNITY.COM/ID/example-user")]
    public void Reads_a_vanity_name(string input) =>
        Assert.Equal(new SteamIdentity.Vanity("example-user"), SteamIdentity.Parse(input));

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("\uFEFF")]
    [InlineData("\u0085example-user")]
    [InlineData("example-user\u0085")]
    [InlineData("https://steamcommunity.com/profiles/notanid")]
    [InlineData("https://steamcommunity.com/id/example-user?tab=1")]
    [InlineData("https://steamcommunity.com/id/example-user/games")]
    [InlineData("https://example.com/id/example-user")]
    [InlineData("has spaces in it")]
    [InlineData("emoji😀name")]
    [InlineData("a")]
    [InlineData("a-name-that-is-33-characters-long")]
    [InlineData("example\nuser")]
    [InlineData("https://steamcommunity.com/id/example-user\n/")]
    [InlineData("https://steamcommunity.com/profiles/10000000000000001\n/")]
    [InlineData("https://steamcommunity.com/profiles/１０００００００００００００００１")]
    public void Rejects_anything_else(string input) => Assert.Null(SteamIdentity.Parse(input));
}
