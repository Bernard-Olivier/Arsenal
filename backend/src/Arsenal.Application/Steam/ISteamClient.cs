using Arsenal.Domain.Steam;

namespace Arsenal.Application.Steam;

/// <summary>The Steam calls the tools need. Failures are returned, not thrown.</summary>
public interface ISteamClient
{
    /// <summary>Resolves a vanity name to a SteamID64.</summary>
    /// <param name="vanityName">The custom profile name; upper and lower case are the same.</param>
    /// <param name="cancellationToken">Cancels the call.</param>
    /// <returns>The SteamID64, or <see langword="null"/> when no profile has that name.</returns>
    Task<SteamResult<string?>> ResolveVanityNameAsync(string vanityName, CancellationToken cancellationToken);

    /// <summary>Fetches the SteamID64s of a person's friends.</summary>
    /// <param name="steamId">The person's SteamID64.</param>
    /// <param name="cancellationToken">Cancels the call.</param>
    /// <returns>
    /// The friends, empty when there are none, or <see cref="SteamError.PrivateList"/> when the
    /// list is not visible.
    /// </returns>
    Task<SteamResult<IReadOnlyList<string>>> GetFriendIdsAsync(string steamId, CancellationToken cancellationToken);

    /// <summary>Fetches the profiles of any number of people.</summary>
    /// <param name="steamIds">SteamID64s to look up.</param>
    /// <param name="cancellationToken">Cancels the call.</param>
    /// <returns>Profiles in the order of <paramref name="steamIds"/>, leaving out ids Steam doesn't know.</returns>
    Task<SteamResult<IReadOnlyList<SteamProfile>>> GetProfilesAsync(
        IReadOnlyList<string> steamIds, CancellationToken cancellationToken);

    /// <summary>Fetches the games a person owns.</summary>
    /// <param name="steamId">The person's SteamID64.</param>
    /// <param name="cancellationToken">Cancels the call.</param>
    /// <returns>
    /// The games, empty when there are none, or <see langword="null"/> when the library is hidden.
    /// </returns>
    Task<SteamResult<IReadOnlyList<SteamGame>?>> GetOwnedGamesAsync(
        string steamId, CancellationToken cancellationToken);
}
