namespace ServiceProvider.Application.Customers;

/// <summary>A Customer card field error.</summary>
/// <param name="Code">A code from <see cref="CustomerErrorCodes"/>.</param>
/// <param name="Field">The request field as the client sends it, e.g. <c>name</c>, <c>phones[1]</c> or <c>addresses[0].otherLabel</c>.</param>
public sealed record CustomerError(string Code, string Field);