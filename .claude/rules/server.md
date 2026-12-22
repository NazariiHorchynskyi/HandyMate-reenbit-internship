---
paths:
  - "src/server/**"
---

# Server rules (`src/server`)

## Tech Stack

Versions are the ones in use today. NuGet versions come from `Directory.Packages.props` (Central Package Management). Update these tables whenever a version changes.

| Technology | Version | Notes |
| --- | --- | --- |
| .NET SDK | 10.0.403 | `global.json`, `rollForward: latestFeature`; target framework `net10.0` |
| C# | latest | Nullable and implicit usings on |
| ASP.NET Core Web API | 10.0 | Controllers; SignalR hubs for live updates (`ServiceProvider.Api/Realtime/`, the shared framework, no package) |
| Microsoft.AspNetCore.OpenApi | 10.0.14 | OpenAPI 3.0 document |
| Microsoft.Extensions.ApiDescription.Server | 10.0.14 | Writes `ServiceProvider.Api/openapi.json` on build |
| Swashbuckle.AspNetCore.SwaggerUI | 10.2.3 | Swagger UI only |
| Microsoft.AspNetCore.Identity.EntityFrameworkCore | 10.0.14 | Accounts, passwords, email confirmation tokens |
| Microsoft.AspNetCore.Authentication.JwtBearer | 10.0.14 | Access token validation |
| Microsoft.IdentityModel.JsonWebTokens | 8.19.2 | Token issuing |
| Microsoft.EntityFrameworkCore.SqlServer | 10.0.14 | ORM |
| Microsoft.EntityFrameworkCore.Design | 10.0.14 | Design time only |
| dotnet-ef (local tool) | 10.0.14 | `dotnet-tools.json`; keep on the same version as EF Core |
| Microsoft.Data.SqlClient | 6.1.8 | Pinned above EF Core's version for security fixes |
| Microsoft.Extensions.* (Configuration, Configuration.Abstractions, DependencyInjection.Abstractions, Diagnostics.HealthChecks, Hosting.Abstractions, Logging.Abstractions, Options.ConfigurationExtensions) | 10.0.14 | |
| Microsoft.AspNetCore.DataProtection.EntityFrameworkCore | 10.0.14 | Data Protection keys kept in SQL |
| Azure.Extensions.AspNetCore.DataProtection.Keys | 1.6.1 | Wraps the Data Protection keys with a Key Vault key |
| Azure.Communication.Email | 1.1.0 | Email in Azure |
| Azure.Storage.Blobs | 12.27.0 | File storage (Company logos); Azurite locally |
| Azure.Identity | 1.17.1 | Managed identity sign-in |
| MailKit | 4.18.2 | Local SMTP sender (Mailpit) only |
| .NET analyzers + `dotnet format` | `latest-recommended` | Warnings are errors |
| Docker images | `mcr.microsoft.com/dotnet/sdk:10.0`, `mcr.microsoft.com/dotnet/aspnet:10.0` | `api` and `migrator` (EF Core migration bundle) |

### Tests (`tests/`)

| Technology | Version |
| --- | --- |
| xunit | 2.9.3 |
| xunit.runner.visualstudio | 3.1.5 |
| Microsoft.NET.Test.Sdk | 17.14.1 |
| Microsoft.AspNetCore.Mvc.Testing | 10.0.14 |
| Microsoft.AspNetCore.SignalR.Client | 10.0.16 (Api.Tests only: the hub tests) |
| NSubstitute | 6.2.0 |
| Testcontainers.MsSql | 4.16.0 |
| coverlet.collector | 6.0.4 |

## Project Structure

Clean Architecture. A layer may depend only on the layers above it in this list: Domain ← Application ← Infrastructure ← Api. `tests/ServiceProvider.ArchitectureTests` enforces this. Inside each project, code is grouped by feature (`Auth/`, `Providers/`, `Email/`), and in Application by use case (`Auth/SignIn/`, `Auth/SignUp/`).

