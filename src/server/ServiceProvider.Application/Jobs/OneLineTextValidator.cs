using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Jobs;

/// <summary>
/// The check of a one-line text field of a Job or a Visit, shared by <see cref="JobValidator"/> (the description) and
/// <see cref="VisitValidator"/> (the purpose): required, then one line, then not too long, after
/// <see cref="JobRules.CleanText"/>.
/// </summary>
internal static class OneLineTextValidator
{
    /// <returns>The first broken rule's code, or null when the text is valid.</returns>
    public static string? Error(string? value, int maxLength, string requiredCode, string invalidCode, string tooLongCode)
    {
        if (JobRules.CleanText(value) is not { } cleaned)
        {
            return requiredCode;
        }

        if (!JobRules.IsSingleLine(cleaned))
        {
            return invalidCode;
        }

        return cleaned.Length > maxLength ? tooLongCode : null;
    }
}