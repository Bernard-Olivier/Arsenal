using System.Diagnostics.CodeAnalysis;

namespace Arsenal.Infrastructure.Caching;

/// <summary>
/// Cache held in the app's own memory. Every write removes all expired entries, so personal data
/// isn't kept just because nobody asks for it again.
/// </summary>
/// <param name="timeProvider">Supplies the current time.</param>
public sealed class InMemoryCache(TimeProvider timeProvider) : ICache
{
    /// <summary>Guards <see cref="_entries"/>, as requests use the cache at the same time.</summary>
    private readonly Lock _lock = new();

    /// <summary>The stored entries by key.</summary>
    private readonly Dictionary<string, Entry> _entries = [];

    /// <summary>Number of entries held in memory, including expired ones not yet removed.</summary>
    public int Count
    {
        get
        {
            lock (_lock)
            {
                return _entries.Count;
            }
        }
    }

    /// <inheritdoc />
    public bool TryGet<T>(string key, [MaybeNullWhen(false)] out T value)
    {
        lock (_lock)
        {
            if (_entries.TryGetValue(key, out var entry))
            {
                if (!entry.IsExpired(timeProvider.GetUtcNow()))
                {
                    value = (T)entry.Value!;
                    return true;
                }

                _entries.Remove(key);
            }
        }

        value = default;
        return false;
    }

    /// <inheritdoc />
    public void Set<T>(string key, T value, TimeSpan timeToLive)
    {
        lock (_lock)
        {
            var now = timeProvider.GetUtcNow();
            foreach (var (existingKey, entry) in _entries)
            {
                if (entry.IsExpired(now))
                {
                    _entries.Remove(existingKey);
                }
            }

            _entries[key] = new Entry(value, now + timeToLive);
        }
    }

    /// <summary>A stored value and when it expires.</summary>
    /// <param name="Value">The stored value.</param>
    /// <param name="ExpiresAt">Last moment the value is still available.</param>
    private sealed record Entry(object? Value, DateTimeOffset ExpiresAt)
    {
        /// <summary>Checks whether the value is no longer available.</summary>
        /// <param name="now">The current time.</param>
        public bool IsExpired(DateTimeOffset now) => now > ExpiresAt;
    }
}
