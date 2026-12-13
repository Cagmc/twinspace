using Microsoft.Extensions.DependencyInjection;
using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

public sealed class DescriptorTests : IDisposable
{
    readonly DirectoryInfo directory = Directory.CreateTempSubdirectory("twinspace-");
    const string Factory = "/api/factories/demo";
    const string Model = "/api/models/equipment/motor";
    const string Motor = """{"version":1,"children":[{"type":"sphere","radius":2}]}""";

    WebApplicationFactory<Program> CreateApp() =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
            builder.UseSetting("DataDirectory", directory.FullName));

    static StringContent Json(string text) => new(text, Encoding.UTF8, "application/json");

    [Fact]
    public async Task IncludedDescriptorsCanBeEditedWithoutChangingTheirContents()
    {
        using var app = CreateApp();
        using var client = app.CreateClient();
        var root = Path.Combine(app.Services.GetRequiredService<IWebHostEnvironment>().ContentRootPath, "Data");
        foreach (var kind in new[] { "models", "factories" })
        {
            foreach (var file in Directory.EnumerateFiles(Path.Combine(root, kind), "*.json", SearchOption.AllDirectories))
            {
                var url = "/api/" + Path.GetRelativePath(root, file)[..^5].Replace('\\', '/');
                var text = await File.ReadAllTextAsync(file);
                var result = await client.PutAsync(url, Json(text));
                Assert.True(result.IsSuccessStatusCode, $"{file} {await result.Content.ReadAsStringAsync()}");
                Assert.Equal(text.Trim(), (await client.GetStringAsync(url)).Trim());
            }
        }

        var cards = await client.GetFromJsonAsync<JsonElement[]>("/api/factories");
        var included = cards!.Where(card => card.GetProperty("id").GetString() is "bakery" or "vegetables").ToArray();
        Assert.All(included, card => Assert.Equal(10, card.GetProperty("count").GetInt32()));
        Assert.Equal([2, 1], included.Select(card => card.GetProperty("floors").GetInt32()));
    }

    [Fact]
    public async Task ModelsPersistAcrossRestarts()
    {
        using (var app = CreateApp())
        {
            using var client = app.CreateClient();
            Assert.Equal(HttpStatusCode.Created, (await client.PutAsync(Model, Json(Motor))).StatusCode);
            Assert.Equal(["equipment/motor"], (await client.GetFromJsonAsync<string[]>("/api/models"))!);
            Assert.Equal(HttpStatusCode.NoContent, (await client.PutAsync(Model, Json(Motor.Replace("2", "3")))).StatusCode);
        }

        using var restarted = CreateApp();
        using var reader = restarted.CreateClient();
        Assert.Equal(Motor.Replace("2", "3"), (await reader.GetStringAsync(Model)).Trim());
        Assert.Equal(HttpStatusCode.NoContent, (await reader.DeleteAsync(Model)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await reader.GetAsync(Model)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await reader.DeleteAsync(Model)).StatusCode);
    }

    [Fact]
    public async Task CatalogReflectsEditsAndAllowsMissingReferences()
    {
        using var app = CreateApp();
        using var client = app.CreateClient();
        var demo = await File.ReadAllTextAsync(Path.Combine(app.Services.GetRequiredService<IWebHostEnvironment>()
            .ContentRootPath, "Data", "examples", "demo.json"));
        Assert.Equal(HttpStatusCode.Created, (await client.PutAsync(Factory, Json(demo))).StatusCode);
        var updated = demo.Replace("Motor workshop", "Updated");
        Assert.Equal(HttpStatusCode.NoContent, (await client.PutAsync(Factory, Json(updated))).StatusCode);
        var card = Assert.Single((await client.GetFromJsonAsync<JsonElement[]>("/api/factories"))!);
        Assert.Equal("Updated", card.GetProperty("title").GetString());
        Assert.Equal(2, card.GetProperty("count").GetInt32());
        Assert.Equal(1, card.GetProperty("floors").GetInt32());
        Assert.Equal("mark.svg", card.GetProperty("image").GetString());
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PutAsync(Factory, Json(demo.Replace("demo", "other")))).StatusCode);
        Assert.Equal(updated.Trim(), (await client.GetStringAsync(Factory)).Trim());
        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync(Factory)).StatusCode);
        Assert.Empty((await client.GetFromJsonAsync<JsonElement[]>("/api/factories"))!);
    }

    [Theory]
    [InlineData(Model, "{")]
    [InlineData(Model, """{"version":1,"children":[{"type":"box"}]}""")]
    [InlineData(Model, """{"version":1,"children":[{"type":"unknown"}]}""")]
    [InlineData(Model, """{"version":2,"children":[{"model":"a"}]}""")]
    [InlineData(Model, """{"version":1,"children":[]}""")]
    [InlineData(Model, """{"version":1,"children":[{"model":"../other"}]}""")]
    [InlineData(Factory, """{"version":1,"id":"demo"}""")]
    [InlineData("/api/models/..%2Ffactories%2Fdemo", Motor)]
    [InlineData("/api/models/a%5Cb", Motor)]
    [InlineData("/api/factories/bad.id", Motor)]
    public async Task RejectsInvalidWrites(string url, string body)
    {
        using var app = CreateApp();
        using var client = app.CreateClient();
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PutAsync(url, Json(body))).StatusCode);
        Assert.Empty(directory.GetFiles("*", SearchOption.AllDirectories));
    }

    public void Dispose() => directory.Delete(true);
}
