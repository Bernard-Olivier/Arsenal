using System.Net;
using System.Text;
using System.Text.Json;
using Arsenal.Application.Steam;
using Arsenal.Domain.Steam;
using Arsenal.Infrastructure;
using Arsenal.Infrastructure.Caching;
using Arsenal.Infrastructure.Steam;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;

namespace Arsenal.UnitTests;

/// <summary>Tests for calling Steam, with scripted HTTP answers.</summary>
public sealed class SteamApiClientTests
{
    private const string SteamId = "10000000000000001";
    private const string VanityMatch = $$$"""{"response":{"success":1,"steamid":"{{{SteamId}}}"}}""";
    private const string EmptyFriendList = """{"friendslist":{"friends":[]}}""";

    private readonly ManualTimeProvider _time = new();

    /// <summary>The calls, to check behaviour they share.</summary>
    public static TheoryData<string> AllCalls => ["vanity", "friends", "profiles", "games"];

    [Fact]
    public async Task A_vanity_name_resolves_to_its_steam_id()
    {
        var steam = new StubSteam(VanityMatch);

        var steamId = ValueOf(await ResolveAsync(CreateClient(steam), "example-user"));

        Assert.Equal(SteamId, steamId);
        Assert.Equal(
            ["https://api.steampowered.com/ISteamUser/ResolveVanityURL/v1/?key=test-key&vanityurl=example-user"],
            steam.Requests);
    }

    [Theory]
    [InlineData("""{"response":{"success":42,"message":"No match"}}""")]
    [InlineData("""{"response":{"success":1}}""")]
    [InlineData("""{"response":{"success":1,"steamid":""}}""")]
    public async Task An_unmatched_vanity_name_gives_null_and_is_asked_again(string body)
    {
        var steam = new StubSteam(body);
        var client = CreateClient(steam);

        Assert.Null(ValueOf(await ResolveAsync(client, "nobody")));
        Assert.Null(ValueOf(await ResolveAsync(client, "nobody")));
        Assert.Equal(2, steam.Requests.Count);
    }

    [Fact]
    public async Task Resolved_vanity_names_are_reused_for_five_minutes_whatever_their_case()
    {
        var steam = new StubSteam(VanityMatch);
        var client = CreateClient(steam);

        await ResolveAsync(client, "example-user");
        _time.Advance(TimeSpan.FromMinutes(5));
        Assert.Equal(SteamId, ValueOf(await ResolveAsync(client, "Example-USER")));
        Assert.Single(steam.Requests);

        _time.Advance(TimeSpan.FromMilliseconds(1));
        await ResolveAsync(client, "example-user");
        Assert.Equal(2, steam.Requests.Count);
    }

    [Fact]
    public async Task Friend_ids_are_returned_in_steams_order()
    {
        var steam = new StubSteam(
            """
            {"friendslist":{"friends":[
              {"steamid":"222","relationship":"friend","friend_since":0},
              {"steamid":"111","relationship":"friend","friend_since":0}]}}
            """);

        Assert.Equal(["222", "111"], ValueOf(await GetFriendIdsAsync(CreateClient(steam))));
        Assert.Equal(
            [$"https://api.steampowered.com/ISteamUser/GetFriendList/v1/?key=test-key&steamid={SteamId}&relationship=friend"],
            steam.Requests);
    }

    [Theory]
    [InlineData("{}")]
    [InlineData("""{"friendslist":{}}""")]
    [InlineData(EmptyFriendList)]
    public async Task Someone_without_friends_gives_an_empty_list(string body) =>
        Assert.Empty(ValueOf(await GetFriendIdsAsync(CreateClient(new StubSteam(body)))));

    [Fact]
    public async Task Status_401_means_the_friend_list_is_private()
    {
        var steam = new StubSteam("{}", HttpStatusCode.Unauthorized);

        Assert.Equal(SteamError.PrivateList, ErrorOf(await GetFriendIdsAsync(CreateClient(steam))));
    }

