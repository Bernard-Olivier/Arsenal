using Arsenal.Application.Steam;
using Arsenal.Domain.Steam;

namespace Arsenal.Application.SteamIntersect;

/// <summary>Finds a person on Steam and lists their friends.</summary>
/// <param name="steamClient">Client used to call Steam.</param>
public sealed class ProfileLookup(ISteamClient steamClient)
{
    /// <summary>Resolves user input to a person and fetches their profile and their friends' profiles.</summary>
    /// <param name="input">Raw identity text the user entered.</param>
    /// <param name="cancellationToken">Cancels the lookup.</param>
    /// <returns>The person and their friends, or why the lookup failed.</returns>
    public async Task<LookupResult> LookupAsync(string input, CancellationToken cancellationToken)
    {
        string? steamId;
        SteamError error;
        switch (SteamIdentity.Parse(input))
        {
            case SteamIdentity.SteamId64 identity:
                steamId = identity.SteamId;
                break;
            case SteamIdentity.Vanity identity:
                var resolved = await steamClient.ResolveVanityNameAsync(identity.VanityName, cancellationToken);
                if (!resolved.TryGetValue(out steamId, out error))
                {
                    return Failure(error);
                }

                if (steamId is null)
                {
                    return new LookupResult.Failure(LookupError.NotFound);
                }

                break;
            default:
                return new LookupResult.Failure(LookupError.InvalidInput);
        }

        var friends = await steamClient.GetFriendIdsAsync(steamId, cancellationToken);
        if (!friends.TryGetValue(out var friendIds, out error))
        {
            return Failure(error);
        }

        var summaries = await steamClient.GetProfilesAsync([steamId, .. friendIds], cancellationToken);
        if (!summaries.TryGetValue(out var profiles, out error))
        {
            return Failure(error);
        }

        // Steam returns nothing for ids that don't exist.
        var self = profiles.FirstOrDefault(profile => profile.SteamId == steamId);
        return self is null
            ? new LookupResult.Failure(LookupError.NotFound)
            : new LookupResult.Success(self, [.. profiles.Where(profile => profile.SteamId != steamId)]);
    }

    /// <summary>Turns a failed Steam call into a failed lookup.</summary>
    /// <param name="error">Why the Steam call failed.</param>
    private static LookupResult.Failure Failure(SteamError error) =>
        new(error == SteamError.PrivateList ? LookupError.PrivateList : LookupError.ApiFailure);
}
