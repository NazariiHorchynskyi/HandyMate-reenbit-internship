using System.Text.Json;
using System.Text.RegularExpressions;

namespace ServiceProvider.ArchitectureTests;

/// <summary>
/// Things CI keeps in step by hand: the SQL Server image tag that the "dotnet" job pulls in the background, and the two test solution
/// filters that decide which test projects CI runs.
/// </summary>
public sealed partial class TestInfrastructureSyncTests
{
    private static readonly string[] Filters = ["ServiceProvider.FastTests.slnf", "ServiceProvider.DatabaseTests.slnf"];

    [Fact]
    public void The_dotnet_job_pulls_the_image_the_database_tests_start()
    {
        var image = ImageRegex().Match(File.ReadAllText(Path.Combine(RepositoryRoot(), "src/server/tests/Shared/SqlServerTestDatabase.cs")));
        Assert.True(image.Success, "SqlServerTestDatabase.Image was not found.");

        var workflow = File.ReadAllText(Path.Combine(RepositoryRoot(), ".github/workflows/ci-cd.yml"));
        Assert.Contains($"docker pull {image.Groups[1].Value}", workflow);
    }

    [Fact]
    public void Every_test_project_is_in_exactly_one_test_solution_filter()
    {
        var server = Path.Combine(RepositoryRoot(), "src/server");
        var inSolution = TestProjectRegex().Matches(File.ReadAllText(Path.Combine(server, "ServiceProvider.slnx")))
            .Select(match => match.Groups[1].Value)
            .Order(StringComparer.Ordinal)
            .ToList();
        var inFilters = Filters
            .SelectMany(filter => JsonDocument.Parse(File.ReadAllText(Path.Combine(server, filter)))
                .RootElement.GetProperty("solution").GetProperty("projects").EnumerateArray()
                .Select(project => project.GetString()!.Replace('\\', '/')))
            .Order(StringComparer.Ordinal)
            .ToList();

        Assert.NotEmpty(inSolution);
        Assert.Equal(inSolution, inFilters);
    }

    private static string RepositoryRoot()
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (directory is not null && !File.Exists(Path.Combine(directory.FullName, ".github/workflows/ci-cd.yml")))
        {
            directory = directory.Parent;
        }

        return directory?.FullName ?? throw new InvalidOperationException("The repository root was not found.");
    }

    [GeneratedRegex("""Image\s*=\s*"([^"]+)";""")]
    private static partial Regex ImageRegex();

    [GeneratedRegex("""<Project Path="(tests/[^"]+\.csproj)"\s*/>""")]
    private static partial Regex TestProjectRegex();
}