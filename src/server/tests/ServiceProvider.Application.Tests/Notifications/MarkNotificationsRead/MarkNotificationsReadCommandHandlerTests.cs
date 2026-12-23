using NSubstitute;

using ServiceProvider.Application.Notifications;
using ServiceProvider.Application.Notifications.MarkNotificationsRead;

namespace ServiceProvider.Application.Tests.Notifications.MarkNotificationsRead;

/// <summary>Marking the cards on the screen read (BUG-057): exactly the ids sent, at the time now, and no write for none.</summary>
public sealed class MarkNotificationsReadCommandHandlerTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 23, 9, 0, 0, TimeSpan.Zero);

    private readonly INotificationRepository _repository = Substitute.For<INotificationRepository>();

    [Fact]
    public async Task Marks_the_ids_sent_at_the_time_now()
    {
        Guid[] ids = [Guid.NewGuid(), Guid.NewGuid()];

        await Handler().HandleAsync(new MarkNotificationsReadCommand(ids), CancellationToken.None);

        await _repository.Received(1).MarkReadAsync(ids, Now, Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task No_ids_write_nothing()
    {
        await Handler().HandleAsync(new MarkNotificationsReadCommand([]), CancellationToken.None);

        await _repository.DidNotReceiveWithAnyArgs().MarkReadAsync(default!, default, default);
    }

    private MarkNotificationsReadCommandHandler Handler() => new(_repository, new FixedTimeProvider(Now));
}