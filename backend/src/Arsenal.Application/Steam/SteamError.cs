namespace Arsenal.Application.Steam;

/// <summary>Why a call to Steam failed.</summary>
public enum SteamError
{
    /// <summary>The person's friend list is not visible.</summary>
    PrivateList,

    /// <summary>Steam couldn't be reached or didn't give a usable answer.</summary>
    ApiFailure,
}
