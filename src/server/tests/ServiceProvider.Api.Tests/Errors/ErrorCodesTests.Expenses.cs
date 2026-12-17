using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Jobs;

namespace ServiceProvider.Api.Tests.Errors;

/// <summary>The Expense codes (Story 6.1, Design Note 6.1-T1, decision D) are published, so the client can map each one to its text.</summary>
public sealed partial class ErrorCodesTests
{
    [Fact]
    public void Every_expense_code_from_Application_is_published()
    {
        var expenseCodes = CodesOf(typeof(ExpenseErrorCodes));

        Assert.Equal(5, expenseCodes.Length);
        Assert.All(expenseCodes, code => Assert.Contains(code, ErrorCodes.All));
    }
}