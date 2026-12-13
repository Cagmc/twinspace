using System.Text.Json;

var builder = WebApplication.CreateBuilder(args);
var app = builder.Build();
var root = app.Configuration["DataDirectory"] ?? Path.Combine(app.Environment.ContentRootPath, "Data");
var store = new DescriptorStore(root);

app.MapGet("/api/factories", store.CardsAsync);
app.MapGet("/api/models", store.ModelNames);
MapDescriptors("/api/factories/{name}", true);
MapDescriptors("/api/models/{**name}", false);

app.Run();

void MapDescriptors(string pattern, bool factory)
{
    app.MapMethods(pattern, ["GET", "PUT", "DELETE"], async Task<IResult> (
        string name, HttpRequest request, CancellationToken cancellation) =>
    {
        if (!DescriptorValidation.ValidName(name, factory))
            return Results.BadRequest("Invalid descriptor name.");

        var path = store.PathFor(name, factory);
        if (HttpMethods.IsPut(request.Method))
        {
            try
            {
                var data = await JsonSerializer.DeserializeAsync<JsonElement>(request.Body, cancellationToken: cancellation);
                DescriptorValidation.Validate(data, name, factory);
                var created = await store.SaveAsync(path, data, cancellation);
                return created ? Results.Created(request.Path.Value, null) : Results.NoContent();
            }
            catch (JsonException)
            {
                return Results.BadRequest("Expected valid JSON.");
            }
            catch (InvalidDataException error)
            {
                return Results.BadRequest(error.Message);
            }
        }

        if (!File.Exists(path)) return Results.NotFound();
        if (HttpMethods.IsDelete(request.Method))
        {
            File.Delete(path);
            return Results.NoContent();
        }

        return Results.File(path, "application/json");
    });
}

public partial class Program;
