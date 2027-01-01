using Arsenal.Application.Steam;
using Arsenal.Infrastructure.Caching;
using Arsenal.Infrastructure.Steam;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Arsenal.Infrastructure;

/// <summary>Registers this project's services.</summary>
public static class DependencyInjection
{
    /// <summary>Adds the cache and the Steam client. The app must also register a <see cref="TimeProvider"/>.</summary>
    /// <param name="services">The service collection to add to.</param>
    /// <param name="configuration">Supplies the Steam settings, which are checked straight away.</param>
    public static void AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        var steamOptions = SteamApiOptions.FromConfiguration(configuration);
        services.AddSingleton(steamOptions);
        services.AddSingleton<ICache, InMemoryCache>();
        services
            .AddHttpClient<ISteamClient, SteamApiClient>(client => client.BaseAddress = steamOptions.BaseAddress)
            // Steam takes the API key in the request address, which these loggers would write out.
            .RemoveAllLoggers();
    }
}
