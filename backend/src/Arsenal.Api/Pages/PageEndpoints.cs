using System.Text.RegularExpressions;
using Microsoft.AspNetCore.StaticFiles;
using Microsoft.Extensions.FileProviders;
using Microsoft.Net.Http.Headers;

namespace Arsenal.Api.Pages;

/// <summary>Serves the built frontend from the web root: its assets and one HTML file per page.</summary>
public static partial class PageEndpoints
{
    /// <summary>Redirects addresses with a trailing or repeated slash to the address without it, keeping the query string.</summary>
    /// <param name="app">The application pipeline to add the redirect to.</param>
    public static void UseSlashRedirect(this IApplicationBuilder app) =>
        app.Use((context, next) =>
        {
            var path = context.Request.Path.Value ?? "/";
            var canonicalPath = RepeatedSlashes().Replace(path, "/");
            if (canonicalPath.Length > 1)
            {
                canonicalPath = canonicalPath.TrimEnd('/');
            }

            if (canonicalPath == path)
            {
                return next(context);
            }

            // One leading slash, with the rest re-encoded, so the target is always on this host.
            context.Response.Redirect(
                new PathString(canonicalPath).ToUriComponent() + context.Request.QueryString.ToUriComponent(),
                permanent: true,
                preserveMethod: true);
            return Task.CompletedTask;
        });

    /// <summary>
    /// Compresses everything outside <c>/api</c> with Brotli or gzip. Must run before the
    /// middleware that sends the files.
    /// </summary>
    /// <param name="app">The application pipeline to add compression to.</param>
    public static void UseFrontendCompression(this IApplicationBuilder app) =>
        app.UseWhen(
            context => !context.Request.Path.StartsWithSegments("/api"),
            frontend => frontend.UseResponseCompression());

    /// <summary>
    /// Serves the frontend's static files. Direct <c>.html</c> addresses are left to the page
    /// endpoint, which answers them with the not-found page. Must run before routing, because
    /// static files are skipped once an endpoint has matched.
    /// </summary>
    /// <param name="app">The application pipeline to add the files to.</param>
    public static void UseFrontendFiles(this IApplicationBuilder app)
    {
        var contentTypes = new FileExtensionContentTypeProvider();
        contentTypes.Mappings.Remove(".html");

        app.UseStaticFiles(new StaticFileOptions
        {
            ContentTypeProvider = contentTypes,
            OnPrepareResponse = context =>
            {
                VaryByEncoding(context.Context.Response);

                // Vite puts a content hash in these file names, so a name never changes content.
                if (context.Context.Request.Path.StartsWithSegments("/assets"))
                {
                    context.Context.Response.Headers.CacheControl = "public, max-age=31536000, immutable";
                }
            },
        });
    }

    /// <summary>Maps every address no other endpoint handles to its page HTML, or to the not-found page.</summary>
    /// <param name="endpoints">The route builder to add the endpoint to.</param>
    public static void MapPages(this IEndpointRouteBuilder endpoints) =>
        endpoints
            .MapMethods("/{**path}", [HttpMethods.Get, HttpMethods.Head], SendPageAsync)
            .WithOrder(int.MaxValue);

    /// <summary>Sends the HTML file matching the request address, or <c>404.html</c> with status 404.</summary>
    /// <param name="context">The current request.</param>
    /// <param name="environment">Supplies the web root the frontend was built into.</param>
    private static Task SendPageAsync(HttpContext context, IWebHostEnvironment environment)
    {
        var page = FindPage(environment.WebRootFileProvider, context.Request.Path.Value ?? "/");
        if (page is null)
        {
            context.Response.StatusCode = StatusCodes.Status404NotFound;
            page = environment.WebRootFileProvider.GetFileInfo("404.html");
            if (!page.Exists)
            {
                throw new InvalidOperationException(
                    "The frontend has not been built: 404.html is missing from the web root. "
                    + "Run `npm run build` in frontend/, then restart the app.");
            }
        }

        context.Response.ContentType = "text/html; charset=utf-8";
        context.Response.ContentLength = page.Length;
        context.Response.Headers.CacheControl = "no-cache";
        VaryByEncoding(context.Response);
        return context.Response.SendFileAsync(page, context.RequestAborted);
    }

    /// <summary>
    /// Tells caches that the response depends on the accepted encodings. The compression
    /// middleware only does so for requests that accept one.
    /// </summary>
    /// <param name="response">The response to add the header to.</param>
    private static void VaryByEncoding(HttpResponse response) =>
        response.Headers.Vary = HeaderNames.AcceptEncoding;

    /// <summary>Finds the HTML file the frontend build wrote for an address.</summary>
    /// <param name="files">The web root.</param>
    /// <param name="path">The request path.</param>
    /// <returns>The file, or <see langword="null"/> when the address is not a page.</returns>
    private static IFileInfo? FindPage(IFileProvider files, string path)
    {
        // These files answer `/` and unknown addresses; they are not pages at their own names.
        if (path is "/index" or "/404")
        {
            return null;
        }

        var file = files.GetFileInfo(path == "/" ? "index.html" : $"{path}.html");
        return file.Exists ? file : null;
    }

    /// <summary>Matches two or more slashes in a row.</summary>
    [GeneratedRegex("/{2,}")]
    private static partial Regex RepeatedSlashes();
}
