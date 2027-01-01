using System.Collections.Concurrent;
using System.Diagnostics;
using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Arsenal.Application.Steam;
using Arsenal.Domain.Steam;
using Arsenal.FakeSteam;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace Arsenal.Api.Tests;

/// <summary>Tests for the Steam Intersect endpoints, calling a fake Steam over real HTTP.</summary>
public sealed class SteamIntersectEndpointsTests : IAsyncLifetime
{
    private const string LookupAddress = "/api/steam-intersect/lookup";
    private const string CommonGamesAddress = "/api/steam-intersect/common-games";

    /// <summary>Address Steam serves game icons from.</summary>
    private const string IconRoot = "https://media.steampowered.com/steamcommunity/public/images/apps";

    private readonly DirectoryInfo _webRoot = Directory.CreateTempSubdirectory("arsenal-tests-");
    private readonly List<WebApplicationFactory<Program>> _factories = [];
    private FakeSteamServer _steam = null!;

    /// <inheritdoc />
    public async ValueTask InitializeAsync()
    {
        await File.WriteAllTextAsync(
            Path.Combine(_webRoot.FullName, "404.html"), "not-found page", TestContext.Current.CancellationToken);
        _webRoot.CreateSubdirectory("steam-intersect");
        await File.WriteAllTextAsync(
            Path.Combine(_webRoot.FullName, "steam-intersect", "results.html"),
            "results page",
            TestContext.Current.CancellationToken);
        _steam = await FakeSteamServer.StartAsync();
    }

    /// <inheritdoc />
    public async ValueTask DisposeAsync()
    {
        foreach (var factory in _factories)
        {
            await factory.DisposeAsync();
        }

        await _steam.DisposeAsync();
        _webRoot.Delete(recursive: true);
    }

    [Theory]
    [InlineData(FakeSteamData.UserVanityName)]
    [InlineData(FakeSteamData.UserId)]
    [InlineData($"  https://steamcommunity.com/id/{FakeSteamData.UserVanityName}/  ")]
    [InlineData($"steamcommunity.com/profiles/{FakeSteamData.UserId}")]
    public async Task Every_kind_of_input_finds_the_user_and_their_friends(string input)
    {
        using var client = CreateClient();

        using var response = await LookupAsync(client, input);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("application/json; charset=utf-8", response.Content.Headers.ContentType?.ToString());
        AssertJsonEqual(
            $$"""
            {
              "self": {{ProfileJson("01", "Example User", 1)}},
              "friends": [
                {{ProfileJson("11", "badger", 1)}},
                {{ProfileJson("12", "Aardvark", 2)}},
                {{ProfileJson("13", "Éclair", 3)}},
                {{ProfileJson("14", "Dingo", 4)}},
                {{ProfileJson("15", "Camel", 5)}},
                {{ProfileJson("16", "Falcon", 6)}},
                {{ProfileJson("17", "Gecko", 0, offlineDuration: "3 hours")}},
                {{ProfileJson("18", "Heron", 0)}},
                {{ProfileJson("19", "Ibis", 0, offlineDuration: "1 day")}},
                {{ProfileJson("20", "Jackal", 0, offlineDuration: "just now")}},
                {{ProfileJson("21", "Koala", 0, isPrivate: true)}},
                {{ProfileJson("22", "Lemur", 0, isPrivate: true, offlineDuration: "1 day")}},
                {{ProfileJson("23", "Meerkat", 1)}},
                {{ProfileJson("24", "Newt with a display name far too long to fit on one card", 1)}}
              ]
            }
            """,
            await ReadAsync(response));
    }

    [Theory]
    [InlineData("not a valid id!!", HttpStatusCode.BadRequest, "invalid-input")]
    [InlineData("", HttpStatusCode.BadRequest, "invalid-input")]
    [InlineData(FakeSteamData.UnknownVanityName, HttpStatusCode.NotFound, "not-found")]
    [InlineData(FakeSteamData.UnknownId, HttpStatusCode.NotFound, "not-found")]
    [InlineData(FakeSteamData.PrivateListVanityName, HttpStatusCode.Forbidden, "private-list")]
    [InlineData(FakeSteamData.FailureVanityName, HttpStatusCode.BadGateway, "api-failure")]
    public async Task Failures_have_their_own_status_and_code(string input, HttpStatusCode status, string code)
    {
        using var client = CreateClient();

        using var response = await LookupAsync(client, input);

        await AssertProblemAsync(status, code, response);
    }

