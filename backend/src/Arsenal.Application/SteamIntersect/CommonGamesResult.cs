using Arsenal.Domain.Steam;

namespace Arsenal.Application.SteamIntersect;

/// <summary>Outcome of comparing game libraries.</summary>
public abstract record CommonGamesResult
{
    /// <summary>Only the nested records can derive from this type.</summary>
    private CommonGamesResult()
    {
    }

    /// <summary>At least one library could be read.</summary>
    /// <param name="Profiles">The people compared, in the order requested.</param>
    /// <param name="Games">Games all of them own, in the order of the first person's library.</param>
    /// <param name="Excluded">The people left out, in the order requested.</param>
    public sealed record Success(
        IReadOnlyList<SteamProfile> Profiles,
        IReadOnlyList<SteamGame> Games,
        IReadOnlyList<ExcludedProfile> Excluded) : CommonGamesResult;

    /// <summary>Nothing could be compared.</summary>
    /// <param name="Error">Why it failed.</param>
    /// <param name="Excluded">Everyone requested, in that order.</param>
    public sealed record Failure(CommonGamesError Error, IReadOnlyList<ExcludedProfile> Excluded) : CommonGamesResult;
}
