using System.Text;

namespace ServiceProvider.Application.Customers.ListCustomers;

/// <summary>
/// One row of the Customer list (Story 2.2, Design Note 2.2-T2). Carries only what the Customer lists and Choose
/// customer show and search (the email is for Choose customer, Design Note 3.2-T1): no On-site contact or private notes.
/// </summary>
/// <param name="Id">The Customer id.</param>
/// <param name="Name">A person's first and last name, or a business name, cleaned up.</param>
/// <param name="Email">The email as saved (trimmed, case kept); always set, the card requires it.</param>
/// <param name="Phones">The phone numbers as 10 digits, in their saved order; empty when none.</param>
/// <param name="FirstAddress">The text of the first Address in the saved order; null when there are no Addresses.</param>
public sealed record CustomerListItem(Guid Id, string Name, string Email, IReadOnlyList<string> Phones, string? FirstAddress)
{
    // ToString() shows the id only: the rest is personal data, and an accidental log must not carry it.
    private bool PrintMembers(StringBuilder builder)
    {
        builder.Append("Id = ").Append(Id);
        return true;
    }
}