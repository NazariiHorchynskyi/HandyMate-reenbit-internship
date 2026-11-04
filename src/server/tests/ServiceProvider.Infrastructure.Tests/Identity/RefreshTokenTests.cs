using ServiceProvider.Infrastructure.Identity;

namespace ServiceProvider.Infrastructure.Tests.Identity;

public sealed class RefreshTokenTests
{
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 4, 12, 0, 0, TimeSpan.Zero);
    private static readonly DateTimeOffset ExpiresAt = UtcNow.AddDays(7);
    private static readonly Guid UserId = Guid.NewGuid();
    private static readonly Guid FamilyId = Guid.NewGuid();

    [Fact]
    public void Create_SetsValues_AndStartsUnusedAndNotRevoked()
    {
        var hash = NewHash();

        var token = RefreshToken.Create(UserId, FamilyId, hash, UtcNow, ExpiresAt);

        Assert.NotEqual(Guid.Empty, token.Id);
        Assert.Equal(UserId, token.UserId);
        Assert.Equal(FamilyId, token.FamilyId);
        Assert.Equal(hash, token.TokenHash);
        Assert.Equal(UtcNow, token.CreatedAt);
        Assert.Equal(ExpiresAt, token.ExpiresAt);
        Assert.Null(token.UsedAt);
        Assert.Null(token.RevokedAt);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(31)]
    [InlineData(33)]
    public void Create_RejectsHashOfWrongLength(int length)
    {
        Assert.Throws<ArgumentException>(() =>
            RefreshToken.Create(UserId, FamilyId, new byte[length], UtcNow, ExpiresAt));
    }

    [Fact]
    public void Create_RejectsEmptyUserOrFamily()
    {
        Assert.Throws<ArgumentException>(() => RefreshToken.Create(Guid.Empty, FamilyId, NewHash(), UtcNow, ExpiresAt));
        Assert.Throws<ArgumentException>(() => RefreshToken.Create(UserId, Guid.Empty, NewHash(), UtcNow, ExpiresAt));
    }

    [Fact]
    public void Create_RejectsNonUtcTimes()
    {
        var local = new DateTimeOffset(2026, 11, 4, 14, 0, 0, TimeSpan.FromHours(2));

        Assert.Throws<ArgumentException>(() => RefreshToken.Create(UserId, FamilyId, NewHash(), local, local.AddDays(7)));
        Assert.Throws<ArgumentException>(() => RefreshToken.Create(UserId, FamilyId, NewHash(), UtcNow, local.AddDays(7)));
    }

    [Fact]
    public void Create_RejectsExpiryNotAfterNow()
    {
        Assert.Throws<ArgumentException>(() => RefreshToken.Create(UserId, FamilyId, NewHash(), UtcNow, UtcNow));
    }

    private static byte[] NewHash() => new byte[RefreshToken.TokenHashLength];
}