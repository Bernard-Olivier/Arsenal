namespace Arsenal.Application.SteamIntersect;

/// <summary>Why a friend lookup failed.</summary>
public enum LookupError
{
    /// <summary>The input is not a vanity name, SteamID64 or profile address.</summary>
    InvalidInput,

    /// <summary>No Steam profile matches the input.</summary>
    NotFound,

    /// <summary>The person's friend list is not visible.</summary>
    PrivateList,

    /// <summary>Steam couldn't be reached or didn't give a usable answer.</summary>
    ApiFailure,
}
