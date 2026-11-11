namespace ServiceProvider.Application.Auth;

/// <summary>Allows one confirmation email per address in a time interval, so resending cannot be used to flood one inbox.</summary>
public interface IResendThrottle
{
    /// <summary>
    /// Takes the slot of this address if it is free. Returns false when an email was already sent to it inside the interval.
    /// Safe to call from parallel requests: only one of them gets the slot.
    /// </summary>
    bool TryAcquire(string email);
}