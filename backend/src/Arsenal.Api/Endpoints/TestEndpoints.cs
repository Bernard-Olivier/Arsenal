using System.Globalization;

namespace Arsenal.Api.Endpoints;

/// <summary>Connectivity check for external apps.</summary>
public static class TestEndpoints
{
    /// <summary>Maps <c>/api/test</c> for every HTTP method.</summary>
    /// <param name="endpoints">The route builder to add the endpoint to.</param>
    public static void MapTestEndpoints(this IEndpointRouteBuilder endpoints) =>
        endpoints.Map("/api/test", GetTestResponse);

    /// <summary>Builds the fixed confirmation message with the current UTC time.</summary>
    /// <param name="timeProvider">Supplies the current time.</param>
    private static IResult GetTestResponse(TimeProvider timeProvider) =>
        Results.Json(new TestResponse(
            "Hello from arsenal test API route!",
            timeProvider.GetUtcNow().ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'", CultureInfo.InvariantCulture)));

    /// <summary>Response body of <c>/api/test</c>.</summary>
    /// <param name="Message">Static confirmation message.</param>
    /// <param name="Timestamp">ISO 8601 UTC time the request was handled, with milliseconds.</param>
    private sealed record TestResponse(string Message, string Timestamp);
}
