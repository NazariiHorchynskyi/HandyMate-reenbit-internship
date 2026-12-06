using System.Reflection;

using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.ArchitectureTests;

/// <summary>
/// <c>AppDbContext.ActAsProvider</c> lets a context write as a Provider nobody signed in as (Design Note 4.8-T1, decision 1), so
/// only the public repository of the Customer's link may call it, with the Provider of the Estimate it found by the token. A new
/// caller is a deliberate, reviewed change to this test. The calls are found in the IL of every method, lambdas and async state
/// machines included (counted for the type they are written in).
/// </summary>
public sealed class ActAsProviderTests
{
    private const BindingFlags All = BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance | BindingFlags.Static | BindingFlags.DeclaredOnly;

    // call, callvirt and ldftn (two bytes), each followed by a 4-byte method token.
    private const byte Call = 0x28;
    private const byte CallVirt = 0x6F;
    private const byte Prefix = 0xFE;
    private const byte LoadFunction = 0x06;

    [Fact]
    public void Only_the_public_estimate_repository_calls_ActAsProvider()
    {
        var target = typeof(AppDbContext).GetMethod("ActAsProvider", BindingFlags.Instance | BindingFlags.NonPublic)!;
        Assert.NotNull(target);

        var callers = new[] { typeof(Application.DependencyInjection).Assembly, typeof(Infrastructure.DependencyInjection).Assembly, typeof(Api.Dto.EstimateResponse).Assembly }
            .SelectMany(assembly => assembly.GetTypes())
            .Where(type => Calls(type, target))
            .Select(Outermost)
            .Distinct()
            .Select(type => type.FullName)
            .ToList();

        Assert.Equal([typeof(AppDbContext).Namespace + ".PublicEstimateRepository"], callers);
    }

    private static Type Outermost(Type type) => type.DeclaringType is { } outer ? Outermost(outer) : type;

    private static bool Calls(Type type, MethodInfo target) =>
        type.GetMethods(All).Cast<MethodBase>().Concat(type.GetConstructors(All)).Any(method => Calls(method, target));

    private static bool Calls(MethodBase method, MethodInfo target)
    {
        var il = method.GetMethodBody()?.GetILAsByteArray();
        if (il is null)
        {
            return false;
        }

        for (var i = 0; i < il.Length - 4; i++)
        {
            var tokenAt = il[i] is Call or CallVirt ? i + 1 : il[i] == Prefix && il[i + 1] == LoadFunction && i + 5 < il.Length ? i + 2 : -1;
            if (tokenAt < 0)
            {
                continue;
            }

            var token = BitConverter.ToInt32(il, tokenAt);
            if (Resolve(method, token) is { } called && called.MetadataToken == target.MetadataToken && called.Module == target.Module)
            {
                return true;
            }
        }

        return false;
    }

    // Any 4 bytes after a call-like byte may not be a method token (the byte can be part of another instruction), so a failed
    // resolve is not an error.
    private static MethodBase? Resolve(MethodBase method, int token)
    {
        try
        {
            var typeArguments = method.DeclaringType is { IsGenericType: true } declaring ? declaring.GetGenericArguments() : null;
            var methodArguments = method.IsGenericMethod ? method.GetGenericArguments() : null;
            return method.Module.ResolveMethod(token, typeArguments, methodArguments);
        }
        catch (ArgumentException)
        {
            return null;
        }
        catch (BadImageFormatException)
        {
            return null;
        }
    }
}