```
src/server/
├── ServiceProvider.slnx              # Solution
├── ServiceProvider.FastTests.slnf    # Solution filter: the test projects without a database (Domain, Application, Architecture); the first CI test step
├── ServiceProvider.DatabaseTests.slnf # Solution filter: Infrastructure.Tests and Api.Tests (SQL Server in Docker); the second CI test step. A new test project must be added to one of the two filters, or CI does not run it
├── global.json                       # Pinned .NET SDK
├── Directory.Build.props             # Shared build settings: net10.0, analyzers, warnings as errors
├── Directory.Packages.props          # Every NuGet version (Central Package Management)
├── dotnet-tools.json                 # Local tools: dotnet-ef
├── .editorconfig                     # Code style, enforced on build and by dotnet format
├── Dockerfile                        # Stages: build, bundle → migrator (EF migration bundle), publish → api
├── README.md                         # Running, configuration, tests, migrations
│
├── ServiceProvider.Domain/           # Entities and domain rules; no framework references
│   ├── GuidV7.cs                     # TimeOf: the creation time a version-7 id carries (null for another version); the Jobs list orders by it
│   ├── CatalogItems/
│   │   ├── CatalogItem.cs            # An item of a Provider's My Items (IProviderOwned): name, unit price, type, tax status, Version
│   │   ├── CatalogItemType.cs, TaxStatus.cs  # Service / Material; Taxable / NotTaxable
│   │   └── CatalogItemRules.cs       # Name and Unit price rules
│   ├── Customers/
│   │   ├── Customer.cs               # A Customer of one Provider (IProviderOwned): name, email, phones, Addresses, On-site contact, private notes, Version
│   │   ├── CustomerPhone.cs, CustomerAddress.cs, CustomerAddressLabel.cs, CustomerAddressInput.cs  # Owned rows and their input
│   │   └── CustomerRules.cs          # Customer card field rules (reuses the Company profile phone rule)
│   ├── Estimates/
│   │   ├── Estimate.cs               # The Estimate of one Job (IProviderOwned): number (E-0001), status, CreatedOn in the Provider's time zone, a copy of the Customer's name and first phone and of the Job address, the tax name and rate copied from the Provider's Tax settings (null with no Taxable item), the stored Subtotal, Tax and Total, Version, Line items; Update (a Draft's Line items replaced, tax and totals worked out again, Version raised), GuardDraft (only a Draft can be edited or deleted) and GenerateLink (a Draft's link: the token is made once and kept, the time is now + 7 days, nothing changes while it works; Version stays; Cancel and Reactivate clear the time and keep the token, so a Canceled Estimate's link stops at once); Create, Update and Revise share the checks and the money through PricedLineItems;
│   │   │                             #   Approve and Reject (the Customer's answer: a Draft only, the day in the Provider's time zone, the comment trimmed, Version raised, an EstimateEvent returned; the link is kept); Cancel keeps the answer, Reactivate clears it;
│   │   │                             #   Revise and GuardRevisable (Story 4.11: a NotApproved Estimate only; its Line items replaced as by Update, back to Draft, NotApprovedOn cleared (a NotApproved one has no ApprovedOn), LinkExpiresAt = now + 7 days even while the old link works (so GenerateLink is no longer the only writer of the link time), Version raised once; the token, the comment, the number and the copies stay; no event)
│   │   ├── EstimateEvent.cs, EstimateEventType.cs  # The record of an answer (IProviderOwned): EstimateApproved or EstimateNotApproved, time, day, comment (never changed); the database CHECK CK_EstimateEvents_Type allows only these; read by the email of Story 4.10 (its delivery state lives in shadow columns)
│   │   ├── EstimateLineItem.cs, EstimateLineItemInput.cs  # A Line item (name, unit price, type, tax status, quantity, Position) with its own id; no Provider of its own, reached only through its Estimate; the database CHECK CK_EstimateLineItems_Quantity allows a quantity from 1 to 999 only
│   │   ├── EstimateStatus.cs         # Draft, Approved, NotApproved or Canceled; the database CHECK CK_Estimates_Status allows only these
│   │   ├── DocumentLinkToken.cs      # The token of an Estimate's or Invoice's link: 16 random bytes, Base64Url, 22 characters [A-Za-z0-9_-]; IsWellFormed checks the shape
│   │   ├── PricedLineItems.cs        # The checked Line items of a new or changed priced document and its money, shared by Estimate.Create, Update, Revise and Invoice.Create (Story 5.2): the item checks (name, price, type, tax status, quantity, 1 to 20 items), the tax copy from the Provider's Tax settings (null with no Taxable item) and the subtotal, tax and total; internal, throws ArgumentException, changes nothing
│   │   ├── EstimateRule.cs, EstimateRuleException.cs  # The Estimate rules: not a Draft (NotDraft, an edit, a delete or an answer of a Canceled one), already answered (AlreadyAnswered) and not revisable (NotRevisable, a revise of anything but a NotApproved one)
│   │   ├── EstimateRules.cs          # The number format and the Line item limits: MaxItems (20) and QuantityMax (999), a quantity from 1 to 999 (name and price keep the My Items rules); the money rules: subtotal, taxable sum, tax rounded half-up to the cent (`CalculateTax`) and `IsTaxRateMissing` (a Taxable item with a rate of 0); the Estimate-only rules stay here
│   │   └── DocumentRules.cs          # The rules the Estimate and the Invoice share (Story 5.9, renamed from EstimateRules): the link rules `LinkLifetime` (7 days) and `IsLinkWorking` (a time not yet passed); the comment rules `CommentMaxLength` (1,000) and `CleanComment` (trimmed, null when blank)
│   ├── Invoices/
│   │   ├── Invoice.cs                # The Invoice of one Job (IProviderOwned, Story 5.1): number (I-0001), status, CreatedOn (the day it was made in the Provider's time zone), a copy of the approved Estimate's Customer name, phone, address, tax and stored totals, Version, Line items;
│   │   │                             #   Create (Story 5.2: an Invoice made directly in an Active Job with no Estimate and no Invoice; the Line items and money from PricedLineItems, CreatedOn today in the Provider's time zone, the Customer's name and first phone and the Job's address copied; every check first, then the Provider's next number; attaches it to the Job),
│   │   │                             #   CreateFromEstimate (on approval and on Add again, Story 5.8: an Approved Estimate only; CreatedOn today in the Provider's time zone, so the approval day on approval; every check first, then the Provider's next number; attaches it to the Job); no link to the Estimate;
│   │   │                             #   Update (Story 5.7: a Pending Invoice only, GuardPending; the Line items replaced and the money worked out again through PricedLineItems with the current Tax settings, Version raised);
│   │   │                             #   LinkToken and LinkExpiresAt, GenerateLink and GuardPending (Story 5.3: a Pending Invoice only; the Estimate's token, 7 days and "works" rules reused; the token made once and kept; Version stays; Revise sets LinkExpiresAt too, so GenerateLink is not its only writer);
│   │   │                             #   Cancel and Reactivate (Story 5.4, called only by the Job's cascade: Cancel leaves a Paid or Canceled one as it is, else Canceled, and keeps a rejection; Reactivate brings a Canceled one back to Pending and clears RejectedOn and the comment (Story 5.10); both clear LinkExpiresAt, keep the token and raise Version);
│   │                             #   Reject (Story 5.10: the Customer's rejection from the link: a Pending Invoice only, checked in the order of Pay (Paid or Rejected AlreadyAnswered, Canceled NotPending), then the comment (CleanComment, required, up to 1,000 characters, an ArgumentException); Rejected, RejectedOn = today in the Provider's time zone, the trimmed CustomerComment, Version raised, an InvoiceEvent with the comment returned; the link fields stay), Revise and GuardRevisable (Story 5.11: a Rejected Invoice only, else NotRevisable; the Line items replaced through the same private step as Update (PreparePricing and ApplyItems: owner check, items and tax, current Settings), Pending, RejectedOn cleared, the comment and the token kept (a token is made if there is none), LinkExpiresAt = now + 7 days even while the old link works, Version raised once; no event),
│   │                             #   Pay (Story 5.9: the Customer's payment from the link: a Pending Invoice only, else AlreadyAnswered (Paid, Rejected) or NotPending (Canceled); Paid, PaidOn = today in the Provider's time zone, PaidAt = now, Version raised, an InvoiceEvent returned; Cancel still leaves a Paid one), PayInCash (the Provider's Paid in cash: the same one private Paid step (MarkPaid) as Pay, a Pending Invoice only, else NotPending; Paid, PaidOn = today in the Provider's time zone, PaidAt = now, PaymentMethod Cash, no event, Version raised);
│   │                             #   PaidOn, PaidAt, PaymentMethod, RejectedOn and CustomerComment (Story 5.9: the answer, private setters; only the Paid step (Pay, PayInCash) writes PaidOn, PaidAt and PaymentMethod, Story 5.10: only Reject writes RejectedOn and the comment, Revise clears RejectedOn and keeps the comment, Reactivate clears both, Cancel keeps both; the database CHECK CK_Invoices_Rejection: Rejected needs a day and a comment, a day needs a comment and Rejected or Canceled)
│   │   ├── InvoiceEvent.cs, InvoiceEventType.cs  # The record of an answer (IProviderOwned, Story 5.9): InvoicePaid or InvoiceRejected (Story 5.10), time, day, Comment (the rejection's, null for a payment) (never changed); the database CHECK CK_InvoiceEvents_Type allows only the enum names; the key to the Invoice cascades (a Pending Invoice that was rejected and revised has an event and can be deleted); read by the Provider's email on a payment or a rejection (its delivery state lives in the four Email* shadow columns, as on EstimateEvents)
│   │   ├── PaymentMethod.cs          # Online (the Customer's Pay) or Cash (the Provider's Paid in cash); stored by name, the database CHECK CK_Invoices_PaymentMethod allows only these
│   │   ├── InvoiceLineItem.cs        # A Line item (a copy of an Estimate's, or made by Invoice.Create) with its own id; reached only through its Invoice; the database CHECK CK_InvoiceLineItems_Quantity allows 1 to 999
│   │   ├── InvoiceStatus.cs          # Pending, Rejected, Paid or Canceled (Pending is made; Canceled and back to Pending follow the Job, Story 5.4); the database CHECK CK_Invoices_Status allows only these
│   │   ├── InvoiceRule.cs, InvoiceRuleException.cs  # The Invoice rules: not Pending (NotPending, a Generate link, Edit or Delete of a Rejected, Paid or Canceled one, a Pay of a Canceled one) already answered (AlreadyAnswered, a Pay or Reject of a Paid or Rejected one) and not revisable (NotRevisable, a Revise of anything but a Rejected one); PayInCash refuses every non-Pending Invoice with NotPending; Reject of a Canceled one is NotPending
│   │   └── InvoiceRules.cs           # The number format (I- and at least 4 digits)
│   ├── Jobs/
│   │   ├── Job.cs                    # A Job of one Customer of one Provider (IProviderOwned): description, address (a copy), status, CreatedOn in the Provider's time zone, Version, 1 to 5 Visits, its Estimate and its Invoice (Cancel, MoveToActive and Complete carry their status to both through the one private CarryStatusToDocuments: Cancel cancels the Invoice unless it is Paid, MoveToActive brings a Canceled one back to Pending, Story 5.4);
│   │   │                             #   Update (description and address), CanBeDeleted (the status, the Estimate's and the Invoice's status) and GuardDelete (Story 3.6);
│   │   │                             #   0 to 20 Expenses: AddExpense (Story 6.1: the values, then the limit; any status; Position one above the highest; raises Version, so the Job's token holds the limit),
│   │   │                             #   UpdateExpense (Story 6.2: the add's name and amount rules, the amount rounded to 2 decimals; Position kept; raises the Expense's Version and the Job's, and returns false, changing nothing, when the trimmed name and rounded amount equal the stored ones) and RemoveExpense (Story 6.2: the others keep their Position; raises Version);
│   │   │                             #   every Expense change (add, edit, delete) raises the Job's Version by 1; none checks the Job's status
│   │   ├── Visit.cs, VisitInput.cs   # A Visit (date, start and end time, purpose, Position = entered order, Version) with its own id; no Provider of its own, reached only through its Job
│   │   ├── Expense.cs                # An Expense (name, amount, Position = added order; Story 6.1) with its own id; owned by its Job as a Visit, no Provider of its own; Version (Story 6.2: 0 when added, raised by each edit);
│   │   │                             #   made only by Job.AddExpense, changed only by Job.UpdateExpense
│   │   ├── ExpenseRules.cs           # The name (100 characters, the Job's text rules), the amount (more than 0 up to 999,999.99, 2 decimals: IsValidAmount) and MaxExpenses (20); the database CHECK CK_Expenses_Amount repeats the amount range
│   │   ├── ExpenseRule.cs, ExpenseRuleException.cs  # The Job rule adding an Expense can break: too many Expenses (the Job's status is never checked)
│   │   ├── VisitRule.cs, VisitRuleException.cs  # The Job rules a Visit change can break: a Completed or Canceled Job (job.locked, first), too many Visits, the only Visit, a Visit that is over
│   │   ├── JobStatus.cs              # Active, Completed (only Job.Complete, Epic 8) or Canceled; the database CHECK CK_Jobs_Status allows only these
│   │   ├── JobStatusRule.cs, JobStatusRuleException.cs  # The rules a status change can break (cancel, move to Active, complete)
│   │   ├── JobRule.cs, JobRuleException.cs  # The rules an edit or a delete of a Job can break: locked (Canceled), completed locked, the delete guard
│   │   └── JobRules.cs               # Description, purpose and Visit rules (an earlier end is the next day; NowIn gives the Provider's local time,
│   │                                 #   IsVisitLocked: a Visit is over once its day and its end have passed); the address keeps the Customer Address rules;
│   │                                 #   IsLocked (every status but Active: the one lock rule of every guard) and CanBeDeleted (the one delete guard: a Draft Estimate and a Pending Invoice go with their Job)
│   ├── Notifications/
│   │   ├── Notification.cs           # One card of the Provider's Notifications screen (IProviderOwned, Story 6.7): type, document id and number, the Customer name, the Job title, the Total with tax, the rejection's comment, OccurredAt and ReadAt; every value copied when the Customer answered (For), plain Guid columns and no foreign key to the document or the Job, so a delete or a rename never changes a card; the row is never deleted, only ReadAt is set
│   │   ├── NotificationType.cs       # EstimateApproved, EstimateRejected, InvoiceRejected or InvoicePaid; the database CHECK CK_Notifications_Type allows only these names (EstimateEventType.EstimateNotApproved maps to EstimateRejected)
│   │   └── NotificationTabs.cs       # Which types light which tab's dot (TypesOf): the Estimate answers and the Invoice answers
│   └── Providers/
│       ├── Provider.cs               # The Provider (the account owner): Company profile, Tax settings, time zone, Version, the last Estimate and Invoice numbers (TakeNextEstimateNumber and TakeNextInvoiceNumber raise one and Version)
│       ├── ProviderPhone.cs, CompanyProfileRules.cs   # Phones and the Company profile field rules
│       ├── TaxSettings.cs, TaxRules.cs  # Tax name and rate (EF complex type) and their rules; rate 0 means no tax
│       ├── TimeZoneRules.cs          # The 11 US time zones a Provider can pick
│       ├── ProviderTabSeen.cs, ProviderTab.cs  # When the Provider last opened one tab of the Estimates and Invoices screen (IProviderOwned, Story 6.7): a row per Provider and tab (Estimates, Invoices), keyed by both, with SeenAt; never a column on Provider, so Provider.Version does not move; the database CHECK CK_ProviderTabSeen_Tab allows only the tab names
│       └── IProviderOwned.cs         # Marks an entity that belongs to one Provider (isolation)
│
├── ServiceProvider.Application/      # Use cases and the ports (interfaces) the outer layers implement
│   ├── DependencyInjection.cs        # AddApplication()
│   ├── Auth/                         # Account use cases
│   │   ├── SignUp/, SignIn/, SignOut/, Refresh/, ConfirmEmail/, ResendConfirmation/, GetMe/, PasswordReset/, ChangePassword/
│   │   │                             # <Name>Command (or Query) + handler (+ result) for each use case
│   │   ├── Sessions/                 # Issuing and refreshing sessions: SessionIssuer, RefreshTokenRedeemer, SessionPolicy
│   │   ├── I*.cs                     # Ports: IAccountService, ITokenService, IEmailConfirmationService, IResendThrottle, ...
│   │   ├── PasswordPolicy.cs, EmailAddressRules.cs
│   │   └── AuthErrorCodes.cs         # Error codes the Api turns into responses
│   ├── Providers/
│   │   ├── ICurrentProvider.cs       # The signed-in Provider (implemented in Api)
│   │   ├── GetProvider/              # GetProviderQuery + handler, IProviderReader port (profile; FindTimeZoneAsync for GET /api/me), ProviderProfile
│   │   ├── CompleteOnboarding/, UpdateProfile/, UploadLogo/, RemoveLogo/, UpdateTaxAndTimeZone/
│   │   │                             # Command + handler + result for each profile change
│   │   ├── CompanyProfileValidator.cs, TaxAndTimeZoneValidator.cs  # Field errors before anything is loaded
│   │   ├── LogoRules.cs              # Logo size and formats (JPG, PNG, up to 1 MB)
│   │   └── ProfileErrorCodes.cs, IProviderRepository.cs, IFileStorage.cs
│   ├── CatalogItems/
│   │   ├── CreateCatalogItem/, UpdateCatalogItem/, GetCatalogItem/, ListCatalogItems/, DeleteCatalogItem/
│   │   │                             # Command (or Query) + handler for each use case
│   │   ├── CatalogItemValidator.cs   # Field errors before anything is loaded
│   │   └── CatalogItemInput.cs, CatalogItemDetails.cs, CatalogItemChangeResult.cs, CatalogItemChangeStatus.cs, CatalogItemError.cs, CatalogItemErrorCodes.cs, ICatalogItemRepository.cs
│   ├── Customers/
│   │   ├── CreateCustomer/, UpdateCustomer/  # Command + handler for each card change
│   │   ├── GetCustomer/              # GetCustomerQuery + handler, ICustomerReader port, CustomerDetails (the only read model with PrivateNotes)
│   │   ├── ListCustomers/            # ListCustomersQuery + handler, ICustomerListReader port, CustomerListItem (list row, no private data), CustomerList (rows + archived count)
│   │   ├── CustomerValidator.cs      # Field errors before anything is loaded
│   │   └── CustomerCardInput.cs, CustomerChangeResult.cs, CustomerChangeStatus.cs, CustomerError.cs, CustomerErrorCodes.cs, ICustomerRepository.cs
│   ├── Estimates/
│   │   ├── UpdateEstimate/, DeleteEstimate/  # Command + handler + result for editing and deleting a Draft; checks run in this order: not found, a stale version (changed elsewhere), not a Draft (estimate.not_draft on id), then for an edit the Line items and the tax rate; a delete that lost its save and finds the Estimate gone counts as deleted
│   │   ├── ReviseEstimate/           # Command + handler + result for revising a NotApproved Estimate (Story 4.11): not found, a stale version (changed elsewhere), not NotApproved (estimate.not_revisable on id), the Line items, the tax rate with the current Settings, then Revise; the clock is read once and that moment also decides the link in the read back; a lost save is changed elsewhere, with no repeat
│   │   ├── EstimateChange.cs, EstimateRuleErrors.cs  # The Line item mapping and the save and read back shared by create, edit, Generate link and revise; a broken Estimate rule to its code on id
│   │   ├── GenerateEstimateLink/     # Command + handler + result: not found, not a Draft (estimate.not_draft on id), then GenerateLink; the clock is read once and that moment also decides the link in every read of the answer; saves only when it changed; a lost save is the working link read back (a double tap), not found, or changed elsewhere
│   │   ├── CreateEstimate/, GetEstimate/  # Command (or Query) + handler; create checks the Job (missing, Canceled, Completed, already has an Estimate, has an Invoice (job.invoiced)), then the Line items, takes the number and saves once, the save also checking the Job's Version without raising it (Story 5.2); a lost save reads the Job again (not found, job.locked, job.completed_locked, job.invoiced, already_exists) or is changed elsewhere, with no repeat
│   │   ├── LineItemValidator.cs      # Line item field errors (items[i].field) before anything is saved, used by the Estimate and the Invoice creates; ValidateTaxRate gives estimate.tax_rate_required once the item fields are valid
│   │   ├── IEstimateLinkBuilder.cs   # Port: the full link of an Estimate's Customer page from its token
│   │   ├── ListEstimates/            # ListEstimatesQuery + handler (the signed-in Provider required), IEstimateListReader port, EstimateListItem (list row: number, status, day made, stored total, Job id and live title, Customer name and address copies; id-only ToString, no Line items)
│   │   ├── PublicEstimates/          # The Customer's link (Story 4.7): PublicEstimateQueryHandler (document and version; one place for the 404 estimate.link_expired and 410 estimate.canceled, order: token shape, find, Canceled, answered, Draft needs a working link), IPublicEstimateReader port (find by token), the Customer view and state models, PublicEstimateResult;
│   │   │                             #   IPublicEstimateRepository port (find by token, tracked, with the Provider's time zone; the Invoice source (Provider and Job with its Invoice); add the event and the Invoice; save);
│   │   │                             #   AnswerEstimate/ (Story 4.8): one handler for Approve and Reject (the read's checks, then a stale version, then the comment; one save with the event; a lost save is already answered or changed elsewhere), EstimateCommentValidator, the result with the saved answer;
│   │   │                             #   an approval also makes the Job's Pending Invoice in the same save unless the Job has one (Story 5.1)
│   │   ├── IEstimateRepository.cs, IEstimateReader.cs  # Ports: add, find (tracked, with Line items), remove and save (EstimateSaveResult), read with the live company block (GetAsync(id, ct) decides the link by the clock, GetAsync(id, asOf, ct) at a given moment)
│   │   └── EstimateDetails.cs, EstimateSummary.cs, EstimateItemInput.cs, EstimateError.cs, EstimateErrorCodes.cs, EstimateItemErrorCodes.cs  # Read models, input and codes (too_many_items and the Line item codes are published in the Api)
│   ├── Invoices/
│   │   ├── GetInvoice/               # GetInvoiceQuery + handler (Story 5.1)
│   │   ├── ListInvoices/             # ListInvoicesQuery + handler (the signed-in Provider required), IInvoiceListReader port, InvoiceListItem (Story 5.5: list row of number, status, day made, stored total, Job id and live title, Customer name and address copies; id-only ToString, no Line items)
│   │   ├── CreateInvoice/            # Command + handler + result (Story 5.2): makes the Pending Invoice of a Job directly; the checks in this order: not found, Canceled (job.locked), Completed (job.completed_locked), has an Estimate (invoice.estimate_exists), has an Invoice (409 invoice.already_exists), the Line items and the tax rate (the Estimate validator and codes), then Invoice.Create, one save with the Provider's new number and the Job's Version checked; a lost save reads the Job again (not found, job.locked, job.completed_locked, invoice.estimate_exists, invoice.already_exists) or is changed elsewhere, with no repeat
│   │   ├── ReviseInvoice/            # Command + handler + result for revising a Rejected Invoice (Story 5.11), as UpdateInvoice: not found, a stale version (changed elsewhere), not Rejected (invoice.not_revisable on id), the Line items and the tax rate of an edit, then Revise; the tax from the current Settings; a lost save is changed elsewhere, with no repeat; read back through IInvoiceReader
│   │   ├── UpdateInvoice/, DeleteInvoice/  # Command + handler + result (Stories 5.7, 5.8), as UpdateEstimate and DeleteEstimate: not found, a stale version (changed elsewhere), not Pending (invoice.not_pending on id), then for an edit the Line items and the tax rate; an edit's lost save is changed elsewhere; a delete that lost its save and finds the Invoice gone counts as deleted
│   │   ├── CreateInvoiceFromEstimate/  # Command + handler (Story 5.8, Add again; reuses CreateInvoiceResult): not found, Canceled (job.locked), Completed (job.completed_locked), has an Invoice (409 invoice.already_exists), no Estimate or not Approved (invoice.estimate_not_approved on jobId), then CreateFromEstimate, one save with the Job's Version checked; a lost save reads the Job again with the same checks or is changed elsewhere
│   │   ├── GenerateInvoiceLink/      # Command + handler + result (Story 5.3), as GenerateEstimateLink: not found, the clock read once, GenerateLink (invoice.not_pending on id); saves only when it changed; a lost save is the working link read back (a double tap), not found, or changed elsewhere
│   │   ├── PublicInvoices/           # The Customer's Invoice link (Story 5.9), the Invoice twin of PublicEstimates: PublicInvoiceQueryHandler (document and version; one place for the 404 invoice.link_expired and 410 invoice.canceled, order: token shape, find, Canceled, Paid or Rejected, Pending needs a working link), IPublicInvoiceReader port, PublicInvoiceView and the state models, PublicInvoiceResult;
│   │   │                             #   IPublicInvoiceRepository port (find by token, tracked, with the Provider's time zone; the Job; add the event; save as InvoiceSaveResult);
│   │   │                             #   RejectInvoice/ (Story 5.10): RejectInvoiceCommandHandler (Pay's checks and 3-try loop without the Job, a stale version, and last the comment through InvoiceCommentValidator: invoice.comment_required or invoice.comment_too_long on comment; one save with Invoice.Reject and the InvoiceRejected event), RejectInvoiceCommand, RejectInvoiceResult;
│   │   │                             #   PayInvoice/ (Story 5.9): PayInvoiceCommandHandler (the read's checks, then a stale version; one save with Invoice.Pay, Job.Complete and the event; a lost save is tried up to 3 times, then the row as it is now decides: 410, 409 already answered, 404 or changed elsewhere), PayInvoiceCommand, PayInvoiceResult with the saved answer
│   │   ├── PayInvoiceInCash/         # Command + handler + result (Story 5.9): the Provider's Paid in cash through the signed-in IInvoiceRepository; the checks in this order: not found (another Provider's too), not Pending (invoice.not_pending on id, whatever the version), a stale version (changed elsewhere), the Job (gone: not found; not Active: changed elsewhere); then one save of Invoice.PayInCash and Job.Complete with the same day, no event; the clock read once; a lost save is changed elsewhere, with no repeat
│   │   ├── IInvoiceRepository.cs, IInvoiceLinkBuilder.cs, InvoiceErrorCodes.cs  # Ports: add, find (tracked, with Line items), remove (with its Line items) and save (InvoiceSaveResult: Saved, AlreadyExists, ChangedElsewhere); the full link of an Invoice's Customer page from its token; codes invoice.estimate_exists (400 on jobId), invoice.already_exists (409), invoice.not_pending (on id), invoice.estimate_not_approved (on jobId), invoice.link_expired (404), invoice.canceled (410) and invoice.already_answered (409, with the saved answer) for the Customer's link, invoice.comment_required and invoice.comment_too_long (400, on comment, Story 5.10) and invoice.not_revisable (400, on id, Story 5.11)
│   │   ├── InvoiceError.cs           # A field error of an Invoice command (Story 5.3)
│   │   └── IInvoiceReader.cs, InvoiceDetails.cs (with InvoiceItemDetails, the link while it works and its time, PaidOn and PaymentMethod, and RejectedOn and CustomerComment (only while RejectedOn is set)), InvoiceSummary.cs  # Read port (GetAsync(id, ct) by the clock, GetAsync(id, asOf, ct) at a given moment) and models; the summary is the Job's invoice part, with the stored Subtotal the client works out the Job Profit from (Story 6.4; no answer has a profit field)
│   ├── Home/
│   │   └── GetHome/                  # GetHomeQuery + handler (the Provider's local now from the clock and time zone), IHomeReader port, HomeData (today, business name, hasJobs, Visits), HomeVisit (id-only ToString)
│   ├── Jobs/
│   │   ├── IJobLinkBuilder.cs        # Port (Story 6.6): the link to a Job's page for the Provider's emails, JobPageLink(jobId)
│   │   ├── CreateJob/, GetJob/, UpdateJob/, DeleteJob/, AddVisit/, UpdateVisit/, DeleteVisit/, CancelJob/, MoveToActive/, AddExpense/, UpdateExpense/, DeleteExpense/
│   │   │                             # Command (or Query) + handler for each use case; create, edit and the status changes read the saved Job back
│   │   ├── ListJobs/                 # ListJobsQuery + handler (the Provider's local now from the clock and time zone), IJobListReader port, JobListItem with the next or last Visit (JobListVisit), HasEstimate and HasInvoice (the Job has an Estimate, or an Invoice, in any status), JobList (today + rows)
│   │   ├── ListVisitsOnDate/         # ListVisitsOnDateQuery + handler (the day before to the next day), IVisitListReader port, DayVisit (overlap warning)
│   │   ├── JobStatusRuleErrors.cs, JobRuleErrors.cs  # A broken status rule, or a broken edit or delete rule (public), to its code on id
│   │   ├── JobChange.cs              # The shared save and read back of an edit or a status change (a Job deleted meanwhile is not found)
│   │   ├── JobChangeResult.cs, JobChangeStatus.cs  # Outcomes of editing a Job, canceling it or moving it to Active (an error on id is the Job's state)
│   │   ├── JobDeleteResult.cs, JobDeleteStatus.cs  # Outcomes of deleting a Job
│   │   ├── JobValidator.cs, VisitValidator.cs  # Field errors before anything is loaded; the Job one in the order of the request body (ValidateEdit:
│   │   │                             #   description, then address); VisitValidator
│   │   │                             #   holds the checks of one Visit (used by both) and refuses a Visit that is already over
│   │   ├── OneLineTextValidator.cs   # The one-line text check shared by the description and the Visit purpose
│   │   ├── VisitRuleErrors.cs        # Turns a broken Job rule (VisitRuleException) into its error code and field
│   │   ├── VisitChangeResult.cs, VisitChangeStatus.cs, VisitDeleteResult.cs, VisitDeleteStatus.cs  # Outcomes of adding, updating and deleting a Visit
│   │   ├── ExpenseValidator.cs       # Expense field errors before anything is loaded (Story 6.1): name (required, one line, too long, through OneLineTextValidator), then amount; ExpensesField for expense.too_many
│   │   ├── ExpenseInput.cs, ExpenseDetails.cs, ExpenseChangeResult.cs, ExpenseChangeStatus.cs, ExpenseErrorCodes.cs  # Input, read model (with Version), outcomes of an add or an edit (Saved, Invalid, NotFound, ChangedElsewhere) and the five expense.* codes;
│   │   │                             #   the edit (Story 6.2) checks the fields, then not found (the Job, or an Expense id not among its Expenses), then a stale Expense version, then, when nothing changed, answers the Expense at the same version without saving, else saves; the delete takes the Expense's version and checks not found, then a stale version (changed elsewhere), then saves; both load the Job with only its Expenses (FindWithExpensesAsync)
│   │   ├── ExpenseDeleteResult.cs, ExpenseDeleteStatus.cs  # Outcomes of deleting an Expense (Deleted, NotFound, ChangedElsewhere; Story 6.2)
│   │   └── JobInput.cs, JobDetails.cs (with the Estimate and Invoice summaries, and the Expenses and their total as init properties), CreateJobResult.cs, JobError.cs, JobErrorCodes.cs (with job.invoiced), IJobRepository.cs (with GuardVersion: the next save checks the Job's Version without raising it, for the Estimate and Invoice creates; FindToCompleteAsync: the Job alone, for Complete only, Paid in cash and the Customer's Pay; and FindWithExpensesAsync: the tracked Job with its Expenses but no Estimate or Invoice, for the Expense edit and delete)
│   ├── Notifications/                # The Provider's notifications (Story 6.7): NotificationMapper (one Notification from an answered document, its event kind and the Job title; the four handlers call it inside their retry loop, beside AddEvent),
│   │   │                             #   INotificationReader (HasUnreadAsync as an EXISTS, GetTabNewsAsync) and INotificationRepository (ReadUnreadAsync: one ExecuteUpdate over every unread row, then the rows it set newest first, in one transaction; MarkTabSeenAsync);
│   │   ├── ReadNotifications/        # ReadNotificationsCommand + handler, NotificationItem (card, id-and-type-only ToString)
│   │   ├── GetHasNewNotifications/   # GetHasNewNotificationsQuery + handler
│   │   ├── GetTabNews/               # GetTabNewsQuery + handler, TabNews (a bool per tab)
│   │   └── MarkTabSeen/              # MarkTabSeenCommand + handler (the signed-in Provider required)
│   ├── AnswerEmails/                 # The email to the Provider when the Customer answers an Estimate (Story 4.10) or an Invoice (Stories 5.9 and 5.10), shared: IAnswerEmailOutbox port (Kind, claim, read the finished AnswerEmailToSend, mark sent / retry / failed; ClaimedAnswerEvent, AnswerEmailKind), AnswerEmailToSend (id-only ToString),
│   │                                 #   AnswerEmailPolicy (3 tries, waits 30 s and 2 min, 2-minute lease, 20-second send timeout, 5 a pass), AnswerEmailText (US money and date, escaping, line breaks), SendAnswerEmailsHandler (one pass over one outbox; logs ids only, with the Estimate's log names (ids 2301-2303, 2305, 2306) or the Invoice's (2311-2313, 2315, 2316) by the outbox's Kind; the worker makes one handler per outbox)
│   ├── Email/                        # IEmailSender port, EmailMessage, ConfirmationEmail, PasswordResetEmail, PasswordChangedEmail, CustomerActionEmail (Story 6.6: one email for the four Customer events, CustomerActionKind EstimateApproved, EstimateRejected, InvoiceRejected, InvoicePaid; subject "{Customer} approved|rejected estimate E-0001" or "… rejected|paid invoice I-0001" (one line, no amount); greeting, one sentence, a box (Job, Customer, Total, the answer with its date, the comment of a rejection), the next step with the one plain `<a>` "Open the job in HandyMate" to the Job, sign-off, no footer; inline styles and a plain table, values HTML-escaped; Create throws ArgumentOutOfRangeException for an unknown kind) with its id-only data (CustomerActionEmailData)
│   ├── Persistence/IUnitOfWork.cs
│   ├── Realtime/                     # Live updates (Story 6.7): IRealtimePublisher (the port: NotificationCreatedAsync, DocumentChangedAsync), RealtimeDocumentKind,
│   │                                 #   DocumentChange (the `change` names of DocumentChanged) and RealtimeDocumentChange (one saved change of one document; RaisesVersion decides VersionChanged)
│   └── Status/                       # StatusService and its ports (app info, database status)
│
├── ServiceProvider.Infrastructure/   # Implements the Application ports: database, Identity, email, tokens, file storage
│   ├── DependencyInjection.cs        # AddInfrastructure()
│   ├── Persistence/
│   │   ├── AppDbContext.cs           # EF Core context (Identity tables + domain); ActAsProvider (internal: a context with nobody signed in acts as one Provider)
│   │   ├── AppDbContextFactory.cs    # Design-time factory for dotnet ef
│   │   ├── Configurations/           # IEntityTypeConfiguration<T> for each entity
│   │   ├── Migrations/               # EF Core migrations
│   │   ├── ProviderIsolation.cs, ProviderIsolationSaveChangesInterceptor.cs, IProviderIsolatedContext.cs
│   │   │                             # Global query filter and write guard for IProviderOwned entities
│   │   ├── UnitOfWork.cs, ProviderReader.cs, DatabaseStatus.cs
│   │   ├── CustomerRepository.cs, CustomerReader.cs, CustomerListReader.cs
│   │   ├── JobListReader.cs          # The Jobs list in one query: next Visit not yet over and last Visit by TOP(1) id + OUTER APPLY, HasEstimate and HasInvoice; then sorted once in memory: newest creation day first, then within a day by the creation time in each v7 id (GuidV7), newest first; an id of another version last in its day
│   │   ├── NotificationReader.cs     # The bell (an EXISTS over the unread rows) and the tab dots (the tabs' saved times, then one EXISTS per tab over its types) through the isolation filter
│   │   ├── NotificationRepository.cs # Marks every unread notification read with one ExecuteUpdate, then reads the rows it marked, newest first, in the same transaction (never sets ProviderId); writes a tab's "opened now" (an ExecuteUpdate, else an INSERT, else the UPDATE again when another request won)
│   │   ├── HomeReader.cs             # Home: business name and hasJobs in one small query; the Visits of Active Jobs in the next 3 days that are not over, in one projection
│   │   ├── VisitSql.cs               # The shared "Visit is not over" expression, used by JobListReader and HomeReader
│   │   ├── CatalogItemRepository.cs  # Catalog items: add, read, list by name then id, delete without the version
│   │   ├── JobRepository.cs          # Jobs with their Visits: add, remove (with the Visits, a Draft Estimate with its Line items and, by the database cascade, its events, and a Pending Invoice with its Line items), read with the Visits by date, start time and the
│   │   │                             #   entered order and the delete facts (CanBeDeleted and HasDraftDocuments from the Estimate's and the Invoice's status), find (tracked, with the Estimate and the Invoice, for changes), GuardVersion (marks the tracked Job's Version as modified with the same value, so the save adds WHERE Version = the one read; throws for an untracked Job), Customer check;
│   │   │                             #   it also adds the Estimate and Invoice summaries (number, status, stored total; the Invoice's stored subtotal too) to the Job read, and the Expenses (owned, table Expenses, cascade from Jobs; Story 6.1) by Position with their total and HasExpenses from that list;
│   │   │                             #   the owned Expenses load with find and go with remove; a save whose Expense INSERT finds the Job deleted (FK_Expenses_Jobs_JobId) is a lost save, as a stale Version is;
│   │   │                             #   each Expense's Version (Story 6.2, migration AddExpenseVersion) is in the read and is a concurrency token, so an Expense UPDATE or DELETE after another device's change is a lost save too
│   │   ├── EstimateRepository.cs     # Adds, finds (tracked, with Line items) and removes an Estimate and saves it with the Provider's new number in one save; a second Estimate for a Job, a repeated number and a lost Provider or Estimate version are told apart
│   │   ├── EstimateReader.cs         # Reads an Estimate with its Line items by Position, the Job description, the company block live from the profile (logo link signed) and the full Customer link while it works (by TimeProvider, or at the moment given), HasInvoice (the Job has an Invoice in any status, Story 5.4; the same check as EstimateRepository.JobHasInvoiceAsync); the Customer's comment only while NotApprovedOn is set (it stays stored after a revise, which clears NotApprovedOn; a Canceled one keeps showing it)
│   │   ├── EstimateListReader.cs     # The Estimates list in one no-tracking query: Estimates joined to Jobs (live title), newest day first, then number descending (text order; right while the number has 4 digits)
│   │   ├── PublicEstimateReader.cs   # A reader that ignores the Provider isolation filter (Estimates, Jobs, Providers; the callers are pinned by an architecture test): finds an Estimate by its link token (exact, case-sensitive) and projects the Customer view with the live Job title and company block; the Customer's comment only while NotApprovedOn is set
│   │   ├── PublicEstimateRepository.cs  # The one writer without a signed-in Provider: finds the Estimate by its token (tracked, ignoring the filter, with the Job's title joined in for the notification of Story 6.7), then AppDbContext.ActAsProvider (with PublicInvoiceRepository its only callers, pinned by an architecture test) so the save guard checks the answer, its event and its notification; an approval loads the Provider and the Job (with its Invoice) through the filter and saves the Invoice in the same save; a refused Invoice INSERT (IX_Invoices_JobId, IX_Invoices_ProviderId_Number, FK_Invoices_Jobs_JobId) is a lost save
│   │   ├── PublicInvoiceReader.cs    # The Invoice twin of PublicEstimateReader (Story 5.9): ignores the Provider isolation filter (the callers are pinned by an architecture test), finds an Invoice by its link token and projects the Customer view; the comment only while RejectedOn is set
│   │   ├── PublicInvoiceRepository.cs  # The Invoice twin of PublicEstimateRepository (Story 5.9): finds the Invoice by its token (tracked, ignoring the filter, with the Job's title joined in for the notification of Story 6.7), then AppDbContext.ActAsProvider (a second pinned caller) so the save guard checks the Invoice, its Job (read through the filter), the InvoicePaid event and the notification; a lost Version (the Invoice's or the Job's), a deleted Invoice (FK_InvoiceEvents_Invoices_InvoiceId) and a deadlock victim are ChangedElsewhere
│   │   ├── InvoiceReader.cs          # Reads an Invoice with its Line items by Position through the isolation filter (Story 5.1) and the full Customer link while it works (Story 5.3); RejectedOn as stored and the comment only while RejectedOn is set (Story 5.10)
│   │   ├── EstimateAnswerEmailOutbox.cs, InvoiceAnswerEmailOutbox.cs  # The answer events (EstimateEvents; InvoiceEvents, Story 5.10) as an email outbox, one class per kind with its own fixed SQL and a finished message (CustomerActionEmail, with the Job id read in the same query and the Job link from IJobLinkBuilder): one-statement claim (UPDLOCK, READPAST, lease), one read ignoring the filter with every join on the event's ProviderId (to the account email),
│   │   │                             #   marks that set only the four Email* shadow columns by id and try; no tracked writes
│   │   ├── InvoiceListReader.cs      # The Invoices list in one no-tracking query: Invoices joined to Jobs (live title), newest day first, then number descending (number length, then text order: right for any number of digits)
│   │   ├── VisitListReader.cs        # The Provider's Visits in a date range on every Job, by date, start time, Job id and Visit id
│   │   ├── InvoiceRepository.cs      # Adds an Invoice and saves it with the Provider's new number and the Job's Version check in one save; a second Invoice for a Job, a repeated number, a lost Provider or Job version and a Job gone after the lookup are told apart (AlreadyExists or ChangedElsewhere); finds an Invoice (tracked, with Line items) for Generate link (Story 5.3), where a lost Version or LinkToken (both concurrency tokens) is ChangedElsewhere; finds its Job (tracked) and the Provider's time zone for Paid in cash (Story 5.9), where a lost Version of the Invoice or the Job is ChangedElsewhere
│   │   ├── SaveFailure.cs            # Reads a failed save: a unique key violation (the index named in the message) and a deadlock victim (SQL error 1205, a lost save in the Estimate and Invoice creates) and a named foreign key violation (SQL error 547, IsForeignKeyViolation); shared by the Estimate, public Estimate, Invoice and Job repositories
│   │   └── MigrationTimestamp.cs, NoCurrentProvider.cs
│   ├── Identity/                     # ASP.NET Core Identity: ApplicationUser, AccountService, email confirmation and password reset tokens, RefreshToken
│   ├── Auth/                         # JwtTokenService, RefreshTokenStore, JwtSettings (+ validator)
│   ├── Email/                        # AcsEmailSender (Azure), SmtpEmailSender (Mailpit), options, InMemoryResendThrottle,
│   │                                 #   PasswordResetEmailQueue + PasswordResetEmailWorker (background sending),
│   │                                 #   AnswerEmailWorker + AnswerEmailOptions (section AnswerEmail; a pass every PollInterval, default 10 s, over every registered IAnswerEmailOutbox, the Estimate's then the Invoice's, one handler each; Enabled)
│   ├── Storage/                      # BlobFileStorage (IFileStorage on Azure Blob Storage / Azurite), StorageOptions (+ validator)
│   ├── DataProtection/               # Data Protection keys in SQL, wrapped with Key Vault on staging
│   ├── Client/                       # ClientLinkBuilder: links into the Angular app for emails and the Estimate's and Invoice's Customer pages (/e/{token}, IEstimateLinkBuilder; /i/{token}, IInvoiceLinkBuilder) and the Provider's Job page for the emails of Story 6.6 (/jobs/{jobId}, IJobLinkBuilder; from Client:BaseUrl only, no token or query)
│   └── Health/                       # DatabaseReadyHealthCheck, health check tags
│
├── ServiceProvider.Api/              # HTTP layer and composition root
│   ├── Program.cs                    # Startup and middleware pipeline
│   ├── DependencyInjection.cs        # AddPresentation(): auth, CORS, rate limits, OpenAPI, ...
│   ├── Controllers/                  # PublicEstimatesController (anonymous, GET /api/public/estimates/{token}[/version], POST .../approve and .../reject; headers middleware before the rate limiter in UsePresentation), PublicInvoicesController (anonymous, GET /api/public/invoices/{token}[/version] and POST .../pay and .../reject (the comment's 16 KB limit gives invoice.comment_too_long); the same rate limit policy, so one counter with the Estimate routes), AuthController, EmailConfirmationController, PasswordResetController, MeController,
│   │                                 #   ProvidersController, CustomersController, CatalogItemsController, JobsController,
│   │                                 #   NotificationsController (POST /api/notifications: the unread cards, newest first, marked read in the same transaction; GET /api/notifications/has-new), EstimatesAndInvoicesController (GET /api/estimates-and-invoices/news; POST /api/estimates-and-invoices/{tab}/seen, where tab is estimates or invoices and anything else is 404),
│   │                                 #   EstimatesController, InvoicesController (GET /api/invoices, GET, PUT and DELETE /api/invoices/{id}, POST /api/jobs/{jobId}/invoices, POST /api/jobs/{jobId}/invoices/from-estimate, POST /api/invoices/{id}/link, POST /api/invoices/{id}/paid-in-cash, POST /api/invoices/{id}/revise), HomeController, VisitsController (GET /api/visits?date=), StatusController,
│   │                                 #   ExpensesController (POST /api/jobs/{jobId}/expenses, Story 6.1; PUT /api/jobs/{jobId}/expenses/{expenseId} and DELETE /api/jobs/{jobId}/expenses/{expenseId}?version=n, Story 6.2; a negative or missing version is a bare validation.failed, through [Range] and [BindRequired])
│   ├── Dto/                          # *Request / *Response contracts, ApiProblemDetails
│   ├── Errors/                       # ApiExceptionHandler, ApiProblems, ErrorCodes, OpenAPI schema transformers (error codes, file upload, strict numbers in bodies and int query parameters as plain integers, the Estimate and Invoice request limits from EstimateRules, no null among the values of an enum used only as a nullable property), OverSizeLimitFieldErrorAttribute (the field error of a body over its [RequestSizeLimit]: the logo upload, the comment of a reject from the link)
│   ├── Auth/                         # HttpCurrentProvider (ICurrentProvider from the token; always null under /api/public), JwtBearerOptionsSetup, UserClaims
│   ├── Configuration/                # Settings classes: CORS, forwarded headers, rate limit for each endpoint
│   ├── Logging/                      # RedactingLoggerProvider wraps every log provider and DocumentLinkTokenRedactor hides the token of an Estimate's or Invoice's link (/api/public/estimates/{token}, /api/public/invoices/{token}) in log messages and scopes; a structured provider added later is not covered
│   ├── Extensions/                   # Setup moved out of DependencyInjection.cs: forwarded headers, JWT, rate limiting, health endpoints, log token redaction
│   ├── Realtime/                     # Live updates (Story 6.7): ProviderHub (/hubs/provider), CustomerHub (/hubs/customer, Watch) with CustomerHubOptions and CustomerConnectionCounter, ProviderHubOptions,
│   │                                 #   HubRealtimePublisher (IRealtimePublisher over both hubs), RealtimeContract (the names, groups and messages kept equal to the client's realtime-contract.ts)
│   ├── Properties/launchSettings.json
│   ├── appsettings.Development.json  # appsettings.json is git-ignored
│   └── openapi.json                  # Generated on build; committed; the client is generated from it
│
└── tests/
    ├── Directory.Build.props         # Shared test settings and packages
    ├── Shared/                       # Linked into the test projects that need it: SqlServerTestDatabase (Testcontainers), FakeFileStorage,
    │                                 #   FixedCurrentProvider
    ├── ServiceProvider.Domain.Tests/
    ├── ServiceProvider.Application.Tests/  # TestSupport/JobWithDocuments.cs (Jobs with their Estimate and Invoice for the realtime tests); the Application project gives it InternalsVisibleTo (JobDocumentVersions)
    ├── ServiceProvider.Infrastructure.Tests/
    ├── ServiceProvider.Api.Tests/    # Integration tests through WebApplicationFactory; TestSupport/ has ApiFactory (fast password hasher; ApiFactory.Shared() and SharedWithDatabaseAsync() are hosts shared by the whole run for tests with default settings), fakes and RealtimeTestSupport (hub connections over Long Polling, StartJoinedAsync, Inbox)
    └── ServiceProvider.ArchitectureTests/  # Layer dependency rules; CI sync (TestInfrastructureSyncTests: the image tag pulled in ci-cd.yml, every test project in one .slnf); the only callers of ActAsProvider (the two public repositories); the only callers of IgnoreQueryFilters
                                      #   (AccountService, PublicEstimateReader, PublicEstimateRepository, PublicInvoiceReader, PublicInvoiceRepository, EstimateAnswerEmailOutbox, InvoiceAnswerEmailOutbox)
```

