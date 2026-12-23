using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

using ServiceProvider.Application.AnswerEmails;
using ServiceProvider.Application.Email;
using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Infrastructure.Client;
using ServiceProvider.Infrastructure.Email;
using ServiceProvider.Infrastructure.Identity;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// The email to the Provider when the Customer answers, on SQL Server (Story 4.10, Design Note 4.10-T1, decisions 2 to 5): the
/// claim, the marks, the retries, a restart, two workers and the owner's account email. The claim sees every Provider's events,
/// so this class has a database of its own (<see cref="OutboxDatabase"/>); its tests run one after the other and each starts
/// with no events.
/// </summary>
public sealed class EstimateAnswerEmailOutboxTests(EstimateAnswerEmailOutboxTests.OutboxDatabase database)
    : IClassFixture<EstimateAnswerEmailOutboxTests.OutboxDatabase>, IAsyncLifetime
{
    private const string Comment = "Too much, sorry";
    private const string ClientBaseUrl = "https://app.example.com";
    private static readonly DateOnly AnswerDay = new(2026, 11, 21);
    private static readonly ClientLinkBuilder JobLinks = new(Options.Create(new ClientOptions { BaseUrl = ClientBaseUrl }));

    private readonly Clock _clock = new(new DateTimeOffset(2026, 11, 21, 18, 0, 0, TimeSpan.Zero));
    private readonly ScriptedSender _sender = new();
    private readonly ListLogger<SendAnswerEmailsHandler> _logger = new();

    public async Task InitializeAsync()
    {
        await using var dbContext = CreateContext();
        await dbContext.Database.ExecuteSqlAsync($"DELETE FROM EstimateEvents");
    }

    public Task DisposeAsync() => Task.CompletedTask;

    [Fact]
    public async Task An_approval_and_a_rejection_go_to_each_owners_account_email_with_the_saved_values()
    {
        var first = await SeedAsync(approved: true);
        var second = await SeedAsync(approved: false);

        await PassAsync();

        Assert.Equal(2, _sender.Sent.Count);
        var approval = Assert.Single(_sender.Sent, message => message.To == first.AccountEmail);
        Assert.Equal("Linda Brown approved estimate E-0001", approval.Subject);
        Assert.Contains("Linda Brown approved estimate E-0001. The invoice is ready in the app.", approval.PlainTextBody, StringComparison.Ordinal);
        Assert.Contains("Job: Fix kitchen sink", approval.PlainTextBody, StringComparison.Ordinal);
        Assert.Contains("Total: $187.43", approval.PlainTextBody, StringComparison.Ordinal);
        Assert.Contains("Approved: 11/21/2026", approval.PlainTextBody, StringComparison.Ordinal);
        var rejection = Assert.Single(_sender.Sent, message => message.To == second.AccountEmail);
        Assert.Equal("Linda Brown rejected estimate E-0001", rejection.Subject);
        Assert.Contains("Linda Brown rejected estimate E-0001 and asked for a change.", rejection.PlainTextBody, StringComparison.Ordinal);
        Assert.Contains($"Comment: \"{Comment}\"", rejection.PlainTextBody, StringComparison.Ordinal);
        Assert.DoesNotContain("Comment:", approval.PlainTextBody, StringComparison.Ordinal);
        Assert.DoesNotContain(_sender.Sent, message => message.To == first.ProfileEmail || message.To == second.ProfileEmail);
        Assert.Equal(new EmailState(1, true, false), await StateAsync(first.EventId));
        AssertLogHasIdsOnly(first);
    }

    // BUG-054: the email is built after the answer; an approval says what the Estimate kept, a rejection what is current now.
    [Fact]
    public async Task An_edit_after_the_answer_shows_in_the_email_of_a_rejection_and_not_of_an_approval()
    {
        await SeedAsync(approved: true);
        await SeedAsync(approved: false);
        await using (var dbContext = CreateContext())
        {
            await dbContext.Database.ExecuteSqlAsync($"UPDATE Jobs SET Description = 'Fix bathroom sink'; UPDATE Customers SET Name = 'Renamed Customer';");
        }

        await PassAsync();

        var approval = Assert.Single(_sender.Sent, message => message.Subject.Contains("approved", StringComparison.Ordinal));
        Assert.Equal("Linda Brown approved estimate E-0001", approval.Subject);
        Assert.Contains("Job: Fix kitchen sink", approval.PlainTextBody, StringComparison.Ordinal);
        var rejection = Assert.Single(_sender.Sent, message => message.Subject.Contains("rejected", StringComparison.Ordinal));
        Assert.Equal("Renamed Customer rejected estimate E-0001", rejection.Subject);
        Assert.Contains("Job: Fix bathroom sink", rejection.PlainTextBody, StringComparison.Ordinal);
    }

    [Fact]
    public async Task The_email_has_the_one_link_to_the_Job_of_the_Estimate()
    {
        var seed = await SeedAsync(approved: false);

        await PassAsync();

        var message = Assert.Single(_sender.Sent);
        var link = $"{ClientBaseUrl}/jobs/{seed.JobId}";
        Assert.Contains($"<a href=\"{link}\">Open the job in HandyMate</a>", message.HtmlBody, StringComparison.Ordinal);
        Assert.Equal(1, CountOf("<a ", message.HtmlBody));
        Assert.Contains($"Revise the estimate in the job:\r\n{link}", message.PlainTextBody, StringComparison.Ordinal);
        Assert.DoesNotContain($"{link}?", message.HtmlBody + message.PlainTextBody, StringComparison.Ordinal);
    }

    // A new event type needs its own email (a CustomerActionKind and its words) or a decision that it has none. The unknown type is
    // refused in FindAsync, which the database CHECK on the event type hides from a seeded test; so this list is the reminder.
    [Fact]
    public void Every_Estimate_event_type_is_known_to_this_outbox()
    {
        Assert.Equal(
            [EstimateEventType.EstimateApproved, EstimateEventType.EstimateNotApproved],
            Enum.GetValues<EstimateEventType>().Order());
    }

    [Fact]
    public async Task An_event_whose_Provider_is_not_the_Provider_of_its_Estimate_is_sent_to_nobody()
    {
        var first = await SeedAsync(approved: true);
        var second = await SeedAsync(approved: true);
        var eventId = Guid.CreateVersion7();
        await using (var dbContext = CreateContext())
        {
            // Another Provider's event on the first Provider's Estimate: the read must match every join on the event's own Provider.
            await dbContext.Database.ExecuteSqlAsync($"""
                DELETE FROM EstimateEvents WHERE Id IN ({first.EventId}, {second.EventId});
                INSERT INTO EstimateEvents (Id, ProviderId, EstimateId, Type, OccurredAt, [On], Comment)
                SELECT {eventId}, e.ProviderId, {first.EstimateId}, 'EstimateApproved', {_clock.GetUtcNow()}, {AnswerDay}, NULL
                FROM Estimates e WHERE e.Id = {second.EstimateId};
                """);
        }

        await PassAsync();

        Assert.Equal(0, _sender.Calls);
        Assert.Empty(_sender.Sent);
        Assert.Equal(new EmailState(1, false, false), await StateAsync(eventId));
    }

    [Fact]
    public async Task A_claim_takes_the_oldest_events_first_in_their_order()
    {
        var seeds = new List<Seed>();
        for (var i = 0; i < 6; i++)
        {
            seeds.Add(await SeedAsync(approved: true));
            _clock.Advance(TimeSpan.FromSeconds(1));
        }

        var claimed = await ClaimAsync(_clock.GetUtcNow());

        Assert.Equal(
            seeds.Take(AnswerEmailPolicy.BatchSize).Select(seed => seed.EventId),
            claimed.Select(claim => claim.EventId));
    }

    [Fact]
    public async Task A_sender_that_throws_twice_and_then_works_sends_one_email_and_the_event_is_marked_sent()
    {
        var seed = await SeedAsync(approved: false);
        _sender.FailuresLeft = 2;

        await PassAsync();
        await PassAsync(TimeSpan.FromSeconds(29));
        await PassAsync(TimeSpan.FromSeconds(1));
        await PassAsync(TimeSpan.FromSeconds(119));
        await PassAsync(TimeSpan.FromSeconds(1));

        Assert.Equal(3, _sender.Calls);
        Assert.Equal([seed.AccountEmail], _sender.Sent.Select(message => message.To));
        Assert.Equal(new EmailState(3, true, false), await StateAsync(seed.EventId));
        AssertLogHasIdsOnly(seed);
    }

    [Fact]
    public async Task A_sender_that_throws_three_times_gives_up_logs_it_and_leaves_the_event_unsent_with_no_more_tries()
    {
        var seed = await SeedAsync(approved: false);
        _sender.FailuresLeft = int.MaxValue;

        await PassAsync();
        await PassAsync(TimeSpan.FromSeconds(30));
        await PassAsync(TimeSpan.FromMinutes(2));
        await PassAsync(TimeSpan.FromHours(1));
        await PassAsync(TimeSpan.FromDays(1));

        Assert.Equal(3, _sender.Calls);
        Assert.Empty(_sender.Sent);
        Assert.Contains("gave up", _logger.Text, StringComparison.OrdinalIgnoreCase);
        Assert.Equal(new EmailState(3, false, true), await StateAsync(seed.EventId));
        AssertLogHasIdsOnly(seed);
    }

    [Fact]
    public async Task A_sent_event_is_not_sent_again()
    {
        await SeedAsync(approved: true);

        await PassAsync();
        await PassAsync(TimeSpan.FromMinutes(5));
        await PassAsync(TimeSpan.FromDays(1));

        Assert.Single(_sender.Sent);
    }

    [Fact]
    public async Task A_claim_that_never_finished_is_sent_by_the_next_worker_once_its_lease_ends()
    {
        var seed = await SeedAsync(approved: true);
        await using (var crashed = CreateContext())
        {
            Assert.Single(await new EstimateAnswerEmailOutbox(crashed, JobLinks).ClaimDueAsync(_clock.GetUtcNow(), CancellationToken.None));
        }

        await PassAsync(TimeSpan.FromMinutes(1));
        Assert.Empty(_sender.Sent);
        await PassAsync(TimeSpan.FromMinutes(1));

        Assert.Equal([seed.AccountEmail], _sender.Sent.Select(message => message.To));
        Assert.Equal(new EmailState(2, true, false), await StateAsync(seed.EventId));
    }

    [Fact]
    public async Task Two_workers_claiming_at_once_get_disjoint_events_and_a_claimed_event_waits_for_its_lease()
    {
        var seeds = new List<Seed>();
        for (var i = 0; i < 6; i++)
        {
            seeds.Add(await SeedAsync(approved: i % 2 == 0));
        }

        await using var firstContext = CreateContext();
        await using var secondContext = CreateContext();
        var now = _clock.GetUtcNow();
        var claims = await Task.WhenAll(
            new EstimateAnswerEmailOutbox(firstContext, JobLinks).ClaimDueAsync(now, CancellationToken.None),
            new EstimateAnswerEmailOutbox(secondContext, JobLinks).ClaimDueAsync(now, CancellationToken.None));

        // Six events are more than one batch: while one claim holds its rows, the other skips them (READPAST) and may get fewer or
        // none; whatever neither took is claimed by the next pass. No event is ever claimed twice.
        var claimed = claims.SelectMany(claim => claim).Select(claim => claim.EventId).ToList();
        Assert.Equal(claimed.Count, claimed.Distinct().Count());
        claimed.AddRange((await ClaimAsync(now)).Select(claim => claim.EventId));
        Assert.Equal(seeds.Select(seed => seed.EventId).Order(), claimed.Order());
        Assert.Empty(await ClaimAsync(now.Add(AnswerEmailPolicy.Lease).AddSeconds(-1)));
        var again = await ClaimAsync(now.Add(AnswerEmailPolicy.Lease));
        // Six events are more than one batch, so the claim after the lease takes a full batch of them.
        Assert.Equal(AnswerEmailPolicy.BatchSize, again.Count);
        Assert.All(again, claim => Assert.Equal(2, claim.Attempt));
    }

    [Fact]
    public async Task A_mark_with_a_stale_try_changes_nothing()
    {
        var seed = await SeedAsync(approved: true);
        var now = _clock.GetUtcNow();
        var stale = Assert.Single(await ClaimAsync(now));
        var current = Assert.Single(await ClaimAsync(now.Add(AnswerEmailPolicy.Lease)));

        await using (var dbContext = CreateContext())
        {
            var outbox = new EstimateAnswerEmailOutbox(dbContext, JobLinks);
            await outbox.MarkSentAsync(stale, now, CancellationToken.None);
            await outbox.MarkFailedAsync(stale, now, CancellationToken.None);
            await outbox.MarkRetryAsync(stale, now, CancellationToken.None);
        }

        Assert.Equal(new EmailState(2, false, false), await StateAsync(seed.EventId));
        // The stale retry did not cut the current claim's lease short.
        Assert.Empty(await ClaimAsync(now.Add(AnswerEmailPolicy.Lease).Add(AnswerEmailPolicy.Lease).AddSeconds(-1)));
        await using (var dbContext = CreateContext())
        {
            await new EstimateAnswerEmailOutbox(dbContext, JobLinks).MarkSentAsync(current, now, CancellationToken.None);
        }

        Assert.Equal(new EmailState(2, true, false), await StateAsync(seed.EventId));
    }

    [Fact]
    public async Task A_new_worker_sends_an_unsent_event_on_its_first_pass()
    {
        var seed = await SeedAsync(approved: true);
        var services = new ServiceCollection()
            .AddScoped(_ => CreateContext())
            .AddScoped<IAnswerEmailOutbox>(provider => new EstimateAnswerEmailOutbox(provider.GetRequiredService<AppDbContext>(), JobLinks))
            .AddSingleton<IEmailSender>(_sender)
            .AddSingleton(TimeProvider.System)
            .AddSingleton<ILogger<SendAnswerEmailsHandler>>(_logger)
            .BuildServiceProvider();
        await using (services)
        {
            using var worker = new AnswerEmailWorker(
                services.GetRequiredService<IServiceScopeFactory>(),
                TimeProvider.System,
                Options.Create(new AnswerEmailOptions { PollInterval = TimeSpan.FromHours(1) }),
                new ListLogger<AnswerEmailWorker>());

            await worker.StartAsync(CancellationToken.None);
            await _sender.WaitForAsync(1);
            await worker.StopAsync(CancellationToken.None);
        }

        Assert.Equal([seed.AccountEmail], _sender.Sent.Select(message => message.To));
    }

    private async Task PassAsync(TimeSpan? after = null)
    {
        _clock.Advance(after ?? TimeSpan.Zero);
        await using var dbContext = CreateContext();
        var handler = new SendAnswerEmailsHandler(new EstimateAnswerEmailOutbox(dbContext, JobLinks), _sender, _clock, _logger);
        await handler.HandleAsync(CancellationToken.None);
    }

    private async Task<IReadOnlyList<ClaimedAnswerEvent>> ClaimAsync(DateTimeOffset now)
    {
        await using var dbContext = CreateContext();
        return await new EstimateAnswerEmailOutbox(dbContext, JobLinks).ClaimDueAsync(now, CancellationToken.None);
    }

    private static int CountOf(string value, string text) => text.Split(value).Length - 1;

    private void AssertLogHasIdsOnly(Seed seed)
    {
        Assert.Contains(seed.EventId.ToString(), _logger.Text, StringComparison.Ordinal);
        Assert.Contains(seed.EstimateId.ToString(), _logger.Text, StringComparison.Ordinal);
        foreach (var secret in new[] { seed.AccountEmail, seed.ProfileEmail, "@", Comment, "Linda Brown" })
        {
            Assert.DoesNotContain(secret, _logger.Text, StringComparison.Ordinal);
        }
    }

    private async Task<EmailState> StateAsync(Guid eventId)
    {
        await using var dbContext = CreateContext();
        return await dbContext.Database
            .SqlQuery<EmailState>($"""
                SELECT EmailAttempts AS Attempts,
                       CAST(CASE WHEN EmailSentAt IS NULL THEN 0 ELSE 1 END AS bit) AS Sent,
                       CAST(CASE WHEN EmailFailedAt IS NULL THEN 0 ELSE 1 END AS bit) AS GaveUp
                FROM EstimateEvents WHERE Id = {eventId}
                """)
            .SingleAsync();
    }

    /// <summary>A Provider whose account email and Company profile email differ, a Customer, a Job, an answered Estimate and its event.</summary>
    private async Task<Seed> SeedAsync(bool approved)
    {
        var accountEmail = $"owner.{Guid.NewGuid():N}@example.com";
        var profileEmail = $"company.{Guid.NewGuid():N}@example.com";
        var user = new ApplicationUser
        {
            UserName = accountEmail,
            NormalizedUserName = accountEmail.ToUpperInvariant(),
            Email = accountEmail,
            NormalizedEmail = accountEmail.ToUpperInvariant(),
        };
        var provider = Provider.Create(user.Id, DateTimeOffset.UtcNow, "America/Chicago", profileEmail);
        await using var dbContext = CreateContext();
        dbContext.Users.Add(user);
        dbContext.Providers.Add(provider);
        await dbContext.SaveChangesAsync();

        var (customerId, jobId, estimateId, eventId) = (Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.CreateVersion7());
        var status = approved ? "Approved" : "NotApproved";
        var type = approved ? "EstimateApproved" : "EstimateNotApproved";
        string? comment = approved ? null : Comment;
        var answeredAt = _clock.GetUtcNow();

        // As the Domain does (BUG-054): an approval keeps the title and the name, a rejection keeps none.
        var (keptTitle, keptName) = approved ? ("Fix kitchen sink", "Linda Brown") : ((string?)null, (string?)null);
        await dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO Customers (Id, ProviderId, Name, Email, CreatedAt, Version)
            VALUES ({customerId}, {provider.Id}, 'Linda Brown', 'linda@example.com', {answeredAt}, 0);
            INSERT INTO Jobs (Id, ProviderId, CustomerId, Description, Status, CreatedOn, Version)
            VALUES ({jobId}, {provider.Id}, {customerId}, 'Fix kitchen sink', 'Active', {AnswerDay}, 0);
            INSERT INTO Estimates (Id, ProviderId, JobId, Number, Status, CreatedOn, JobTitle, CustomerName, Version, Subtotal, Tax, Total, CustomerComment)
            VALUES ({estimateId}, {provider.Id}, {jobId}, 'E-0001', {status}, {AnswerDay}, {keptTitle}, {keptName}, 1, 172.15, 15.28, 187.43, {comment});
            INSERT INTO EstimateEvents (Id, ProviderId, EstimateId, Type, OccurredAt, [On], Comment)
            VALUES ({eventId}, {provider.Id}, {estimateId}, {type}, {answeredAt}, {AnswerDay}, {comment});
            """);
        return new Seed(eventId, estimateId, jobId, accountEmail, profileEmail);
    }

    private AppDbContext CreateContext() => new(
        new DbContextOptionsBuilder<AppDbContext>().UseSqlServer(database.ConnectionString).Options,
        NoCurrentProvider.Instance);

    private sealed record Seed(Guid EventId, Guid EstimateId, Guid JobId, string AccountEmail, string ProfileEmail);

    private sealed record EmailState(int Attempts, bool Sent, bool GaveUp);

    /// <summary>A migrated database of this class's own, in the shared container.</summary>
    public sealed class OutboxDatabase : IAsyncLifetime
    {
        public string ConnectionString { get; private set; } = string.Empty;

        public async Task InitializeAsync()
        {
            ConnectionString = await SqlServerTestDatabase.GetNewDatabaseConnectionStringAsync();
            await using var dbContext = new AppDbContext(
                new DbContextOptionsBuilder<AppDbContext>().UseSqlServer(ConnectionString).Options,
                NoCurrentProvider.Instance);
            await dbContext.Database.MigrateAsync();
        }

        public Task DisposeAsync() => Task.CompletedTask;
    }

    private sealed class Clock(DateTimeOffset start) : TimeProvider
    {
        private DateTimeOffset _now = start;

        public override DateTimeOffset GetUtcNow() => _now;

        public void Advance(TimeSpan by) => _now += by;
    }

    /// <summary>Fails <see cref="FailuresLeft"/> sends with a message that repeats the address and the comment, then records them.</summary>
    private sealed class ScriptedSender : IEmailSender
    {
        private readonly List<EmailMessage> _sent = [];

        public int FailuresLeft { get; set; }

        public int Calls { get; private set; }

        public IReadOnlyList<EmailMessage> Sent
        {
            get
            {
                lock (_sent)
                {
                    return [.. _sent];
                }
            }
        }

        public Task SendAsync(EmailMessage message, CancellationToken cancellationToken)
        {
            lock (_sent)
            {
                Calls++;
                if (FailuresLeft > 0)
                {
                    FailuresLeft--;
                    throw new EmailSendException(EmailSendFailure.Unavailable, $"refused {message.To}: {message.PlainTextBody}");
                }

                _sent.Add(message);
                return Task.CompletedTask;
            }
        }

        public async Task WaitForAsync(int count)
        {
            var deadline = DateTime.UtcNow.AddSeconds(15);
            while (Sent.Count < count && DateTime.UtcNow < deadline)
            {
                await Task.Delay(50);
            }

            Assert.True(Sent.Count >= count, $"Expected {count} emails, got {Sent.Count}.");
        }
    }
}