using System.Reflection;

using ServiceProvider.Api.Controllers;
using ServiceProvider.Api.Dto;
using ServiceProvider.Application.Jobs.CancelJob;
using ServiceProvider.Application.Jobs.CreateJob;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.ArchitectureTests;

/// <summary>
/// Nothing sets a Job's status by hand (Story 3.5, Design Note 3.5-T1a, decision G1): Canceled comes from the cancel action,
/// Active from move to Active and Completed from the payment (Epic 8). So no request body and no command has a
/// <see cref="JobStatus"/> member, not even inside a list or a nullable. A route such as <c>.../complete</c> is not caught.
/// </summary>
public sealed class NoManualJobStatusTests
{
    private const BindingFlags Members = BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance | BindingFlags.Static | BindingFlags.DeclaredOnly;

    [Fact]
    public void The_scan_sees_the_request_and_command_types()
    {
        Assert.Contains(typeof(CancelJobRequest), RequestTypes());
        Assert.Contains(typeof(CreateJobRequest), RequestTypes());
        Assert.Contains(typeof(CancelJobCommand), CommandTypes());
        Assert.Contains(typeof(CreateJobCommand), CommandTypes());
    }

    // The check itself must be able to fail: without these controls, a broken check would leave the two tests below green.
    [Theory]
    [InlineData(typeof(WithStatus), true)]
    [InlineData(typeof(WithNullableStatus), true)]
    [InlineData(typeof(WithStatusArray), true)]
    [InlineData(typeof(WithStatusList), true)]
    [InlineData(typeof(WithoutStatus), false)]
    public void The_check_finds_a_JobStatus_member_also_in_a_nullable_an_array_and_a_list(Type type, bool expected)
    {
        Assert.Equal(expected, HasJobStatusMember(type));
    }

    [Fact]
    public void No_request_DTO_has_a_JobStatus_member()
    {
        var offenders = RequestTypes().Where(HasJobStatusMember).Select(type => type.FullName);

        Assert.Empty(offenders);
    }

    [Fact]
    public void No_command_has_a_JobStatus_member()
    {
        var offenders = CommandTypes().Where(HasJobStatusMember).Select(type => type.FullName);

        Assert.Empty(offenders);
    }

    private static Type[] RequestTypes() =>
        [.. typeof(JobsController).Assembly.GetTypes().Where(type => type.Name.EndsWith("Request", StringComparison.Ordinal))];

    private static Type[] CommandTypes() =>
        [.. typeof(CancelJobCommand).Assembly.GetTypes().Where(type => type.Name.EndsWith("Command", StringComparison.Ordinal))];

    // A property, a field or a constructor parameter of the type, also as Nullable, in an array or inside a generic type.
    private static bool HasJobStatusMember(Type type) =>
        type.GetProperties(Members).Select(property => property.PropertyType)
            .Concat(type.GetFields(Members).Select(field => field.FieldType))
            .Concat(type.GetConstructors(Members).SelectMany(constructor => constructor.GetParameters()).Select(parameter => parameter.ParameterType))
            .Any(Mentions);

    private sealed record WithStatus(JobStatus Status);

    private sealed record WithNullableStatus(JobStatus? Status);

    private sealed record WithStatusArray(JobStatus[] Statuses);

    private sealed record WithStatusList(List<JobStatus> Statuses);

    private sealed record WithoutStatus(string Name, int Version);

    private static bool Mentions(Type type) =>
        type == typeof(JobStatus)
        || (type.HasElementType && Mentions(type.GetElementType()!))
        || (type.IsGenericType && type.GetGenericArguments().Any(Mentions));
}