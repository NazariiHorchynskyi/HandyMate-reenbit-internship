using System.Reflection;

using Microsoft.AspNetCore.Mvc.Routing;

using ServiceProvider.Api.Controllers;

namespace ServiceProvider.ArchitectureTests;

/// <summary>
/// A Customer is archived and restored, never deleted (decision D6, Design Note 2.3-T2): no action of the Customers
/// controller answers <c>DELETE</c>. Other resources may have one (the Provider logo does).
/// </summary>
public sealed class NoCustomerDeleteTests
{
    [Fact]
    public void The_Customers_controller_has_no_HttpDelete_action()
    {
        var deleteActions = typeof(CustomersController)
            .GetMethods(BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance | BindingFlags.Static | BindingFlags.DeclaredOnly)
            .Where(method => method.GetCustomAttributes<HttpMethodAttribute>(inherit: true)
                .Any(attribute => attribute.HttpMethods.Contains("DELETE", StringComparer.OrdinalIgnoreCase)))
            .Select(method => method.Name);

        Assert.Empty(deleteActions);
    }
}