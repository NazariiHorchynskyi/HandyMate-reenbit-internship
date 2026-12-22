namespace ServiceProvider.Domain.Providers;

/// <summary>
/// The business account of one service provider. Each sign-in user owns exactly one Provider;
/// all business data (customers, jobs, documents) will belong to a Provider.
/// It also holds the Company profile (Story 1.5): business name, phones, address and the edit-conflict version, and the
/// Tax settings (Story 1.8).
/// </summary>
public sealed class Provider
{
    // Kept in Position order by the methods below; rows read from the database may come in any order.
    private readonly List<ProviderPhone> _phones = [];

    // Used by EF Core to materialize rows; application code uses Create.
    private Provider()
    {
        TimeZoneId = string.Empty;
        TaxSettings = TaxSettings.None;
    }

    public Guid Id { get; private set; }

    /// <summary>The Identity user that owns this Provider (one to one).</summary>
    public Guid UserId { get; private set; }

    /// <summary>Sign-up time in UTC; the Trial is counted from it (Epic 9).</summary>
    public DateTimeOffset TrialStartedAt { get; private set; }

    /// <summary>
    /// IANA time zone, e.g. "America/Chicago", matched at sign-up to the one the browser reports; one of
    /// <see cref="TimeZoneRules.SupportedIds"/>, but accounts made before BUG-040 may keep another zone until they save it (Story 1.8).
    /// </summary>
    public string TimeZoneId { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    /// <summary>The business or brand name shown on Documents; null until the Provider sets one.</summary>
    public string? BusinessName { get; private set; }

    /// <summary>The phone numbers in their saved order (<see cref="ProviderPhone.Position"/>); the first is the main one.</summary>
    public IReadOnlyList<ProviderPhone> Phones => [.. _phones.OrderBy(phone => phone.Position)];

    /// <summary>
    /// The business address as one line of text, saved in its cleaned-up form (<see cref="CompanyProfileRules.CleanAddress"/>);
    /// null until the Provider sets one.
    /// </summary>
    public string? Address { get; private set; }

    /// <summary>
    /// The business email shown on Documents, saved trimmed and as typed; null when there is none. Separate from the
    /// sign-in email: it is copied from it once at sign-up, never read from it.
    /// </summary>
    public string? ProfileEmail { get; private set; }

    /// <summary>
    /// The name of the logo blob in private file storage, <c>{providerId}/{guid}.{png|jpg}</c>; null when there is no
    /// logo (Story 1.7). It is never shown to a client: the profile carries a short-lived read link instead.
    /// </summary>
    public string? LogoBlobName { get; private set; }

    /// <summary>The tax name and rate (Story 1.8); <see cref="TaxSettings.None"/> (rate 0, no name) until the Provider sets one.</summary>
    public TaxSettings TaxSettings { get; private set; }

    /// <summary>
    /// The edit-conflict version: 0 for a new Provider, raised by 1 on every profile change. An edit made from an older
    /// version is refused, so a save on one device never silently overwrites a save on another.
    /// </summary>
    public int Version { get; private set; }

    /// <summary>The number of the last Estimate made: 0 before the first. Raised only by <see cref="TakeNextEstimateNumber"/>.</summary>
    public int LastEstimateNumber { get; private set; }

    /// <summary>The number of the last Invoice made: 0 before the first. Raised only by <see cref="TakeNextInvoiceNumber"/> (Story 5.1).</summary>
    public int LastInvoiceNumber { get; private set; }

    /// <summary>
    /// Whether Documents can be sent: the profile has a business name and at least one phone (FR2). It checks both
    /// parts of the rule itself rather than relying on the profile methods having required the name.
    /// </summary>
    public bool IsReadyToSend => !string.IsNullOrWhiteSpace(BusinessName) && _phones.Count > 0;

    /// <summary>Creates the Provider for a new account. <paramref name="utcNow"/> becomes the Trial start.</summary>
    /// <param name="userId">The Identity user that owns the Provider.</param>
    /// <param name="utcNow">The sign-up time, with a zero offset.</param>
    /// <param name="timeZoneId">The IANA time zone.</param>
    /// <param name="profileEmail">The starting profile email; trimmed, and null or empty means none.</param>
    /// <exception cref="ArgumentException">The user id is empty, the time is not UTC, the time zone is missing or the email is too long.</exception>
    public static Provider Create(Guid userId, DateTimeOffset utcNow, string timeZoneId, string? profileEmail = null)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("User id is required.", nameof(userId));
        }

        // The Trial is counted in UTC. SQL Server datetimeoffset keeps any offset as given,
        // so a local time would be stored silently; fail early and clearly instead.
        if (utcNow.Offset != TimeSpan.Zero)
        {
            throw new ArgumentException("Time must be in UTC.", nameof(utcNow));
        }