    [Theory]
    [InlineData("")]
    [InlineData("null")]
    [InlineData("{}")]
    [InlineData("""{"input":null}""")]
    public async Task A_missing_input_is_invalid(string body)
    {
        using var client = CreateClient();

        using var response = await PostAsync(client, body);

        await AssertProblemAsync(HttpStatusCode.BadRequest, "invalid-input", response);
    }

    [Theory]
    [InlineData("{")]
    [InlineData("""{"input":1}""")]
    public async Task A_malformed_body_is_a_bad_request(string body)
    {
        using var client = CreateClient();

        using var response = await PostAsync(client, body);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Empty(_steam.RequestedPaths);
    }

    [Fact]
    public async Task Steam_not_running_is_an_api_failure()
    {
        using var client = CreateClient();
        await _steam.DisposeAsync();

        using var response = await LookupAsync(client, FakeSteamData.UserId);

        await AssertProblemAsync(HttpStatusCode.BadGateway, "api-failure", response);
    }

    [Fact]
    public async Task A_key_steam_refuses_is_an_api_failure()
    {
        using var client = CreateClient(apiKey: "wrong-key");

        using var response = await LookupAsync(client, FakeSteamData.UserId);

        await AssertProblemAsync(HttpStatusCode.BadGateway, "api-failure", response);
    }

    [Fact]
    public async Task Without_a_key_only_steam_lookups_fail()
    {
        var logs = new LogCapture();
        using var client = CreateClient(apiKey: "", logs: logs);

        using var validInput = await LookupAsync(client, FakeSteamData.UserId);
        using var invalidInput = await LookupAsync(client, "not a valid id!!");
        using var test = await client.GetAsync("/api/test", TestContext.Current.CancellationToken);

        await AssertProblemAsync(HttpStatusCode.BadGateway, "api-failure", validInput);
        await AssertProblemAsync(HttpStatusCode.BadRequest, "invalid-input", invalidInput);
        Assert.Equal(HttpStatusCode.OK, test.StatusCode);
        Assert.Empty(_steam.RequestedPaths);
        Assert.Single(logs.Lines, line => line.Contains("STEAM_API_KEY"));
    }

    [Fact]
    public void An_address_override_elsewhere_stops_the_app_from_starting()
    {
        var error = Assert.ThrowsAny<Exception>(() => CreateClient(steamAddress: "http://localhost.example.com"));

        Assert.Contains("STEAM_API_BASE_URL", error.ToString());
    }

    [Fact]
    public async Task Repeating_a_lookup_only_fetches_the_friend_list_again()
    {
        using var client = CreateClient();

        using var first = await LookupAsync(client, FakeSteamData.UserVanityName);
        using var second = await LookupAsync(client, FakeSteamData.UserVanityName);

        Assert.Equal(await ReadAsync(first), await ReadAsync(second));
        Assert.Equal(
            [
                "/ISteamUser/ResolveVanityURL/v1/",
                "/ISteamUser/GetFriendList/v1/",
                "/ISteamUser/GetPlayerSummaries/v2/",
                "/ISteamUser/GetFriendList/v1/",
            ],
            _steam.RequestedPaths);
    }

    [Theory]
    [InlineData(FakeSteamData.UserVanityName, true, HttpStatusCode.OK)]
    [InlineData(FakeSteamData.FailureVanityName, true, HttpStatusCode.BadGateway)]
    [InlineData(FakeSteamData.PrivateListVanityName, true, HttpStatusCode.Forbidden)]
    [InlineData(FakeSteamData.UserVanityName, false, HttpStatusCode.BadGateway)]
    [InlineData("not a valid id!!", true, HttpStatusCode.BadRequest)]
    public async Task Neither_the_key_nor_personal_data_leaks(string input, bool isSteamRunning, HttpStatusCode status)
    {
        var logs = new LogCapture();
        using var client = CreateClient(logs: logs, captureEverything: true);
        if (!isSteamRunning)
        {
            await _steam.DisposeAsync();
        }

        using var response = await LookupAsync(client, input);

        Assert.Equal(status, response.StatusCode);
        Assert.DoesNotContain(FakeSteamServer.ApiKey, $"{response}{await ReadAsync(response)}");

        // Shows that the capture sees this request.
        Assert.Contains(logs.Lines, line => line.Contains(LookupAddress));
        AssertNotLogged(logs, input);
    }

