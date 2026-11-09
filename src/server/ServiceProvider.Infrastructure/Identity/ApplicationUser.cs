using Microsoft.AspNetCore.Identity;

namespace ServiceProvider.Infrastructure.Identity;

/// <summary>
/// The sign-in account (email and password hash), stored in AspNetUsers. Business data lives in the
/// Domain <c>Provider</c>, linked one to one by <c>Provider.UserId</c>; Identity types stay in Infrastructure.
/// </summary>
public sealed class ApplicationUser : IdentityUser<Guid>
{
    public ApplicationUser()
    {
        // Set here, not by the database, so the id is known before the user is saved.
        Id = Guid.CreateVersion7();
    }
}