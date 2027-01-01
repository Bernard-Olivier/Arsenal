using Arsenal.Application.SteamIntersect;
using Arsenal.Domain.Steam;
using Microsoft.AspNetCore.Mvc;

namespace Arsenal.Api.Endpoints;

/// <summary>Endpoints of the Steam Intersect tool.</summary>
public static class SteamIntersectEndpoints
{
    /// <summary>Largest request body accepted for a comparison, in bytes.</summary>
    private const int MaxCommonGamesBodySize = 1024 * 1024;

    /// <summary>Maps the Steam Intersect endpoints.</summary>
    /// <param name="endpoints">The route builder to add the endpoints to.</param>
    public static void MapSteamIntersectEndpoints(this IEndpointRouteBuilder endpoints)
    {
        // POST, so identities travel in the body and stay out of addresses and logs.
        endpoints.MapPost("/api/steam-intersect/lookup", LookupAsync);
        endpoints
            .MapPost("/api/steam-intersect/common-games", CompareAsync)
            .WithMetadata(new RequestSizeLimitAttribute(MaxCommonGamesBodySize));
    }

    /// <summary>Finds a person on Steam and lists their friends.</summary>
    /// <param name="request">The identity to look up; a missing one counts as invalid input.</param>
    /// <param name="profileLookup">Does the lookup.</param>
    /// <param name="timeProvider">Supplies the current time.</param>
    /// <param name="cancellationToken">Cancels the lookup when the browser disconnects.</param>
    private static async Task<IResult> LookupAsync(
        LookupRequest? request,
        ProfileLookup profileLookup,
        TimeProvider timeProvider,
        CancellationToken cancellationToken)
    {
        var result = await profileLookup.LookupAsync(request?.Input ?? "", cancellationToken);
        if (result is not LookupResult.Success success)
        {
            return ToProblem(((LookupResult.Failure)result).Error);
        }

        var now = timeProvider.GetUtcNow();
        return Results.Ok(new LookupResponse(
            ToResponse(success.Self, now),
            [.. success.Friends.Select(friend => ToResponse(friend, now))]));
    }

    /// <summary>Finds the games a group of people all own.</summary>
    /// <param name="request">The people to compare; missing ids count as invalid input.</param>
    /// <param name="commonGames">Does the comparison.</param>
    /// <param name="timeProvider">Supplies the current time.</param>
    /// <param name="cancellationToken">Cancels the comparison when the browser disconnects.</param>
    private static async Task<IResult> CompareAsync(
        CommonGamesRequest? request,
        CommonGames commonGames,
        TimeProvider timeProvider,
        CancellationToken cancellationToken)
    {
        var result = await commonGames.CompareAsync(request?.SteamIds ?? [], cancellationToken);
        if (result is not CommonGamesResult.Success success)
        {
            return ToProblem((CommonGamesResult.Failure)result);
        }

        var now = timeProvider.GetUtcNow();
        return Results.Ok(new CommonGamesResponse(
            [.. success.Profiles.Select(profile => ToResponse(profile, now))],
            [.. success.Games.Select(game => new GameResponse(game.AppId, game.Name, game.IconUrl))],
            [.. success.Excluded.Select(ToResponse)]));
    }

    /// <summary>Converts a profile, working out how long ago the person went offline.</summary>
    /// <param name="profile">The profile.</param>
    /// <param name="now">The current time.</param>
    private static ProfileResponse ToResponse(SteamProfile profile, DateTimeOffset now) => new(
        profile.SteamId,
        profile.Name,
        profile.AvatarUrl,
        profile.IsPrivate,
        profile.PersonaState,
        profile is { PersonaState: 0, LastLogoff: { } lastLogoff } ? OfflineDuration.Format(lastLogoff, now) : null);

    /// <summary>Converts someone who was left out.</summary>
    /// <param name="person">The person.</param>
    private static ExcludedResponse ToResponse(ExcludedProfile person) => new(
        person.Label,
        person.Reason == ExclusionReason.Private ? "private" : "unavailable");

