using System.Diagnostics.CodeAnalysis;

namespace Arsenal.Application.Steam;

/// <summary>Outcome of a call to Steam: a value, or the reason it failed.</summary>
/// <typeparam name="T">Type of the value.</typeparam>
public sealed class SteamResult<T>
{
    /// <summary>Whether the call succeeded.</summary>
    private readonly bool _isSuccess;

    /// <summary>The value of a successful call.</summary>
    private readonly T? _value;

    /// <summary>The reason for a failed call.</summary>
    private readonly SteamError _error;

    /// <summary>Creates a result; callers use <see cref="Success"/> or <see cref="Failure"/>.</summary>
    /// <param name="isSuccess">Whether the call succeeded.</param>
    /// <param name="value">The value of a successful call.</param>
    /// <param name="error">The reason for a failed call.</param>
    private SteamResult(bool isSuccess, T? value, SteamError error)
    {
        _isSuccess = isSuccess;
        _value = value;
        _error = error;
    }

    /// <summary>Creates the result of a successful call.</summary>
    /// <param name="value">What Steam answered.</param>
    public static SteamResult<T> Success(T value) => new(true, value, default);

    /// <summary>Creates the result of a failed call.</summary>
    /// <param name="error">Why the call failed.</param>
    public static SteamResult<T> Failure(SteamError error) => new(false, default, error);

    /// <summary>Gets the value of a successful call, or the reason for a failed one.</summary>
    /// <param name="value">The value; only meaningful when this returns true.</param>
    /// <param name="error">The reason; only meaningful when this returns false.</param>
    /// <returns>True when the call succeeded.</returns>
    public bool TryGetValue([MaybeNullWhen(false)] out T value, out SteamError error)
    {
        value = _value;
        error = _error;
        return _isSuccess;
    }
}
