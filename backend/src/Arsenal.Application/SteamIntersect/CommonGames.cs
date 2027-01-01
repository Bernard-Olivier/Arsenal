using Arsenal.Application.Steam;
using Arsenal.Domain.Steam;

namespace Arsenal.Application.SteamIntersect;

/// <summary>Finds the games a group of people all own.</summary>
/// <param name="steamClient">Client used to call Steam.</param>
public sealed class CommonGames(ISteamClient steamClient)
{
    /// <summary>Most libraries fetched at the same time for one comparison.</summary>
    public const int MaxConcurrentLibraries = 10;

    /// <summary>
    /// Compares the libraries of a group. People whose library can't be read are left out rather
    /// than failing the comparison.
    /// </summary>
    /// <param name="steamIds">
    /// SteamID64s to compare. Surrounding whitespace, blanks and duplicates are ignored. Malformed
    /// ids count as unavailable and are never sent to Steam.
    /// </param>
    /// <param name="cancellationToken">Cancels the comparison.</param>
    /// <returns>The common games and who was left out, or why nothing could be compared.</returns>
    public async Task<CommonGamesResult> CompareAsync(
        IEnumerable<string?> steamIds, CancellationToken cancellationToken)
    {
        string[] ids = [.. steamIds.Select(id => SteamIdentity.Trim(id ?? "")).Where(id => id != "").Distinct()];
        if (ids.Length == 0)
        {
            return new CommonGamesResult.Failure(CommonGamesError.InvalidInput, []);
        }

        var summaries = await steamClient.GetProfilesAsync(
            [.. ids.Where(SteamIdentity.IsSteamId64)], cancellationToken);
        if (!summaries.TryGetValue(out var profiles, out _))
        {
            return new CommonGamesResult.Failure(
                CommonGamesError.ApiFailure,
                [.. ids.Select(id => new ExcludedProfile(id, ExclusionReason.Unavailable))]);
        }

        var libraries = await GetLibrariesAsync(profiles, cancellationToken);

        var included = new List<(SteamProfile Profile, IReadOnlyList<SteamGame> Games)>();
        var excluded = new List<ExcludedProfile>();
        foreach (var id in ids)
        {
            if (!libraries.TryGetValue(id, out var library))
            {
                excluded.Add(new ExcludedProfile(id, ExclusionReason.Unavailable));
            }
            else if (!library.Result.TryGetValue(out var games, out _))
            {
                excluded.Add(new ExcludedProfile(library.Profile.Name, ExclusionReason.Unavailable));
            }
            else if (games is null)
            {
                excluded.Add(new ExcludedProfile(
                    library.Profile.Name,
                    library.Profile.IsPrivate ? ExclusionReason.Private : ExclusionReason.Unavailable));
            }
            else
            {
                included.Add((library.Profile, games));
            }
        }

        return included.Count == 0
            ? new CommonGamesResult.Failure(CommonGamesError.NoneReadable, excluded)
            : new CommonGamesResult.Success(
                [.. included.Select(person => person.Profile)],
                Intersect([.. included.Select(person => person.Games)]),
                excluded);
    }

    /// <summary>Fetches everyone's library, a limited number at a time.</summary>
    /// <param name="profiles">The people whose libraries to fetch.</param>
    /// <param name="cancellationToken">Cancels the calls.</param>
    /// <returns>Each person with the outcome of fetching their library, by SteamID64.</returns>
    private async Task<Dictionary<string, (SteamProfile Profile, SteamResult<IReadOnlyList<SteamGame>?> Result)>>
        GetLibrariesAsync(IReadOnlyList<SteamProfile> profiles, CancellationToken cancellationToken)
    {
        var results = new SteamResult<IReadOnlyList<SteamGame>?>[profiles.Count];
        await Parallel.ForAsync(
            0,
            profiles.Count,
            new ParallelOptions
            {
                MaxDegreeOfParallelism = MaxConcurrentLibraries,
                CancellationToken = cancellationToken,
            },
            async (index, token) =>
                results[index] = await steamClient.GetOwnedGamesAsync(profiles[index].SteamId, token));

        return profiles.Zip(results).ToDictionary(library => library.First.SteamId);
    }

    /// <summary>Finds the games that are in every library.</summary>
    /// <param name="libraries">The libraries, at least one.</param>
    /// <returns>The games, in the order of the first library.</returns>
    private static IReadOnlyList<SteamGame> Intersect(IReadOnlyList<IReadOnlyList<SteamGame>> libraries)
    {
        HashSet<long> commonAppIds = [.. libraries[0].Select(game => game.AppId)];
        foreach (var library in libraries.Skip(1))
        {
            commonAppIds.IntersectWith(library.Select(game => game.AppId));
        }

        // Removing an id once it is used keeps a game Steam lists twice from appearing twice.
        return [.. libraries[0].Where(game => commonAppIds.Remove(game.AppId))];
    }
}
