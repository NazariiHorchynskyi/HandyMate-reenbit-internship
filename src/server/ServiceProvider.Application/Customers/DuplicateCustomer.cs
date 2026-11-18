using System.Text;

namespace ServiceProvider.Application.Customers;

/// <summary>
/// The other Customer that has a phone number being saved (Design Note 2.1-T3): enough for the form to say who it is
/// and to open that Customer.
/// </summary>
/// <param name="Id">The other Customer's id.</param>
/// <param name="Name">The other Customer's name, as saved.</param>
public sealed record DuplicateCustomer(Guid Id, string Name)
{
    // ToString() shows the id only: the name is personal data, and an accidental log must not carry it.
    private bool PrintMembers(StringBuilder builder)
    {
        builder.Append("Id = ").Append(Id);
        return true;
    }
}