    [Fact]
    public async Task Status_401_on_other_calls_is_a_failure()
    {
        var client = CreateClient(new StubSteam("{}", HttpStatusCode.Unauthorized));

        Assert.Equal(SteamError.ApiFailure, ErrorOf(await ResolveAsync(client, "example-user")));
        Assert.Equal(SteamError.ApiFailure, ErrorOf(await GetProfilesAsync(client, "111")));
        Assert.Equal(SteamError.ApiFailure, ErrorOf(await GetOwnedGamesAsync(client)));
    }

    [Fact]
    public async Task Friend_lists_are_always_fetched_again()
    {
        var steam = new StubSteam(EmptyFriendList);
        var client = CreateClient(steam);

        await GetFriendIdsAsync(client);
        await GetFriendIdsAsync(client);

        Assert.Equal(2, steam.Requests.Count);
    }

    [Theory]
    [InlineData(3, false)]
    [InlineData(1, true)]
    [InlineData(2, true)]
    public async Task Player_summaries_become_profiles(int visibility, bool isPrivate)
    {
        var steam = new StubSteam(SummariesOf([Player("111", visibility)]));

        Assert.Equal(
            [new SteamProfile("111", "player-111", "https://avatars.example/111.jpg", isPrivate, 1, 1_700_000_000)],
            ValueOf(await GetProfilesAsync(CreateClient(steam), "111")));
    }

    [Fact]
    public async Task A_missing_last_logoff_stays_unknown()
    {
        var steam = new StubSteam(
            """
            {"response":{"players":[{"steamid":"111","personaname":"player-111",
              "avatarfull":"https://avatars.example/111.jpg","communityvisibilitystate":3,"personastate":0}]}}
            """);

        Assert.Null(Assert.Single(ValueOf(await GetProfilesAsync(CreateClient(steam), "111"))).LastLogoff);
    }

    [Fact]
    public async Task Profiles_keep_the_requested_order_and_leave_out_unknown_ids()
    {
        var steam = new StubSteam(SummariesOf([Player("222"), Player("111")]));

        var profiles = ValueOf(await GetProfilesAsync(CreateClient(steam), "111", "999", "222"));

        Assert.Equal(["111", "222"], profiles.Select(profile => profile.SteamId));
    }

    [Fact]
    public async Task Asking_for_no_profiles_sends_no_request()
    {
        var steam = new StubSteam("{}");

        Assert.Empty(ValueOf(await GetProfilesAsync(CreateClient(steam))));
        Assert.Empty(steam.Requests);
    }

    [Fact]
    public async Task Profiles_are_fetched_in_batches_of_100()
    {
        string[] ids = [.. Enumerable.Range(1, 150).Select(number => $"{number}")];
        var batchSizes = new List<int>();
        var steam = new StubSteam((request, _) =>
        {
            var requested = Uri.UnescapeDataString(request.RequestUri!.Query.Split("steamids=")[1]).Split(',');
            batchSizes.Add(requested.Length);
            return Task.FromResult(Json(SummariesOf(requested.Select(id => Player(id)))));
        });

        var profiles = ValueOf(await GetProfilesAsync(CreateClient(steam), ids));

        Assert.Equal([100, 50], batchSizes);
        Assert.Equal(ids, profiles.Select(profile => profile.SteamId));
    }

    [Fact]
    public async Task Profiles_are_reused_for_five_minutes()
    {
        var steam = new StubSteam(SummariesOf([Player("111")]));
        var client = CreateClient(steam);

        await GetProfilesAsync(client, "111");
        _time.Advance(TimeSpan.FromMinutes(5));
        Assert.Single(ValueOf(await GetProfilesAsync(client, "111")));
        Assert.Single(steam.Requests);

        _time.Advance(TimeSpan.FromMilliseconds(1));
        await GetProfilesAsync(client, "111");
        Assert.Equal(2, steam.Requests.Count);
    }

