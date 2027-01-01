using Arsenal.Application.SteamIntersect;
using Arsenal.Domain.Steam;

namespace Arsenal.Api.Endpoints;

/// <summary>Endpoints of the Steam Intersect tool.</summary>
public static class SteamIntersectEndpoints
{
    /// <summary>Maps the Steam Intersect endpoints.</summary>
    /// <param name="endpoints">The route builder to add the endpoints to.</param>
    public static void MapSteamIntersectEndpoints(this IEndpointRouteBuilder endpoints) =>
        // POST, so the identity travels in the body and stays out of addresses and logs.
        endpoints.MapPost("/api/steam-intersect/lookup", LookupAsync);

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

    /// <summary>Converts a failure to a ProblemDetails response with a machine-readable code.</summary>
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
}
