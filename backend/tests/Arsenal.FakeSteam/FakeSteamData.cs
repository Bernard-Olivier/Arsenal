namespace Arsenal.FakeSteam;

/// <summary>The made-up people and games the fake Steam knows. No id, name or vanity name belongs to a real person.</summary>
public static class FakeSteamData
{
    /// <summary>SteamID64 of the person whose lookup succeeds.</summary>
    public const string UserId = "10000000000000001";

    /// <summary>Vanity name of the person whose lookup succeeds.</summary>
    public const string UserVanityName = "example-user";

    /// <summary>SteamID64 of someone whose friend list is private.</summary>
    public const string PrivateListId = "10000000000000002";

    /// <summary>Vanity name of someone whose friend list is private.</summary>
    public const string PrivateListVanityName = "example-private-list";

    /// <summary>SteamID64 that makes Steam fail.</summary>
    public const string FailureId = "10000000000000500";

    /// <summary>Vanity name that makes Steam fail.</summary>
    public const string FailureVanityName = "example-failure";

    /// <summary>A well-formed SteamID64 nobody has.</summary>
    public const string UnknownId = "10000000000000404";

    /// <summary>A valid vanity name nobody has.</summary>
    public const string UnknownVanityName = "example-nobody";

    /// <summary>SteamID64 of someone who owns the shared games, and one the user doesn't have.</summary>
    public const string SharedLibraryId = "10000000000000012";

    /// <summary>SteamID64 of someone who owns only some of the shared games.</summary>
    public const string SmallLibraryId = "10000000000000018";

    /// <summary>SteamID64 of someone who shares no games with anyone.</summary>
    public const string UnsharedLibraryId = "10000000000000014";

    /// <summary>SteamID64 of someone with a public profile whose library is hidden.</summary>
    public const string HiddenLibraryId = "10000000000000015";

    /// <summary>SteamID64 of someone whose library call makes Steam fail.</summary>
    public const string FailingLibraryId = "10000000000000016";

    /// <summary>SteamID64 of someone with a private profile, which hides their library too.</summary>
    public const string PrivateProfileId = "10000000000000021";

    /// <summary>A game with an icon, last in name order.</summary>
    private static readonly FakeGame ZebraQuest = new(9000001, "Zebra Quest", "zebra-icon");

    /// <summary>A game without an icon, whose accent matters for name order.</summary>
    private static readonly FakeGame EclairBakery = new(9000002, "Éclair Bakery", "");

    /// <summary>A game with an icon.</summary>
    private static readonly FakeGame MangoRacer = new(9000003, "Mango Racer", "mango-icon");

    /// <summary>A game whose lower-case first letter matters for name order.</summary>
    private static readonly FakeGame AppleOrchard = new(9000004, "apple Orchard", "apple-icon");

    /// <summary>A game only the user owns.</summary>
    private static readonly FakeGame SoloVoyage = new(9000005, "Solo Voyage", "solo-icon");

    /// <summary>A game only <see cref="SharedLibraryId"/> owns.</summary>
    private static readonly FakeGame BurrowBuilder = new(9000006, "Burrow Builder", "burrow-icon");

    /// <summary>A game only <see cref="UnsharedLibraryId"/> owns.</summary>
    private static readonly FakeGame LonelyLighthouse = new(9000007, "Lonely Lighthouse", "lonely-icon");

    /// <summary>Shown as "3 hours"; a little longer, so the text stays the same while tests run.</summary>
    private static readonly TimeSpan ThreeHours = new(3, 20, 0);

    /// <summary>Shown as "1 day"; a little longer, so the text stays the same while tests run.</summary>
    private static readonly TimeSpan OneDay = new(1, 1, 0, 0);

    /// <summary>Shown as "just now"; in the future, so the text stays the same however long the tests take.</summary>
    private static readonly TimeSpan JustNow = TimeSpan.FromHours(-1);

