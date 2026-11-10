using System.Diagnostics.CodeAnalysis;

using ServiceProvider.Application.Email;

namespace ServiceProvider.Application.Auth.PasswordReset;

/// <summary>
/// Sends the reset email off the request path (Design Note 1.4-T1, decision 6): the request only queues it, so a known
/// email answers as fast as an unknown one (D6). Implemented in Infrastructure with an in-memory queue and a background
/// service; an email still queued when the process stops is lost, and the user requests again.
/// </summary>
[SuppressMessage("Naming", "CA1711:Identifiers should not have incorrect suffix", Justification = "It is a queue of emails (first in, first out); the name says what it does.")]
public interface IPasswordResetEmailQueue
{
    /// <summary>
    /// Queues a ready message. Never throws for a full queue or a failed send: both are logged with
    /// <paramref name="userId"/> only, never the address or the link.
    /// </summary>
    /// <param name="userId">The user the email is for; the only value the failure logs may contain.</param>
    /// <param name="message">The email, with the link in its body.</param>
    void Enqueue(Guid userId, EmailMessage message);
}