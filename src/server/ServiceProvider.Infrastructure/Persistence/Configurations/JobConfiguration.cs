using System.Globalization;

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Infrastructure.Persistence.Configurations;

/// <summary>
/// A Job with its Visits and Expenses (Story 3.1, Design Note 3.1-T1a/T1b, sections 3E and 4.3; Story 6.1). The isolation
/// filter and the <c>ProviderId</c> concurrency token are added for every <see cref="IProviderOwned"/> type by
/// <see cref="ProviderIsolation"/>, not here; the Visits and Expenses are owned, so the Job's filter covers them.
/// </summary>
internal sealed class JobConfiguration : IEntityTypeConfiguration<Job>
{
    // "Active", "Completed" or "Canceled" (Story 3.5), and room for a longer one later.
    private const int StatusMaxLength = 20;

    /// <summary>
    /// The foreign key to the Customer (its default name): a Job added for a Customer deleted meanwhile, or the delete of a
    /// Customer with a Job added meanwhile, breaks it.
    /// </summary>
    public const string CustomerForeignKeyName = "FK_Jobs_Customers_CustomerId";

    private const string StatusCheckName = "CK_Jobs_Status";

    private static readonly string StatusCheckSql =
        $"[Status] IN ({string.Join(", ", Enum.GetNames<JobStatus>().Select(name => $"N'{name}'"))})";

    // decimal(9,2), as the catalog item's Unit price: one Expense is up to 999,999.99 (ExpenseRules.AmountMax).
    private const int AmountPrecision = 9;

    private const string AmountCheckName = "CK_Expenses_Amount";

    // The database repeats the amount range of ExpenseRules (Design Note 6.1-T1, section 5.9). Built from AmountMax, so a new
    // limit changes the model and needs a migration that changes the CHECK.
    private static readonly string AmountCheckSql =
        $"[Amount] > 0 AND [Amount] <= {ExpenseRules.AmountMax.ToString(CultureInfo.InvariantCulture)}";

    public void Configure(EntityTypeBuilder<Job> builder)
    {
        // The database refuses any status but the JobStatus names (Design Note 3.5-T1b, decision B1). Built from the enum, so a
        // new or renamed status changes the model and needs a migration that changes the CHECK (and, for a rename, first
        // rewrites the stored rows).
        builder.ToTable("Jobs", table => table.HasCheckConstraint(StatusCheckName, StatusCheckSql));

        builder.HasKey(job => job.Id);
        builder.Property(job => job.Id).ValueGeneratedNever();

        // Every Job belongs to one Provider. No navigation, so the Domain entities stay independent. Cascade only
        // matters if a Provider is ever removed (no such feature).
        builder.HasOne<Provider>()
            .WithMany()
            .HasForeignKey(job => job.ProviderId)
            .OnDelete(DeleteBehavior.Cascade);

        // SQL Server refuses a second cascade path to Jobs (Providers -> Customers -> Jobs), so this key takes
        // no action (Design Note 3.1-T1a, decision E1). It also refuses the delete of a Customer with a Job (Story 2.3).
        builder.HasOne<Customer>()
            .WithMany()
            .HasForeignKey(job => job.CustomerId)
            .HasConstraintName(CustomerForeignKeyName)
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

        // Owned rows in their own table, as the Visits (Story 6.1, Design Note 6.1-T1, decision A): they load and save with the
        // Job, are covered by its isolation filter and go with it by the cascade. Every Expense change (add, edit, delete)
        // raises the Job's Version, so the Job's concurrency token holds the limit of 20 when two devices add at once.
        builder.OwnsMany(job => job.Expenses, expenses =>
        {
            expenses.ToTable("Expenses", table => table.HasCheckConstraint(AmountCheckName, AmountCheckSql));
            expenses.WithOwner().HasForeignKey(expense => expense.JobId);
            expenses.HasKey(expense => expense.Id);
            expenses.Property(expense => expense.Id).ValueGeneratedNever();
            expenses.Property(expense => expense.Name).HasMaxLength(ExpenseRules.NameMaxLength).IsRequired();
            expenses.Property(expense => expense.Amount).HasPrecision(AmountPrecision, ExpenseRules.AmountDecimals);

            // The order the Expenses were added in: the Job read lists them by it; an edit keeps it.
            expenses.Property(expense => expense.Position).IsRequired();

            // Raised by the Domain on every edit of this Expense (Story 6.2, Design Note 6.2-T1, decision A) and checked by EF
            // Core on its UPDATE and DELETE, as on the Visits; existing rows start at 0.
            expenses.Property(expense => expense.Version).IsConcurrencyToken().HasDefaultValue(0).ValueGeneratedNever();
        });
        builder.Navigation(job => job.Expenses).HasField("_expenses").UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}