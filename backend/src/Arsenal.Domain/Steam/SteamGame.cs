namespace Arsenal.Domain.Steam;

/// <summary>A game in someone's Steam library.</summary>
/// <param name="AppId">The game's Steam application id.</param>
/// <param name="Name">Display name; empty when Steam didn't send one.</param>
/// <param name="IconUrl">Absolute address of the icon, or <see langword="null"/> when the game has none.</param>
public sealed record SteamGame(long AppId, string Name, string? IconUrl);