Each test project mirrors the project it tests: a test class lives at the same relative path and namespace as the class under test, named `<Class>Tests`.


## Naming


## Patterns


## Preferences

- **Wrap big blocks inside the `DependencyInjection.cs` files in extension methods.** The public `Add<Layer>()` (`AddApplication`, `AddInfrastructure`, `AddPresentation`) and `UsePresentation()` methods should read like a table of contents. Anything longer than a few lines, or that configures one concern (authentication, rate limiting, email, CORS, forwarded headers, health checks), goes into its own `private static` extension method on `IServiceCollection` or `WebApplication` in the same class. The method is named `Add<Concern>` or `Map<Concern>` and returns the collection.



## Validation

- **Request body fields that are nullable stay in `required` in the OpenAPI document**, like `date` of `AddVisitRequest` or `name` of `AddExpenseRequest`: the generated client then asks for the key (`name: string | undefined`), and a missing or null value is answered by the handler's field validator as `400 validation.failed` with a field error. Don't take such fields out of `required` with a schema transformer, so no body is the exception that compiles as `{}`.


## Realtime (live updates, Story 6.7)

- **Two SignalR hubs in `ServiceProvider.Api/Realtime/`**, no new package (the ASP.NET Core shared framework): `ProviderHub` (`/hubs/provider`, signed in, each connection in the group `provider:{providerId}` from its token; the hub has no methods) and `CustomerHub` (`/hubs/customer`, anonymous; the page calls `Watch(kind, token)` once and joins `doc:{kind}:{documentId}`). The names, groups and messages are hand-written in `RealtimeContract.cs` and kept equal to the client's `shared/realtime/realtime-contract.ts`; `RealtimeContractTests` pins the JSON of each message, so a change there is a change to the client too.
- **Events:** `NotificationCreated` (a Customer answered) and `DocumentChanged { kind, documentId, jobId, change, version }` (live updates T3) on the Provider hub; `VersionChanged { version }` on the Customer hub. A hint carries ids, the change and the version only, never the values on a document; the screen reads the rest through REST.
- **The port is `Application/Realtime/IRealtimePublisher`:** `NotificationCreatedAsync` and `DocumentChangedAsync(RealtimeDocumentChange)`. A handler that changes an Estimate or an Invoice calls `DocumentChangedAsync` once per changed document (an approval that makes the Invoice: two calls; Cancel job, Move to Active: one per document whose version rose, through `JobDocumentVersions`; Delete job: one `Deleted` per document that went with it), only after its save returned `Saved`, once, outside its retry loop, and before the read back (so a read back that fails still sends). A refused action and a lost save send nothing. The version is the saved one, as the REST read gives it; `LinkGenerated` keeps it; `Deleted` has none. The group is the saved document's `ProviderId` (`RealtimeDocumentChange.Of`), never `ICurrentProvider`: the public handlers have none. Nothing after the save may throw: `RealtimeDocumentChange.Of` with `Deleted` gives the deleted change (no version), and `JobDocumentVersions` takes only its two Job status changes (`PublishCanceledAsync`, `PublishMovedToActiveAsync`).
- **`RealtimeDocumentChange.RaisesVersion` is the one rule for the Customer hub:** every change but `Created` and `LinkGenerated` also sends `VersionChanged` to the document's group, with the JSON of T1. `HubRealtimePublisherTests` pins it change by change.
- **The publisher never throws:** each send waits at most 2 s, and a failed or timed-out send is logged with ids only (never the link token or a name) and swallowed; the action's answer does not change.
- **Tests:** each such handler has a `*CommandHandlerTests.Realtime.cs` part that expects exactly one `DocumentChangedAsync` per changed document (a `RealtimeDocumentChange` compared by value) and `Assert.Empty(_realtime.ReceivedCalls())` for a refused action or a lost save. The hub tests in `Api.Tests/Realtime` connect over Long Polling through `RealtimeTestSupport`; a Provider hub test that expects an event starts with `StartJoinedAsync` (the handshake is answered before `OnConnectedAsync` joins the group, so a plain `StartAsync` can miss the first event), and a test that only needs to know a connection was let in calls `AdmittedAsync` (a call the hub does not have, answered with no close; never a refused `Watch`, whose close can overtake its answer); they wait with `Inbox.NextAsync` and counted checks under `WaitTimeout`, never `Task.Delay`, and prove that nothing came by making the next known event the next message.

