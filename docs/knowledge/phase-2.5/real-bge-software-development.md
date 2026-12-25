# Local BGE retrieval experiment

Developer-reviewed; not clinical validation.

```json
{
  "state": "complete",
  "measuredArtifactBytesBeforeReport": 162792,
  "measuredEmbeddingCacheBytes": 61440,
  "corpusVersion": "synthetic-software-only-v1",
  "corpusHash": "a993c662a9d26b78db1622ddc632393f31610b8943fd695b2609d6ff5f661c57",
  "stage": "smoke",
  "clinicalValidation": false,
  "embeddingIdentity": "local:BAAI/bge-base-en-v1.5:a5beb1e3e68b9ab74eb54cfd186867f64f240e1a:cls:l2:v1",
  "modelLoadMs": 204.0783850002299,
  "embeddingMs": 181.87141400039764,
  "embeddingCacheHits": 9,
  "modelPeakRssBytes": 928882688,
  "nodePeakRssBytes": 121896960,
  "elapsedMs": 12965.226758,
  "extraction": [
    {
      "source": "software",
      "metrics": {
        "elapsedSeconds": 5.590128875000119,
        "peakRssKiB": 1261820,
        "pages": 2,
        "blocks": 10
      }
    }
  ],
  "results": [
    {
      "fingerprint": "d74ffd331b0cc7dde7a62a50fa0a62182ba043dcfd18a627dbc0b5052b7e4b09",
      "recipe": {
        "version": "structure-bge-v1",
        "scope": "whole-document",
        "childTokens": 480,
        "parentTokens": 2000,
        "overlapTokens": 70
      },
      "split": "development",
      "questions": [
        {
          "questionId": "dev-blue",
          "retrievalMs": 0.3889020000005985,
          "metrics": [
            {
              "k": 1,
              "recall": 1,
              "precision": 1,
              "mrr": 1,
              "ndcg": 1,
              "spanCoverageRecall": 1
            },
            {
              "k": 3,
              "recall": 1,
              "precision": 0.3333333333333333,
              "mrr": 1,
              "ndcg": 1,
              "spanCoverageRecall": 1
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.2,
              "mrr": 1,
              "ndcg": 1,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.1,
              "mrr": 1,
              "ndcg": 1,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "913e12579187a39e5613237967d5c04c90c40b87cc501eba3a7bc840a8cd29d6",
              "score": 0.8189977442021589,
              "passageIds": ["blue"]
            },
            {
              "chunkId": "cb0c8a1bf322f7f824d7a3b19e711f809b661a53341f5269452339738c8118ea",
              "score": 0.6176633679274479,
              "passageIds": ["red"]
            }
          ]
        }
      ],
      "aggregate": [
        {
          "k": 1,
          "recall": 1,
          "precision": 1,
          "mrr": 1,
          "ndcg": 1,
          "spanCoverageRecall": 1
        },
        {
          "k": 3,
          "recall": 1,
          "precision": 0.3333333333333333,
          "mrr": 1,
          "ndcg": 1,
          "spanCoverageRecall": 1
        },
        {
          "k": 5,
          "recall": 1,
          "precision": 0.2,
          "mrr": 1,
          "ndcg": 1,
          "spanCoverageRecall": 1
        },
        {
          "k": 10,
          "recall": 1,
          "precision": 0.1,
          "mrr": 1,
          "ndcg": 1,
          "spanCoverageRecall": 1
        }
      ],
      "qualifierPassageContainment": 1,
      "citationSpanAccuracy": 1,
      "capacity": {
        "extractedTokens": 93,
        "parents": 2,
        "children": 2,
        "averageChildTokens": 53.5,
        "maxChildTokens": 56,
        "tokenUtilization512": 0.1044921875,
        "duplicates": {
          "exactGroups": [],
          "nearDuplicates": [],
          "duplicateBlockPercent": 0,
          "possiblePageFurniture": [],
          "nearComparisonTruncated": false
        },
        "estimated": {
          "embeddingDimensions": 768,
          "storedDimensions": 1536,
          "float32VectorBytes": 6144,
          "jsonSourceBytes": 2516,
          "jsonChunkBytes": 8059,
          "localBytes": 16719,
          "cloudVectorStoredDimensions": 1536,
          "cloudEmbeddingTokens": 107,
          "cloudD1ChunkRows": 4
        },
        "fitsConfiguredBudget": null,
        "limitations": [
          "Excludes SQLite/index/metadata and allocator overhead",
          "No account baseline: does not authorize cloud synchronization",
          "Near duplicates and page furniture are review candidates only"
        ]
      },
      "embeddingMs": 181.87141400039764,
      "elapsedMs": 208.98249800000121
    },
    {
      "fingerprint": "423a00ab19561f91aaa4e7366ce18ba573fe6d5b6178510851a9a2164d33e3d5",
      "recipe": {
        "version": "experimental-v2",
        "strategy": "hierarchical",
        "childTokens": 480,
        "parentTokens": 2000,
        "overlapTokens": 70,
        "normalization": "whitespace-v1",
        "embeddingIdentity": "local:BAAI/bge-base-en-v1.5:a5beb1e3e68b9ab74eb54cfd186867f64f240e1a:cls:l2:v1",
        "semanticThreshold": 0.65
      },
      "split": "development",
      "questions": [
        {
          "questionId": "dev-blue",
          "retrievalMs": 0.0676789999997709,
          "metrics": [
            {
              "k": 1,
              "recall": 1,
              "precision": 1,
              "mrr": 1,
              "ndcg": 1,
              "spanCoverageRecall": 1
            },
            {
              "k": 3,
              "recall": 1,
              "precision": 0.3333333333333333,
              "mrr": 1,
              "ndcg": 1,
              "spanCoverageRecall": 1
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.2,
              "mrr": 1,
              "ndcg": 1,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.1,
              "mrr": 1,
              "ndcg": 1,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "8cb700397772335c5eea06f12f93898d70f4b3782e365d57ec810133ae234433",
              "score": 0.8189977442021589,
              "passageIds": ["blue"]
            },
            {
              "chunkId": "9e0c36528b87d2e4cdb29ead6efff278f15ec499559b2b7529f079c985ebfab0",
              "score": 0.6176633679274479,
              "passageIds": ["red"]
            }
          ]
        }
      ],
      "aggregate": [
        {
          "k": 1,
          "recall": 1,
          "precision": 1,
          "mrr": 1,
          "ndcg": 1,
          "spanCoverageRecall": 1
        },
        {
          "k": 3,
          "recall": 1,
          "precision": 0.3333333333333333,
          "mrr": 1,
          "ndcg": 1,
          "spanCoverageRecall": 1
        },
        {
          "k": 5,
          "recall": 1,
          "precision": 0.2,
          "mrr": 1,
          "ndcg": 1,
          "spanCoverageRecall": 1
        },
        {
          "k": 10,
          "recall": 1,
          "precision": 0.1,
          "mrr": 1,
          "ndcg": 1,
          "spanCoverageRecall": 1
        }
      ],
      "qualifierPassageContainment": 1,
      "citationSpanAccuracy": 1,
      "capacity": {
        "extractedTokens": 93,
        "parents": 2,
        "children": 2,
        "averageChildTokens": 53.5,
        "maxChildTokens": 56,
        "tokenUtilization512": 0.1044921875,
        "duplicates": {
          "exactGroups": [],
          "nearDuplicates": [],
          "duplicateBlockPercent": 0,
          "possiblePageFurniture": [],
          "nearComparisonTruncated": false
        },
        "estimated": {
          "embeddingDimensions": 768,
          "storedDimensions": 1536,
          "float32VectorBytes": 6144,
          "jsonSourceBytes": 2516,
          "jsonChunkBytes": 8059,
          "localBytes": 16719,
          "cloudVectorStoredDimensions": 1536,
          "cloudEmbeddingTokens": 107,
          "cloudD1ChunkRows": 4
        },
        "fitsConfiguredBudget": null,
        "limitations": [
          "Excludes SQLite/index/metadata and allocator overhead",
          "No account baseline: does not authorize cloud synchronization",
          "Near duplicates and page furniture are review candidates only"
        ]
      },
      "embeddingMs": 0,
      "elapsedMs": 7.290370000000621
    },
    {
      "fingerprint": "f703016939f7d3947497d5e8d28070fe8e4d75128f7d8dd4e6dddd5cb4eb5397",
      "recipe": {
        "version": "experimental-v2",
        "strategy": "fixed",
        "childTokens": 480,
        "parentTokens": 2000,
        "overlapTokens": 70,
        "normalization": "whitespace-v1",
        "embeddingIdentity": "local:BAAI/bge-base-en-v1.5:a5beb1e3e68b9ab74eb54cfd186867f64f240e1a:cls:l2:v1",
        "semanticThreshold": 0.65
      },
      "split": "development",
      "questions": [
        {
          "questionId": "dev-blue",
          "retrievalMs": 0.02298299999893061,
          "metrics": [
            {
              "k": 1,
              "recall": 1,
              "precision": 1,
              "mrr": 1,
              "ndcg": 1,
              "spanCoverageRecall": 1
            },
            {
              "k": 3,
              "recall": 1,
              "precision": 0.3333333333333333,
              "mrr": 1,
              "ndcg": 1,
              "spanCoverageRecall": 1
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.2,
              "mrr": 1,
              "ndcg": 1,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.1,
              "mrr": 1,
              "ndcg": 1,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "75f2da585bd648e675d8bce34d27511645db0367f1c40fbc9870b6de787eb87d",
              "score": 0.8189977442021589,
              "passageIds": ["blue"]
            },
            {
              "chunkId": "36157d098b771ec7aea901831bd511fa780e6cab0bdec4109cd786a1fa453810",
              "score": 0.6176633679274479,
              "passageIds": ["red"]
            }
          ]
        }
      ],
      "aggregate": [
        {
          "k": 1,
          "recall": 1,
          "precision": 1,
          "mrr": 1,
          "ndcg": 1,
          "spanCoverageRecall": 1
        },
        {
          "k": 3,
          "recall": 1,
          "precision": 0.3333333333333333,
          "mrr": 1,
          "ndcg": 1,
          "spanCoverageRecall": 1
        },
        {
          "k": 5,
          "recall": 1,
          "precision": 0.2,
          "mrr": 1,
          "ndcg": 1,
          "spanCoverageRecall": 1
        },
        {
          "k": 10,
          "recall": 1,
          "precision": 0.1,
          "mrr": 1,
          "ndcg": 1,
          "spanCoverageRecall": 1
        }
      ],
      "qualifierPassageContainment": 1,
      "citationSpanAccuracy": 1,
      "capacity": {
        "extractedTokens": 93,
        "parents": 2,
        "children": 2,
        "averageChildTokens": 53.5,
        "maxChildTokens": 56,
        "tokenUtilization512": 0.1044921875,
        "duplicates": {
          "exactGroups": [],
          "nearDuplicates": [],
          "duplicateBlockPercent": 0,
          "possiblePageFurniture": [],
          "nearComparisonTruncated": false
        },
        "estimated": {
          "embeddingDimensions": 768,
          "storedDimensions": 1536,
          "float32VectorBytes": 6144,
          "jsonSourceBytes": 2516,
          "jsonChunkBytes": 8059,
          "localBytes": 16719,
          "cloudVectorStoredDimensions": 1536,
          "cloudEmbeddingTokens": 107,
          "cloudD1ChunkRows": 4
        },
        "fitsConfiguredBudget": null,
        "limitations": [
          "Excludes SQLite/index/metadata and allocator overhead",
          "No account baseline: does not authorize cloud synchronization",
          "Near duplicates and page furniture are review candidates only"
        ]
      },
      "embeddingMs": 0,
      "elapsedMs": 7.41463499999918
    },
    {
      "fingerprint": "0debc7c05d3faf49cabea5a15463aae0718f61e2669706e9b7ba294dc20aae83",
      "recipe": {
        "version": "experimental-v2",
        "strategy": "recursive",
        "childTokens": 480,
        "parentTokens": 2000,
        "overlapTokens": 70,
        "normalization": "whitespace-v1",
        "embeddingIdentity": "local:BAAI/bge-base-en-v1.5:a5beb1e3e68b9ab74eb54cfd186867f64f240e1a:cls:l2:v1",
        "semanticThreshold": 0.65
      },
      "split": "development",
      "questions": [
        {
          "questionId": "dev-blue",
          "retrievalMs": 0.02198599999974249,
          "metrics": [
            {
              "k": 1,
              "recall": 1,
              "precision": 1,
              "mrr": 1,
              "ndcg": 1,
              "spanCoverageRecall": 1
            },
            {
              "k": 3,
              "recall": 1,
              "precision": 0.3333333333333333,
              "mrr": 1,
              "ndcg": 1,
              "spanCoverageRecall": 1
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.2,
              "mrr": 1,
              "ndcg": 1,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.1,
              "mrr": 1,
              "ndcg": 1,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "154fa8d0f5ad352ae04a0b780ea7c8226c494d4d99853b353e295d33da6162ed",
              "score": 0.8189977442021589,
              "passageIds": ["blue"]
            },
            {
              "chunkId": "5151877819355c67bf83c1e30321a1c4ab6fb8d7eee4d20492f4c2fc7e76306f",
              "score": 0.6176633679274479,
              "passageIds": ["red"]
            }
          ]
        }
      ],
      "aggregate": [
        {
          "k": 1,
          "recall": 1,
          "precision": 1,
          "mrr": 1,
          "ndcg": 1,
          "spanCoverageRecall": 1
        },
        {
          "k": 3,
          "recall": 1,
          "precision": 0.3333333333333333,
          "mrr": 1,
          "ndcg": 1,
          "spanCoverageRecall": 1
        },
        {
          "k": 5,
          "recall": 1,
          "precision": 0.2,
          "mrr": 1,
          "ndcg": 1,
          "spanCoverageRecall": 1
        },
        {
          "k": 10,
          "recall": 1,
          "precision": 0.1,
          "mrr": 1,
          "ndcg": 1,
          "spanCoverageRecall": 1
        }
      ],
      "qualifierPassageContainment": 1,
      "citationSpanAccuracy": 1,
      "capacity": {
        "extractedTokens": 93,
        "parents": 2,
        "children": 2,
        "averageChildTokens": 53.5,
        "maxChildTokens": 56,
        "tokenUtilization512": 0.1044921875,
        "duplicates": {
          "exactGroups": [],
          "nearDuplicates": [],
          "duplicateBlockPercent": 0,
          "possiblePageFurniture": [],
          "nearComparisonTruncated": false
        },
        "estimated": {
          "embeddingDimensions": 768,
          "storedDimensions": 1536,
          "float32VectorBytes": 6144,
          "jsonSourceBytes": 2516,
          "jsonChunkBytes": 8059,
          "localBytes": 16719,
          "cloudVectorStoredDimensions": 1536,
          "cloudEmbeddingTokens": 107,
          "cloudD1ChunkRows": 4
        },
        "fitsConfiguredBudget": null,
        "limitations": [
          "Excludes SQLite/index/metadata and allocator overhead",
          "No account baseline: does not authorize cloud synchronization",
          "Near duplicates and page furniture are review candidates only"
        ]
      },
      "embeddingMs": 0,
      "elapsedMs": 6.399962999999843
    }
  ],
  "limitations": [
    "Small developer-reviewed corpus; no clinical validation",
    "Relevance requires whole verified passage containment; spanCoverageRecall also reports union across top K",
    "nDCG ideal is computed from available chunks for each recipe; also inspect absolute recall",
    "Qualifier containment measures supplied reviewed passages only",
    "Citation accuracy checks extracted source spans, not PDF layout or clinical claim support",
    "Exact cosine retrieval; no reranking; all strategies use identical raw-query embeddings",
    "RSS peaks are per process, not simultaneous machine consumption"
  ]
}
```
