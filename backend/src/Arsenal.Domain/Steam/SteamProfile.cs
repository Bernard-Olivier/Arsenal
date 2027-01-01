namespace Arsenal.Domain.Steam;

/// <summary>A Steam profile: the person looked up or one of their friends.</summary>
/// <param name="SteamId">The person's SteamID64.</param>
/// <param name="Name">Steam display name.</param>
/// <param name="AvatarUrl">Absolute address of the full-size avatar image.</param>
/// <param name="IsPrivate">True when the profile is not public.</param>
/// <param name="PersonaState">Raw Steam <c>personastate</c> value: 0 is offline, higher values are kinds of online.</param>
/// <param name="LastLogoff">
/// Unix time in seconds of the last logoff, or <see langword="null"/> when Steam didn't report one.
/// </param>
public sealed record SteamProfile(
    string SteamId,
    string Name,
    string AvatarUrl,
    bool IsPrivate,
    int PersonaState,
    long? LastLogoff);