## Persistence


## Testing

**Which host an Api test uses.** `ApiFactory` builds a web host, which is slow, so tests share one host per run:
- By default take a shared host: `ApiFactory.Shared()` (no database) or `await ApiFactory.SharedWithDatabaseAsync()` (the migrated test database). There is one of each for the whole run, and `using var factory` does not dispose it.
- Build an own host (`new ApiFactory(...)`) only when the test:
  - sets its own clock, email sender, settings or services, or runs in Development;
  - reads `factory.FileStorage`;
  - checks a rate limit or a throttle (the shared hosts raise every limit);
  - calls `UseKestrel`, `StartServer` or `WithWebHostBuilder` (the shared host is already running);
  - checks the stored password hash: pass `useRealPasswordHasher: true` (every host hashes with one iteration by default).
- A test on a shared host creates its own data (a unique email, its own Provider) and never assumes global state, such as an exact number of rows in a list.
- A new rate-limit policy in the API goes into `RaisedRateLimits` in `ApiFactory`, or the shared hosts will meet its real limit.
- A new test project goes into one of `ServiceProvider.FastTests.slnf` and `ServiceProvider.DatabaseTests.slnf`, or CI will not run it.


## Commands

Run from `src/server` unless a `cd` is shown.

**Setup**

```sh
dotnet --version                     # must be 10.0.403 or a later 10.0 feature band
dotnet restore ServiceProvider.slnx
dotnet tool restore                  # installs the pinned dotnet-ef, once per clone
```

