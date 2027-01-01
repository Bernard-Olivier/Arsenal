using System.IO.Compression;
using System.Net;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Arsenal.Api.Tests;

/// <summary>Tests for serving the built frontend, using made-up files in a temporary web root.</summary>
public sealed class PageEndpointsTests : IDisposable
{
    private readonly DirectoryInfo _webRoot = Directory.CreateTempSubdirectory("arsenal-tests-");
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _client;

    public PageEndpointsTests()
    {
        WriteFile("index.html", "home page");
        WriteFile("tool.html", "tool page");
        WriteFile("tool/results.html", "results page");
        WriteFile("404.html", "not-found page");
        WriteFile("favicon.ico", "icon");
        WriteFile("assets/app-abc123.js", "script");

        // Production, because Development also serves files from a local frontend build.
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder => builder
            .UseEnvironment("Production")
            .UseWebRoot(_webRoot.FullName));
        _client = _factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
    }

    [Theory]
    [InlineData("/", "home page")]
    [InlineData("/?a=1", "home page")]
    [InlineData("/tool", "tool page")]
    [InlineData("/tool/results?ids=1,2", "results page")]
    public async Task Known_pages_return_their_own_html(string address, string expectedBody)
    {
        using var response = await GetAsync(address);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await AssertUncachedHtmlAsync(expectedBody, response);
    }

    [Theory]
    [InlineData("/nope")]
    [InlineData("/tool/nope")]
    [InlineData("/nope.png")]
    [InlineData("/assets/missing.js")]
    [InlineData("/index")]
    [InlineData("/404")]
    [InlineData("/index.html")]
    [InlineData("/tool.html")]
    [InlineData("/404.html")]
    [InlineData("/nope.html")]
    public async Task Unknown_addresses_return_the_not_found_page(string address)
    {
        using var response = await GetAsync(address);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        await AssertUncachedHtmlAsync("not-found page", response);
    }

    [Fact]
    public async Task Head_requests_are_answered_like_get()
    {
        using var response = await _client.SendAsync(
            new HttpRequestMessage(HttpMethod.Head, "/tool"),
            TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("tool page".Length, response.Content.Headers.ContentLength);
    }

    [Fact]
    public async Task Unknown_api_addresses_still_return_json()
    {
        using var response = await GetAsync("/api/nope");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Hashed_assets_are_cached_for_a_year()
    {
        using var response = await GetAsync("/assets/app-abc123.js");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("text/javascript", response.Content.Headers.ContentType?.MediaType);
        Assert.Equal("public, max-age=31536000, immutable", CacheControlOf(response));
    }

    [Fact]
    public async Task Other_files_are_served_without_the_long_cache()
    {
        using var response = await GetAsync("/favicon.ico");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Null(CacheControlOf(response));
    }

    [Theory]
    [InlineData("/tool", "br", "tool page", "no-cache")]
    [InlineData("/tool", "gzip", "tool page", "no-cache")]
    [InlineData("/nope", "br", "not-found page", "no-cache")]
    [InlineData("/assets/app-abc123.js", "br", "script", "public, max-age=31536000, immutable")]
    [InlineData("/assets/app-abc123.js", "gzip", "script", "public, max-age=31536000, immutable")]
    public async Task Pages_and_assets_are_compressed(
        string address, string encoding, string expectedBody, string expectedCacheControl)
    {
        using var response = await GetAsync(address, encoding);

        Assert.Equal([encoding], response.Content.Headers.ContentEncoding);
        Assert.Equal(["Accept-Encoding"], response.Headers.Vary);
        Assert.Equal(expectedCacheControl, CacheControlOf(response));
        // The uncompressed length would cut the response short or leave the browser waiting.
        Assert.False(response.Content.Headers.Contains("Content-Length"));
        Assert.Equal(expectedBody, await DecompressAsync(response, encoding));
    }

    [Theory]
    [InlineData("/tool", "tool page")]
    [InlineData("/assets/app-abc123.js", "script")]
    public async Task Clients_that_accept_no_encoding_get_the_plain_file(string address, string expectedBody)
    {
        using var response = await GetAsync(address);

        Assert.Empty(response.Content.Headers.ContentEncoding);
        Assert.Equal(["Accept-Encoding"], response.Headers.Vary);
        Assert.Equal(expectedBody.Length, response.Content.Headers.ContentLength);
        Assert.Equal(expectedBody, await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
    }

    [Theory]
    [InlineData("/api/test")]
    [InlineData("/api/nope")]
    public async Task Api_responses_are_not_compressed(string address)
    {
        using var response = await GetAsync(address, "br");

        Assert.Empty(response.Content.Headers.ContentEncoding);
        Assert.Empty(response.Headers.Vary);
    }

    [Theory]
    [InlineData("/")]
    [InlineData("/nope")]
    public async Task Without_a_frontend_build_pages_fail_with_the_fix(string address)
    {
        foreach (var page in _webRoot.GetFiles("*.html"))
        {
            page.Delete();
        }

        var error = await Assert.ThrowsAsync<InvalidOperationException>(() => GetAsync(address));

        Assert.Contains("Run `npm run build` in frontend/", error.Message);
    }

    [Theory]
    [InlineData("/tool/", "/tool")]
    [InlineData("/tool/results/?ids=1,2&x=a%20b", "/tool/results?ids=1,2&x=a%20b")]
    [InlineData("/nope/", "/nope")]
    [InlineData("/api/test/", "/api/test")]
    [InlineData("//", "/")]
    [InlineData("/tool//", "/tool")]
    [InlineData("//tool", "/tool")]
    [InlineData("//example.com/", "/example.com")]
    [InlineData("/%5Cexample.com/", "/%5Cexample.com")]
    public async Task Extra_slashes_redirect_within_the_site(string address, string expectedLocation)
    {
        using var response = await GetAsync(address);

        Assert.Equal(HttpStatusCode.PermanentRedirect, response.StatusCode);
        Assert.Equal(expectedLocation, response.Headers.GetValues("Location").Single());
    }

    /// <inheritdoc />
    public void Dispose()
    {
        _client.Dispose();
        _factory.Dispose();
        _webRoot.Delete(recursive: true);
    }

    /// <summary>Checks that a response is HTML that browsers revalidate, with the given body.</summary>
    private static async Task AssertUncachedHtmlAsync(string expectedBody, HttpResponseMessage response)
    {
        Assert.Equal("text/html; charset=utf-8", response.Content.Headers.ContentType?.ToString());
        Assert.Equal("no-cache", CacheControlOf(response));
        Assert.Equal(expectedBody, await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
    }

    /// <summary>Reads the raw Cache-Control header, or null when there is none.</summary>
    private static string? CacheControlOf(HttpResponseMessage response) =>
        response.Headers.TryGetValues("Cache-Control", out var values) ? string.Join(", ", values) : null;

    /// <summary>Reads a response body sent with the given content encoding.</summary>
    private static async Task<string> DecompressAsync(HttpResponseMessage response, string encoding)
    {
        var body = await response.Content.ReadAsStreamAsync(TestContext.Current.CancellationToken);
        await using Stream decompressed = encoding == "br"
            ? new BrotliStream(body, CompressionMode.Decompress)
            : new GZipStream(body, CompressionMode.Decompress);
        using var reader = new StreamReader(decompressed);
        return await reader.ReadToEndAsync(TestContext.Current.CancellationToken);
    }

    /// <summary>Requests an address exactly as written, including repeated slashes.</summary>
    private Task<HttpResponseMessage> GetAsync(string address, string? acceptEncoding = null)
    {
        var request = new HttpRequestMessage(HttpMethod.Get, new Uri($"http://localhost{address}"));
        if (acceptEncoding is not null)
        {
            request.Headers.AcceptEncoding.ParseAdd(acceptEncoding);
        }

        return _client.SendAsync(request, TestContext.Current.CancellationToken);
    }

    /// <summary>Writes a file into the temporary web root.</summary>
    private void WriteFile(string path, string content)
    {
        var file = new FileInfo(Path.Combine(_webRoot.FullName, path));
        file.Directory!.Create();
        File.WriteAllText(file.FullName, content);
    }
}
