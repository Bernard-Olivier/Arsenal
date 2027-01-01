using System.Collections.Concurrent;
using Arsenal.Application.Steam;
using Arsenal.Application.SteamIntersect;
using Arsenal.Domain.Steam;

namespace Arsenal.UnitTests;

/// <summary>Tests for comparing game libraries, with a stand-in for the Steam client.</summary>
public sealed class CommonGamesTests
{
    private const string FirstId = "10000000000000001";
    private const string SecondId = "10000000000000002";
    private const string ThirdId = "10000000000000003";

    private readonly StubSteamClient _client = new();

    [Fact]
    public async Task Games_everyone_owns_are_found_in_the_order_of_the_first_library()
    {
        _client.Libraries[FirstId] = Library(30, 10, 40, 20);
        _client.Libraries[SecondId] = Library(10, 20, 30);
        _client.Libraries[ThirdId] = Library(20, 30, 50);

        var success = await CompareSuccessfullyAsync(FirstId, SecondId, ThirdId);

        Assert.Equal([Game(30), Game(20)], success.Games);
        Assert.Empty(success.Excluded);
    }

    [Fact]
    public async Task A_private_profile_with_a_hidden_library_is_private()
    {
        _client.PrivateIds.Add(SecondId);
        _client.Libraries[SecondId] = Hidden;

        var success = await CompareSuccessfullyAsync(FirstId, SecondId);

        Assert.Equal([new ExcludedProfile($"player-{SecondId}", ExclusionReason.Private)], success.Excluded);
        Assert.Equal([Profile(FirstId)], success.Profiles);
    }

    [Fact]
    public async Task A_public_profile_with_a_hidden_library_is_unavailable()
    {
        _client.Libraries[SecondId] = Hidden;

        var success = await CompareSuccessfullyAsync(FirstId, SecondId);

        Assert.Equal([new ExcludedProfile($"player-{SecondId}", ExclusionReason.Unavailable)], success.Excluded);
    }

    [Fact]
    public async Task An_id_without_a_profile_is_unavailable_under_its_raw_id()
    {
        _client.UnknownIds.Add(SecondId);

        var success = await CompareSuccessfullyAsync(FirstId, SecondId);

        Assert.Equal([new ExcludedProfile(SecondId, ExclusionReason.Unavailable)], success.Excluded);
        Assert.Equal([FirstId], _client.LibraryCalls);
    }

    [Fact]
    public async Task Nobody_readable_is_a_failure_naming_everyone()
    {
        _client.UnknownIds.Add(FirstId);
        _client.Libraries[SecondId] = Hidden;

        var failure = await FailToCompareAsync(FirstId, SecondId);

        Assert.Equal(CommonGamesError.NoneReadable, failure.Error);
        Assert.Equal(
            [
                new ExcludedProfile(FirstId, ExclusionReason.Unavailable),
                new ExcludedProfile($"player-{SecondId}", ExclusionReason.Unavailable),
            ],
            failure.Excluded);
    }

    [Fact]
    public async Task A_failed_profiles_call_is_a_failure_naming_everyone_by_raw_id()
    {
        _client.ProfilesFail = true;

        var failure = await FailToCompareAsync(FirstId, "malformed", SecondId);

        Assert.Equal(CommonGamesError.ApiFailure, failure.Error);
        Assert.Equal(
            [
                new ExcludedProfile(FirstId, ExclusionReason.Unavailable),
                new ExcludedProfile("malformed", ExclusionReason.Unavailable),
                new ExcludedProfile(SecondId, ExclusionReason.Unavailable),
            ],
            failure.Excluded);
        Assert.Empty(_client.LibraryCalls);
    }

    [Fact]
    public async Task A_failed_library_call_leaves_that_person_out_and_keeps_the_rest()
    {
        _client.Libraries[SecondId] = SteamResult<IReadOnlyList<SteamGame>?>.Failure(SteamError.ApiFailure);

        var success = await CompareSuccessfullyAsync(FirstId, SecondId, ThirdId);

        Assert.Equal([new ExcludedProfile($"player-{SecondId}", ExclusionReason.Unavailable)], success.Excluded);
        Assert.Equal([Profile(FirstId), Profile(ThirdId)], success.Profiles);
        Assert.Equal([Game(10)], success.Games);
    }

    [Theory]
    [InlineData(20)]
    [InlineData]
    public async Task Sharing_nothing_is_a_success_without_games(params int[] otherLibrary)
    {
        _client.Libraries[SecondId] = Library(otherLibrary);

        var success = await CompareSuccessfullyAsync(FirstId, SecondId);

        Assert.Empty(success.Games);
        Assert.Empty(success.Excluded);
        Assert.Equal([Profile(FirstId), Profile(SecondId)], success.Profiles);
    }

