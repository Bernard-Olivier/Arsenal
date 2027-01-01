namespace Arsenal.FakeSteam;

/// <summary>Runs the fake Steam on its own, for the browser tests.</summary>
internal static class Program
{
    /// <summary>Starts the fake Steam and waits until it is stopped.</summary>
    /// <param name="args">The port to listen on.</param>
    private static async Task Main(string[] args)
    {
        if (args is not [var portText] || !int.TryParse(portText, out var port))
        {
            throw new ArgumentException("Pass the port to listen on, for example: dotnet run -- 5198");
        }

        await using var server = await FakeSteamServer.StartAsync(port);
        Console.WriteLine($"Fake Steam is listening on {server.BaseAddress}");
        await server.WaitForShutdownAsync();
    }
}
