using System.Text.Json.Serialization;

namespace Arsenal.Infrastructure.Steam;

/// <summary>Body of a ResolveVanityURL v1 response.</summary>
/// <param name="Response">The result.</param>
internal sealed record ResolveVanityResponse(
    [property: JsonPropertyName("response"), JsonRequired] ResolveVanityResult Response);

/// <summary>Result of resolving a vanity name.</summary>
/// <param name="Success">1 when a profile matched, 42 when none did.</param>
/// <param name="SteamId">The matching SteamID64; only present on a match.</param>
internal sealed record ResolveVanityResult(
    [property: JsonPropertyName("success"), JsonRequired] int Success,
    [property: JsonPropertyName("steamid")] string? SteamId);

/// <summary>Body of a GetFriendList v1 response.</summary>
/// <param name="FriendsList">The list; absent when it is empty.</param>
internal sealed record FriendListResponse(
    [property: JsonPropertyName("friendslist")] FriendList? FriendsList);

/// <summary>A friend list.</summary>
/// <param name="Friends">One entry per friend.</param>
internal sealed record FriendList(
    [property: JsonPropertyName("friends")] IReadOnlyList<Friend>? Friends);

/// <summary>An entry in a friend list.</summary>
/// <param name="SteamId">The friend's SteamID64.</param>
internal sealed record Friend(
    [property: JsonPropertyName("steamid"), JsonRequired] string SteamId);

/// <summary>Body of a GetPlayerSummaries v2 response.</summary>
/// <param name="Response">The result.</param>
internal sealed record PlayerSummariesResponse(
    [property: JsonPropertyName("response"), JsonRequired] PlayerSummaries Response);

/// <summary>Result of fetching player summaries.</summary>
/// <param name="Players">Summaries of the requested ids; Steam leaves out ids it doesn't know.</param>
internal sealed record PlayerSummaries(
    [property: JsonPropertyName("players"), JsonRequired] IReadOnlyList<PlayerSummary> Players);

/// <summary>Body of a GetOwnedGames v1 response.</summary>
/// <param name="Response">The result.</param>
internal sealed record OwnedGamesResponse(
    [property: JsonPropertyName("response"), JsonRequired] OwnedGames Response);

/// <summary>Result of fetching a library.</summary>
/// <param name="Games">The games; absent when the library is hidden.</param>
internal sealed record OwnedGames(
    [property: JsonPropertyName("games")] IReadOnlyList<OwnedGame>? Games);

/// <summary>The parts of an owned game this app uses.</summary>
/// <param name="AppId">The game's Steam application id.</param>
/// <param name="Name">Display name; Steam leaves it out for some games.</param>
/// <param name="IconHash">Names the icon file; empty or absent when there is no icon.</param>
internal sealed record OwnedGame(
    [property: JsonPropertyName("appid"), JsonRequired] long AppId,
    [property: JsonPropertyName("name")] string? Name,
    [property: JsonPropertyName("img_icon_url")] string? IconHash);

/// <summary>The parts of a player summary this app uses.</summary>
/// <param name="SteamId">The player's SteamID64.</param>
/// <param name="PersonaName">Steam display name.</param>
/// <param name="AvatarFull">Address of the full-size (184x184) avatar.</param>
/// <param name="CommunityVisibilityState">3 when the profile is public, 1 or 2 when it is private or friends-only.</param>
/// <param name="PersonaState">0 offline, 1 online, 2 busy, 3 away, 4 snooze, 5 looking to trade, 6 looking to play.</param>
/// <param name="LastLogoff">Unix time in seconds of the last logoff; absent when Steam doesn't report it.</param>
internal sealed record PlayerSummary(
    [property: JsonPropertyName("steamid"), JsonRequired] string SteamId,
    [property: JsonPropertyName("personaname"), JsonRequired] string PersonaName,
    [property: JsonPropertyName("avatarfull"), JsonRequired] string AvatarFull,
    [property: JsonPropertyName("communityvisibilitystate")] int CommunityVisibilityState,
    [property: JsonPropertyName("personastate")] int PersonaState,
    [property: JsonPropertyName("lastlogoff")] long? LastLogoff);
