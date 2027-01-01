namespace Arsenal.Application.SteamIntersect;

/// <summary>Someone left out of a comparison.</summary>
/// <param name="Label">Their display name, or the requested id when they have no profile.</param>
/// <param name="Reason">Why they were left out.</param>
public sealed record ExcludedProfile(string Label, ExclusionReason Reason);

/// <summary>Why someone was left out of a comparison.</summary>
public enum ExclusionReason
{
    /// <summary>Their profile is private, and so is their library.</summary>
    Private,

    /// <summary>Their profile or library couldn't be read for any other reason.</summary>
    Unavailable,
}