**Run**

```sh
dotnet run --project ServiceProvider.Api --launch-profile http    # http://localhost:5000
dotnet run --project ServiceProvider.Api --launch-profile https   # https://localhost:5001
dotnet watch --project ServiceProvider.Api --launch-profile http  # restart on change
# Swagger UI: http://localhost:5000/swagger, OpenAPI: http://localhost:5000/openapi/v1.json, health: /health/live, /health/ready
```

Outside Docker the API needs a database and a JWT key. Run `docker compose up -d sqlserver migrator` (and `mailpit` if you need email) from the repo root, stop the `api` container (`docker compose stop api`), and set user secrets once:

```sh
dotnet user-secrets set "ConnectionStrings:Default" "Server=localhost,1433;Database=serviceprovider;User Id=sa;Password=<MSSQL_SA_PASSWORD>;Encrypt=True;TrustServerCertificate=True" --project ServiceProvider.Api
dotnet user-secrets set "Jwt:SigningKey" "<JWT_SIGNING_KEY from .env>" --project ServiceProvider.Api
dotnet user-secrets list --project ServiceProvider.Api
```

**Build**

```sh
dotnet build ServiceProvider.slnx                 # Debug; analyzer and style warnings fail the build
dotnet build ServiceProvider.slnx -c Release      # as in CI
git diff --exit-code -- ServiceProvider.Api/openapi.json   # the build rewrites it; a diff means it must be committed
```

