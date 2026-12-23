using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

using ServiceProvider.Application.AnswerEmails;
using ServiceProvider.Application.Auth;
using ServiceProvider.Application.Auth.ChangePassword;
using ServiceProvider.Application.Auth.ConfirmEmail;
using ServiceProvider.Application.Auth.GetMe;
using ServiceProvider.Application.Auth.PasswordReset;
using ServiceProvider.Application.Auth.Refresh;
using ServiceProvider.Application.Auth.ResendConfirmation;
using ServiceProvider.Application.Auth.Sessions;
using ServiceProvider.Application.Auth.SignIn;
using ServiceProvider.Application.Auth.SignOut;
using ServiceProvider.Application.Auth.SignUp;
using ServiceProvider.Application.CatalogItems.CreateCatalogItem;
using ServiceProvider.Application.CatalogItems.DeleteCatalogItem;
using ServiceProvider.Application.CatalogItems.GetCatalogItem;
using ServiceProvider.Application.CatalogItems.ListCatalogItems;
using ServiceProvider.Application.CatalogItems.UpdateCatalogItem;
using ServiceProvider.Application.Customers.ArchiveCustomer;
using ServiceProvider.Application.Customers.CreateCustomer;
using ServiceProvider.Application.Customers.DeleteCustomer;
using ServiceProvider.Application.Customers.GetCustomer;
using ServiceProvider.Application.Customers.ListCustomers;
using ServiceProvider.Application.Customers.RestoreCustomer;
using ServiceProvider.Application.Customers.UpdateCustomer;
using ServiceProvider.Application.Estimates.CreateEstimate;
using ServiceProvider.Application.Estimates.DeleteEstimate;
using ServiceProvider.Application.Estimates.GenerateEstimateLink;
using ServiceProvider.Application.Estimates.GetEstimate;
using ServiceProvider.Application.Estimates.ListEstimates;
using ServiceProvider.Application.Estimates.PublicEstimates;
using ServiceProvider.Application.Estimates.PublicEstimates.AnswerEstimate;
using ServiceProvider.Application.Estimates.ReviseEstimate;
using ServiceProvider.Application.Estimates.UpdateEstimate;
using ServiceProvider.Application.Home.GetHome;
using ServiceProvider.Application.Invoices.CreateInvoice;
using ServiceProvider.Application.Invoices.CreateInvoiceFromEstimate;
using ServiceProvider.Application.Invoices.DeleteInvoice;
using ServiceProvider.Application.Invoices.GenerateInvoiceLink;
using ServiceProvider.Application.Invoices.GetInvoice;
using ServiceProvider.Application.Invoices.ListInvoices;
using ServiceProvider.Application.Invoices.PayInvoiceInCash;
using ServiceProvider.Application.Invoices.PublicInvoices;
using ServiceProvider.Application.Invoices.PublicInvoices.PayInvoice;
using ServiceProvider.Application.Invoices.PublicInvoices.RejectInvoice;
using ServiceProvider.Application.Invoices.ReviseInvoice;
using ServiceProvider.Application.Invoices.UpdateInvoice;
using ServiceProvider.Application.Jobs.AddExpense;
using ServiceProvider.Application.Jobs.AddVisit;
using ServiceProvider.Application.Jobs.CancelJob;
using ServiceProvider.Application.Jobs.CreateJob;
using ServiceProvider.Application.Jobs.DeleteExpense;
using ServiceProvider.Application.Jobs.DeleteJob;
using ServiceProvider.Application.Jobs.DeleteVisit;
using ServiceProvider.Application.Jobs.GetJob;
using ServiceProvider.Application.Jobs.ListJobs;
using ServiceProvider.Application.Jobs.ListVisitsOnDate;
using ServiceProvider.Application.Jobs.MoveToActive;
using ServiceProvider.Application.Jobs.UpdateExpense;
using ServiceProvider.Application.Jobs.UpdateJob;
using ServiceProvider.Application.Jobs.UpdateVisit;
using ServiceProvider.Application.Notifications.GetHasNewNotifications;
using ServiceProvider.Application.Notifications.GetTabNews;
using ServiceProvider.Application.Notifications.ListNotifications;
using ServiceProvider.Application.Notifications.MarkNotificationsRead;
using ServiceProvider.Application.Notifications.MarkTabSeen;
using ServiceProvider.Application.Providers.CompleteOnboarding;
using ServiceProvider.Application.Providers.GetProvider;
using ServiceProvider.Application.Providers.RemoveLogo;
using ServiceProvider.Application.Providers.UpdateProfile;
using ServiceProvider.Application.Providers.UpdateTaxAndTimeZone;
using ServiceProvider.Application.Providers.UploadLogo;
using ServiceProvider.Application.Status;

namespace ServiceProvider.Application;

public static class DependencyInjection
{
    /// <summary>Registers use cases and application services.</summary>
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        ArgumentNullException.ThrowIfNull(services);

        services.AddScoped<StatusService>();

