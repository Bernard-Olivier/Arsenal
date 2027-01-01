using System.Diagnostics.CodeAnalysis;

namespace Arsenal.Infrastructure.Caching;

/// <summary>Short-lived storage shared by all requests. The implementation can change, e.g. to Redis, without touching its users.</summary>
public interface ICache
{
    /// <summary>Looks up a value.</summary>
    /// <typeparam name="T">Type the value was stored as.</typeparam>
    /// <param name="key">Key the value was stored under.</param>
    /// <param name="value">The stored value, which can itself be <see langword="null"/>.</param>
    /// <returns>True when the key holds a value that has not expired.</returns>
    bool TryGet<T>(string key, [MaybeNullWhen(false)] out T value);

    /// <summary>Stores a value, replacing any earlier one under the same key.</summary>
    /// <typeparam name="T">Type of the value.</typeparam>
    /// <param name="key">Key to store the value under.</param>
    /// <param name="value">The value to store.</param>
    /// <param name="timeToLive">How long the value stays available.</param>
    void Set<T>(string key, T value, TimeSpan timeToLive);
}
