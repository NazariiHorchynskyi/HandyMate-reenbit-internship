namespace ServiceProvider.Application.Status;

/// <summary>Port: facts about the running application. Implemented in Api, which knows the host.</summary>
public interface IApplicationInfo
{
    string Version { get; }

    string EnvironmentName { get; }
}