    [Fact]
    public async Task Profiles_and_exclusions_keep_the_requested_order()
    {
        string[] ids = [.. Enumerable.Range(1, 40).Select(number => $"{20000000000000040 - number}")];
        foreach (var id in ids.Where((_, index) => index % 2 == 1))
        {
            _client.Libraries[id] = Hidden;
        }

        var success = await CompareSuccessfullyAsync(ids);

        Assert.Equal(ids.Where((_, index) => index % 2 == 0), success.Profiles.Select(profile => profile.SteamId));
        Assert.Equal(
            ids.Where((_, index) => index % 2 == 1).Select(id => $"player-{id}"),
            success.Excluded.Select(person => person.Label));
    }

    [Theory]
    [InlineData("1")]
    [InlineData("example-user")]
    [InlineData("10000000000000002,10000000000000003")]
    [InlineData("1000000000000000\u0662")]
    public async Task Malformed_ids_are_unavailable_and_never_reach_steam(string malformedId)
    {
        var success = await CompareSuccessfullyAsync(malformedId, FirstId);

        Assert.Equal([new ExcludedProfile(malformedId, ExclusionReason.Unavailable)], success.Excluded);
        Assert.Equal([FirstId], _client.ProfileCalls);
        Assert.Equal([FirstId], _client.LibraryCalls);
    }

    [Fact]
    public async Task Spaces_blanks_and_duplicates_are_ignored()
    {
        var success = await CompareSuccessfullyAsync($" {FirstId}", "", null, SecondId, "  ", $"{FirstId}\uFEFF", "x", " x");

        Assert.Equal([Profile(FirstId), Profile(SecondId)], success.Profiles);
        Assert.Equal([new ExcludedProfile("x", ExclusionReason.Unavailable)], success.Excluded);
        Assert.Equal([$"{FirstId},{SecondId}"], _client.ProfileCalls);
        Assert.Equal(2, _client.LibraryCalls.Count);
    }

    [Fact]
    public async Task No_ids_at_all_is_invalid()
    {
        foreach (var ids in new string?[][] { [], [null, "", " "] })
        {
            var failure = await FailToCompareAsync(ids);

            Assert.Equal(CommonGamesError.InvalidInput, failure.Error);
            Assert.Empty(failure.Excluded);
        }

        Assert.Empty(_client.ProfileCalls);
    }

    [Fact]
    public async Task A_game_listed_twice_appears_once()
    {
        _client.Libraries[FirstId] = Library(10, 20, 10);

        Assert.Equal([Game(10), Game(20)], (await CompareSuccessfullyAsync(FirstId)).Games);
    }

    [Fact]
    public async Task At_most_ten_libraries_are_fetched_at_once()
    {
        _client.Gate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var comparison = CompareSuccessfullyAsync(
            [.. Enumerable.Range(0, 25).Select(number => $"{20000000000000000 + number}")]);

        await _client.TenRunning.WaitAsync(TimeSpan.FromSeconds(30), TestContext.Current.CancellationToken);
        // Gives an eleventh call time to start.
        await Task.Delay(100, TestContext.Current.CancellationToken);
        Assert.Equal(10, _client.LibraryCalls.Count);
        _client.Gate.SetResult();

        Assert.Equal(25, (await comparison).Profiles.Count);
        Assert.Equal(10, _client.MostRunning);
    }

    [Fact]
    public async Task Cancelling_stops_the_comparison_and_starts_no_more_calls()
    {
        using var cancellation = new CancellationTokenSource();
        _client.Gate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var comparison = new CommonGames(_client).CompareAsync(
            Enumerable.Range(0, 25).Select(number => $"{20000000000000000 + number}"), cancellation.Token);

        await _client.TenRunning.WaitAsync(TimeSpan.FromSeconds(30), TestContext.Current.CancellationToken);
        await cancellation.CancelAsync();

        // The timeout stops the test from hanging if cancelling has no effect.
        await Assert.ThrowsAnyAsync<OperationCanceledException>(
            () => comparison.WaitAsync(TimeSpan.FromSeconds(30), TestContext.Current.CancellationToken));
        Assert.Equal(10, _client.LibraryCalls.Count);
    }

    /// <summary>Compares libraries against the stand-in client, which must succeed.</summary>
    private async Task<CommonGamesResult.Success> CompareSuccessfullyAsync(params string?[] steamIds) =>
        Assert.IsType<CommonGamesResult.Success>(await CompareAsync(steamIds));

