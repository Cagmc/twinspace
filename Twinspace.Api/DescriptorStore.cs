using System.Text.Json;

sealed class DescriptorStore(string root)
{
    readonly string factories = Path.Combine(root, "factories");
    readonly string models = Path.Combine(root, "models");

    public string PathFor(string name, bool factory) =>
        Path.Combine(factory ? factories : models, name + ".json");

    public IEnumerable<string> ModelNames() =>
        Files(models, SearchOption.AllDirectories)
            .Select(file => Path.GetRelativePath(models, file)[..^5].Replace('\\', '/'));

    public async Task<List<Card>> CardsAsync(CancellationToken cancellation)
    {
        var cards = new List<Card>();
        foreach (var file in Files(factories, SearchOption.TopDirectoryOnly))
        {
            await using var stream = File.OpenRead(file);
            var data = await JsonSerializer.DeserializeAsync<JsonElement>(stream, cancellationToken: cancellation);
            var floors = data.GetProperty("floors");
            cards.Add(new Card(
                data.GetProperty("id").GetString()!,
                data.GetProperty("title").GetString()!,
                data.GetProperty("category").GetString()!,
                data.GetProperty("description").GetString()!,
                data.TryGetProperty("icon", out var icon) ? icon.GetString()! : "cube",
                data.TryGetProperty("preview", out var image) ? image.GetString()! : "mark.svg",
                floors.EnumerateArray().Sum(floor => floor.GetProperty("machines").GetArrayLength()),
                floors.GetArrayLength()));
        }
        return cards;
    }

    public async Task<bool> SaveAsync(string path, JsonElement data, CancellationToken cancellation)
    {
        var created = !File.Exists(path);
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        var temporary = path + ".tmp";
        try
        {
            await File.WriteAllTextAsync(temporary, data.GetRawText() + Environment.NewLine, cancellation);
            File.Move(temporary, path, true);
            return created;
        }
        finally
        {
            File.Delete(temporary);
        }
    }

    static IEnumerable<string> Files(string directory, SearchOption search) =>
        Directory.Exists(directory)
            ? Directory.EnumerateFiles(directory, "*.json", search).Order(StringComparer.Ordinal)
            : [];
}

record Card(string Id, string Title, string Category, string Description, string Icon,
    string Image, int Count, int Floors);
