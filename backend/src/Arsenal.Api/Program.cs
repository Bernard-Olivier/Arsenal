using Arsenal.Api.Endpoints;
using Arsenal.Api.Pages;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSingleton(TimeProvider.System);
// Safe over HTTPS: only public pages and assets are compressed, never API responses.
builder.Services.AddResponseCompression(options => options.EnableForHttps = true);

var app = builder.Build();

app.UseSlashRedirect();
app.UseFrontendCompression();
app.UseFrontendFiles();
app.UseRouting();

app.MapTestEndpoints();
app.MapUnknownApiEndpoints();
app.MapPages();

app.Run();
