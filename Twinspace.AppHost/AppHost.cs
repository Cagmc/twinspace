var builder = DistributedApplication.CreateBuilder(args);

var api = builder.AddDotnetProject("api", "../Twinspace.Api/Twinspace.Api.csproj");

builder.AddJavaScriptApp("web", "../Twinspace.Web", "start")
    .WithReference(api)
    .WaitFor(api)
    .WithHttpEndpoint(port: 4200, isProxied: false);

builder.Build().Run();
