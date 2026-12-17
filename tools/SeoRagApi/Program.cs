using System.Linq;
using System.Net.Http.Json;
using System.Text.Json;

var builder = WebApplication.CreateBuilder(args);
builder.WebHost.UseUrls("http://127.0.0.1:7315");

var app = builder.Build();
var indexPath = Path.Combine(app.Environment.ContentRootPath, "data", "public-pages.index.json");
using var index = JsonDocument.Parse(await File.ReadAllTextAsync(indexPath));
using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(45) };

app.MapGet("/health", () => Results.Ok(new
{
    status = "ok",
    service = "seo-rag-api",
    access = "localhost-only",
    indexedChunks = index.RootElement.GetProperty("documents").GetArrayLength()
}));

app.MapGet("/retrieve", async (string? q) =>
{
    if (string.IsNullOrWhiteSpace(q) || q.Length > 500)
        return Results.BadRequest(new { error = "Provide a query of 1–500 characters." });

    try
    {
        using var response = await http.PostAsJsonAsync(
            "http://127.0.0.1:7313/v1/embeddings",
            new { input = new[] { q } });
        response.EnsureSuccessStatusCode();

        using var embeddingJson = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var queryVector = embeddingJson.RootElement
            .GetProperty("data")[0]
            .GetProperty("embedding")
            .EnumerateArray()
            .Select(x => x.GetDouble())
            .ToArray();

        var results = index.RootElement.GetProperty("documents")
            .EnumerateArray()
            .Select(doc =>
            {
                var vector = doc.GetProperty("embedding")
                    .EnumerateArray()
                    .Select(x => x.GetDouble())
                    .ToArray();

                double dot = 0, queryNorm = 0, docNorm = 0;
                if (vector.Length == queryVector.Length)
                {
                    for (var i = 0; i < vector.Length; i++)
                    {
                        dot += queryVector[i] * vector[i];
                        queryNorm += queryVector[i] * queryVector[i];
                        docNorm += vector[i] * vector[i];
                    }
                }

                var denominator = Math.Sqrt(queryNorm * docNorm);
                var score = denominator > 0 ? dot / denominator : 0;

                return new
                {
                    score = Math.Round(score, 4),
                    url = doc.GetProperty("url").GetString(),
                    title = doc.GetProperty("title").GetString(),
                    excerpt = doc.GetProperty("text").GetString()
                };
            })
            .OrderByDescending(hit => hit.score)
            .Take(5)
            .ToArray();

        return Results.Ok(new { query = q, results });
    }
    catch
    {
        return Results.Problem(
            "Could not create the query embedding. Check the local embedding service.",
            statusCode: 502);
    }
});

app.Run();
