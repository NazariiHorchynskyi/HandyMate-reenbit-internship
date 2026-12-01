namespace ServiceProvider.Application.Estimates;

/// <summary>One refused value: a stable code and the field it belongs to, named as the client sent it.</summary>
public sealed record EstimateError(string Code, string Field);