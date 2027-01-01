using System.Net;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

namespace Arsenal.Api.Tests;

/// <summary>Tests for <c>/api/test</c> and unknown API addresses.</summary>
public sealed class TestEndpointsTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    [Theory]
    [InlineData("GET")]
    [InlineData("POST")]
    [InlineData("DELETE")]
    public async Task Returns_the_message_and_timestamp_for_every_method(string method)
    {
        // Zero milliseconds show that the format is fixed; the clock's local zone is not UTC,
        // so a local time would show a different hour.
        var now = new DateTimeOffset(2026, 3, 4, 5, 6, 7, TimeSpan.Zero);
        using var client = CreateClient(new FixedTimeProvider(now));

        using var response = await client.SendAsync(
            new HttpRequestMessage(new HttpMethod(method), "/api/test"),
            TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("application/json; charset=utf-8", response.Content.Headers.ContentType?.ToString());
        Assert.Equal(
            """{"message":"Hello from arsenal test API route!","timestamp":"2026-03-04T05:06:07.000Z"}""",
            await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
    }

    [Theory]
    [InlineData("GET", "/api")]
    [InlineData("GET", "/api/nope")]
    [InlineData("GET", "/api/test/nope")]
    [InlineData("GET", "/api/nope.html")]
    [InlineData("POST", "/api/nope")]
    public async Task Unknown_api_addresses_return_a_json_404(string method, string path)
    {
        using var client = factory.CreateClient();

        using var response = await client.SendAsync(
            new HttpRequestMessage(new HttpMethod(method), path),
            TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    /// <summary>Creates a client for an app whose clock is <paramref name="timeProvider"/>.</summary>
    private HttpClient CreateClient(TimeProvider timeProvider) =>
        factory
            .WithWebHostBuilder(builder => builder.ConfigureTestServices(
                services => services.AddSingleton(timeProvider)))
            .CreateClient();

    /// <summary>A clock that always shows the same UTC time, in a local zone two hours ahead of UTC.</summary>
    private sealed class FixedTimeProvider(DateTimeOffset now) : TimeProvider
    {
        /// <inheritdoc />
        public override TimeZoneInfo LocalTimeZone { get; } =
            TimeZoneInfo.CreateCustomTimeZone("Test", TimeSpan.FromHours(2), "Test", "Test");

        /// <inheritdoc />
        public override DateTimeOffset GetUtcNow() => now;
    }
}