    [Fact]
    public async Task Owned_games_keep_steams_order_and_get_an_icon_address()
    {
        var steam = new StubSteam(
            """
            {"response":{"game_count":4,"games":[
              {"appid":900,"name":"Example Game","img_icon_url":"abc123"},
              {"appid":100,"name":"Empty Icon","img_icon_url":""},
              {"appid":300,"name":"No Icon"},
              {"appid":200,"img_icon_url":"def456"}]}}
            """);

        Assert.Equal(
            [
                new SteamGame(
                    900,
                    "Example Game",
                    "https://media.steampowered.com/steamcommunity/public/images/apps/900/abc123.jpg"),
                new SteamGame(100, "Empty Icon", null),
                new SteamGame(300, "No Icon", null),
                new SteamGame(
                    200, "", "https://media.steampowered.com/steamcommunity/public/images/apps/200/def456.jpg"),
            ],
            ValueOf(await GetOwnedGamesAsync(CreateClient(steam)))!);
        Assert.Equal(
            [$"https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?key=test-key&steamid={SteamId}&include_appinfo=true"],
            steam.Requests);
    }

    [Fact]
    public async Task An_empty_library_is_not_a_hidden_one()
    {
        var steam = new StubSteam("""{"response":{"game_count":0,"games":[]}}""");

        Assert.Empty(ValueOf(await GetOwnedGamesAsync(CreateClient(steam)))!);
    }

    [Theory]
    [InlineData("""{"response":{"games":[{"appid":900,"name":"Example Game","img_icon_url":""}]}}""", false)]
    [InlineData("""{"response":{}}""", true)]
    public async Task Libraries_are_reused_for_five_minutes_even_when_hidden(string body, bool isHidden)
    {
        var steam = new StubSteam(body);
        var client = CreateClient(steam);

        Assert.Equal(isHidden, ValueOf(await GetOwnedGamesAsync(client)) is null);
        _time.Advance(TimeSpan.FromMinutes(5));
        Assert.Equal(isHidden, ValueOf(await GetOwnedGamesAsync(client)) is null);
        Assert.Single(steam.Requests);

        _time.Advance(TimeSpan.FromMilliseconds(1));
        await GetOwnedGamesAsync(client);
        Assert.Equal(2, steam.Requests.Count);
    }

    [Theory]
    [MemberData(nameof(AllCalls))]
    public async Task An_error_status_is_a_failure_and_is_not_cached(string call)
    {
        var steam = new StubSteam("{}", HttpStatusCode.InternalServerError);
        var client = CreateClient(steam);

        Assert.Equal(SteamError.ApiFailure, await ErrorOfCallAsync(client, call));
        Assert.Equal(SteamError.ApiFailure, await ErrorOfCallAsync(client, call));
        Assert.Equal(2, steam.Requests.Count);
    }

    [Theory]
    [MemberData(nameof(AllCalls))]
    public async Task Unreadable_answers_are_failures(string call)
    {
        foreach (var body in new[] { "<html>", "", "null", "[]" })
        {
            Assert.Equal(SteamError.ApiFailure, await ErrorOfCallAsync(CreateClient(new StubSteam(body)), call));
        }
    }

    [Theory]
    [InlineData("vanity", "{}")]
    [InlineData("vanity", """{"response":null}""")]
    [InlineData("friends", """{"friendslist":{"friends":[{}]}}""")]
    [InlineData("profiles", """{"response":{}}""")]
    [InlineData("profiles", """{"response":{"players":[{"steamid":"111"}]}}""")]
    [InlineData("profiles", """{"response":{"players":[null]}}""")]
    [InlineData("games", "{}")]
    [InlineData("games", """{"response":{"games":[{}]}}""")]
    public async Task Answers_without_the_expected_parts_are_failures(string call, string body) =>
        Assert.Equal(SteamError.ApiFailure, await ErrorOfCallAsync(CreateClient(new StubSteam(body)), call));

