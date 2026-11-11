using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Domain.Tests.Providers;

public sealed class PostalAddressTests
{
    [Fact]
    public void Create_trims_every_part_and_turns_empty_into_null()
    {
        var address = PostalAddress.Create(" 12 Main St ", "  ", " Austin ", " TX ", " 78701 ");

        Assert.Equal("12 Main St", address.Street);
        Assert.Null(address.Apartment);
        Assert.Equal("Austin", address.City);
        Assert.Equal("TX", address.State);
        Assert.Equal("78701", address.Zip);
        Assert.False(address.IsEmpty);
    }

    [Fact]
    public void Create_with_every_part_empty_is_empty()
    {
        var address = PostalAddress.Create(null, "", " ", null, null);

        Assert.True(address.IsEmpty);
        Assert.Equal(PostalAddress.Empty, address);
    }

    [Fact]
    public void Create_accepts_any_subset_of_parts()
    {
        var address = PostalAddress.Create(null, null, "Austin", null, null);

        Assert.Equal("Austin", address.City);
        Assert.Null(address.Street);
        Assert.Null(address.State);
        Assert.Null(address.Zip);
    }

    [Fact]
    public void Create_accepts_a_whole_address_of_exactly_the_limit()
    {
        // 100 = 80 + 5 + 8 + 2 + 5.
        var address = PostalAddress.Create(new string('s', 80), "Apt 4", "Hartford", "CT", "06103");

        Assert.Equal(80, address.Street!.Length);
    }

    [Fact]
    public void Create_refuses_a_whole_address_over_the_limit()
    {
        // 101: the parts are added together; no single part is over the limit.
        Assert.Throws<ArgumentException>(() => PostalAddress.Create(new string('s', 81), "Apt 4", "Hartford", "CT", "06103"));
    }

    [Fact]
    public void Create_refuses_an_unknown_state()
    {
        Assert.Throws<ArgumentException>(() => PostalAddress.Create(null, null, null, "XX", null));
    }

    [Fact]
    public void Create_refuses_a_wrong_zip()
    {
        Assert.Throws<ArgumentException>(() => PostalAddress.Create(null, null, null, null, "1234"));
    }
}