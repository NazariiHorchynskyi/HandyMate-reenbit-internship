using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Infrastructure.Persistence.Configurations;

/// <summary>
/// A Job with its Visits (Story 3.1, Design Note 3.1-T1a/T1b, sections 3E and 4.3). The isolation filter and the
/// <c>ProviderId</c> concurrency token are added for every <see cref="IProviderOwned"/> type by
/// <see cref="ProviderIsolation"/>, not here; the Visits are owned, so the Job's filter covers them.
/// </summary>
internal sealed class JobConfiguration : IEntityTypeConfiguration<Job>
{
    // "Active", "Completed" or "Canceled" (Story 3.5), and room for a longer one later.
    private const int StatusMaxLength = 20;

    public void Configure(EntityTypeBuilder<Job> builder)
    {
        builder.ToTable("Jobs");

        builder.HasKey(job => job.Id);
        builder.Property(job => job.Id).ValueGeneratedNever();

        // Every Job belongs to one Provider. No navigation, so the Domain entities stay independent. Cascade only
        // matters if a Provider is ever removed (no such feature).
        builder.HasOne<Provider>()
            .WithMany()
            .HasForeignKey(job => job.ProviderId)
            .OnDelete(DeleteBehavior.Cascade);

        // SQL Server refuses a second cascade path to Jobs (Providers -> Customers -> Jobs), and a Customer is never
        // deleted, so this key takes no action (Design Note 3.1-T1a, decision E1).
        builder.HasOne<Customer>()
            .WithMany()
            .HasForeignKey(job => job.CustomerId)
            .OnDelete(DeleteBehavior.NoAction);

        // Serves the Jobs list (Story 3.7): a seek on the Provider's rows by creation day. It also covers the Provider
        // foreign key, so EF Core drops the separate ProviderId index.
        builder.HasIndex(job => new { job.ProviderId, job.CreatedOn });

        builder.Property(job => job.Address).HasMaxLength(JobRules.AddressMaxLength);
        builder.Property(job => job.Description).HasMaxLength(JobRules.DescriptionMaxLength).IsRequired();

        // Stored by name ("Active", ...), so the rows read well and the enum order can change.
        builder.Property(job => job.Status).HasConversion<string>().HasMaxLength(StatusMaxLength).IsRequired();

        // Raised by the Domain on every edit (3.3) and checked by EF Core on every UPDATE (WHERE Version = @read), as on
        // Customers and catalog items.
        builder.Property(job => job.Version).IsConcurrencyToken().HasDefaultValue(0).ValueGeneratedNever();

        // Stub (3.5-T1a, decision H1): the Domain has the two dates, but the columns come with the migration of 3.5-T1b, which removes
        // these lines, so no model change is pending and the existing Job tests keep passing.
        builder.Ignore(job => job.CanceledOn);
        builder.Ignore(job => job.PaidOn);

        // Owned rows in their own table (Design Note 3.1-T1b, decision A1): they load and save with the Job and are covered by its isolation
        // filter, because an owned type cannot be queried on its own. Each Visit has its own id, so 3.3 can edit and
        // delete one; deleting a Job deletes its Visits.
        builder.OwnsMany(job => job.Visits, visits =>
        {
            visits.ToTable("Visits");
            visits.WithOwner().HasForeignKey(visit => visit.JobId);
            visits.HasKey(visit => visit.Id);
            visits.Property(visit => visit.Id).ValueGeneratedNever();
            visits.Property(visit => visit.Purpose).HasMaxLength(JobRules.PurposeMaxLength).IsRequired();

            // The order the Visits were entered in: the tie-break for two Visits on the same date at the same start time.
            visits.Property(visit => visit.Position).IsRequired();

            // Raised by the Domain on every change of this Visit (Story 3.3) and checked by EF Core on its UPDATE, as on
            // the Job; existing rows start at 0.
            visits.Property(visit => visit.Version).IsConcurrencyToken().HasDefaultValue(0).ValueGeneratedNever();
        });
        builder.Navigation(job => job.Visits).HasField("_visits").UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}