**Lint and format**

```sh
dotnet format ServiceProvider.slnx --verify-no-changes     # check, before a PR (CI checks the layout through IDE0055 in the build, not the BOM, line endings or using-directive order)
dotnet format ServiceProvider.slnx                         # fix
```

**Test**

```sh
dotnet test ServiceProvider.slnx                                          # all tests; Testcontainers tests need Docker running
dotnet test ServiceProvider.slnx -c Release                               # all tests; CI runs the two filters below one after another
dotnet test ServiceProvider.FastTests.slnf -c Release                     # CI step 1: no database, a failure here ends the job
dotnet test ServiceProvider.DatabaseTests.slnf -c Release                 # CI step 2: Infrastructure.Tests and Api.Tests
dotnet test tests/ServiceProvider.Application.Tests                       # one project
dotnet test ServiceProvider.slnx --filter "FullyQualifiedName~SignIn"     # by name
dotnet test ServiceProvider.slnx -m:1                                     # one project at a time (less Docker memory)
dotnet test ServiceProvider.slnx --collect:"XPlat Code Coverage"          # coverage (coverlet), results in TestResults/
```

Database tests need Docker running: they start a SQL Server container themselves (Testcontainers, `SqlServerTestDatabase`) and fail without Docker. The Mailpit test is skipped unless these are set. Start Mailpit first with `docker compose up -d mailpit`, and use `127.0.0.1`, not `localhost`:

