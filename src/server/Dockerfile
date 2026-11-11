# Server images. Build context: src/server.
#   --target api       ASP.NET Core API on the aspnet runtime image
#   --target migrator  EF Core migration bundle on the aspnet runtime image

ARG DOTNET_VERSION=10.0

# ---- build: restore and compile with the SDK ----
FROM mcr.microsoft.com/dotnet/sdk:${DOTNET_VERSION} AS build
WORKDIR /src

# Restore first, from project files only, so the layer is cached until a package changes.
COPY global.json Directory.Build.props Directory.Packages.props dotnet-tools.json .editorconfig ./
COPY ServiceProvider.Domain/ServiceProvider.Domain.csproj ServiceProvider.Domain/
COPY ServiceProvider.Application/ServiceProvider.Application.csproj ServiceProvider.Application/
COPY ServiceProvider.Infrastructure/ServiceProvider.Infrastructure.csproj ServiceProvider.Infrastructure/
COPY ServiceProvider.Api/ServiceProvider.Api.csproj ServiceProvider.Api/
RUN dotnet restore ServiceProvider.Api/ServiceProvider.Api.csproj \
    && dotnet tool restore

COPY . .

# ---- bundle: compile all migrations into one executable ----
FROM build AS bundle
RUN dotnet tool run dotnet-ef migrations bundle \
        --project ServiceProvider.Infrastructure/ServiceProvider.Infrastructure.csproj \
        --startup-project ServiceProvider.Infrastructure/ServiceProvider.Infrastructure.csproj \
        --configuration Release \
        --output /out/efbundle

# ---- migrator: applies pending migrations and exits ----
# The aspnet image, not dotnet/runtime: the bundle contains Infrastructure, which references the ASP.NET Core
# shared framework (Identity token providers), and it does not start without that framework.
FROM mcr.microsoft.com/dotnet/aspnet:${DOTNET_VERSION} AS migrator
WORKDIR /app
COPY --from=bundle /out/efbundle .
USER $APP_UID
# The connection string is passed at run time via --connection, never baked into the image.
# Fails fast if ConnectionStrings__Default is missing instead of falling back to the design-time placeholder.
ENTRYPOINT ["/bin/sh", "-c", "exec ./efbundle --connection \"${ConnectionStrings__Default:?ConnectionStrings__Default is not set}\" \"$@\"", "--"]

# ---- publish: release build of the API ----
FROM build AS publish
RUN dotnet publish ServiceProvider.Api/ServiceProvider.Api.csproj \
        --configuration Release \
        --no-restore \
        --output /app/publish \
        -p:UseAppHost=false

# ---- api: last stage, so a plain `docker build` produces the API image ----
FROM mcr.microsoft.com/dotnet/aspnet:${DOTNET_VERSION} AS api
WORKDIR /app
COPY --from=publish /app/publish .
USER $APP_UID
# The aspnet image listens on 8080 by default (ASPNETCORE_HTTP_PORTS).
EXPOSE 8080
ENTRYPOINT ["dotnet", "ServiceProvider.Api.dll"]