        ArgumentException.ThrowIfNullOrWhiteSpace(timeZoneId);
        var email = GuardEmail(profileEmail);

        return new Provider
        {
            // Version 7 GUIDs are time-ordered, which keeps the primary key index compact.
            Id = Guid.CreateVersion7(utcNow),
            UserId = userId,
            TrialStartedAt = utcNow,
            TimeZoneId = timeZoneId,
            CreatedAt = utcNow,
            ProfileEmail = email,
            TaxSettings = TaxSettings.None,
        };
    }

    /// <summary>
    /// The onboarding step after sign-up (P-02): sets the business name and makes <paramref name="phone"/> the first
    /// phone, replacing the first one if there is one; any further phones stay. No version check, so a retry is
    /// accepted and saves the same name and phone; each call raises the version.
    /// </summary>
    /// <param name="businessName">Required; trimmed.</param>
    /// <param name="phone">A US phone number, normalized to its 10 digits (<see cref="CompanyProfileRules.TryNormalizePhone"/>).</param>
    /// <exception cref="ArgumentException">The name is missing or too long, or the phone is missing or not valid.</exception>
    public void CompleteOnboarding(string businessName, string phone)
    {
        var name = GuardBusinessName(businessName);
        var number = GuardPhone(phone, nameof(phone));

        BusinessName = name;
        if (_phones.Find(existing => existing.Position == 0) is { } first)
        {
            first.Number = number;
        }
        else
        {
            _phones.Insert(0, new ProviderPhone(0, number));
        }

        Version++;
    }

    /// <summary>
    /// Replaces the whole profile (P-21): the name, the phone list (its order becomes the saved order), the address and the email.
    /// </summary>
    /// <param name="businessName">Required; trimmed.</param>
    /// <param name="phones">1 to <see cref="CompanyProfileRules.MaxPhones"/> US phone numbers, each normalized to its 10 digits.</param>
    /// <param name="address">
    /// The address as typed, saved cleaned up (<see cref="CompanyProfileRules.CleanAddress"/>); null or empty means no
    /// address.
    /// </param>
    /// <param name="email">The business email, saved trimmed and as typed; null or empty means no email. Only the length is checked here; the format is the Application validator's.</param>
    /// <exception cref="ArgumentException">
    /// The name is missing or too long; there is no phone, too many or one that is not valid; the address is too long
    /// or has a character that is not allowed; or the email is too long.
    /// </exception>
    public void UpdateProfile(string businessName, IReadOnlyList<string> phones, string? address, string? email)
    {
        ArgumentNullException.ThrowIfNull(phones);

        var name = GuardBusinessName(businessName);
        if (phones.Count == 0)
        {
            throw new ArgumentException("At least one phone number is required.", nameof(phones));
        }

        if (phones.Count > CompanyProfileRules.MaxPhones)
        {
            throw new ArgumentException($"At most {CompanyProfileRules.MaxPhones} phone numbers are allowed.", nameof(phones));
        }

        var numbers = phones.Select(phone => GuardPhone(phone, nameof(phones))).ToList();
        var cleanAddress = GuardAddress(address);
        var cleanEmail = GuardEmail(email);

        BusinessName = name;
        Address = cleanAddress;
        ProfileEmail = cleanEmail;

        // The rows are changed in place by Position, so a phone row is never deleted and added again with the same key.
        _phones.RemoveAll(phone => phone.Position >= numbers.Count);
        for (var position = 0; position < numbers.Count; position++)
        {
            if (_phones.Find(phone => phone.Position == position) is { } existing)
            {
                existing.Number = numbers[position];
            }
            else
            {
                _phones.Add(new ProviderPhone(position, numbers[position]));
            }
        }

        _phones.Sort((left, right) => left.Position.CompareTo(right.Position));
        Version++;
    }

    /// <summary>
    /// Takes the next Estimate number: <see cref="LastEstimateNumber"/> and <see cref="Version"/> rise by 1, so two saves
    /// that read the same Provider cannot both use one number (the second one is refused by the version, as for a profile
    /// edit). The number is saved with the Estimate that uses it, in one save, so a failed save does not use it.
    /// </summary>
    /// <returns>The number, e.g. <c>E-0001</c>, <c>E-0002</c> (<see cref="Estimates.EstimateRules.FormatNumber"/>).</returns>
    public string TakeNextEstimateNumber()
    {
        LastEstimateNumber++;
        Version++;
        return Estimates.EstimateRules.FormatNumber(LastEstimateNumber);
    }

    /// <summary>
    /// Takes the next Invoice number (Story 5.1, Design Note 5.1-T1): <see cref="LastInvoiceNumber"/> and <see cref="Version"/> rise
    /// by 1, as <see cref="TakeNextEstimateNumber"/> does, so two saves that read the same Provider cannot both use one number. The
    /// number is saved with the Invoice that uses it, in one save, so a failed save does not use it.
    /// </summary>
    /// <returns>The number, e.g. <c>I-0001</c>, <c>I-0002</c> (<see cref="Invoices.InvoiceRules.FormatNumber"/>).</returns>
    public string TakeNextInvoiceNumber()
    {
        LastInvoiceNumber++;
        Version++;
        return Invoices.InvoiceRules.FormatNumber(LastInvoiceNumber);
    }

    /// <summary>Sets the logo to the blob that was just stored (Story 1.7); a logo that was set before is replaced. Raises the version.</summary>
    /// <param name="blobName">The blob name, at most <see cref="CompanyProfileRules.LogoBlobNameMaxLength"/> characters.</param>
    /// <exception cref="ArgumentException">The name is empty or too long.</exception>
    public void SetLogo(string blobName)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(blobName);
        if (blobName.Length > CompanyProfileRules.LogoBlobNameMaxLength)
        {
            throw new ArgumentException(
                $"Logo blob name must be at most {CompanyProfileRules.LogoBlobNameMaxLength} characters.", nameof(blobName));
        }

        LogoBlobName = blobName;
        Version++;
    }

    /// <summary>Clears the logo reference (Story 1.7). Raises the version, like every profile change; the caller deletes the blob.</summary>
    public void RemoveLogo()
    {
        LogoBlobName = null;
        Version++;
    }

    /// <summary>
    /// Replaces the tax settings and the time zone (Story 1.8, P-23). Raises the version, like every profile change.
    /// </summary>
    /// <param name="taxSettings">The new tax settings, already checked by <see cref="TaxSettings.Create"/>.</param>
    /// <param name="timeZoneId">A US zone; the listed one that <see cref="TimeZoneRules.Find"/> matches is stored.</param>
    /// <exception cref="ArgumentException">The time zone is missing or matches no US zone.</exception>
    public void UpdateTaxAndTimeZone(TaxSettings taxSettings, string timeZoneId)
    {
        ArgumentNullException.ThrowIfNull(taxSettings);
        var zone = GuardTimeZone(timeZoneId);

        TaxSettings = taxSettings;
        TimeZoneId = zone;
        Version++;
    }

    private static string GuardBusinessName(string? businessName)
    {
        var name = CompanyProfileRules.CleanBusinessName(businessName)
            ?? throw new ArgumentException("Business name is required.", nameof(businessName));
        if (name.Length > CompanyProfileRules.BusinessNameMaxLength)
        {
            throw new ArgumentException(
                $"Business name must be at most {CompanyProfileRules.BusinessNameMaxLength} characters.", nameof(businessName));
        }

        if (!CompanyProfileRules.IsValidBusinessNameText(name))
        {
            throw new ArgumentException("Business name has a character that is not allowed, or no letter or digit.", nameof(businessName));
        }

        return name;
    }

    private static string? GuardAddress(string? address)
    {
        var cleaned = CompanyProfileRules.CleanAddress(address);
        if (cleaned is null)
        {
            return null;
        }

        if (cleaned.Length > CompanyProfileRules.AddressMaxLength)
        {
            throw new ArgumentException(
                $"Address must be at most {CompanyProfileRules.AddressMaxLength} characters.", nameof(address));
        }

        if (!CompanyProfileRules.IsValidAddressText(cleaned))
        {
            throw new ArgumentException("Address has a character that is not allowed.", nameof(address));
        }

        return cleaned;
    }

    private static string? GuardEmail(string? email)
    {
        var cleaned = CompanyProfileRules.Clean(email);
        if (cleaned is not null && cleaned.Length > CompanyProfileRules.EmailMaxLength)
        {
            throw new ArgumentException(
                $"Email must be at most {CompanyProfileRules.EmailMaxLength} characters.", nameof(email));
        }

        return cleaned;
    }

    private static string GuardTimeZone(string? timeZoneId) =>
        TimeZoneRules.Find(timeZoneId)
            ?? throw new ArgumentException("Time zone must be one of the supported US time zones.", nameof(timeZoneId));

    private static string GuardPhone(string? phone, string parameterName) =>
        CompanyProfileRules.TryNormalizePhone(CompanyProfileRules.Clean(phone), out var number)
            ? number!
            : throw new ArgumentException("A phone number must be a 10-digit US number.", parameterName);
}