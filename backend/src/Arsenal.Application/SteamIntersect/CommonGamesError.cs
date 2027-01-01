namespace Arsenal.Application.SteamIntersect;

/// <summary>Why a comparison failed.</summary>
public enum CommonGamesError
{
    /// <summary>No ids were given.</summary>
    InvalidInput,

    /// <summary>Nobody's library could be read.</summary>
    NoneReadable,

    /// <summary>Steam couldn't be reached or didn't give a usable answer.</summary>
    ApiFailure,
}
