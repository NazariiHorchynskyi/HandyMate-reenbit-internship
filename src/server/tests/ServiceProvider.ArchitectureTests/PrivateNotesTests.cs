using System.Reflection;

using ServiceProvider.Api.Dto;
using ServiceProvider.Application.Customers;
using ServiceProvider.Application.Customers.GetCustomer;
using ServiceProvider.Domain.Customers;

namespace ServiceProvider.ArchitectureTests;

/// <summary>
/// A Customer's private notes (FR13) stay on the Customer card: only the types below may carry them, so no Document,
/// Version, email, Customer link or list row can (Design Note 2.1-T2). A new type that needs them is a deliberate,
/// reviewed change to this list.
/// </summary>
public sealed class PrivateNotesTests
{
    private static readonly Type[] AllowedTypes =
    [
        typeof(Customer),
        typeof(CustomerCardInput),
        typeof(CustomerDetails),
        typeof(CreateCustomerRequest),
        typeof(UpdateCustomerRequest),
        typeof(CustomerResponse),
    ];

    [Fact]
    public void Only_the_Customer_card_types_have_a_PrivateNotes_property()
    {
        var holders = new[] { typeof(Customer).Assembly, typeof(CustomerDetails).Assembly, typeof(CustomerResponse).Assembly }
            .SelectMany(assembly => assembly.GetTypes())
            .Where(type => type.GetProperties(BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance)
                .Any(property => property.Name.Contains("PrivateNotes", StringComparison.OrdinalIgnoreCase)))
            .ToHashSet();

        Assert.Empty(holders.Except(AllowedTypes).Select(type => type.FullName));
        // The list stays accurate: a type that no longer has the notes is taken off it.
        Assert.Empty(AllowedTypes.Except(holders).Select(type => type.FullName));
    }
}