    [Fact]
    public async Task Comparing_a_group_gives_the_people_their_common_games_and_who_was_left_out()
    {
        using var client = CreateClient();

        using var response = await CompareAsync(
            client,
            FakeSteamData.PrivateProfileId,
            FakeSteamData.SharedLibraryId,
            FakeSteamData.HiddenLibraryId,
            FakeSteamData.UserId,
            FakeSteamData.UnknownId,
            FakeSteamData.FailingLibraryId,
            "malformed");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("application/json; charset=utf-8", response.Content.Headers.ContentType?.ToString());
        AssertJsonEqual(
            $$"""
            {
              "profiles": [
                {{ProfileJson("12", "Aardvark", 2)}},
                {{ProfileJson("01", "Example User", 1)}}
              ],
              "games": [
                {"appId": 9000004, "name": "apple Orchard", "iconUrl": "{{IconRoot}}/9000004/apple-icon.jpg"},
                {"appId": 9000002, "name": "Éclair Bakery", "iconUrl": null},
                {"appId": 9000001, "name": "Zebra Quest", "iconUrl": "{{IconRoot}}/9000001/zebra-icon.jpg"},
                {"appId": 9000003, "name": "Mango Racer", "iconUrl": "{{IconRoot}}/9000003/mango-icon.jpg"}
              ],
              "excluded": [
                {"label": "Koala", "reason": "private"},
                {"label": "Camel", "reason": "unavailable"},
                {"label": "{{FakeSteamData.UnknownId}}", "reason": "unavailable"},
                {"label": "Falcon", "reason": "unavailable"},
                {"label": "malformed", "reason": "unavailable"}
              ]
            }
            """,
            await ReadAsync(response));
    }

    [Fact]
    public async Task People_who_share_nothing_get_an_empty_list()
    {
        using var client = CreateClient();

        using var response = await CompareAsync(client, FakeSteamData.UserId, FakeSteamData.UnsharedLibraryId);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var body = JsonDocument.Parse(await ReadAsync(response));
        Assert.Equal(2, body.RootElement.GetProperty("profiles").GetArrayLength());
        Assert.Equal(0, body.RootElement.GetProperty("games").GetArrayLength());
        Assert.Equal(0, body.RootElement.GetProperty("excluded").GetArrayLength());
    }

    [Fact]
    public async Task Nobody_readable_names_everyone()
    {
        using var client = CreateClient();

        using var response = await CompareAsync(client, FakeSteamData.PrivateProfileId, FakeSteamData.HiddenLibraryId);

        await AssertProblemAsync(HttpStatusCode.UnprocessableEntity, "none-readable", response);
        await AssertExcludedAsync(
            """[{"label": "Koala", "reason": "private"}, {"label": "Camel", "reason": "unavailable"}]""", response);
    }

    [Theory]
    [InlineData(FakeSteamServer.ApiKey, true, FakeSteamData.FailureId)]
    [InlineData("wrong-key", true, FakeSteamData.UnknownId)]
    [InlineData("", true, FakeSteamData.UnknownId)]
    [InlineData(FakeSteamServer.ApiKey, false, FakeSteamData.UnknownId)]
    public async Task Failing_to_read_profiles_names_everyone_by_id(string apiKey, bool isSteamRunning, string otherId)
    {
        using var client = CreateClient(apiKey: apiKey);
        if (!isSteamRunning)
        {
            await _steam.DisposeAsync();
        }

        using var response = await CompareAsync(client, FakeSteamData.UserId, otherId, "malformed");

        await AssertProblemAsync(HttpStatusCode.BadGateway, "api-failure", response);
        await AssertExcludedAsync(
            $$"""
            [
              {"label": "{{FakeSteamData.UserId}}", "reason": "unavailable"},
              {"label": "{{otherId}}", "reason": "unavailable"},
              {"label": "malformed", "reason": "unavailable"}
            ]
            """,
            response);
    }