    [Theory]
    [MemberData(nameof(AllCalls))]
    public async Task A_timeout_is_a_failure(string call)
    {
        var steam = new StubSteam(async (_, cancellationToken) =>
        {
            await Task.Delay(Timeout.Infinite, cancellationToken);
            return Json("{}");
        });

        Assert.Equal(
            SteamError.ApiFailure,
            await ErrorOfCallAsync(CreateClient(steam, timeout: TimeSpan.FromMilliseconds(50)), call));
    }

    [Theory]
    [MemberData(nameof(AllCalls))]
    public async Task Exceptions_are_failures(string call)
    {
        foreach (var exception in new Exception[] { new HttpRequestException("down"), new InvalidTimeZoneException() })
        {
            var steam = new StubSteam((_, _) => throw exception);

            Assert.Equal(SteamError.ApiFailure, await ErrorOfCallAsync(CreateClient(steam), call));
        }
    }

    [Fact]
    public async Task Cancellation_by_the_caller_is_not_a_failure()
    {
        using var cancellation = new CancellationTokenSource();
        var steam = new StubSteam(async (_, cancellationToken) =>
        {
            await cancellation.CancelAsync();
            await Task.Delay(Timeout.Infinite, cancellationToken);
            return Json("{}");
        });

        await Assert.ThrowsAnyAsync<OperationCanceledException>(
            () => CreateClient(steam).GetFriendIdsAsync(SteamId, cancellation.Token));
    }

    [Theory]
    [MemberData(nameof(AllCalls))]
    public async Task Without_a_key_every_call_fails_and_sends_nothing(string call)
    {
        var steam = new StubSteam("{}");

        Assert.Equal(SteamError.ApiFailure, await ErrorOfCallAsync(CreateClient(steam, apiKey: null), call));
        Assert.Empty(steam.Requests);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("  ")]
    public void Blank_settings_count_as_not_set(string? value)
    {
        var options = ReadOptions(apiKey: value, baseAddress: value);

        Assert.Null(options.ApiKey);
        Assert.Equal(new Uri("https://api.steampowered.com"), options.BaseAddress);
    }

    [Theory]
    [InlineData("http://127.0.0.1:5198")]
    [InlineData("http://localhost:5198")]
    [InlineData("https://localhost:5198")]
    [InlineData("http://[::1]:5198")]
    public void The_steam_address_can_move_to_this_machine(string address) =>
        Assert.Equal(new Uri(address), ReadOptions("test-key", address).BaseAddress);

    [Theory]
    [InlineData("https://example.com")]
    [InlineData("http://localhost.example.com")]
    [InlineData("http://127.0.0.1.example.com")]
    [InlineData("http://127.0.0.1@example.com")]
    [InlineData("http://0.0.0.0:5198")]
    [InlineData("http://192.168.0.1")]
    [InlineData("ftp://localhost")]
    [InlineData("file:///tmp")]
    [InlineData("localhost:5198")]
    [InlineData("/steam")]
    public void The_steam_address_cannot_move_elsewhere(string address)
    {
        var configuration = Configuration("test-key", address);

        var error = Assert.Throws<InvalidOperationException>(
            () => new ServiceCollection().AddInfrastructure(configuration));

        Assert.Contains("STEAM_API_BASE_URL", error.Message);
    }

    /// <summary>Builds a client with an empty cache that talks to the stand-in.</summary>
    private SteamApiClient CreateClient(StubSteam steam, string? apiKey = "test-key", TimeSpan? timeout = null)
    {
        var options = ReadOptions(apiKey, baseAddress: null);
        var httpClient = new HttpClient(steam)
        {
            BaseAddress = options.BaseAddress,
            Timeout = timeout ?? TimeSpan.FromSeconds(30),
        };
        return new SteamApiClient(
            httpClient, new InMemoryCache(_time), options, NullLogger<SteamApiClient>.Instance);
    }

    /// <summary>Reads the Steam settings from a configuration holding the given values.</summary>
    private static SteamApiOptions ReadOptions(string? apiKey, string? baseAddress) =>
        SteamApiOptions.FromConfiguration(Configuration(apiKey, baseAddress));

