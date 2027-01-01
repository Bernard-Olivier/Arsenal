using Arsenal.Domain.Steam;

namespace Arsenal.Application.SteamIntersect;

/// <summary>Outcome of a friend lookup.</summary>
public abstract record LookupResult
{
    /// <summary>Only the nested records can derive from this type.</summary>
    private LookupResult()
    {
    }

    /// <summary>The lookup succeeded.</summary>
    /// <param name="Self">The person looked up.</param>
    /// <param name="Friends">Their friends, in the order Steam lists them.</param>
    public sealed record Success(SteamProfile Self, IReadOnlyList<SteamProfile> Friends) : LookupResult;

    /// <summary>The lookup failed.</summary>
    /// <param name="Error">Why it failed.</param>
    public sealed record Failure(LookupError Error) : LookupResult;
}