```sh
export TEST_MAILPIT_SMTP="127.0.0.1:1025"
export TEST_MAILPIT_URL="http://127.0.0.1:8025"
dotnet test ServiceProvider.slnx
```

**Database and migrations**

```sh
# Add a migration (no database needed); review the files in Persistence/Migrations
dotnet tool run dotnet-ef migrations add <MigrationName> --project ServiceProvider.Infrastructure --startup-project ServiceProvider.Infrastructure --output-dir Persistence/Migrations

# List migrations / preview the SQL
dotnet tool run dotnet-ef migrations list --project ServiceProvider.Infrastructure --startup-project ServiceProvider.Infrastructure
dotnet tool run dotnet-ef migrations script --project ServiceProvider.Infrastructure --startup-project ServiceProvider.Infrastructure --idempotent --no-build

# Remove the last, unapplied migration (connects to the database: export ConnectionStrings__Default first, see README)
dotnet tool run dotnet-ef migrations remove --project ServiceProvider.Infrastructure --startup-project ServiceProvider.Infrastructure

# Apply migrations: only through the migrator, from the repo root
docker compose run --build --rm migrator
```

**Scan**

```sh
dotnet list ServiceProvider.slnx package --vulnerable --include-transitive   # known vulnerabilities, as in CI
dotnet list ServiceProvider.slnx package --outdated                          # newer versions available
dotnet list ServiceProvider.slnx package --deprecated
```

**Docker images** (from the repo root)

```sh
docker build --target api --tag serviceprovider-api src/server
docker build --target migrator --tag serviceprovider-migrator src/server
docker compose up --build -d api                  # api with sqlserver, migrator, mailpit
docker compose logs -f api
```