        // Command handlers are plain classes (no MediatR yet: a team decision still open).
        services.AddScoped<SignUpCommandHandler>();
        services.AddScoped<ConfirmEmailCommandHandler>();
        services.AddScoped<ResendConfirmationCommandHandler>();
        services.AddScoped<IConfirmationEmailDispatcher, ConfirmationEmailDispatcher>();
        services.AddScoped<GetMeQueryHandler>();
        services.AddScoped<SignInCommandHandler>();
        services.AddScoped<RefreshSessionCommandHandler>();
        services.AddScoped<SignOutCommandHandler>();
        services.AddScoped<RequestPasswordResetCommandHandler>();
        services.AddScoped<CheckResetLinkCommandHandler>();
        services.AddScoped<ResetPasswordCommandHandler>();
        services.AddScoped<ChangePasswordCommandHandler>();
        services.AddScoped<GetProviderQueryHandler>();
        services.AddScoped<CompleteOnboardingCommandHandler>();
        services.AddScoped<UpdateProfileCommandHandler>();
        services.AddScoped<UpdateTaxAndTimeZoneCommandHandler>();
        services.AddScoped<UploadLogoCommandHandler>();
        services.AddScoped<RemoveLogoCommandHandler>();
        services.AddScoped<CreateCustomerCommandHandler>();
        services.AddScoped<GetCustomerQueryHandler>();
        services.AddScoped<ListCustomersQueryHandler>();
        services.AddScoped<UpdateCustomerCommandHandler>();
        services.AddScoped<ArchiveCustomerCommandHandler>();
        services.AddScoped<RestoreCustomerCommandHandler>();
        services.AddScoped<DeleteCustomerCommandHandler>();
        services.AddScoped<CreateCatalogItemCommandHandler>();
        services.AddScoped<GetCatalogItemQueryHandler>();
        services.AddScoped<ListCatalogItemsQueryHandler>();
        services.AddScoped<UpdateCatalogItemCommandHandler>();
        services.AddScoped<DeleteCatalogItemCommandHandler>();
        services.AddScoped<CreateJobCommandHandler>();
        services.AddScoped<GetJobQueryHandler>();
        services.AddScoped<ListJobsQueryHandler>();
        services.AddScoped<GetHomeQueryHandler>();
        services.AddScoped<ListNotificationsQueryHandler>();
        services.AddScoped<MarkNotificationsReadCommandHandler>();
        services.AddScoped<GetHasNewNotificationsQueryHandler>();
        services.AddScoped<GetTabNewsQueryHandler>();
        services.AddScoped<MarkTabSeenCommandHandler>();
        services.AddScoped<AddVisitCommandHandler>();
        services.AddScoped<UpdateVisitCommandHandler>();
        services.AddScoped<DeleteVisitCommandHandler>();
        services.AddScoped<AddExpenseCommandHandler>();
        services.AddScoped<UpdateExpenseCommandHandler>();
        services.AddScoped<DeleteExpenseCommandHandler>();
        services.AddScoped<CancelJobCommandHandler>();
        services.AddScoped<MoveToActiveCommandHandler>();
        services.AddScoped<CreateEstimateCommandHandler>();
        services.AddScoped<GetEstimateQueryHandler>();
        services.AddScoped<ListEstimatesQueryHandler>();
        services.AddScoped<UpdateEstimateCommandHandler>();
        services.AddScoped<DeleteEstimateCommandHandler>();
        services.AddScoped<ReviseEstimateCommandHandler>();
        services.AddScoped<GenerateEstimateLinkCommandHandler>();
        services.AddScoped<PublicEstimateQueryHandler>();
        services.AddScoped<PublicInvoiceQueryHandler>();
        services.AddScoped<PayInvoiceCommandHandler>();
        services.AddScoped<RejectInvoiceCommandHandler>();
        services.AddScoped<AnswerEstimateCommandHandler>();
        // SendAnswerEmailsHandler is not registered: the worker makes one per IAnswerEmailOutbox (Estimate and Invoice).
        services.AddScoped<GetInvoiceQueryHandler>();
        services.AddScoped<ListInvoicesQueryHandler>();
        services.AddScoped<CreateInvoiceCommandHandler>();
        services.AddScoped<GenerateInvoiceLinkCommandHandler>();
        services.AddScoped<UpdateInvoiceCommandHandler>();
        services.AddScoped<ReviseInvoiceCommandHandler>();
        services.AddScoped<DeleteInvoiceCommandHandler>();
        services.AddScoped<CreateInvoiceFromEstimateCommandHandler>();
        services.AddScoped<PayInvoiceInCashCommandHandler>();
        services.AddScoped<UpdateJobCommandHandler>();
        services.AddScoped<DeleteJobCommandHandler>();
        services.AddScoped<ListVisitsOnDateQueryHandler>();
        services.AddScoped<RefreshTokenRedeemer>();
        services.AddScoped<ISessionIssuer, SessionIssuer>();

        // The real clock; tests replace it to control "now".
        services.TryAddSingleton(TimeProvider.System);

        return services;
    }
}