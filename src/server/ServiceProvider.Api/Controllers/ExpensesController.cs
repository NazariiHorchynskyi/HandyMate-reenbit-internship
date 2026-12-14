using Microsoft.AspNetCore.Mvc;

using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Jobs.AddExpense;

namespace ServiceProvider.Api.Controllers;

/// <summary>
/// The Expenses of a Job of the signed-in Provider (Story 6.1, Design Note 6.1-T1). The owner is always the signed-in
/// Provider, from the access token: no route or body names a Provider.
/// </summary>
[ApiController]
[Route("api/jobs/{jobId:guid}/expenses")]
public sealed class ExpensesController(AddExpenseCommandHandler addExpenseHandler) : ControllerBase
{
    /// <summary>Adds an Expense to a Job of the signed-in Provider (Story 6.1).</summary>
    [HttpPost(Name = "AddExpense")]
    [ProducesResponseType<ExpenseResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public ActionResult<ExpenseResponse> PostAsync(Guid jobId, AddExpenseRequest request)
    {
        // TODO(6.1-T1): a stub until the code of 6.1-T1 calls the handler.
        _ = (addExpenseHandler, jobId, request);
        return StatusCode(StatusCodes.Status501NotImplemented);
    }
}