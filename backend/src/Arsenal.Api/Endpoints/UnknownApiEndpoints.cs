namespace Arsenal.Api.Endpoints;

/// <summary>Answers API addresses that no other endpoint handles.</summary>
public static class UnknownApiEndpoints
{
    /// <summary>Maps every otherwise unmatched <c>/api</c> address to a JSON 404, so it never gets a web page.</summary>
    /// <param name="endpoints">The route builder to add the endpoint to.</param>
    public static void MapUnknownApiEndpoints(this IEndpointRouteBuilder endpoints) =>
        endpoints.Map("/api/{**path}", () => Results.Problem(statusCode: StatusCodes.Status404NotFound));
}
