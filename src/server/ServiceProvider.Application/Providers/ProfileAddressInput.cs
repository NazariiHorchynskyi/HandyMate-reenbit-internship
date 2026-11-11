namespace ServiceProvider.Application.Providers;

/// <summary>An address as sent by the client; every part may be missing or empty.</summary>
public sealed record ProfileAddressInput(string? Street, string? Apartment, string? City, string? State, string? Zip);