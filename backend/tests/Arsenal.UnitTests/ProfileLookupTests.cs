using Arsenal.Application.Steam;
using Arsenal.Application.SteamIntersect;
using Arsenal.Domain.Steam;

namespace Arsenal.UnitTests;

/// <summary>Tests for finding a person and their friends, with a stand-in for the Steam client.</summary>
public sealed class ProfileLookupTests
{
    private const string SelfId = "10000000000000001";

    private readonly StubSteamClient _client = new();

    [Fact]
    public async Task Unreadable_input_is_invalid_and_never_reaches_steam()
    {
        Assert.Equal(new LookupResult.Failure(LookupError.InvalidInput), await LookupAsync("not a valid id!!"));
        Assert.Empty(_client.Calls);
    }

    [Fact]
    public async Task A_vanity_name_is_resolved_before_fetching_friends()
    {
        Assert.IsType<LookupResult.Success>(await LookupAsync("example-user"));
        Assert.Equal(
            ["vanity example-user", $"friends {SelfId}", $"profiles {SelfId},111,222"],
            _client.Calls);
    }

    [Fact]
    public async Task A_steam_id_needs_no_resolving()
    {
        Assert.IsType<LookupResult.Success>(await LookupAsync(SelfId));
        Assert.Equal([$"friends {SelfId}", $"profiles {SelfId},111,222"], _client.Calls);
    }

    [Fact]
    public async Task An_unknown_vanity_name_is_not_found()
    {
        _client.VanityMatch = SteamResult<string?>.Success(null);

        Assert.Equal(new LookupResult.Failure(LookupError.NotFound), await LookupAsync("nobody"));
    }

    [Fact]
    public async Task Self_and_friends_are_returned_separately()
    {
        var success = Assert.IsType<LookupResult.Success>(await LookupAsync(SelfId));

        Assert.Equal(Profile(SelfId), success.Self);
        Assert.Equal([Profile("111"), Profile("222")], success.Friends);
    }

    [Fact]
    public async Task An_id_without_a_profile_is_not_found()
    {
        _client.Profiles = _ => SteamResult<IReadOnlyList<SteamProfile>>.Success([]);

        Assert.Equal(new LookupResult.Failure(LookupError.NotFound), await LookupAsync(SelfId));
    }

    [Theory]
    [InlineData(SteamError.PrivateList, LookupError.PrivateList)]
    [InlineData(SteamError.ApiFailure, LookupError.ApiFailure)]
    public async Task A_failed_friend_list_call_fails_the_lookup(SteamError error, LookupError expected)
    {
        _client.Friends = SteamResult<IReadOnlyList<string>>.Failure(error);

        Assert.Equal(new LookupResult.Failure(expected), await LookupAsync(SelfId));
    }

    [Fact]
    public async Task A_failed_vanity_call_fails_the_lookup()
    {
        _client.VanityMatch = SteamResult<string?>.Failure(SteamError.ApiFailure);

        Assert.Equal(new LookupResult.Failure(LookupError.ApiFailure), await LookupAsync("example-user"));
    }

    [Fact]
    public async Task A_failed_profiles_call_fails_the_lookup()
    {
        _client.Profiles = _ => SteamResult<IReadOnlyList<SteamProfile>>.Failure(SteamError.ApiFailure);

        Assert.Equal(new LookupResult.Failure(LookupError.ApiFailure), await LookupAsync(SelfId));
    }

    [Fact]
    public async Task Privacy_flags_are_kept()
    {
        _client.Profiles = ids => SteamResult<IReadOnlyList<SteamProfile>>.Success(
            [.. ids.Select(id => Profile(id) with { IsPrivate = id == "222" })]);

        var success = Assert.IsType<LookupResult.Success>(await LookupAsync(SelfId));

        Assert.False(success.Friends.Single(friend => friend.SteamId == "111").IsPrivate);
        Assert.True(success.Friends.Single(friend => friend.SteamId == "222").IsPrivate);
    }

    /// <summary>Runs a lookup against the stand-in client.</summary>
    private Task<LookupResult> LookupAsync(string input) =>
        new ProfileLookup(_client).LookupAsync(input, TestContext.Current.CancellationToken);

    /// <summary>Builds a public, online profile.</summary>
    private static SteamProfile Profile(string steamId) =>
        new(steamId, $"player-{steamId}", $"https://avatars.example/{steamId}.jpg", false, 1, 1_700_000_000);

    /// <summary>A Steam client with settable answers that records how it was called.</summary>
    private sealed class StubSteamClient : ISteamClient
    {
        /// <summary>Every call made, in order.</summary>
        public List<string> Calls { get; } = [];

        /// <summary>Answer to resolving a vanity name.</summary>
        public SteamResult<string?> VanityMatch { get; set; } = SteamResult<string?>.Success(SelfId);

        /// <summary>Answer to fetching friends.</summary>
        public SteamResult<IReadOnlyList<string>> Friends { get; set; } =
            SteamResult<IReadOnlyList<string>>.Success(["111", "222"]);

        /// <summary>Answer to fetching profiles, given the requested ids.</summary>
        public Func<IReadOnlyList<string>, SteamResult<IReadOnlyList<SteamProfile>>> Profiles { get; set; } =
            ids => SteamResult<IReadOnlyList<SteamProfile>>.Success([.. ids.Select(Profile)]);

        /// <inheritdoc />
        public Task<SteamResult<string?>> ResolveVanityNameAsync(
            string vanityName, CancellationToken cancellationToken)
        {
            Calls.Add($"vanity {vanityName}");
            return Task.FromResult(VanityMatch);
        }

        /// <inheritdoc />
        public Task<SteamResult<IReadOnlyList<string>>> GetFriendIdsAsync(
            string steamId, CancellationToken cancellationToken)
        {
            Calls.Add($"friends {steamId}");
            return Task.FromResult(Friends);
        }

        /// <inheritdoc />
        public Task<SteamResult<IReadOnlyList<SteamProfile>>> GetProfilesAsync(
            IReadOnlyList<string> steamIds, CancellationToken cancellationToken)
        {
            Calls.Add($"profiles {string.Join(",", steamIds)}");
            return Task.FromResult(Profiles(steamIds));
        }

        /// <inheritdoc />
        public Task<SteamResult<IReadOnlyList<SteamGame>?>> GetOwnedGamesAsync(
            string steamId, CancellationToken cancellationToken) => throw new NotSupportedException();
    }
}