    [Theory]
    [InlineData("")]
    [InlineData("null")]
    [InlineData("{}")]
    [InlineData("""{"steamIds":null}""")]
    [InlineData("""{"steamIds":[]}""")]
    [InlineData("""{"steamIds":[null,""," "]}""")]
    public async Task Comparing_nobody_is_invalid(string body)
    {
        using var client = CreateClient();

        using var response = await PostAsync(client, body, CommonGamesAddress);

        await AssertProblemAsync(HttpStatusCode.BadRequest, "invalid-input", response);
        Assert.DoesNotContain("excluded", await ReadAsync(response));
        Assert.Empty(_steam.RequestedPaths);
    }

    [Theory]
    [InlineData("{")]
    [InlineData("""{"steamIds":"1"}""")]
    [InlineData("""{"steamIds":[1]}""")]
    public async Task A_malformed_comparison_is_a_bad_request(string body)
    {
        using var client = CreateClient();

        using var response = await PostAsync(client, body, CommonGamesAddress);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Empty(_steam.RequestedPaths);
    }

    [Fact]
    public async Task More_than_100_people_can_be_compared()
    {
        using var client = CreateClient();
        string[] unknownIds = [.. Enumerable.Range(0, 120).Select(number => $"{20000000000000000 + number}")];

        using var response = await CompareAsync(
            client, [FakeSteamData.UserId, .. unknownIds, FakeSteamData.SmallLibraryId]);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var body = JsonDocument.Parse(await ReadAsync(response));
        Assert.Equal(
            [FakeSteamData.UserId, FakeSteamData.SmallLibraryId],
            body.RootElement.GetProperty("profiles").EnumerateArray()
                .Select(profile => profile.GetProperty("steamId").GetString()));
        Assert.Equal(
            unknownIds,
            body.RootElement.GetProperty("excluded").EnumerateArray()
                .Select(person => person.GetProperty("label").GetString()));
        Assert.Equal(
            [
                "/ISteamUser/GetPlayerSummaries/v2/",
                "/ISteamUser/GetPlayerSummaries/v2/",
                "/IPlayerService/GetOwnedGames/v1/",
                "/IPlayerService/GetOwnedGames/v1/",
            ],
            _steam.RequestedPaths);
    }

    [Fact]
    public async Task Repeating_a_comparison_makes_no_calls_to_steam()
    {
        using var client = CreateClient();
        string[] ids = [FakeSteamData.UserId, FakeSteamData.SharedLibraryId, FakeSteamData.HiddenLibraryId];

        using var first = await CompareAsync(client, ids);
        Assert.Equal(4, _steam.RequestedPaths.Count);
        using var second = await CompareAsync(client, ids);

        Assert.Equal(await ReadAsync(first), await ReadAsync(second));
        Assert.Equal(4, _steam.RequestedPaths.Count);
    }

    [Theory]
    [InlineData(FakeSteamData.FailingLibraryId, true, HttpStatusCode.OK)]
    [InlineData(FakeSteamData.FailureId, true, HttpStatusCode.BadGateway)]
    [InlineData(FakeSteamData.UnknownId, false, HttpStatusCode.BadGateway)]
    public async Task Comparing_leaks_neither_the_key_nor_personal_data(
        string otherId, bool isSteamRunning, HttpStatusCode status)
    {
        var logs = new LogCapture();
        using var client = CreateClient(logs: logs, captureEverything: true);
        if (!isSteamRunning)
        {
            await _steam.DisposeAsync();
        }

        using var response = await CompareAsync(
            client, FakeSteamData.UserId, FakeSteamData.SharedLibraryId, FakeSteamData.PrivateProfileId, otherId);

        Assert.Equal(status, response.StatusCode);
        Assert.DoesNotContain(FakeSteamServer.ApiKey, $"{response}{await ReadAsync(response)}");

        // Shows that the capture sees this request.
        Assert.Contains(logs.Lines, line => line.Contains(CommonGamesAddress));
        AssertNotLogged(logs, otherId);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Opening_a_shared_link_logs_no_steam_id_at_the_shipped_levels(bool captureEverything)
    {
        var logs = new LogCapture();
        using var client = CreateClient(logs: logs, captureEverything: captureEverything);

        using var response = await client.GetAsync(
            $"/steam-intersect/results?ids={FakeSteamData.UserId}", TestContext.Current.CancellationToken);

        Assert.Equal("results page", await ReadAsync(response));
        // At Trace the id does appear, which shows that the capture would catch it.
        Assert.Equal(captureEverything, logs.Lines.Any(line => line.Contains(FakeSteamData.UserId)));
    }

    [Fact]
    public async Task A_browser_that_disconnects_cancels_the_call_to_steam()
    {
        var steamClient = new WaitingSteamClient();
        using var client = CreateClient(steamClient: steamClient);
        using var browser = new CancellationTokenSource();

        var lookup = client.PostAsJsonAsync(LookupAddress, new { input = FakeSteamData.UserId }, browser.Token);
        await steamClient.Called.WaitAsync(TestContext.Current.CancellationToken);
        await browser.CancelAsync();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => lookup);
        // Only finishes when the disconnect reaches the Steam client.
        await steamClient.Cancelled.WaitAsync(TimeSpan.FromSeconds(30), TestContext.Current.CancellationToken);
    }

