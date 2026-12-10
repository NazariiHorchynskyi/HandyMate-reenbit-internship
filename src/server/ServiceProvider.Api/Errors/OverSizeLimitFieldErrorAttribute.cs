namespace ServiceProvider.Api.Errors;

/// <summary>
/// The field error an endpoint answers when its body is over its <c>[RequestSizeLimit]</c>, e.g. the logo upload's
/// <c>profile.logo_too_large</c> on <c>logo</c> (a form, answered by <c>InvalidModelStateResponseFactory</c>) or reject's
/// <c>estimate.comment_too_long</c> on <c>comment</c> (JSON, answered by <see cref="ApiExceptionHandler"/>). Any other endpoint over
/// its limit gets the bare <c>validation.failed</c>.
/// </summary>
/// <param name="field">The field the client shows the error on.</param>
/// <param name="code">The error code, one of <see cref="ErrorCodes"/>.</param>
[AttributeUsage(AttributeTargets.Method)]
internal sealed class OverSizeLimitFieldErrorAttribute(string field, string code) : Attribute
{
    public string Field { get; } = field;

    public string Code { get; } = code;
}