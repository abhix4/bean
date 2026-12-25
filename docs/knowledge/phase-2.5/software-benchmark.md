# Local chunking experiment

Software measurements only; no clinical accuracy claim.

```json
{
  "schemaVersion": 1,
  "recipe": {
    "version": "experimental-v1",
    "strategy": "hierarchical",
    "childTokens": 480,
    "parentTokens": 2000,
    "overlapTokens": 70,
    "normalization": "whitespace-v1",
    "embeddingIdentity": "local:BAAI/bge-base-en-v1.5:a5beb1e3e68b9ab74eb54cfd186867f64f240e1a:cls:l2:v1",
    "semanticThreshold": 0.65
  },
  "measured": {
    "parents": 1,
    "children": 4,
    "childTokens": 1663,
    "averageChildTokens": 415.75,
    "maxChildTokens": 431,
    "chunkArtifactBytes": 50131,
    "warnings": 15,
    "elapsedMs": 67.514261,
    "processPeakRssBytes": 96997376
  },
  "estimated": {
    "dimensions": 768,
    "float32VectorBytes": 12288
  },
  "retrieval": null,
  "clinicalValidation": false,
  "limitations": [
    "No retrieval evaluation performed",
    "Warnings are structural signals, not medical validation",
    "PDF pages must be reviewed separately",
    "Cross-page fragments are not reconstructed",
    "Storage estimate excludes index and database overhead"
  ]
}
```
