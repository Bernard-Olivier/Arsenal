using Microsoft.Extensions.Configuration;

namespace Arsenal.Infrastructure.Steam;

/// <summary>Settings for calling the Steam Web API. Not a record, whose text form would include the key.</summary>
/// <param name="apiKey">Steam Web API key, or <see langword="null"/> when none is configured.</param>
/// <param name="baseAddress">Address of the Steam Web API.</param>
public sealed class SteamApiOptions(string? apiKey, Uri baseAddress)
{
    /// <summary>Name of the setting that holds the API key.</summary>
    public const string ApiKeySetting = "STEAM_API_KEY";

    /// <summary>Name of the setting that replaces Steam's address in tests.</summary>
    public const string BaseAddressSetting = "STEAM_API_BASE_URL";

    /// <summary>Address of the real Steam Web API.</summary>
    private static readonly Uri DefaultBaseAddress = new("https://api.steampowered.com");

    /// <summary>Steam Web API key, or <see langword="null"/> when none is configured.</summary>
    public string? ApiKey { get; } = apiKey;

    /// <summary>Address of the Steam Web API.</summary>
    public Uri BaseAddress { get; } = baseAddress;

    /// <summary>Reads the settings, treating blank ones as not set.</summary>
    /// <param name="configuration">The app's configuration.</param>
    /// <exception cref="InvalidOperationException">The replacement address is not on this machine.</exception>
    public static SteamApiOptions FromConfiguration(IConfiguration configuration)
    {
        var apiKey = configuration[ApiKeySetting];
        var baseAddress = configuration[BaseAddressSetting];
        return new SteamApiOptions(
            string.IsNullOrWhiteSpace(apiKey) ? null : apiKey,
            string.IsNullOrWhiteSpace(baseAddress) ? DefaultBaseAddress : ParseLoopbackAddress(baseAddress));
    }

    /// <summary>Reads a replacement address, which must be on this machine so the key can't be sent elsewhere.</summary>
    /// <param name="value">The configured address.</param>
    private static Uri ParseLoopbackAddress(string value) =>
        Uri.TryCreate(value, UriKind.Absolute, out var address)
        && (address.Scheme == Uri.UriSchemeHttp || address.Scheme == Uri.UriSchemeHttps)
        && address.IsLoopback
            ? address
            : throw new InvalidOperationException(
                $"{BaseAddressSetting} must be an http or https address on this machine, such as http://127.0.0.1:5198.");
}
