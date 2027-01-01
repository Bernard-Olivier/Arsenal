using System.Collections.Concurrent;
using Microsoft.AspNetCore.Http.Extensions;
using Microsoft.AspNetCore.Http.Features;

namespace Arsenal.FakeSteam;

/// <summary>
/// A web server that answers like the Steam Web API, with the made-up people in
/// <see cref="FakeSteamData"/>. Listens on this machine only.
/// </summary>
public sealed class FakeSteamServer : IAsyncDisposable
{
    /// <summary>The only API key the fake accepts. Not a real key.</summary>
    public const string ApiKey = "fake-steam-key";

    /// <summary>The web server.</summary>
    private readonly WebApplication _app;

    /// <summary>Backs <see cref="RequestedPaths"/>.</summary>
    private readonly ConcurrentQueue<string> _requestedPaths = [];

    /// <summary>Builds the server; callers use <see cref="StartAsync"/>.</summary>
    /// <param name="port">Port to listen on, or 0 for any free port.</param>
    private FakeSteamServer(int port)
    {
        var builder = WebApplication.CreateSlimBuilder();
        builder.Logging.SetMinimumLevel(LogLevel.Warning);
        builder.WebHost.UseUrls($"http://127.0.0.1:{port}");
        _app = builder.Build();

        // Shows that the server is up, and answers before the key check.
        _app.MapGet("/", () => "Fake Steam");
        _app.MapGet("/avatars/{steamId}.svg", (string steamId) =>
            Results.Text(FakeSteamData.AvatarOf(steamId), "image/svg+xml"));

        var steamUser = _app.MapGroup("/ISteamUser");
        steamUser.AddEndpointFilter(RecordAndCheckKeyAsync);
        steamUser.MapGet("/ResolveVanityURL/v1/", ResolveVanityName);
        steamUser.MapGet("/GetFriendList/v1/", GetFriendList);
        steamUser.MapGet("/GetPlayerSummaries/v2/", GetPlayerSummaries);
    }

    /// <summary>Address the server listens on.</summary>
    public Uri BaseAddress => new(_app.Urls.Single());

    /// <summary>Paths of the Steam calls received so far, in order.</summary>
    public IReadOnlyList<string> RequestedPaths => [.. _requestedPaths];

    /// <summary>Starts a fake Steam.</summary>
    /// <param name="port">Port to listen on, or 0 for any free port.</param>
    public static async Task<FakeSteamServer> StartAsync(int port = 0)
    {
        var server = new FakeSteamServer(port);
        await server._app.StartAsync();
        return server;
    }

    /// <summary>Waits until the process is asked to stop.</summary>
    public Task WaitForShutdownAsync() => _app.WaitForShutdownAsync();

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _app.DisposeAsync();

    /// <summary>Records a Steam call and refuses it when it has the wrong key.</summary>
    /// <param name="context">The call.</param>
    /// <param name="next">Answers the call.</param>
    private async ValueTask<object?> RecordAndCheckKeyAsync(
        EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        var request = context.HttpContext.Request;
        _requestedPaths.Enqueue(request.Path);
        return request.Query["key"] == ApiKey
            ? await next(context)
            : Fail(context.HttpContext, StatusCodes.Status403Forbidden);
    }

    /// <summary>Answers ResolveVanityURL.</summary>
    /// <param name="vanityUrl">The vanity name.</param>
    private static IResult ResolveVanityName(string vanityUrl) =>
        FakeSteamData.FindSteamId(vanityUrl) is { } steamId
            ? Results.Json(new { response = new { success = 1, steamid = steamId } })
            : Results.Json(new { response = new { success = 42, message = "No match" } });

    /// <summary>Answers GetFriendList.</summary>
    /// <param name="context">The call.</param>
    /// <param name="steamId">The person whose friends are asked for.</param>
    private static IResult GetFriendList(HttpContext context, string steamId) => steamId switch
    {
        FakeSteamData.PrivateListId => Fail(context, StatusCodes.Status401Unauthorized),
        FakeSteamData.FailureId => Fail(context, StatusCodes.Status500InternalServerError),
        FakeSteamData.UserId => Results.Json(new
        {
            friendslist = new
            {
                friends = FakeSteamData.FriendIds.Select(
                    friendId => new { steamid = friendId, relationship = "friend", friend_since = 0 }),
            },
        }),
        _ => Results.Json(new { }),
    };

    /// <summary>Answers GetPlayerSummaries, leaving out unknown ids as Steam does.</summary>
    /// <param name="context">The call.</param>
    /// <param name="steamIds">Comma-separated SteamID64s.</param>
    private static IResult GetPlayerSummaries(HttpContext context, string steamIds)
    {
        var avatarRoot = $"{context.Request.Scheme}://{context.Request.Host}/avatars";
        var requestedIds = steamIds.Split(',');
        // Like Steam, the answer doesn't follow the requested order.
        var players = FakeSteamData.People
            .Where(person => requestedIds.Contains(person.SteamId))
            .Select(person => new Dictionary<string, object>
            {
                ["steamid"] = person.SteamId,
                ["personaname"] = person.Name,
                ["avatarfull"] = $"{avatarRoot}/{person.SteamId}.svg",
                ["communityvisibilitystate"] = person.IsPrivate ? 1 : 3,
                ["personastate"] = person.PersonaState,
            }.Concat(person.LastLogoffAt(DateTimeOffset.UtcNow) is { } lastLogoff
                ? [KeyValuePair.Create<string, object>("lastlogoff", lastLogoff)]
                : []).ToDictionary());
        return Results.Json(new { response = new { players } });
    }

    /// <summary>
    /// Fails a call, repeating its address, and so the key, in the status line, a header and the
    /// body. Tests use this to show that Arsenal passes none of it on.
    /// </summary>
    /// <param name="context">The call.</param>
    /// <param name="statusCode">The HTTP status.</param>
    private static IResult Fail(HttpContext context, int statusCode)
    {
        var address = context.Request.GetEncodedUrl();
        context.Features.GetRequiredFeature<IHttpResponseFeature>().ReasonPhrase = $"Failed {address}";
        context.Response.Headers["X-Request-Address"] = address;
        return Results.Text($"Failed {address}", statusCode: statusCode);
    }
}
