# Local BGE retrieval experiment

Developer-reviewed; not clinical validation.

```json
{
  "state": "complete",
  "measuredArtifactBytesBeforeReport": 115897,
  "measuredEmbeddingCacheBytes": 61440,
  "corpusVersion": "synthetic-software-only-v1",
  "corpusHash": "a993c662a9d26b78db1622ddc632393f31610b8943fd695b2609d6ff5f661c57",
  "stage": "held-out",
  "clinicalValidation": false,
  "embeddingIdentity": "local:BAAI/bge-base-en-v1.5:a5beb1e3e68b9ab74eb54cfd186867f64f240e1a:cls:l2:v1",
  "modelLoadMs": 204.49834300006842,
  "embeddingMs": 180.09858999994321,
  "embeddingCacheHits": 3,
  "modelPeakRssBytes": 928276480,
  "nodePeakRssBytes": 122478592,
  "elapsedMs": 15670.028844999999,
  "extraction": [
    {
      "source": "software",
      "metrics": {
        "elapsedSeconds": 6.750944549999986,
        "peakRssKiB": 1263496,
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
      "split": "held-out",
      "questions": [
        {
          "questionId": "held-red",
          "retrievalMs": 0.2146069999998872,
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
              "chunkId": "cb0c8a1bf322f7f824d7a3b19e711f809b661a53341f5269452339738c8118ea",
              "score": 0.736465772205233,
              "passageIds": ["red"]
            },
            {
              "chunkId": "913e12579187a39e5613237967d5c04c90c40b87cc501eba3a7bc840a8cd29d6",
              "score": 0.6196744860984659,
              "passageIds": ["blue"]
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
      "embeddingMs": 180.09858999994321,
      "elapsedMs": 206.5287960000005
    },
    {
      "fingerprint": "8e68ad1af43af2185bb7c7c4fa2d960f6d485efc5a50040fc688685566913cc0",
      "recipe": {
        "version": "experimental-v2",
        "strategy": "fixed",
        "childTokens": 128,
        "parentTokens": 2000,
        "overlapTokens": 32,
        "normalization": "whitespace-v1",
        "embeddingIdentity": "local:BAAI/bge-base-en-v1.5:a5beb1e3e68b9ab74eb54cfd186867f64f240e1a:cls:l2:v1",
        "semanticThreshold": 0.65
      },
      "split": "held-out",
      "questions": [
        {
          "questionId": "held-red",
          "retrievalMs": 0.06017700000120385,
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
              "chunkId": "64a0743068fd52231fc625f272f7a428a9aa1ee6b60c92a50ac5af3e53829369",
              "score": 0.736465772205233,
              "passageIds": ["red"]
            },
            {
              "chunkId": "1adef2f2c8ec7ec5153c45cbfcfefe62cdfc90a36068c0444ca6a8a7b701e424",
              "score": 0.6196744860984659,
              "passageIds": ["blue"]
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
      "elapsedMs": 8.534999000001335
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