    /// <summary>Starts the app against the fake Steam and creates a client for it.</summary>
    /// <param name="apiKey">Value of <c>STEAM_API_KEY</c>.</param>
    /// <param name="steamAddress">Value of <c>STEAM_API_BASE_URL</c>; the fake Steam by default.</param>
    /// <param name="logs">Receives the app's logs.</param>
    /// <param name="captureEverything">Replaces the shipped log levels with Trace for everything.</param>
    /// <param name="steamClient">Replaces the app's own Steam client.</param>
    private HttpClient CreateClient(
        string apiKey = FakeSteamServer.ApiKey,
        string? steamAddress = null,
        LogCapture? logs = null,
        bool captureEverything = false,
        ISteamClient? steamClient = null)
    {
        // Production, because Development also reads the developer's own user secrets.
        var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder => builder
            .UseEnvironment("Production")
            .UseWebRoot(_webRoot.FullName)
            .UseSetting("STEAM_API_KEY", apiKey)
            .UseSetting("STEAM_API_BASE_URL", steamAddress ?? _steam.BaseAddress.ToString())
            .ConfigureTestServices(services =>
            {
                if (logs is not null)
                {
                    services.AddSingleton<ILoggerProvider>(logs);
                }

                if (steamClient is not null)
                {
                    services.AddSingleton(steamClient);
                }

                if (captureEverything)
                {
                    services.PostConfigure<LoggerFilterOptions>(options =>
                    {
                        options.Rules.Clear();
                        options.MinLevel = LogLevel.Trace;
                    });
                }
            }));
        _factories.Add(factory);
        return factory.CreateClient();
    }

    /// <summary>Looks up an identity.</summary>
    private static Task<HttpResponseMessage> LookupAsync(HttpClient client, string input) =>
        client.PostAsJsonAsync(LookupAddress, new { input }, TestContext.Current.CancellationToken);

    /// <summary>Compares the libraries of a group.</summary>
    private static Task<HttpResponseMessage> CompareAsync(HttpClient client, params string[] steamIds) =>
        client.PostAsJsonAsync(CommonGamesAddress, new { steamIds }, TestContext.Current.CancellationToken);

    /// <summary>Posts a raw JSON body, which can be empty, to the lookup or another address.</summary>
    private static Task<HttpResponseMessage> PostAsync(
        HttpClient client, string body, string address = LookupAddress) =>
        client.PostAsync(
            address,
            new StringContent(body, Encoding.UTF8, "application/json"),
            TestContext.Current.CancellationToken);

    /// <summary>Reads a response body as text.</summary>
    private static Task<string> ReadAsync(HttpResponseMessage response) =>
        response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);

    /// <summary>Checks that a response is a ProblemDetails with the given status and code.</summary>
    private static async Task AssertProblemAsync(HttpStatusCode status, string code, HttpResponseMessage response)
    {
        Assert.Equal(status, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        using var problem = JsonDocument.Parse(await ReadAsync(response));
        Assert.Equal(code, problem.RootElement.GetProperty("code").GetString());
        Assert.Equal((int)status, problem.RootElement.GetProperty("status").GetInt32());
    }

    /// <summary>Checks who a failed comparison says was left out.</summary>
    private static async Task AssertExcludedAsync(string expected, HttpResponseMessage response) =>
        AssertJsonEqual(expected, JsonNode.Parse(await ReadAsync(response))!["excluded"]!.ToJsonString());

    /// <summary>Checks that neither the key, the given input nor any made-up person was logged.</summary>
    private static void AssertNotLogged(LogCapture logs, string input)
    {
        string[] secrets =
        [
            FakeSteamServer.ApiKey,
            input,
            FakeSteamData.FailureId,
            .. FakeSteamData.People.SelectMany(person => new[] { person.SteamId, person.Name }),
        ];
        Assert.All(secrets, secret => Assert.DoesNotContain(logs.Lines, line => line.Contains(secret)));
    }

    /// <summary>Compares JSON text, ignoring only whitespace and how characters are escaped.</summary>
    private static void AssertJsonEqual(string expected, string actual) =>
        Assert.Equal(JsonNode.Parse(expected)!.ToJsonString(), JsonNode.Parse(actual)!.ToJsonString());

    /// <summary>Builds the JSON expected for a profile, from the last two digits of its made-up id.</summary>
    private string ProfileJson(
        string idEnd, string name, int personaState, bool isPrivate = false, string? offlineDuration = null)
    {
        var steamId = $"100000000000000{idEnd}";
        return JsonSerializer.Serialize(new
        {
            steamId,
            name,
            avatarUrl = new Uri(_steam.BaseAddress, $"avatars/{steamId}.svg").ToString(),
            isPrivate,
            personaState,
            offlineDuration,
        });
    }

    /// <summary>A Steam client whose friend list call only ends when it is cancelled.</summary>
    private sealed class WaitingSteamClient : ISteamClient
    {
        private readonly TaskCompletionSource _called = new(TaskCreationOptions.RunContinuationsAsynchronously);
        private readonly TaskCompletionSource _cancelled = new(TaskCreationOptions.RunContinuationsAsynchronously);

        /// <summary>Finishes when the friend list is asked for.</summary>
        public Task Called => _called.Task;

        /// <summary>Finishes when that call is cancelled.</summary>
        public Task Cancelled => _cancelled.Task;

        /// <inheritdoc />
        public async Task<SteamResult<IReadOnlyList<string>>> GetFriendIdsAsync(
            string steamId, CancellationToken cancellationToken)
        {
            await using var registration = cancellationToken.Register(_cancelled.SetResult);
            _called.SetResult();
            await Task.Delay(Timeout.Infinite, cancellationToken);
            throw new UnreachableException();
        }

        /// <inheritdoc />
        public Task<SteamResult<string?>> ResolveVanityNameAsync(
            string vanityName, CancellationToken cancellationToken) => throw new NotSupportedException();

        /// <inheritdoc />
        public Task<SteamResult<IReadOnlyList<SteamProfile>>> GetProfilesAsync(
            IReadOnlyList<string> steamIds, CancellationToken cancellationToken) => throw new NotSupportedException();

        /// <inheritdoc />
        public Task<SteamResult<IReadOnlyList<SteamGame>?>> GetOwnedGamesAsync(
            string steamId, CancellationToken cancellationToken) => throw new NotSupportedException();
    }

    /// <summary>Keeps every log line, scope and exception as text.</summary>
    private sealed class LogCapture : ILoggerProvider, ILogger
    {
        private readonly ConcurrentQueue<string> _lines = [];

        /// <summary>Everything logged so far.</summary>
        public IReadOnlyList<string> Lines => [.. _lines];

        /// <inheritdoc />
        public ILogger CreateLogger(string categoryName) => this;

        /// <inheritdoc />
        public IDisposable? BeginScope<TState>(TState state)
            where TState : notnull
        {
            _lines.Enqueue($"{state}");
            return null;
        }

        /// <inheritdoc />
        public bool IsEnabled(LogLevel logLevel) => true;

        /// <inheritdoc />
        public void Log<TState>(
            LogLevel logLevel,
            EventId eventId,
            TState state,
            Exception? exception,
            Func<TState, Exception?, string> formatter) =>
            _lines.Enqueue($"{formatter(state, exception)} {exception}");

        /// <inheritdoc />
        public void Dispose()
        {
        }
    }
}
