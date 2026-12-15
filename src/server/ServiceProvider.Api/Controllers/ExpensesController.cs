using Microsoft.AspNetCore.Mvc;

using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Jobs;
using ServiceProvider.Application.Jobs.AddExpense;
using ServiceProvider.Application.Jobs.DeleteExpense;
using ServiceProvider.Application.Jobs.UpdateExpense;

namespace ServiceProvider.Api.Controllers;

/// <summary>
/// The Expenses of a Job of the signed-in Provider (Story 6.1, Design Note 6.1-T1; Story 6.2, Design Note 6.2-T1). The owner is always the signed-in
/// Provider, from the access token: no route or body names a Provider.
/// </summary>
[ApiController]
[Route("api/jobs/{jobId:guid}/expenses")]
public sealed class ExpensesController(
    AddExpenseCommandHandler addExpenseHandler,
    UpdateExpenseCommandHandler updateExpenseHandler,
    DeleteExpenseCommandHandler deleteExpenseHandler) : ControllerBase
{
    // The remarks stay on one line on purpose: a line break in them reaches openapi.json as \r\n on Windows
    // and \n on Linux, so the committed file would never match the CI build.
    /// <summary>Adds an Expense to a Job of the signed-in Provider (Story 6.1).</summary>
    /// <remarks>Both fields are required. The answer is <c>201</c> with the Expense and the Job's address in <c>Location</c>; the Expense is listed last in the Job's <c>expenses</c>, and <c>expensesTotal</c> and <c>hasExpenses</c> change with it. Invalid fields return <c>validation.failed</c> with every field error at once, checked before anything is loaded: <c>expense.name_required</c>, <c>expense.name_one_line</c> or <c>expense.name_too_long</c> (over 100 characters after trimming) on <c>name</c>, and <c>expense.amount_out_of_range</c> on <c>amount</c> (missing, 0 or less, more than 999999.99, or more than 2 decimal places); nothing is saved. An Active, a Completed and a Canceled Job all take an Expense. A Job that already has 20 Expenses returns <c>400 validation.failed</c> with <c>expense.too_many</c> on <c>expenses</c>. Adding an Expense raises the Job's <c>version</c> by 1, so the client reads the Job again; a save that lost a race with another device returns <c>409 resource.changed_elsewhere</c>. Another Provider's Job returns the same <c>404 resource.not_found</c> as a missing one.</remarks>
    [HttpPost(Name = "AddExpense")]
    [ProducesResponseType<ExpenseResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<ExpenseResponse>> PostAsync(Guid jobId, AddExpenseRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        Response.Headers.CacheControl = "no-store";

        var result = await addExpenseHandler.HandleAsync(
            new AddExpenseCommand(jobId, new ExpenseInput(request.Name, request.Amount)),
            cancellationToken);

        return result.Status switch
        {
            // The Expense has no address of its own: it is read with its Job.
            ExpenseChangeStatus.Saved => CreatedAtRoute(JobsController.GetJobRoute, new { id = jobId }, ExpenseResponse.From(result.Expense!)),
            // The validator uses the field names the client sent (name, amount), and the limit names expenses.
            ExpenseChangeStatus.Invalid => ApiProblems.ToResult(
                ApiProblems.ValidationFailed([.. result.Errors.Select(error => new ApiFieldError(error.Field, error.Code))])),
            ExpenseChangeStatus.NotFound => ApiProblems.ToResult(ApiProblems.NotFound()),
            ExpenseChangeStatus.ChangedElsewhere => ApiProblems.ToResult(ApiProblems.Conflict()),
            _ => throw new InvalidOperationException($"Unknown {nameof(ExpenseChangeStatus)}: {result.Status}."),
        };
    }

    /// <summary>Replaces the name and the amount of an Expense of a Job of the signed-in Provider (Story 6.2).</summary>
    [HttpPut("{expenseId:guid}", Name = "UpdateExpense")]
    [ProducesResponseType<ExpenseResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public ActionResult<ExpenseResponse> PutAsync(Guid jobId, Guid expenseId, UpdateExpenseRequest request)
    {
        // TODO(6.2-T1): a stub until the code of 6.2-T1 calls the handler.
        _ = (updateExpenseHandler, jobId, expenseId, request);
        return StatusCode(StatusCodes.Status501NotImplemented);
    }

    /// <summary>Deletes an Expense of a Job of the signed-in Provider for good (Story 6.2).</summary>
    [HttpDelete("{expenseId:guid}", Name = "DeleteExpense")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public IActionResult DeleteAsync(Guid jobId, Guid expenseId)
    {
        // TODO(6.2-T1): a stub until the code of 6.2-T1 calls the handler.
        _ = (deleteExpenseHandler, jobId, expenseId);
        return StatusCode(StatusCodes.Status501NotImplemented);
    }
}