using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Arsenal.Application.Steam;
using Arsenal.Domain.Steam;
using Arsenal.Infrastructure.Caching;
using Microsoft.Extensions.Logging;

namespace Arsenal.Infrastructure.Steam;

/// <summary>
/// Calls the Steam Web API. Vanity names, profiles and game libraries are reused for <see cref="CacheDuration"/>;
/// failures and friend lists never are.
/// </summary>
/// <param name="httpClient">HTTP client whose base address is the Steam Web API.</param>
/// <param name="cache">Holds Steam's answers.</param>
/// <param name="options">Supplies the API key.</param>
/// <param name="logger">Receives failures, without anything that identifies a person or reveals the key.</param>
public sealed partial class SteamApiClient(
    HttpClient httpClient, ICache cache, SteamApiOptions options, ILogger<SteamApiClient> logger) : ISteamClient
{
    /// <summary>How long Steam's answers are reused.</summary>
    public static readonly TimeSpan CacheDuration = TimeSpan.FromMinutes(5);

    /// <summary>Most ids Steam accepts in one GetPlayerSummaries call.</summary>
    public const int ProfilesBatchSize = 100;

    /// <summary>Address Steam serves game icons from.</summary>
    private const string IconBaseUrl = "https://media.steampowered.com/steamcommunity/public/images/apps";

    /// <summary>Rejects nulls where the response models don't allow them.</summary>
    private static readonly JsonSerializerOptions JsonOptions = new() { RespectNullableAnnotations = true };

    /// <inheritdoc />
    public async Task<SteamResult<string?>> ResolveVanityNameAsync(
        string vanityName, CancellationToken cancellationToken)
    {
        var cacheKey = $"steam:vanity:{vanityName.ToLowerInvariant()}";
        if (cache.TryGet<string>(cacheKey, out var cached))
        {
            return SteamResult<string?>.Success(cached);
        }

        var result = await GetAsync<ResolveVanityResponse, string?>(
            "/ISteamUser/ResolveVanityURL/v1/",
            $"vanityurl={Uri.EscapeDataString(vanityName)}",
            // An empty id counts as no match.
            body => body.Response is { Success: 1, SteamId.Length: > 0 } match ? match.SteamId : null,
            cancellationToken);

        if (result.TryGetValue(out var steamId, out _) && steamId is not null)
        {
            cache.Set(cacheKey, steamId, CacheDuration);
        }

        return result;
    }

    /// <summary>
    /// Fetches the SteamID64s of a person's friends. Not cached, so newly added friends appear on
    /// the next lookup.
    /// </summary>
    /// <inheritdoc />
    public Task<SteamResult<IReadOnlyList<string>>> GetFriendIdsAsync(
        string steamId, CancellationToken cancellationToken) =>
        GetAsync<FriendListResponse, IReadOnlyList<string>>(
            "/ISteamUser/GetFriendList/v1/",
            $"steamid={Uri.EscapeDataString(steamId)}&relationship=friend",
            body => [.. (body.FriendsList?.Friends ?? []).Select(friend => friend.SteamId)],
            cancellationToken,
            privateListStatus: HttpStatusCode.Unauthorized);

    /// <inheritdoc />
    public async Task<SteamResult<IReadOnlyList<SteamProfile>>> GetProfilesAsync(
        IReadOnlyList<string> steamIds, CancellationToken cancellationToken)
    {
        var profilesById = new Dictionary<string, SteamProfile>();
        foreach (var batch in steamIds.Chunk(ProfilesBatchSize))
        {
            var result = await GetProfilesBatchAsync(batch, cancellationToken);
            if (!result.TryGetValue(out var profiles, out _))
            {
                return result;
            }

            foreach (var profile in profiles)
            {
                profilesById[profile.SteamId] = profile;
            }
        }

        return SteamResult<IReadOnlyList<SteamProfile>>.Success(
            [.. steamIds.Select(id => profilesById.GetValueOrDefault(id)).OfType<SteamProfile>()]);
    }

    /// <inheritdoc />
    public async Task<SteamResult<IReadOnlyList<SteamGame>?>> GetOwnedGamesAsync(
        string steamId, CancellationToken cancellationToken)
    {
        var cacheKey = $"steam:owned-games:{steamId}";
        if (cache.TryGet<IReadOnlyList<SteamGame>?>(cacheKey, out var cached))
        {
            return SteamResult<IReadOnlyList<SteamGame>?>.Success(cached);
        }

        var result = await GetAsync<OwnedGamesResponse, IReadOnlyList<SteamGame>?>(
            "/IPlayerService/GetOwnedGames/v1/",
            $"steamid={Uri.EscapeDataString(steamId)}&include_appinfo=true",
            body => body.Response.Games is { } ownedGames ? [.. ownedGames.Select(ToGame)] : null,
            cancellationToken);

        // A hidden library is cached too, as null.
        if (result.TryGetValue(out var games, out _))
        {
            cache.Set(cacheKey, games, CacheDuration);
        }

        return result;
    }

    /// <summary>Fetches and caches one batch of profiles.</summary>
    /// <param name="steamIds">At most <see cref="ProfilesBatchSize"/> SteamID64s.</param>
    /// <param name="cancellationToken">Cancels the call.</param>
    private async Task<SteamResult<IReadOnlyList<SteamProfile>>> GetProfilesBatchAsync(
        string[] steamIds, CancellationToken cancellationToken)
    {
        var joinedIds = string.Join(',', steamIds);
        var cacheKey = $"steam:players:{joinedIds}";
        if (cache.TryGet<IReadOnlyList<SteamProfile>>(cacheKey, out var cached))
        {
            return SteamResult<IReadOnlyList<SteamProfile>>.Success(cached);
        }

        var result = await GetAsync<PlayerSummariesResponse, IReadOnlyList<SteamProfile>>(
            "/ISteamUser/GetPlayerSummaries/v2/",
            $"steamids={Uri.EscapeDataString(joinedIds)}",
            body => [.. body.Response.Players.Select(ToProfile)],
            cancellationToken);

        if (result.TryGetValue(out var profiles, out _))
        {
            cache.Set(cacheKey, profiles, CacheDuration);
        }

        return result;
    }

    /// <summary>Converts a player summary to a profile. Any visibility other than 3 (public) counts as private.</summary>
    /// <param name="player">Steam's summary.</param>
    private static SteamProfile ToProfile(PlayerSummary player) => new(
        player.SteamId,
        player.PersonaName,
        player.AvatarFull,
        IsPrivate: player.CommunityVisibilityState != 3,
        player.PersonaState,
        player.LastLogoff);

    /// <summary>Converts an owned game, working out the address of its icon.</summary>
    /// <param name="game">Steam's entry.</param>
    private static SteamGame ToGame(OwnedGame game) => new(
        game.AppId,
        game.Name ?? "",
        string.IsNullOrEmpty(game.IconHash) ? null : $"{IconBaseUrl}/{game.AppId}/{game.IconHash}.jpg");

    /// <summary>Sends one GET request to Steam and converts its JSON answer.</summary>
    /// <typeparam name="TBody">Shape of the response body.</typeparam>
    /// <typeparam name="TValue">What the caller needs from it.</typeparam>
    /// <param name="path">Endpoint path.</param>
    /// <param name="query">Encoded query string without the API key, which is added here.</param>
    /// <param name="convert">Picks the value out of the body.</param>
    /// <param name="cancellationToken">Cancels the call.</param>
    /// <param name="privateListStatus">Status that means the friend list is private.</param>
    /// <returns>The value, or why the call failed. Only cancellation by the caller is thrown.</returns>
    private async Task<SteamResult<TValue>> GetAsync<TBody, TValue>(
        string path,
        string query,
        Func<TBody, TValue> convert,
        CancellationToken cancellationToken,
        HttpStatusCode? privateListStatus = null)
        where TBody : class
    {
        // The app warns about a missing key once, at startup.
        if (options.ApiKey is null)
        {
            return SteamResult<TValue>.Failure(SteamError.ApiFailure);
        }

        try
        {
            using var response = await httpClient.GetAsync(
                new Uri($"{path}?key={Uri.EscapeDataString(options.ApiKey)}&{query}", UriKind.Relative),
                cancellationToken);

            if (response.StatusCode == privateListStatus)
            {
                return SteamResult<TValue>.Failure(SteamError.PrivateList);
            }

            if (!response.IsSuccessStatusCode)
            {
                LogFailedStatus(path, (int)response.StatusCode);
                return SteamResult<TValue>.Failure(SteamError.ApiFailure);
            }

            var body = await response.Content.ReadFromJsonAsync<TBody>(JsonOptions, cancellationToken)
                ?? throw new JsonException();
            return SteamResult<TValue>.Success(convert(body));
        }
        catch (Exception exception) when (!cancellationToken.IsCancellationRequested)
        {
            // Only the type: the exception's text could hold the address, and with it the key.
            LogException(path, exception.GetType().Name);
            return SteamResult<TValue>.Failure(SteamError.ApiFailure);
        }
    }

    /// <summary>Logs that Steam answered with an error status.</summary>
    /// <param name="path">Endpoint path, without the query string.</param>
    /// <param name="statusCode">The HTTP status.</param>
    [LoggerMessage(LogLevel.Warning, "Steam answered {Path} with status {StatusCode}")]
    private partial void LogFailedStatus(string path, int statusCode);

    /// <summary>Logs that a call to Steam failed without a usable answer.</summary>
    /// <param name="path">Endpoint path, without the query string.</param>
    /// <param name="exceptionType">Type name of the exception.</param>
    [LoggerMessage(LogLevel.Warning, "Calling Steam at {Path} failed with {ExceptionType}")]
    private partial void LogException(string path, string exceptionType);
}
