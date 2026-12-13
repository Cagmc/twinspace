using System.Text.Json;
using System.Text.RegularExpressions;

static class DescriptorValidation
{
    public static bool ValidName(string name, bool factory) =>
        Regex.IsMatch(name, factory ? @"\A[a-z0-9][a-z0-9_-]*\z" : @"\A[A-Za-z0-9_-]+(/[A-Za-z0-9_-]+)*\z");

    public static void Validate(JsonElement data, string name, bool factory)
    {
        if (Required(data, "version", JsonValueKind.Number).GetDouble() != 1)
            throw new InvalidDataException("Expected version 1.");

        if (!factory)
        {
            ValidateChildren(data);
            return;
        }

        if (Text(data, "id") != name) throw new InvalidDataException("Factory ID must match its filename.");
        Text(data, "title");
        Text(data, "description");
        Text(data, "category");
        if (data.TryGetProperty("icon", out _) && Text(data, "icon") is not ("leaf" or "cube" or "wheat"))
            throw new InvalidDataException("Invalid icon.");
        if (data.TryGetProperty("preview", out _) &&
            !Regex.IsMatch(Text(data, "preview"), @"\A[A-Za-z0-9_-]+(/[A-Za-z0-9_-]+)*\.(png|jpg|webp|svg|jpeg)\z"))
            throw new InvalidDataException("Expected a relative preview image path.");

        var camera = Required(data, "camera", JsonValueKind.Object);
        foreach (var key in new[] { "target", "direction" })
        {
            var vector = Required(camera, key, JsonValueKind.Array);
            if (vector.GetArrayLength() != 3 || vector.EnumerateArray().Any(v => v.ValueKind != JsonValueKind.Number))
                throw new InvalidDataException($"Expected three numbers for camera {key}.");
        }
        Required(camera, "distance", JsonValueKind.Number);
        Required(camera, "width", JsonValueKind.Number);

        foreach (var floor in NonEmptyArray(data, "floors"))
        {
            ValidateIdentity(floor);
            Required(floor, "elevation", JsonValueKind.Number);
            foreach (var item in Required(floor, "objects", JsonValueKind.Array).EnumerateArray())
                ValidateReference(item);
            foreach (var machine in Required(floor, "machines", JsonValueKind.Array).EnumerateArray())
            {
                ValidateIdentity(machine);
                ValidateReference(machine);
                foreach (var metric in Required(machine, "metrics", JsonValueKind.Array).EnumerateArray())
                {
                    Text(metric, "label");
                    Required(metric, "unit", JsonValueKind.String);
                    Required(metric, "value", JsonValueKind.Number);
                    Required(metric, "variation", JsonValueKind.Number);
                }
            }
        }
    }

    static void ValidateChildren(JsonElement data)
    {
        foreach (var child in NonEmptyArray(data, "children"))
        {
            if (child.ValueKind != JsonValueKind.Object) throw new InvalidDataException("Expected a model node.");
            if (!child.TryGetProperty("type", out _))
            {
                ValidateReference(child);
                continue;
            }

            var type = Text(child, "type");
            if (type == "group")
            {
                ValidateChildren(child);
                continue;
            }

            string[] fields = type switch
            {
                "box" or "plane" => ["size"],
                "cone" or "cylinder" => ["radius", "height"],
                "sphere" or "icosahedron" => ["radius"],
                "torus" => ["radius", "tube"],
                "extrude" => ["profile", "depth"],
                "mesh" => ["vertices", "indices"],
                "light" => ["color", "intensity", "distance"],
                "flow" => ["axis", "length", "count", "speed", "width", "jitter", "radius", "colors"],
                "particles" => ["count", "size", "opacity", "color", "rise", "speed", "spread", "drift"],
                _ => throw new InvalidDataException($"Unknown node type {type}.")
            };
            foreach (var field in fields)
                if (!child.TryGetProperty(field, out var value) || value.ValueKind == JsonValueKind.Null)
                    throw new InvalidDataException($"Missing {field} on {type}.");
        }
    }

    static void ValidateIdentity(JsonElement item)
    {
        if (!ValidName(Text(item, "id"), true)) throw new InvalidDataException("Invalid floor or machine ID.");
        Text(item, "name");
    }

    static void ValidateReference(JsonElement item)
    {
        if (!ValidName(Text(item, "model"), false)) throw new InvalidDataException("Invalid model name.");
    }

    static JsonElement.ArrayEnumerator NonEmptyArray(JsonElement data, string key)
    {
        var items = Required(data, key, JsonValueKind.Array);
        if (items.GetArrayLength() == 0) throw new InvalidDataException($"Expected at least one entry in {key}.");
        return items.EnumerateArray();
    }

    static string Text(JsonElement data, string key)
    {
        var text = Required(data, key, JsonValueKind.String).GetString();
        return !string.IsNullOrWhiteSpace(text) ? text : throw new InvalidDataException($"Missing {key}.");
    }

    static JsonElement Required(JsonElement data, string key, JsonValueKind kind)
    {
        if (data.ValueKind != JsonValueKind.Object || !data.TryGetProperty(key, out var value) || value.ValueKind != kind)
            throw new InvalidDataException($"Expected {key} to be a {kind}.");
        return value;
    }
}