    /// <summary>Builds a configuration holding the given Steam settings.</summary>
    private static IConfiguration Configuration(string? apiKey, string? baseAddress) =>
        new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["STEAM_API_KEY"] = apiKey,
                ["STEAM_API_BASE_URL"] = baseAddress,
            })
            .Build();

    /// <summary>Resolves a vanity name.</summary>
    private static Task<SteamResult<string?>> ResolveAsync(SteamApiClient client, string vanityName) =>
        client.ResolveVanityNameAsync(vanityName, TestContext.Current.CancellationToken);

    /// <summary>Fetches the friends of the made-up user.</summary>
    private static Task<SteamResult<IReadOnlyList<string>>> GetFriendIdsAsync(SteamApiClient client) =>
        client.GetFriendIdsAsync(SteamId, TestContext.Current.CancellationToken);

    /// <summary>Fetches profiles.</summary>
    private static Task<SteamResult<IReadOnlyList<SteamProfile>>> GetProfilesAsync(
        SteamApiClient client, params string[] steamIds) =>
        client.GetProfilesAsync(steamIds, TestContext.Current.CancellationToken);

    /// <summary>Fetches the library of the made-up user.</summary>
    private static Task<SteamResult<IReadOnlyList<SteamGame>?>> GetOwnedGamesAsync(SteamApiClient client) =>
        client.GetOwnedGamesAsync(SteamId, TestContext.Current.CancellationToken);

    /// <summary>Makes one of <see cref="AllCalls"/>, which must fail, and returns the reason.</summary>
    private static async Task<SteamError> ErrorOfCallAsync(SteamApiClient client, string call) => call switch
    {
        "vanity" => ErrorOf(await ResolveAsync(client, "example-user")),
        "friends" => ErrorOf(await GetFriendIdsAsync(client)),
        "profiles" => ErrorOf(await GetProfilesAsync(client, "111")),
        "games" => ErrorOf(await GetOwnedGamesAsync(client)),
        _ => throw new ArgumentOutOfRangeException(nameof(call)),
    };

    /// <summary>Gets the value of a result that must be a success.</summary>
    private static T ValueOf<T>(SteamResult<T> result)
    {
        Assert.True(result.TryGetValue(out var value, out _));
        return value;
    }

    /// <summary>Gets the error of a result that must be a failure.</summary>
    private static SteamError ErrorOf<T>(SteamResult<T> result)
    {
        Assert.False(result.TryGetValue(out _, out var error));
        return error;
    }

    /// <summary>Builds a raw player summary.</summary>
    private static object Player(string id, int visibility = 3) => new
    {
        steamid = id,
        personaname = $"player-{id}",
        avatarfull = $"https://avatars.example/{id}.jpg",
        communityvisibilitystate = visibility,
        personastate = 1,
        lastlogoff = 1_700_000_000,
    };

    /// <summary>Builds the body of a player summaries response.</summary>
    private static string SummariesOf(IEnumerable<object> players) =>
        JsonSerializer.Serialize(new { response = new { players } });

    /// <summary>Builds a JSON response.</summary>
    private static HttpResponseMessage Json(string body, HttpStatusCode status = HttpStatusCode.OK) =>
        new(status) { Content = new StringContent(body, Encoding.UTF8, "application/json") };

    /// <summary>Stands in for Steam's HTTP server and records the addresses requested.</summary>
    private sealed class StubSteam(
        Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> respond) : HttpMessageHandler
    {
        /// <summary>Gives the same answer to every request.</summary>
        public StubSteam(string body, HttpStatusCode status = HttpStatusCode.OK)
            : this((_, _) => Task.FromResult(Json(body, status)))
        {
        }

        /// <summary>Full address of every request, in order.</summary>
        public List<string> Requests { get; } = [];

        /// <inheritdoc />
        protected override Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Requests.Add(request.RequestUri!.AbsoluteUri);
            return respond(request, cancellationToken);
        }
    }
}
