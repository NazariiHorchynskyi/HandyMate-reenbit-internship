using Microsoft.Extensions.Hosting;

namespace ServiceProvider.Api.Tests;

public sealed class ApplicationInfoTests
{
    [Fact]
    public void Version_has_no_build_metadata_and_environment_comes_from_the_host()
    {
        var info = new ApplicationInfo(new FakeHostEnvironment("Staging"));

        Assert.False(string.IsNullOrWhiteSpace(info.Version));
        Assert.DoesNotContain('+', info.Version);
        Assert.Equal("Staging", info.EnvironmentName);
    }

    private sealed class FakeHostEnvironment(string environmentName) : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = environmentName;

        public string ApplicationName { get; set; } = "ServiceProvider.Api";

        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;

        public Microsoft.Extensions.FileProviders.IFileProvider ContentRootFileProvider { get; set; } = new Microsoft.Extensions.FileProviders.NullFileProvider();
    }
}