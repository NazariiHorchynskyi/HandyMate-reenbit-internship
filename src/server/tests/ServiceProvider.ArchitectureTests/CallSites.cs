using System.Reflection;

namespace ServiceProvider.ArchitectureTests;

/// <summary>
/// Finds the types of the API's own assemblies (Application, Infrastructure, Api) that call a method. The calls are found in the
/// IL of every method, lambdas and async state machines included, counted for the outermost type they are written in.
/// Shared by <see cref="ActAsProviderTests"/> and <see cref="IgnoreQueryFiltersTests"/>.
/// </summary>
internal static class CallSites
{
    private const BindingFlags All = BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance | BindingFlags.Static | BindingFlags.DeclaredOnly;

    // call, callvirt and ldftn (two bytes), each followed by a 4-byte method token.
    private const byte Call = 0x28;
    private const byte CallVirt = 0x6F;
    private const byte Prefix = 0xFE;
    private const byte LoadFunction = 0x06;

    /// <summary>The full names of the outermost types with a call that <paramref name="isTarget"/> accepts, sorted.</summary>
    public static List<string> CallersOf(Func<MethodBase, bool> isTarget) =>
        new[] { typeof(Application.DependencyInjection).Assembly, typeof(Infrastructure.DependencyInjection).Assembly, typeof(Api.Dto.EstimateResponse).Assembly }
            .SelectMany(assembly => assembly.GetTypes())
            .Where(type => Calls(type, isTarget))
            .Select(Outermost)
            .Select(type => type.FullName!)
            .Distinct()
            .Order(StringComparer.Ordinal)
            .ToList();

    private static Type Outermost(Type type) => type.DeclaringType is { } outer ? Outermost(outer) : type;

    private static bool Calls(Type type, Func<MethodBase, bool> isTarget) =>
        type.GetMethods(All).Cast<MethodBase>().Concat(type.GetConstructors(All)).Any(method => Calls(method, isTarget));

    private static bool Calls(MethodBase method, Func<MethodBase, bool> isTarget)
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
            if (Resolve(method, token) is { } called && isTarget(called))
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