    /// <summary>Compares libraries against the stand-in client, which must fail.</summary>
    private async Task<CommonGamesResult.Failure> FailToCompareAsync(params string?[] steamIds) =>
        Assert.IsType<CommonGamesResult.Failure>(await CompareAsync(steamIds));

    /// <summary>Compares libraries against the stand-in client.</summary>
    private Task<CommonGamesResult> CompareAsync(string?[] steamIds) =>
        new CommonGames(_client).CompareAsync(steamIds, TestContext.Current.CancellationToken);

    /// <summary>A library Steam doesn't show.</summary>
    private static SteamResult<IReadOnlyList<SteamGame>?> Hidden =>
        SteamResult<IReadOnlyList<SteamGame>?>.Success(null);

    /// <summary>Builds a library from app ids.</summary>
    private static SteamResult<IReadOnlyList<SteamGame>?> Library(params int[] appIds) =>
        SteamResult<IReadOnlyList<SteamGame>?>.Success([.. appIds.Select(Game)]);

    /// <summary>Builds a game.</summary>
    private static SteamGame Game(int appId) => new(appId, $"Game {appId}", $"https://icons.example/{appId}.jpg");

    /// <summary>Builds a public, online profile.</summary>
    private static SteamProfile Profile(string steamId) =>
        new(steamId, $"player-{steamId}", $"https://avatars.example/{steamId}.jpg", false, 1, 1_700_000_000);

    /// <summary>A Steam client with settable answers that records how it was called.</summary>
    private sealed class StubSteamClient : ISteamClient
    {
        private readonly Lock _lock = new();
        private readonly TaskCompletionSource _tenRunning = new(TaskCreationOptions.RunContinuationsAsynchronously);
        private int _running;

        /// <summary>The ids of each profiles call, joined with commas.</summary>
        public List<string> ProfileCalls { get; } = [];

        /// <summary>The ids whose library was asked for.</summary>
        public ConcurrentQueue<string> LibraryCalls { get; } = [];

        /// <summary>Makes the profiles call fail.</summary>
        public bool ProfilesFail { get; set; }

        /// <summary>Ids Steam has no profile for.</summary>
        public HashSet<string> UnknownIds { get; } = [];

        /// <summary>Ids whose profile is private.</summary>
        public HashSet<string> PrivateIds { get; } = [];

        /// <summary>Libraries by id; anyone else owns game 10.</summary>
        public Dictionary<string, SteamResult<IReadOnlyList<SteamGame>?>> Libraries { get; } = [];

        /// <summary>When set, library calls wait for it.</summary>
        public TaskCompletionSource? Gate { get; set; }

        /// <summary>Finishes when ten library calls are running.</summary>
        public Task TenRunning => _tenRunning.Task;

        /// <summary>Most library calls that ever ran at the same time.</summary>
        public int MostRunning { get; private set; }

        /// <inheritdoc />
        public Task<SteamResult<IReadOnlyList<SteamProfile>>> GetProfilesAsync(
            IReadOnlyList<string> steamIds, CancellationToken cancellationToken)
        {
            ProfileCalls.Add(string.Join(",", steamIds));
            return Task.FromResult(ProfilesFail
                ? SteamResult<IReadOnlyList<SteamProfile>>.Failure(SteamError.ApiFailure)
                : SteamResult<IReadOnlyList<SteamProfile>>.Success(
                    [
                        .. steamIds
                            .Where(id => !UnknownIds.Contains(id))
                            .Select(id => Profile(id) with { IsPrivate = PrivateIds.Contains(id) }),
                    ]));
        }

        /// <inheritdoc />
        public async Task<SteamResult<IReadOnlyList<SteamGame>?>> GetOwnedGamesAsync(
            string steamId, CancellationToken cancellationToken)
        {
            LibraryCalls.Enqueue(steamId);
            lock (_lock)
            {
                MostRunning = Math.Max(MostRunning, ++_running);
                if (_running == 10)
                {
                    _tenRunning.TrySetResult();
                }
            }

            if (Gate is not null)
            {
                await Gate.Task.WaitAsync(cancellationToken);
            }

            lock (_lock)
            {
                _running--;
            }

            return Libraries.GetValueOrDefault(steamId, Library(10));
        }

        /// <inheritdoc />
        public Task<SteamResult<string?>> ResolveVanityNameAsync(
            string vanityName, CancellationToken cancellationToken) => throw new NotSupportedException();

        /// <inheritdoc />
        public Task<SteamResult<IReadOnlyList<string>>> GetFriendIdsAsync(
            string steamId, CancellationToken cancellationToken) => throw new NotSupportedException();
    }
}