    /// <summary>Everyone with a profile: the user, their friends and the owner of the private friend list.</summary>
    public static IReadOnlyList<FakePerson> People { get; } =
    [
        new("10000000000000011", "badger", PersonaState: 1),
        new("10000000000000012", "Aardvark", PersonaState: 2),
        new("10000000000000013", "Éclair", PersonaState: 3),
        new("10000000000000014", "Dingo", PersonaState: 4),
        new("10000000000000015", "Camel", PersonaState: 5),
        new("10000000000000016", "Falcon", PersonaState: 6),
        new("10000000000000017", "Gecko", OfflineFor: ThreeHours),
        new("10000000000000018", "Heron"),
        new("10000000000000019", "Ibis", OfflineFor: OneDay),
        new("10000000000000020", "Jackal", OfflineFor: JustNow),
        new("10000000000000021", "Koala", IsPrivate: true),
        new("10000000000000022", "Lemur", IsPrivate: true, OfflineFor: OneDay),
        new("10000000000000023", "Meerkat", PersonaState: 1),
        new("10000000000000024", "Newt with a display name far too long to fit on one card", PersonaState: 1),
        new(UserId, "Example User", PersonaState: 1),
        new(PrivateListId, "Example Hermit", PersonaState: 1),
    ];

    /// <summary>The user's friends, including one whose account no longer has a profile.</summary>
    public static IReadOnlyList<string> FriendIds { get; } =
    [
        .. People.Select(person => person.SteamId).Where(id => id is not (UserId or PrivateListId)),
        "10000000000000099",
    ];

    /// <summary>Finds who has a vanity name, ignoring case as Steam does.</summary>
    /// <param name="vanityName">The vanity name.</param>
    /// <returns>The SteamID64, or <see langword="null"/> when nobody has it.</returns>
    public static string? FindSteamId(string vanityName) => vanityName.ToLowerInvariant() switch
    {
        UserVanityName => UserId,
        PrivateListVanityName => PrivateListId,
        FailureVanityName => FailureId,
        _ => null,
    };

    /// <summary>Finds the games someone owns, in no particular order, as on Steam.</summary>
    /// <param name="steamId">The person's SteamID64.</param>
    /// <returns>The games, or <see langword="null"/> when the library is hidden.</returns>
    public static IReadOnlyList<FakeGame>? LibraryOf(string steamId) => steamId switch
    {
        UserId => [ZebraQuest, SoloVoyage, EclairBakery, MangoRacer, AppleOrchard],
        SharedLibraryId => [AppleOrchard, BurrowBuilder, EclairBakery, ZebraQuest, MangoRacer],
        SmallLibraryId => [MangoRacer, AppleOrchard],
        UnsharedLibraryId => [LonelyLighthouse],
        _ => null,
    };

    /// <summary>Draws an avatar: a plain square whose colour depends on the person.</summary>
    /// <param name="steamId">The person's SteamID64.</param>
    public static string AvatarOf(string steamId)
    {
        var hue = steamId.Sum(digit => digit) * 47 % 360;
        return $"""<svg xmlns="http://www.w3.org/2000/svg" width="184" height="184"><rect width="184" height="184" fill="hsl({hue} 60% 50%)"/></svg>""";
    }
}

/// <summary>A made-up person.</summary>
/// <param name="SteamId">Their SteamID64.</param>
/// <param name="Name">Their display name.</param>
/// <param name="IsPrivate">Whether their profile is private.</param>
/// <param name="PersonaState">Steam's <c>personastate</c> value; 0 is offline.</param>
/// <param name="OfflineFor">How long ago they logged off, or <see langword="null"/> when Steam doesn't say.</param>
public sealed record FakePerson(
    string SteamId, string Name, bool IsPrivate = false, int PersonaState = 0, TimeSpan? OfflineFor = null)
{
    /// <summary>Gets the Unix time in seconds of the last logoff, or <see langword="null"/> when Steam doesn't say.</summary>
    /// <param name="now">The current time.</param>
    public long? LastLogoffAt(DateTimeOffset now) => (now - OfflineFor)?.ToUnixTimeSeconds();
}

/// <summary>A made-up game.</summary>
/// <param name="AppId">Its Steam application id.</param>
/// <param name="Name">Its display name.</param>
/// <param name="IconHash">Names its icon file; empty when it has none.</param>
public sealed record FakeGame(int AppId, string Name, string IconHash);
