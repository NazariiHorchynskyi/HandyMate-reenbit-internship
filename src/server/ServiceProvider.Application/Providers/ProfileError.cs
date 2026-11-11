namespace ServiceProvider.Application.Providers;

/// <summary>A Company profile field error.</summary>
/// <param name="Code">A code from <see cref="ProfileErrorCodes"/>.</param>
/// <param name="Field">The request field as the client sends it, e.g. <c>businessName</c>, <c>phones[1]</c> or <c>address.zip</c>.</param>
public sealed record ProfileError(string Code, string Field);