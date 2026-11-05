namespace ServiceProvider.Application.Auth;

/// <summary>Sends the email confirmation link (Story 1.2): right after sign-up and on "resend confirmation".</summary>
public interface IConfirmationEmailDispatcher
{
    /// <summary>
    /// Sends a link when the account exists and is not confirmed yet, at most once per address per interval.
    /// A failed send is logged, not thrown, and the caller is never told whether anything was sent,
    /// so no response can show which emails are registered (D6).
    /// </summary>
    /// <param name="email">A trimmed, valid address.</param>
    /// <param name="cancellationToken">Cancels the lookup and the send.</param>
    Task SendAsync(string email, CancellationToken cancellationToken);
}