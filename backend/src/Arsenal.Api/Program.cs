using Arsenal.Api.Endpoints;
using Arsenal.Api.Pages;
using Arsenal.Application.SteamIntersect;
using Arsenal.Infrastructure;
using Arsenal.Infrastructure.Steam;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddTransient<ProfileLookup>();
builder.Services.AddTransient<CommonGames>();
// Safe over HTTPS: only public pages and assets are compressed, never API responses.
builder.Services.AddResponseCompression(options => options.EnableForHttps = true);

var app = builder.Build();

if (app.Services.GetRequiredService<SteamApiOptions>().ApiKey is null)
{
    app.Logger.LogWarning(
        "{Setting} is not set, so Steam lookups will fail. Everything else works.", SteamApiOptions.ApiKeySetting);
}

app.UseSlashRedirect();
app.UseFrontendCompression();
app.UseFrontendFiles();
app.UseRouting();

app.MapTestEndpoints();
app.MapSteamIntersectEndpoints();
app.MapUnknownApiEndpoints();
app.MapPages();

app.Run();
