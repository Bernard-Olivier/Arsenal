using Arsenal.Infrastructure.Caching;

namespace Arsenal.UnitTests;

/// <summary>Tests for the in-memory cache and its expiry.</summary>
public sealed class InMemoryCacheTests
{
    private static readonly TimeSpan FiveSeconds = TimeSpan.FromSeconds(5);

    private readonly ManualTimeProvider _time = new();
    private readonly InMemoryCache _cache;

    public InMemoryCacheTests() => _cache = new InMemoryCache(_time);

    [Fact]
    public void Returns_a_stored_value_before_it_expires()
    {
        _cache.Set("key", "value", FiveSeconds);

        AssertHolds("key", "value");
    }

    [Fact]
    public void Has_no_value_for_a_missing_key() => AssertHoldsNothing("missing");

    [Fact]
    public void Has_no_value_once_it_has_expired()
    {
        _cache.Set("key", "value", FiveSeconds);
        _time.Advance(FiveSeconds + TimeSpan.FromMilliseconds(1));

        AssertHoldsNothing("key");
        Assert.Equal(0, _cache.Count);
    }

    [Fact]
    public void Keeps_the_value_at_exactly_the_time_limit()
    {
        _cache.Set("key", "value", FiveSeconds);
        _time.Advance(FiveSeconds);

        AssertHolds("key", "value");
    }

    [Fact]
    public void Replaces_an_existing_value_and_its_time_limit()
    {
        _cache.Set("key", "old", TimeSpan.FromSeconds(1));
        _cache.Set("key", "new", TimeSpan.FromSeconds(10));
        _time.Advance(FiveSeconds);

        AssertHolds("key", "new");
    }

    [Fact]
    public void Stores_structured_values()
    {
        string[] ids = ["1", "2"];
        _cache.Set<IReadOnlyList<string>>("key", ids, FiveSeconds);

        Assert.True(_cache.TryGet<IReadOnlyList<string>>("key", out var value));
        Assert.Equal(ids, value);
    }

    [Fact]
    public void A_stored_null_differs_from_a_missing_key()
    {
        _cache.Set<string?>("key", null, FiveSeconds);

        Assert.True(_cache.TryGet<string?>("key", out var value));
        Assert.Null(value);
    }

    [Fact]
    public void Writing_removes_every_expired_entry()
    {
        _cache.Set("expired 1", "value", TimeSpan.FromSeconds(1));
        _cache.Set("expired 2", "value", TimeSpan.FromSeconds(2));
        _cache.Set("live", "value", TimeSpan.FromSeconds(10));
        _time.Advance(FiveSeconds);
        Assert.Equal(3, _cache.Count);

        _cache.Set("new", "value", FiveSeconds);

        Assert.Equal(2, _cache.Count);
        AssertHolds("live", "value");
        AssertHolds("new", "value");
    }

    /// <summary>Checks that a key holds a value.</summary>
    private void AssertHolds(string key, string expected)
    {
        Assert.True(_cache.TryGet<string>(key, out var value));
        Assert.Equal(expected, value);
    }

    /// <summary>Checks that a key holds no value.</summary>
    private void AssertHoldsNothing(string key) => Assert.False(_cache.TryGet<string>(key, out _));
}