    /// <summary>Converts a failed lookup to a ProblemDetails response with a machine-readable code.</summary>
    /// <param name="error">Why the lookup failed.</param>
    private static IResult ToProblem(LookupError error)
    {
        var (code, statusCode) = error switch
        {
            LookupError.InvalidInput => ("invalid-input", StatusCodes.Status400BadRequest),
            LookupError.NotFound => ("not-found", StatusCodes.Status404NotFound),
            LookupError.PrivateList => ("private-list", StatusCodes.Status403Forbidden),
            _ => ("api-failure", StatusCodes.Status502BadGateway),
        };
        return Results.Problem(
            statusCode: statusCode, extensions: new Dictionary<string, object?> { ["code"] = code });
    }

    /// <summary>
    /// Converts a failed comparison to a ProblemDetails response with a machine-readable code and,
    /// when there were ids to compare, who was left out.
    /// </summary>
    /// <param name="failure">The failed comparison.</param>
    private static IResult ToProblem(CommonGamesResult.Failure failure)
    {
        var (code, statusCode) = failure.Error switch
        {
            CommonGamesError.InvalidInput => ("invalid-input", StatusCodes.Status400BadRequest),
            CommonGamesError.NoneReadable => ("none-readable", StatusCodes.Status422UnprocessableEntity),
            _ => ("api-failure", StatusCodes.Status502BadGateway),
        };
        var extensions = new Dictionary<string, object?> { ["code"] = code };
        if (failure.Error != CommonGamesError.InvalidInput)
        {
            extensions["excluded"] = failure.Excluded.Select(ToResponse).ToArray();
        }

        return Results.Problem(statusCode: statusCode, extensions: extensions);
    }

    /// <summary>Request body of a lookup.</summary>
    /// <param name="Input">Raw identity text the user entered.</param>
    private sealed record LookupRequest(string? Input);

    /// <summary>Response body of a successful lookup.</summary>
    /// <param name="Self">The person looked up.</param>
    /// <param name="Friends">Their friends, not sorted.</param>
    private sealed record LookupResponse(ProfileResponse Self, IReadOnlyList<ProfileResponse> Friends);

    /// <summary>A profile in a response.</summary>
    /// <param name="SteamId">The person's SteamID64.</param>
    /// <param name="Name">Steam display name.</param>
    /// <param name="AvatarUrl">Absolute address of the avatar image.</param>
    /// <param name="IsPrivate">True when the profile is not public.</param>
    /// <param name="PersonaState">Raw Steam <c>personastate</c> value.</param>
    /// <param name="OfflineDuration">
    /// How long ago the person went offline, such as "3 hours" or "just now", or
    /// <see langword="null"/> when they are not offline or the time is unknown.
    /// </param>
    private sealed record ProfileResponse(
        string SteamId,
        string Name,
        string AvatarUrl,
        bool IsPrivate,
        int PersonaState,
        string? OfflineDuration);

    /// <summary>Request body of a comparison.</summary>
    /// <param name="SteamIds">SteamID64s of the people to compare.</param>
    private sealed record CommonGamesRequest(IReadOnlyList<string?>? SteamIds);

    /// <summary>Response body of a successful comparison.</summary>
    /// <param name="Profiles">The people compared, in the order requested.</param>
    /// <param name="Games">Games all of them own, not sorted.</param>
    /// <param name="Excluded">The people left out, in the order requested.</param>
    private sealed record CommonGamesResponse(
        IReadOnlyList<ProfileResponse> Profiles,
        IReadOnlyList<GameResponse> Games,
        IReadOnlyList<ExcludedResponse> Excluded);

    /// <summary>A game in a response.</summary>
    /// <param name="AppId">The game's Steam application id.</param>
    /// <param name="Name">Display name.</param>
    /// <param name="IconUrl">Absolute address of the icon, or <see langword="null"/> when there is none.</param>
    private sealed record GameResponse(long AppId, string Name, string? IconUrl);

    /// <summary>Someone left out of a comparison.</summary>
    /// <param name="Label">Their display name, or the requested id when they have no profile.</param>
    /// <param name="Reason">Either <c>private</c> or <c>unavailable</c>.</param>
    private sealed record ExcludedResponse(string Label, string Reason);
}
