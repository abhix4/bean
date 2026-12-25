# Local BGE retrieval experiment

Developer-reviewed; not clinical validation.

```json
{
  "state": "complete",
  "measuredArtifactBytesBeforeReport": 36164247,
  "measuredEmbeddingCacheBytes": 5681152,
  "corpusVersion": "intechopen-1175051-candidates-v1",
  "corpusHash": "ed4270c8f49544abebdfe362cc16a6a8e9067ad9552b4b279159e4aa3a1d86ee",
  "stage": "held-out",
  "experimentalLimits": {
    "maxPages": 30,
    "maxBytes": 10485760,
    "maxArtifactBytes": 8388608,
    "maxRssMiB": 3072,
    "timeoutMs": 300000,
    "maxChunks": 2000
  },
  "clinicalValidation": false,
  "configurationFailures": 3,
  "embeddingIdentity": "local:BAAI/bge-base-en-v1.5:a5beb1e3e68b9ab74eb54cfd186867f64f240e1a:cls:l2:v1",
  "modelLoadMs": 326.53405399969415,
  "embeddingMs": 83206.60795500007,
  "embeddingCacheHits": 291,
  "modelPeakRssBytes": 1116254208,
  "nodePeakRssBytes": 281612288,
  "elapsedMs": 139455.661793,
  "extraction": [
    {
      "source": "intechopen-1175051",
      "metrics": {
        "elapsedSeconds": 39.90362587300024,
        "peakRssKiB": 1760336,
        "pages": 22,
        "blocks": 223
      }
    }
  ],
  "results": [
    {
      "fingerprint": "d74ffd331b0cc7dde7a62a50fa0a62182ba043dcfd18a627dbc0b5052b7e4b09",
      "recipe": {
        "version": "structure-bge-v1",
        "scope": "whole-document"
      },
      "status": "failed",
      "sampledNodePeakRssBytes": 127909888,
      "sampledModelPeakRssBytes": 719294464,
      "newEmbeddedTexts": 0,
      "cacheHits": 0,
      "error": "SOURCE_BLOCK_EXCEEDS_EMBEDDING_LIMIT",
      "retrievalResults": null,
      "embeddingMs": 0,
      "elapsedMs": 49.564485000002605
    },
    {
      "fingerprint": "f703016939f7d3947497d5e8d28070fe8e4d75128f7d8dd4e6dddd5cb4eb5397",
      "status": "scored",
      "sampledNodePeakRssBytes": 128782336,
      "sampledModelPeakRssBytes": 1088602112,
      "newEmbeddedTexts": 80,
      "cacheHits": 0,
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
      "split": "held-out",
      "questions": [
        {
          "questionId": "held-out-albumin-table",
          "retrievalMs": 1.9878299999982119,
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
              "chunkId": "ae0ead580e7a9cf1ad0eb1e098c219ad23c3d25a3f2396d6e44c0b86be014640",
              "score": 0.797278119083327,
              "passageIds": ["albumin-table"]
            },
            {
              "chunkId": "5b8efaf048e30ab5e339aca0f53dafc6df322f5bcc5267ac57dcab56be3c05a7",
              "score": 0.6815196202248065,
              "passageIds": []
            },
            {
              "chunkId": "4f301003261a94b4171a0fedd180fd34a3637f062f5b332ab56fc2dfcb3e37c5",
              "score": 0.6747732855842048,
              "passageIds": ["gfr-table"]
            },
            {
              "chunkId": "c3ec4b80ac4f0982726e713328b3b5226af32adc4d1a0a9147df45ec736ae872",
              "score": 0.6507918327799314,
              "passageIds": []
            },
            {
              "chunkId": "89be1ce8681bc69d4708318434dbf9d3fad243b7bb98960b81dabbea63007ba8",
              "score": 0.6412671050997111,
              "passageIds": []
            },
            {
              "chunkId": "4c60e592ff506d82144b32c00462533940253111810670b1d6e131bb82f496b1",
              "score": 0.6397987256532635,
              "passageIds": []
            },
            {
              "chunkId": "ff14ba5227e292aff16d6bb80e7509aa47b7f2dcfe1e1e34a8f5a3dd2d733fa2",
              "score": 0.6306673399883597,
              "passageIds": ["glucose-albumin"]
            },
            {
              "chunkId": "8a63e70003e11024992bf7b689fa8ab291b996df60c19062a2f2a1b9db3db508",
              "score": 0.6301141295368332,
              "passageIds": []
            },
            {
              "chunkId": "96054d85fde98104521839c97154f552a2167f277be48539f7a7b28cdd1d7214",
              "score": 0.6237535343097871,
              "passageIds": []
            },
            {
              "chunkId": "781f577fa8576ec75f7d4be44cfde28c8da2ccaea315d92aac2076feabac1b8a",
              "score": 0.6206295308157127,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-tin-distinction",
          "retrievalMs": 1.3008340000087628,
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
              "chunkId": "0b37020d02e5695768a29a554b47b97bd6a5352b04287503484a297729e61910",
              "score": 0.7790534729024702,
              "passageIds": ["tin-distinction"]
            },
            {
              "chunkId": "ba0113b9eb2cccec7e6fca02e77190677d64ae580748a665965e981829babae9",
              "score": 0.7331687932190423,
              "passageIds": []
            },
            {
              "chunkId": "4d69bf0384a0480fa28c2406f3495c2a942c22c9c0309ac178acc1f9959b5b3f",
              "score": 0.7310663798583613,
              "passageIds": []
            },
            {
              "chunkId": "4f301003261a94b4171a0fedd180fd34a3637f062f5b332ab56fc2dfcb3e37c5",
              "score": 0.7259349873047839,
              "passageIds": ["gfr-table"]
            },
            {
              "chunkId": "8e2e891a15a9e6cb77820b45d712056d8d5d2dc0576bd88e9549eda2a8d9e3ba",
              "score": 0.718201419993531,
              "passageIds": []
            },
            {
              "chunkId": "64aaac121cc32fe380330b9edfb5f885c1ed1b5e552cc1c427f53b54d2c6b30f",
              "score": 0.705749858368921,
              "passageIds": []
            },
            {
              "chunkId": "d1617b86b495dd9ff904c8f75bb9837a57e6e45a6363235bc6b845ae78adf587",
              "score": 0.7025401086130886,
              "passageIds": []
            },
            {
              "chunkId": "ddae2156e2823e368c51831aeb6f20745428dab4a6f0257a37c632a86193ea1b",
              "score": 0.6944050038957005,
              "passageIds": []
            },
            {
              "chunkId": "c3ec4b80ac4f0982726e713328b3b5226af32adc4d1a0a9147df45ec736ae872",
              "score": 0.6922396251652865,
              "passageIds": []
            },
            {
              "chunkId": "dea0fcbb86c284788f1b075f5a72785da5145129eafa8700b1739edf647e540e",
              "score": 0.6909260976508254,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-diabetes-condition",
          "retrievalMs": 1.17197200001101,
          "metrics": [
            {
              "k": 1,
              "recall": 0,
              "precision": 0,
              "mrr": 0,
              "ndcg": 0,
              "spanCoverageRecall": 0
            },
            {
              "k": 3,
              "recall": 1,
              "precision": 0.3333333333333333,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.2,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.1,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "4f301003261a94b4171a0fedd180fd34a3637f062f5b332ab56fc2dfcb3e37c5",
              "score": 0.6684713225295073,
              "passageIds": ["gfr-table"]
            },
            {
              "chunkId": "d1f677a39db80f5758a73c88326691a9cb4ad921c4a842dc7f5c1406055ccfa3",
              "score": 0.6632492037675533,
              "passageIds": ["diabetes-condition"]
            },
            {
              "chunkId": "4c60e592ff506d82144b32c00462533940253111810670b1d6e131bb82f496b1",
              "score": 0.6619966784088912,
              "passageIds": []
            },
            {
              "chunkId": "4d69bf0384a0480fa28c2406f3495c2a942c22c9c0309ac178acc1f9959b5b3f",
              "score": 0.6330214422637758,
              "passageIds": []
            },
            {
              "chunkId": "5b8efaf048e30ab5e339aca0f53dafc6df322f5bcc5267ac57dcab56be3c05a7",
              "score": 0.6266562880116716,
              "passageIds": []
            },
            {
              "chunkId": "ae0ead580e7a9cf1ad0eb1e098c219ad23c3d25a3f2396d6e44c0b86be014640",
              "score": 0.6212820211844001,
              "passageIds": ["albumin-table"]
            },
            {
              "chunkId": "8a63e70003e11024992bf7b689fa8ab291b996df60c19062a2f2a1b9db3db508",
              "score": 0.6166632481991899,
              "passageIds": []
            },
            {
              "chunkId": "21f38f7e4328762be044a0a94f86585a873de07c817cfb3f08f475a500900c42",
              "score": 0.6162210632803069,
              "passageIds": []
            },
            {
              "chunkId": "c3ec4b80ac4f0982726e713328b3b5226af32adc4d1a0a9147df45ec736ae872",
              "score": 0.6105895153032547,
              "passageIds": []
            },
            {
              "chunkId": "61fe1c65e4d3edd078e05d260d79ddd5e76d9272260d331e3b9aa167ed454017",
              "score": 0.609867188569177,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-stage4-electrolytes",
          "retrievalMs": 1.3920320000033826,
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
              "chunkId": "229241b674045ba897b7ed363130398f67b2c31e1dc6839dc449bc482e0fe77f",
              "score": 0.6790295181809239,
              "passageIds": ["stage4-electrolytes"]
            },
            {
              "chunkId": "040b42df738e943881a9aef6a6133cfaa05ea73faad566149681b4321a2a2b20",
              "score": 0.6537343637130708,
              "passageIds": ["myeloma"]
            },
            {
              "chunkId": "fa381f1cde697fc3e9cf97bae30ee72d82a8d64f3f2bff0ab9955c2650601336",
              "score": 0.6521564928069661,
              "passageIds": ["complications-table"]
            },
            {
              "chunkId": "19a6cd6b67f8d5facae87b0971de92e46ab6677c187b46f3c8b429001ef0140b",
              "score": 0.6232174287642426,
              "passageIds": []
            },
            {
              "chunkId": "a3c3bdb6f83d6a0d3f62308d773c4239cb5858a17941a592806eedeef2e1dede",
              "score": 0.6171798156595781,
              "passageIds": []
            },
            {
              "chunkId": "0cb59ec9754515712189f49ffb04323e1995bfc5ed98d53c567608645c40fd67",
              "score": 0.6058317089287114,
              "passageIds": ["stage3-ranges"]
            },
            {
              "chunkId": "54cb599d779c8614a7410a3c5c51dbf7f6ef2c829d6335f118d1821926575192",
              "score": 0.5995641960731614,
              "passageIds": []
            },
            {
              "chunkId": "9cc8081b44df3d21e8dc703e6a0c48693c30486acf46a7e67d2cfdeddc9e5177",
              "score": 0.596324215578894,
              "passageIds": []
            },
            {
              "chunkId": "d1f677a39db80f5758a73c88326691a9cb4ad921c4a842dc7f5c1406055ccfa3",
              "score": 0.5954725909184445,
              "passageIds": ["diabetes-condition"]
            },
            {
              "chunkId": "c3ec4b80ac4f0982726e713328b3b5226af32adc4d1a0a9147df45ec736ae872",
              "score": 0.5943797823998576,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-mra-risk",
          "retrievalMs": 0.8904489999986254,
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
              "chunkId": "8f300fe7b280b6cf5c0fe9c9095443541b004037129f29536b9e6f9372879e2c",
              "score": 0.7381035891577843,
              "passageIds": ["mra-risk"]
            },
            {
              "chunkId": "75c939d959cf67dc9d1dfd6738f37fbbd3a53b32f36a24ea374231b9a5e7848d",
              "score": 0.7354421836176542,
              "passageIds": []
            },
            {
              "chunkId": "229241b674045ba897b7ed363130398f67b2c31e1dc6839dc449bc482e0fe77f",
              "score": 0.6542999381986321,
              "passageIds": ["stage4-electrolytes"]
            },
            {
              "chunkId": "c3ec4b80ac4f0982726e713328b3b5226af32adc4d1a0a9147df45ec736ae872",
              "score": 0.6510515558580983,
              "passageIds": []
            },
            {
              "chunkId": "ddae2156e2823e368c51831aeb6f20745428dab4a6f0257a37c632a86193ea1b",
              "score": 0.6468398028547752,
              "passageIds": []
            },
            {
              "chunkId": "64aaac121cc32fe380330b9edfb5f885c1ed1b5e552cc1c427f53b54d2c6b30f",
              "score": 0.6425324922075217,
              "passageIds": []
            },
            {
              "chunkId": "781f577fa8576ec75f7d4be44cfde28c8da2ccaea315d92aac2076feabac1b8a",
              "score": 0.634531207830497,
              "passageIds": []
            },
            {
              "chunkId": "d1617b86b495dd9ff904c8f75bb9837a57e6e45a6363235bc6b845ae78adf587",
              "score": 0.6319171028493594,
              "passageIds": []
            },
            {
              "chunkId": "8a63e70003e11024992bf7b689fa8ab291b996df60c19062a2f2a1b9db3db508",
              "score": 0.6287703578838527,
              "passageIds": []
            },
            {
              "chunkId": "21f38f7e4328762be044a0a94f86585a873de07c817cfb3f08f475a500900c42",
              "score": 0.6280319494892159,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-sglt2-mechanism",
          "retrievalMs": 0.8850390000006882,
          "metrics": [
            {
              "k": 1,
              "recall": 0,
              "precision": 0,
              "mrr": 0,
              "ndcg": 0,
              "spanCoverageRecall": 0
            },
            {
              "k": 3,
              "recall": 1,
              "precision": 0.3333333333333333,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.2,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.1,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "4d69bf0384a0480fa28c2406f3495c2a942c22c9c0309ac178acc1f9959b5b3f",
              "score": 0.7755506746547862,
              "passageIds": []
            },
            {
              "chunkId": "801bef793336157316b6a1b6cf370e232953b20a1d52b70525fe051509159965",
              "score": 0.7492447819389723,
              "passageIds": ["sglt2-mechanism"]
            },
            {
              "chunkId": "64aaac121cc32fe380330b9edfb5f885c1ed1b5e552cc1c427f53b54d2c6b30f",
              "score": 0.7334447635401447,
              "passageIds": []
            },
            {
              "chunkId": "8a63e70003e11024992bf7b689fa8ab291b996df60c19062a2f2a1b9db3db508",
              "score": 0.7067350763747156,
              "passageIds": []
            },
            {
              "chunkId": "ff14ba5227e292aff16d6bb80e7509aa47b7f2dcfe1e1e34a8f5a3dd2d733fa2",
              "score": 0.6965842941631171,
              "passageIds": ["glucose-albumin"]
            },
            {
              "chunkId": "96054d85fde98104521839c97154f552a2167f277be48539f7a7b28cdd1d7214",
              "score": 0.6845305158503543,
              "passageIds": []
            },
            {
              "chunkId": "4850acd98f0c3995be8af978f2170bfe2c41bf06ed376283e5f76127b7f01308",
              "score": 0.6718925193179239,
              "passageIds": []
            },
            {
              "chunkId": "21f38f7e4328762be044a0a94f86585a873de07c817cfb3f08f475a500900c42",
              "score": 0.6704162419523444,
              "passageIds": []
            },
            {
              "chunkId": "df42668dc56f718d799e02b75239a47a968f8ab6bbb311b500555f31a9eca4ff",
              "score": 0.6701463926869201,
              "passageIds": []
            },
            {
              "chunkId": "30fb886e9ef9693c4d4cb5ef088f5ed70a9e13cd986d89381f75e1bde383e7e0",
              "score": 0.6668175596244649,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-herb-safety",
          "retrievalMs": 0.7987920000014128,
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
              "chunkId": "e50ec0b4ccfcaf5cf090ee5c8de6e27abd85de115cf03f0a02c625435df5e405",
              "score": 0.6925949033835871,
              "passageIds": ["herb-safety"]
            },
            {
              "chunkId": "b99e02fa0916a0c884244112001f1e13b07a35da1e42d076828b05591b916c4d",
              "score": 0.6751843469066389,
              "passageIds": []
            },
            {
              "chunkId": "3cf3571c3ba403b816e7bc3a4f9c03b080f6dbf20cd84c630b0795064ab79e31",
              "score": 0.6631622048078828,
              "passageIds": ["herb-animal-model"]
            },
            {
              "chunkId": "9809dd899a99a6dba9fb0c20db60bc227b96bdd272dd71ef3e7f892aef7d342e",
              "score": 0.6622209753456539,
              "passageIds": []
            },
            {
              "chunkId": "c6e4ca3af06c20b119306ab626cc8f798454bb05b783481b271328ace5cacdd5",
              "score": 0.6557415758807467,
              "passageIds": []
            },
            {
              "chunkId": "f24275a58435a81fbe7846b7bf1fd64393f6cfe9493c2f64a8575841842d85ec",
              "score": 0.6489080984435684,
              "passageIds": []
            },
            {
              "chunkId": "c3ec4b80ac4f0982726e713328b3b5226af32adc4d1a0a9147df45ec736ae872",
              "score": 0.6439239247701474,
              "passageIds": []
            },
            {
              "chunkId": "bee9a4155bd3905ba7298087ae9a121627fc14460a6c24caa5c0216c74d28e6c",
              "score": 0.636653415065512,
              "passageIds": []
            },
            {
              "chunkId": "41ec88f067fa9337fef4430a00aaf890ac3f6b63919b54cd5a18352478765ebe",
              "score": 0.6338234522418937,
              "passageIds": []
            },
            {
              "chunkId": "2440f16b3c2156d4f230092edf26ebdb59adb1aed989f78b4f0077cd56e08ae9",
              "score": 0.629680282873451,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-pd-involvement",
          "retrievalMs": 1.0088160000013886,
          "metrics": [
            {
              "k": 1,
              "recall": 0,
              "precision": 0,
              "mrr": 0,
              "ndcg": 0,
              "spanCoverageRecall": 0
            },
            {
              "k": 3,
              "recall": 1,
              "precision": 0.3333333333333333,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.2,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.1,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "4a209eb628667473c80dabc0e4e09f82e201157151686426c653ef1e916b9445",
              "score": 0.7046907349284447,
              "passageIds": ["peritonitis"]
            },
            {
              "chunkId": "3c0d41bd6e5a408019221836abe495d743d546d1549e10886ae13b070d3b9f03",
              "score": 0.7028730364281208,
              "passageIds": ["pd-involvement", "capd-adult"]
            },
            {
              "chunkId": "f24275a58435a81fbe7846b7bf1fd64393f6cfe9493c2f64a8575841842d85ec",
              "score": 0.6924874955801659,
              "passageIds": []
            },
            {
              "chunkId": "a6c49003a17954db07680f4888dfa23895abe132128a40b3d13a1a25c964c46d",
              "score": 0.6886814786006583,
              "passageIds": []
            },
            {
              "chunkId": "b33ce03d02b6df2f518fb70257d43303976cf7277707b16f14e838fdad511ed0",
              "score": 0.6755586802698924,
              "passageIds": []
            },
            {
              "chunkId": "7e85d5a617ec37c91a8c4e44e1230b91fa93c4ae406fdb4de432b3da48d748cb",
              "score": 0.660818061441103,
              "passageIds": []
            },
            {
              "chunkId": "238810ed3e0c38f56290a8851b0c194c9a016fed9068748291721346d4d16989",
              "score": 0.6598769575277742,
              "passageIds": ["activity-limits", "palliative-eligibility"]
            },
            {
              "chunkId": "a3c3bdb6f83d6a0d3f62308d773c4239cb5858a17941a592806eedeef2e1dede",
              "score": 0.64392155418741,
              "passageIds": []
            },
            {
              "chunkId": "89be1ce8681bc69d4708318434dbf9d3fad243b7bb98960b81dabbea63007ba8",
              "score": 0.6410668099134367,
              "passageIds": []
            },
            {
              "chunkId": "9cc8081b44df3d21e8dc703e6a0c48693c30486acf46a7e67d2cfdeddc9e5177",
              "score": 0.6395132675101118,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-peritonitis",
          "retrievalMs": 1.0240829999966081,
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
              "chunkId": "4a209eb628667473c80dabc0e4e09f82e201157151686426c653ef1e916b9445",
              "score": 0.8136741905224731,
              "passageIds": ["peritonitis"]
            },
            {
              "chunkId": "3c0d41bd6e5a408019221836abe495d743d546d1549e10886ae13b070d3b9f03",
              "score": 0.7017159254571166,
              "passageIds": ["pd-involvement", "capd-adult"]
            },
            {
              "chunkId": "a6c49003a17954db07680f4888dfa23895abe132128a40b3d13a1a25c964c46d",
              "score": 0.6669133570548138,
              "passageIds": []
            },
            {
              "chunkId": "fa381f1cde697fc3e9cf97bae30ee72d82a8d64f3f2bff0ab9955c2650601336",
              "score": 0.6556221872895831,
              "passageIds": ["complications-table"]
            },
            {
              "chunkId": "f24275a58435a81fbe7846b7bf1fd64393f6cfe9493c2f64a8575841842d85ec",
              "score": 0.6497999962782873,
              "passageIds": []
            },
            {
              "chunkId": "19a6cd6b67f8d5facae87b0971de92e46ab6677c187b46f3c8b429001ef0140b",
              "score": 0.6489670263572876,
              "passageIds": []
            },
            {
              "chunkId": "89be1ce8681bc69d4708318434dbf9d3fad243b7bb98960b81dabbea63007ba8",
              "score": 0.642334364531474,
              "passageIds": []
            },
            {
              "chunkId": "b33ce03d02b6df2f518fb70257d43303976cf7277707b16f14e838fdad511ed0",
              "score": 0.6374151738792865,
              "passageIds": []
            },
            {
              "chunkId": "ba33838ff28e914ff0b0ba6d327901436ffa17a47604540268a9b169f451fe10",
              "score": 0.6358279197454696,
              "passageIds": []
            },
            {
              "chunkId": "c3ec4b80ac4f0982726e713328b3b5226af32adc4d1a0a9147df45ec736ae872",
              "score": 0.6321685612124419,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-donor-types",
          "retrievalMs": 0.969323000012082,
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
              "chunkId": "b96337fd8e9b2e2d912eeec7119ed8032c6d77c21eb010b9dda36e34ce740f38",
              "score": 0.7320294658375582,
              "passageIds": ["donor-types"]
            },
            {
              "chunkId": "b33ce03d02b6df2f518fb70257d43303976cf7277707b16f14e838fdad511ed0",
              "score": 0.6682880674640007,
              "passageIds": []
            },
            {
              "chunkId": "066de562c4ebbe36184b847283e3bedc3f8099374d3b7e73857ef55e72741417",
              "score": 0.6459740798280247,
              "passageIds": []
            },
            {
              "chunkId": "4c60e592ff506d82144b32c00462533940253111810670b1d6e131bb82f496b1",
              "score": 0.6438050536092687,
              "passageIds": []
            },
            {
              "chunkId": "5b8efaf048e30ab5e339aca0f53dafc6df322f5bcc5267ac57dcab56be3c05a7",
              "score": 0.6419933433623414,
              "passageIds": []
            },
            {
              "chunkId": "61fe1c65e4d3edd078e05d260d79ddd5e76d9272260d331e3b9aa167ed454017",
              "score": 0.638244318713123,
              "passageIds": []
            },
            {
              "chunkId": "bee9a4155bd3905ba7298087ae9a121627fc14460a6c24caa5c0216c74d28e6c",
              "score": 0.6330022888462375,
              "passageIds": []
            },
            {
              "chunkId": "9cc8081b44df3d21e8dc703e6a0c48693c30486acf46a7e67d2cfdeddc9e5177",
              "score": 0.629689460371702,
              "passageIds": []
            },
            {
              "chunkId": "3522ea5e30f32985392a1ecf1ba57144c09f39593872da059d57a59929a9eed5",
              "score": 0.6279746904806793,
              "passageIds": []
            },
            {
              "chunkId": "a6c49003a17954db07680f4888dfa23895abe132128a40b3d13a1a25c964c46d",
              "score": 0.6261707935034021,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-palliative-eligibility",
          "retrievalMs": 0.749257999996189,
          "metrics": [
            {
              "k": 1,
              "recall": 0,
              "precision": 0,
              "mrr": 0,
              "ndcg": 0,
              "spanCoverageRecall": 0
            },
            {
              "k": 3,
              "recall": 1,
              "precision": 0.3333333333333333,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.2,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.1,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "7e85d5a617ec37c91a8c4e44e1230b91fa93c4ae406fdb4de432b3da48d748cb",
              "score": 0.7280883053048153,
              "passageIds": []
            },
            {
              "chunkId": "238810ed3e0c38f56290a8851b0c194c9a016fed9068748291721346d4d16989",
              "score": 0.715109975028498,
              "passageIds": ["activity-limits", "palliative-eligibility"]
            },
            {
              "chunkId": "f24275a58435a81fbe7846b7bf1fd64393f6cfe9493c2f64a8575841842d85ec",
              "score": 0.7105842903455598,
              "passageIds": []
            },
            {
              "chunkId": "9cc8081b44df3d21e8dc703e6a0c48693c30486acf46a7e67d2cfdeddc9e5177",
              "score": 0.696499170628841,
              "passageIds": []
            },
            {
              "chunkId": "a3c3bdb6f83d6a0d3f62308d773c4239cb5858a17941a592806eedeef2e1dede",
              "score": 0.6940848206387668,
              "passageIds": []
            },
            {
              "chunkId": "bee9a4155bd3905ba7298087ae9a121627fc14460a6c24caa5c0216c74d28e6c",
              "score": 0.6798233840617242,
              "passageIds": []
            },
            {
              "chunkId": "c3ec4b80ac4f0982726e713328b3b5226af32adc4d1a0a9147df45ec736ae872",
              "score": 0.6724788153695237,
              "passageIds": []
            },
            {
              "chunkId": "6bf3b5b0c43425ebb13bf3e87609bff2a438eb329b559b055ee79ea9e26d12d7",
              "score": 0.6697568832892714,
              "passageIds": []
            },
            {
              "chunkId": "15db62d061042d53bd395519f7274905a518528426d9da5d6d8b2a963f41036a",
              "score": 0.6672268590477617,
              "passageIds": []
            },
            {
              "chunkId": "19a6cd6b67f8d5facae87b0971de92e46ab6677c187b46f3c8b429001ef0140b",
              "score": 0.6557768751639365,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-related-safety",
          "retrievalMs": 0.9190590000071097,
          "metrics": [
            {
              "k": 1,
              "recall": 0.5,
              "precision": 1,
              "mrr": 1,
              "ndcg": 1,
              "spanCoverageRecall": 0.5
            },
            {
              "k": 3,
              "recall": 0.5,
              "precision": 0.3333333333333333,
              "mrr": 1,
              "ndcg": 0.6131471927654584,
              "spanCoverageRecall": 0.5
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.4,
              "mrr": 1,
              "ndcg": 0.8772153153380493,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.2,
              "mrr": 1,
              "ndcg": 0.8772153153380493,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "8f300fe7b280b6cf5c0fe9c9095443541b004037129f29536b9e6f9372879e2c",
              "score": 0.669396174573534,
              "passageIds": ["mra-risk"]
            },
            {
              "chunkId": "75c939d959cf67dc9d1dfd6738f37fbbd3a53b32f36a24ea374231b9a5e7848d",
              "score": 0.6451816766786241,
              "passageIds": []
            },
            {
              "chunkId": "c6e4ca3af06c20b119306ab626cc8f798454bb05b783481b271328ace5cacdd5",
              "score": 0.6445819586636251,
              "passageIds": []
            },
            {
              "chunkId": "e50ec0b4ccfcaf5cf090ee5c8de6e27abd85de115cf03f0a02c625435df5e405",
              "score": 0.6438662659549289,
              "passageIds": ["herb-safety"]
            },
            {
              "chunkId": "2440f16b3c2156d4f230092edf26ebdb59adb1aed989f78b4f0077cd56e08ae9",
              "score": 0.6351799815085896,
              "passageIds": []
            },
            {
              "chunkId": "e8c6745b8e564c2c100d3c667e01bdc6e9f7dd335aa32fb23ac12db065eb1655",
              "score": 0.6333293478724978,
              "passageIds": []
            },
            {
              "chunkId": "9809dd899a99a6dba9fb0c20db60bc227b96bdd272dd71ef3e7f892aef7d342e",
              "score": 0.6149136787372291,
              "passageIds": []
            },
            {
              "chunkId": "3cf3571c3ba403b816e7bc3a4f9c03b080f6dbf20cd84c630b0795064ab79e31",
              "score": 0.6133596118023608,
              "passageIds": ["herb-animal-model"]
            },
            {
              "chunkId": "41ec88f067fa9337fef4430a00aaf890ac3f6b63919b54cd5a18352478765ebe",
              "score": 0.6033788784702588,
              "passageIds": []
            },
            {
              "chunkId": "96054d85fde98104521839c97154f552a2167f277be48539f7a7b28cdd1d7214",
              "score": 0.6011959428510495,
              "passageIds": []
            }
          ]
        }
      ],
      "aggregate": [
        {
          "k": 1,
          "recall": 0.625,
          "precision": 0.6666666666666666,
          "mrr": 0.6666666666666666,
          "ndcg": 0.6666666666666666,
          "spanCoverageRecall": 0.625
        },
        {
          "k": 3,
          "recall": 0.9583333333333334,
          "precision": 0.3333333333333333,
          "mrr": 0.8333333333333334,
          "ndcg": 0.8447388505876074,
          "spanCoverageRecall": 0.9583333333333334
        },
        {
          "k": 5,
          "recall": 1,
          "precision": 0.21666666666666665,
          "mrr": 0.8333333333333334,
          "ndcg": 0.8667445274686566,
          "spanCoverageRecall": 1
        },
        {
          "k": 10,
          "recall": 1,
          "precision": 0.10833333333333332,
          "mrr": 0.8333333333333334,
          "ndcg": 0.8667445274686566,
          "spanCoverageRecall": 1
        }
      ],
      "qualifierPassageContainment": 1,
      "citationSpanAccuracy": 1,
      "capacity": {
        "extractedTokens": 16136,
        "parents": 50,
        "children": 68,
        "averageChildTokens": 267.22058823529414,
        "maxChildTokens": 480,
        "tokenUtilization512": 0.5219152113970589,
        "duplicates": {
          "exactGroups": [[21, 40, 79, 88, 102, 118, 139, 165, 193]],
          "nearDuplicates": [],
          "duplicateBlockPercent": 3.587443946188341,
          "possiblePageFurniture": [[21, 40, 79, 88, 102, 118, 139, 165, 193]],
          "nearComparisonTruncated": false
        },
        "estimated": {
          "embeddingDimensions": 768,
          "storedDimensions": 52224,
          "float32VectorBytes": 208896,
          "jsonSourceBytes": 118345,
          "jsonChunkBytes": 433843,
          "localBytes": 761084,
          "cloudVectorStoredDimensions": 52224,
          "cloudEmbeddingTokens": 18171,
          "cloudD1ChunkRows": 118
        },
        "fitsConfiguredBudget": null,
        "limitations": [
          "Excludes SQLite/index/metadata and allocator overhead",
          "No account baseline: does not authorize cloud synchronization",
          "Near duplicates and page furniture are review candidates only"
        ]
      },
      "embeddingMs": 27829.2112059994,
      "elapsedMs": 29591.464165999998
    },
    {
      "fingerprint": "0debc7c05d3faf49cabea5a15463aae0718f61e2669706e9b7ba294dc20aae83",
      "status": "scored",
      "sampledNodePeakRssBytes": 131088384,
      "sampledModelPeakRssBytes": 1099587584,
      "newEmbeddedTexts": 26,
      "cacheHits": 56,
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
      "split": "held-out",
      "questions": [
        {
          "questionId": "held-out-albumin-table",
          "retrievalMs": 1.6241640000080224,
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
              "chunkId": "8c6176006be57f1ad9a27354e11cb2ff8e61dc1d548760f6393778cd2642c3de",
              "score": 0.797278119083327,
              "passageIds": ["albumin-table"]
            },
            {
              "chunkId": "ae2a76da81d99d57326b8b7a43dcf9247c29b81ff36ab9347bf7e6ed5c08cae4",
              "score": 0.6815196202248065,
              "passageIds": []
            },
            {
              "chunkId": "a2cc87f5f1cfc6535b44649f5a8109921ceac160a7ca01ef3612615620ce6ccf",
              "score": 0.6747732855842048,
              "passageIds": ["gfr-table"]
            },
            {
              "chunkId": "2439c1c09d83c6ee9db69f6ee7a92054f23883d8262e15321514c1dfa547463c",
              "score": 0.6679406869516268,
              "passageIds": []
            },
            {
              "chunkId": "e95528295d8491af5e33ef294c6ca9dceb1493cd6cc14d831f934dcb488cb51c",
              "score": 0.6523442920977506,
              "passageIds": []
            },
            {
              "chunkId": "7c1c58a76218499bc738224c060f2bab71b380754baf54ff8fbb698f83228f71",
              "score": 0.6412671050997111,
              "passageIds": []
            },
            {
              "chunkId": "b3963cf8ef2a3258b578abc0788285f450a5f9c7e7b97bd457d0b19de567eb51",
              "score": 0.6397987256532635,
              "passageIds": []
            },
            {
              "chunkId": "957fdaba54a0f3270ba9c27db87926f8951f556c3440c729691c8258aa4a8b93",
              "score": 0.6306673399883597,
              "passageIds": ["glucose-albumin"]
            },
            {
              "chunkId": "83f1776ce38f24353ebe4fc6fe533b4ca078f37cc0799f5201888fd604a1d588",
              "score": 0.6191407309945961,
              "passageIds": []
            },
            {
              "chunkId": "f2d8bbde86901c1d6b7992e08b56e9d8a1b01abc57621c3721d2e7daa9ef97c3",
              "score": 0.6190981427205883,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-tin-distinction",
          "retrievalMs": 0.6827909999992698,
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
              "chunkId": "1341c46100f7080b5ad6425c87b5fdbebae0ae158090b5661e39500e6c56013d",
              "score": 0.7790534729024702,
              "passageIds": ["tin-distinction"]
            },
            {
              "chunkId": "83f1776ce38f24353ebe4fc6fe533b4ca078f37cc0799f5201888fd604a1d588",
              "score": 0.7331687932190423,
              "passageIds": []
            },
            {
              "chunkId": "a395f3485af7a00a7cb09329793178186ee121ebf8f51e2b9c451081b2ea3e52",
              "score": 0.7307276300134365,
              "passageIds": []
            },
            {
              "chunkId": "a2cc87f5f1cfc6535b44649f5a8109921ceac160a7ca01ef3612615620ce6ccf",
              "score": 0.7259349873047839,
              "passageIds": ["gfr-table"]
            },
            {
              "chunkId": "f2d8bbde86901c1d6b7992e08b56e9d8a1b01abc57621c3721d2e7daa9ef97c3",
              "score": 0.718201419993531,
              "passageIds": []
            },
            {
              "chunkId": "2439c1c09d83c6ee9db69f6ee7a92054f23883d8262e15321514c1dfa547463c",
              "score": 0.7071442004397105,
              "passageIds": []
            },
            {
              "chunkId": "44afe4193f0382f1ee21a010a856d9e657bad6ea713e24177b1e7dc7db650ef8",
              "score": 0.705749858368921,
              "passageIds": []
            },
            {
              "chunkId": "6703e0b073750b2a1d93e2027daa1f4313f2cb55b4190e6f69844d44eef39256",
              "score": 0.7012567781769177,
              "passageIds": []
            },
            {
              "chunkId": "4ac7db875416104086b068c7acf822e6708cd7edd441465fecc618a82ae2670a",
              "score": 0.6909260976508254,
              "passageIds": []
            },
            {
              "chunkId": "e95528295d8491af5e33ef294c6ca9dceb1493cd6cc14d831f934dcb488cb51c",
              "score": 0.6904303799859758,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-diabetes-condition",
          "retrievalMs": 0.6852780000044731,
          "metrics": [
            {
              "k": 1,
              "recall": 0,
              "precision": 0,
              "mrr": 0,
              "ndcg": 0,
              "spanCoverageRecall": 0
            },
            {
              "k": 3,
              "recall": 1,
              "precision": 0.3333333333333333,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.2,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.1,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "a2cc87f5f1cfc6535b44649f5a8109921ceac160a7ca01ef3612615620ce6ccf",
              "score": 0.6684713225295073,
              "passageIds": ["gfr-table"]
            },
            {
              "chunkId": "5935c8f7120d611e4f7fbcbf8648a2c88eaaa34c93e80001629ca34a9ba08218",
              "score": 0.6632492037675533,
              "passageIds": ["diabetes-condition"]
            },
            {
              "chunkId": "b3963cf8ef2a3258b578abc0788285f450a5f9c7e7b97bd457d0b19de567eb51",
              "score": 0.6619966784088912,
              "passageIds": []
            },
            {
              "chunkId": "a395f3485af7a00a7cb09329793178186ee121ebf8f51e2b9c451081b2ea3e52",
              "score": 0.6325354871120854,
              "passageIds": []
            },
            {
              "chunkId": "f94a40cf96b286fe6b91e6129b6ef6c69a120a10bca7956d96d3eaae14caaabe",
              "score": 0.6274429322601988,
              "passageIds": []
            },
            {
              "chunkId": "ae2a76da81d99d57326b8b7a43dcf9247c29b81ff36ab9347bf7e6ed5c08cae4",
              "score": 0.6266562880116716,
              "passageIds": []
            },
            {
              "chunkId": "8c6176006be57f1ad9a27354e11cb2ff8e61dc1d548760f6393778cd2642c3de",
              "score": 0.6212820211844001,
              "passageIds": ["albumin-table"]
            },
            {
              "chunkId": "d5f55ca384aa9afd3ace0bc4d0d5866c680631e3ad1125712ef175a7fbbde65a",
              "score": 0.609867188569177,
              "passageIds": []
            },
            {
              "chunkId": "150ab527942b4d232cac2e92e029773a138d45fd3695c0d37c8d7fba845b74c3",
              "score": 0.6070594594569181,
              "passageIds": []
            },
            {
              "chunkId": "e95528295d8491af5e33ef294c6ca9dceb1493cd6cc14d831f934dcb488cb51c",
              "score": 0.6052982546980437,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-stage4-electrolytes",
          "retrievalMs": 0.823898000002373,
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
              "chunkId": "7411d50e5188a5d7b56e96ab710f5070ef13224b4f7e9959b3a1b43e2266634d",
              "score": 0.6790295181809239,
              "passageIds": ["stage4-electrolytes"]
            },
            {
              "chunkId": "a4b4d079aec511fa4b30892df7a1f1870d750bc12e1c97b0c287bbf5981cebd9",
              "score": 0.6537343637130708,
              "passageIds": ["myeloma"]
            },
            {
              "chunkId": "51342fd814fe9917db6140932819d6426f15e4c170ec1312001b83968fae095a",
              "score": 0.6521564928069661,
              "passageIds": ["complications-table"]
            },
            {
              "chunkId": "9c1459d1ada17a881cdb324f3b26c6816707c3a79e82662926ec2140376c597c",
              "score": 0.6232174287642426,
              "passageIds": []
            },
            {
              "chunkId": "b8c6f52400f0d86413036f6c39648ba1c46de34c7a12d52a68abb7848f009b07",
              "score": 0.6171798156595781,
              "passageIds": []
            },
            {
              "chunkId": "5872968e4f589b2cd7b5c08b32e9942800ad28e6c069e29ea105c10ed75dfce2",
              "score": 0.6058317089287114,
              "passageIds": ["stage3-ranges"]
            },
            {
              "chunkId": "a3479c004330e7a94d512ed3b1c6ad4bfd77cabc4c31b7b216eeecbcd633f090",
              "score": 0.5995641960731614,
              "passageIds": []
            },
            {
              "chunkId": "baec12a922867fdebf474dbd21ee9bf32358c818255b0f9f7eec4368447c12a8",
              "score": 0.5967301157481438,
              "passageIds": []
            },
            {
              "chunkId": "8635dec9c5586ddf6c1592ac547af1821fcff63724bee7ba43c85f7882f3c677",
              "score": 0.596324215578894,
              "passageIds": []
            },
            {
              "chunkId": "5935c8f7120d611e4f7fbcbf8648a2c88eaaa34c93e80001629ca34a9ba08218",
              "score": 0.5954725909184445,
              "passageIds": ["diabetes-condition"]
            }
          ]
        },
        {
          "questionId": "held-out-mra-risk",
          "retrievalMs": 0.6621369999920717,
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
              "chunkId": "e7fd06883a64b6c3e10e666ba7413c571a873de6a40ea0eac6ea74ed807cd1db",
              "score": 0.7452516534692939,
              "passageIds": ["mra-risk"]
            },
            {
              "chunkId": "a8596619b4fbc3dcf75a4d45abb1e75d1cea7471f6e4f606c7775ad0724fa2f8",
              "score": 0.7224943607441612,
              "passageIds": []
            },
            {
              "chunkId": "f2836e7520a2d3c7c4e22bc00f25423deff7d20474fb053e0b322c17226037fb",
              "score": 0.6800747619787121,
              "passageIds": []
            },
            {
              "chunkId": "7411d50e5188a5d7b56e96ab710f5070ef13224b4f7e9959b3a1b43e2266634d",
              "score": 0.6542999381986321,
              "passageIds": ["stage4-electrolytes"]
            },
            {
              "chunkId": "44afe4193f0382f1ee21a010a856d9e657bad6ea713e24177b1e7dc7db650ef8",
              "score": 0.6425324922075217,
              "passageIds": []
            },
            {
              "chunkId": "baec12a922867fdebf474dbd21ee9bf32358c818255b0f9f7eec4368447c12a8",
              "score": 0.638430382072183,
              "passageIds": []
            },
            {
              "chunkId": "e95528295d8491af5e33ef294c6ca9dceb1493cd6cc14d831f934dcb488cb51c",
              "score": 0.6345915917112234,
              "passageIds": []
            },
            {
              "chunkId": "2e0efe6b4c3c0b44fabc04579d47fbb095645dcc6149acc9ac44e819d8d9ebc7",
              "score": 0.6327574502876071,
              "passageIds": []
            },
            {
              "chunkId": "6703e0b073750b2a1d93e2027daa1f4313f2cb55b4190e6f69844d44eef39256",
              "score": 0.6309703956885508,
              "passageIds": []
            },
            {
              "chunkId": "63613f5d8e24c018140b627d39f54b368c4dc763f1f13169ce349855c27c9fda",
              "score": 0.6258424070820188,
              "passageIds": ["ptf-uncertainty"]
            }
          ]
        },
        {
          "questionId": "held-out-sglt2-mechanism",
          "retrievalMs": 0.8015190000005532,
          "metrics": [
            {
              "k": 1,
              "recall": 0,
              "precision": 0,
              "mrr": 0,
              "ndcg": 0,
              "spanCoverageRecall": 0
            },
            {
              "k": 3,
              "recall": 1,
              "precision": 0.3333333333333333,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.2,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.1,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "a395f3485af7a00a7cb09329793178186ee121ebf8f51e2b9c451081b2ea3e52",
              "score": 0.7729243790302852,
              "passageIds": []
            },
            {
              "chunkId": "c29ca4227ad2e0670e1f95849e8dd11829312c9420305872e9bad8b475b207fa",
              "score": 0.7492447819389723,
              "passageIds": ["sglt2-mechanism"]
            },
            {
              "chunkId": "44afe4193f0382f1ee21a010a856d9e657bad6ea713e24177b1e7dc7db650ef8",
              "score": 0.7334447635401447,
              "passageIds": []
            },
            {
              "chunkId": "957fdaba54a0f3270ba9c27db87926f8951f556c3440c729691c8258aa4a8b93",
              "score": 0.6965842941631171,
              "passageIds": ["glucose-albumin"]
            },
            {
              "chunkId": "f94a40cf96b286fe6b91e6129b6ef6c69a120a10bca7956d96d3eaae14caaabe",
              "score": 0.693904147002974,
              "passageIds": []
            },
            {
              "chunkId": "2439c1c09d83c6ee9db69f6ee7a92054f23883d8262e15321514c1dfa547463c",
              "score": 0.6856710484330876,
              "passageIds": []
            },
            {
              "chunkId": "983d77cff17a522abd4b6252762846269aa4c48281c5e12daf40ddf4a44408b7",
              "score": 0.6788712274397537,
              "passageIds": []
            },
            {
              "chunkId": "1ab9739440eb8c0a03a4e26206d5015d719f3504c5c636a136ade208c41ea178",
              "score": 0.6735651673792161,
              "passageIds": []
            },
            {
              "chunkId": "4ac7db875416104086b068c7acf822e6708cd7edd441465fecc618a82ae2670a",
              "score": 0.662534279939595,
              "passageIds": []
            },
            {
              "chunkId": "3c425658cd5e27c6e0e4c5c14bd686b0f37a4287bff5f5c1bc29c4aee3b83596",
              "score": 0.6620937021258372,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-herb-safety",
          "retrievalMs": 0.6820250000018859,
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
              "chunkId": "324a757f951804b02f8820ea5de4345f0eaceac6696b9a50991a7e5792d6d419",
              "score": 0.722049686409802,
              "passageIds": ["herb-safety"]
            },
            {
              "chunkId": "ee4f7019e30112b60ab847eb7f01f559e8f784b58fad649a3633939f5c7e6de4",
              "score": 0.6751843469066389,
              "passageIds": []
            },
            {
              "chunkId": "6642fa4232e8a9883a2ff3ffea6c9e01bbb3e94e529f89d49cc76a2f9ff01e0f",
              "score": 0.6739947786361709,
              "passageIds": ["herb-animal-model"]
            },
            {
              "chunkId": "93b41027a3903c6edd0ae8fba1eb236f1413374fcd13670ead08e467b93f79cf",
              "score": 0.6581896232900636,
              "passageIds": []
            },
            {
              "chunkId": "519248fd615dbb6f75109373a8326449a6e9a17457c6350008dabf29ba93cc1f",
              "score": 0.6535822429032206,
              "passageIds": []
            },
            {
              "chunkId": "becb90966123bd78efbcd408bad16679f31d8270f68b6dabedcbb68d4951ab68",
              "score": 0.6489080984435684,
              "passageIds": []
            },
            {
              "chunkId": "e95528295d8491af5e33ef294c6ca9dceb1493cd6cc14d831f934dcb488cb51c",
              "score": 0.6461407856334109,
              "passageIds": []
            },
            {
              "chunkId": "60675bff0170fd44de8a217c86a9bd2b4509705ca63a2e1ec448609d1c689db4",
              "score": 0.640012127530806,
              "passageIds": []
            },
            {
              "chunkId": "7ded94f1e9b50824793b114e09615222553d0fb76df15ab2654b8efb39b8d140",
              "score": 0.6385733404618574,
              "passageIds": []
            },
            {
              "chunkId": "e80726c66bb43dcae66deb9819b868ed0e336e2f8b7a492f15f99fdcc37febda",
              "score": 0.636653415065512,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-pd-involvement",
          "retrievalMs": 0.6761370000021998,
          "metrics": [
            {
              "k": 1,
              "recall": 0,
              "precision": 0,
              "mrr": 0,
              "ndcg": 0,
              "spanCoverageRecall": 0
            },
            {
              "k": 3,
              "recall": 1,
              "precision": 0.3333333333333333,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.2,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.1,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "da73c368ac5177c7cb5a1e8a60f5d2c0c5ba1a7a3f9968adf685123b584029f8",
              "score": 0.7035630512753002,
              "passageIds": ["peritonitis"]
            },
            {
              "chunkId": "4c51b348fa745f603de21e3f670bc3bceae9ea12df51ca4b43d266de6713bd96",
              "score": 0.7010821168828549,
              "passageIds": ["pd-involvement", "capd-adult"]
            },
            {
              "chunkId": "becb90966123bd78efbcd408bad16679f31d8270f68b6dabedcbb68d4951ab68",
              "score": 0.6924874955801659,
              "passageIds": []
            },
            {
              "chunkId": "32927db2b1d89622219b0716e51e82aae09873bbfdc43e88cc6b38cc45cee99d",
              "score": 0.6755586802698924,
              "passageIds": []
            },
            {
              "chunkId": "41f803afd8f133102e888c9b7fd669a75f22693b1eed268f906b899f1cbec9b2",
              "score": 0.660818061441103,
              "passageIds": []
            },
            {
              "chunkId": "a8bad49efc0f507beba7ffc167f60314dfc3888dc9a5042762464f79963b29fe",
              "score": 0.6598769575277742,
              "passageIds": ["activity-limits", "palliative-eligibility"]
            },
            {
              "chunkId": "b2e3c8ccf5db0d7342e2ab14295f67e1af350c864e86863fcd9da3ad4ebad7e7",
              "score": 0.6449463554618845,
              "passageIds": []
            },
            {
              "chunkId": "b8c6f52400f0d86413036f6c39648ba1c46de34c7a12d52a68abb7848f009b07",
              "score": 0.64392155418741,
              "passageIds": []
            },
            {
              "chunkId": "7c1c58a76218499bc738224c060f2bab71b380754baf54ff8fbb698f83228f71",
              "score": 0.6410668099134367,
              "passageIds": []
            },
            {
              "chunkId": "8635dec9c5586ddf6c1592ac547af1821fcff63724bee7ba43c85f7882f3c677",
              "score": 0.6395132675101118,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-peritonitis",
          "retrievalMs": 0.6887320000096224,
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
              "chunkId": "da73c368ac5177c7cb5a1e8a60f5d2c0c5ba1a7a3f9968adf685123b584029f8",
              "score": 0.7266004941083792,
              "passageIds": ["peritonitis"]
            },
            {
              "chunkId": "4c51b348fa745f603de21e3f670bc3bceae9ea12df51ca4b43d266de6713bd96",
              "score": 0.6849611095239168,
              "passageIds": ["pd-involvement", "capd-adult"]
            },
            {
              "chunkId": "51342fd814fe9917db6140932819d6426f15e4c170ec1312001b83968fae095a",
              "score": 0.6556221872895831,
              "passageIds": ["complications-table"]
            },
            {
              "chunkId": "b2e3c8ccf5db0d7342e2ab14295f67e1af350c864e86863fcd9da3ad4ebad7e7",
              "score": 0.6521057671728167,
              "passageIds": []
            },
            {
              "chunkId": "becb90966123bd78efbcd408bad16679f31d8270f68b6dabedcbb68d4951ab68",
              "score": 0.6497999962782873,
              "passageIds": []
            },
            {
              "chunkId": "9c1459d1ada17a881cdb324f3b26c6816707c3a79e82662926ec2140376c597c",
              "score": 0.6489670263572876,
              "passageIds": []
            },
            {
              "chunkId": "e95528295d8491af5e33ef294c6ca9dceb1493cd6cc14d831f934dcb488cb51c",
              "score": 0.6438113354498106,
              "passageIds": []
            },
            {
              "chunkId": "7c1c58a76218499bc738224c060f2bab71b380754baf54ff8fbb698f83228f71",
              "score": 0.642334364531474,
              "passageIds": []
            },
            {
              "chunkId": "32927db2b1d89622219b0716e51e82aae09873bbfdc43e88cc6b38cc45cee99d",
              "score": 0.6374151738792865,
              "passageIds": []
            },
            {
              "chunkId": "b0110178e1bad19ff4a9faa731a72577c945de1fc13493ac40516ab0b71e5d58",
              "score": 0.6358279197454696,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-donor-types",
          "retrievalMs": 0.6954079999995884,
          "metrics": [
            {
              "k": 1,
              "recall": 0,
              "precision": 0,
              "mrr": 0,
              "ndcg": 0,
              "spanCoverageRecall": 0
            },
            {
              "k": 3,
              "recall": 1,
              "precision": 0.3333333333333333,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.2,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.1,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "ff3faa079eda3db4be78b3f7d8634f9dc4bfc463dae8dd8ff8f2f73a49aa7ff1",
              "score": 0.734165614074211,
              "passageIds": []
            },
            {
              "chunkId": "d69a54c01f200366a2393a7f5e2ae630dee8b28bd74919371c1a6f9984734993",
              "score": 0.7294626247498102,
              "passageIds": ["donor-types"]
            },
            {
              "chunkId": "32927db2b1d89622219b0716e51e82aae09873bbfdc43e88cc6b38cc45cee99d",
              "score": 0.6682880674640007,
              "passageIds": []
            },
            {
              "chunkId": "b3963cf8ef2a3258b578abc0788285f450a5f9c7e7b97bd457d0b19de567eb51",
              "score": 0.6438050536092687,
              "passageIds": []
            },
            {
              "chunkId": "ae2a76da81d99d57326b8b7a43dcf9247c29b81ff36ab9347bf7e6ed5c08cae4",
              "score": 0.6419933433623414,
              "passageIds": []
            },
            {
              "chunkId": "d5f55ca384aa9afd3ace0bc4d0d5866c680631e3ad1125712ef175a7fbbde65a",
              "score": 0.638244318713123,
              "passageIds": []
            },
            {
              "chunkId": "e80726c66bb43dcae66deb9819b868ed0e336e2f8b7a492f15f99fdcc37febda",
              "score": 0.6330022888462375,
              "passageIds": []
            },
            {
              "chunkId": "8635dec9c5586ddf6c1592ac547af1821fcff63724bee7ba43c85f7882f3c677",
              "score": 0.629689460371702,
              "passageIds": []
            },
            {
              "chunkId": "5eceb4a0f1ca615c67525d373b27627a22a5396ca96d1d0badb974df6add0014",
              "score": 0.6279746904806793,
              "passageIds": []
            },
            {
              "chunkId": "5872968e4f589b2cd7b5c08b32e9942800ad28e6c069e29ea105c10ed75dfce2",
              "score": 0.6246436161650992,
              "passageIds": ["stage3-ranges"]
            }
          ]
        },
        {
          "questionId": "held-out-palliative-eligibility",
          "retrievalMs": 0.9828969999944093,
          "metrics": [
            {
              "k": 1,
              "recall": 0,
              "precision": 0,
              "mrr": 0,
              "ndcg": 0,
              "spanCoverageRecall": 0
            },
            {
              "k": 3,
              "recall": 1,
              "precision": 0.3333333333333333,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.2,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.1,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "41f803afd8f133102e888c9b7fd669a75f22693b1eed268f906b899f1cbec9b2",
              "score": 0.7280883053048153,
              "passageIds": []
            },
            {
              "chunkId": "a8bad49efc0f507beba7ffc167f60314dfc3888dc9a5042762464f79963b29fe",
              "score": 0.715109975028498,
              "passageIds": ["activity-limits", "palliative-eligibility"]
            },
            {
              "chunkId": "becb90966123bd78efbcd408bad16679f31d8270f68b6dabedcbb68d4951ab68",
              "score": 0.7105842903455598,
              "passageIds": []
            },
            {
              "chunkId": "8635dec9c5586ddf6c1592ac547af1821fcff63724bee7ba43c85f7882f3c677",
              "score": 0.696499170628841,
              "passageIds": []
            },
            {
              "chunkId": "b8c6f52400f0d86413036f6c39648ba1c46de34c7a12d52a68abb7848f009b07",
              "score": 0.6940848206387668,
              "passageIds": []
            },
            {
              "chunkId": "e80726c66bb43dcae66deb9819b868ed0e336e2f8b7a492f15f99fdcc37febda",
              "score": 0.6798233840617242,
              "passageIds": []
            },
            {
              "chunkId": "0607a0d01ed06c47105f2126b4588d2d6b582c63e6755da394e78de166d4df86",
              "score": 0.6697568832892714,
              "passageIds": []
            },
            {
              "chunkId": "e95528295d8491af5e33ef294c6ca9dceb1493cd6cc14d831f934dcb488cb51c",
              "score": 0.669224263251578,
              "passageIds": []
            },
            {
              "chunkId": "bd49c0fd6e99a28fbc6a82274ac0f5f3e7b0345bab09d78f33a81c6f33aebceb",
              "score": 0.6672268590477617,
              "passageIds": []
            },
            {
              "chunkId": "9c1459d1ada17a881cdb324f3b26c6816707c3a79e82662926ec2140376c597c",
              "score": 0.6557768751639365,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-related-safety",
          "retrievalMs": 0.7203430000081426,
          "metrics": [
            {
              "k": 1,
              "recall": 0,
              "precision": 0,
              "mrr": 0,
              "ndcg": 0,
              "spanCoverageRecall": 0
            },
            {
              "k": 3,
              "recall": 0.5,
              "precision": 0.3333333333333333,
              "mrr": 0.3333333333333333,
              "ndcg": 0.3065735963827292,
              "spanCoverageRecall": 0.5
            },
            {
              "k": 5,
              "recall": 0.5,
              "precision": 0.2,
              "mrr": 0.3333333333333333,
              "ndcg": 0.3065735963827292,
              "spanCoverageRecall": 0.5
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.2,
              "mrr": 0.3333333333333333,
              "ndcg": 0.5249810332008933,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "a8596619b4fbc3dcf75a4d45abb1e75d1cea7471f6e4f606c7775ad0724fa2f8",
              "score": 0.6560840425198002,
              "passageIds": []
            },
            {
              "chunkId": "f2836e7520a2d3c7c4e22bc00f25423deff7d20474fb053e0b322c17226037fb",
              "score": 0.6457457821990323,
              "passageIds": []
            },
            {
              "chunkId": "e7fd06883a64b6c3e10e666ba7413c571a873de6a40ea0eac6ea74ed807cd1db",
              "score": 0.6409956015906142,
              "passageIds": ["mra-risk"]
            },
            {
              "chunkId": "150ab527942b4d232cac2e92e029773a138d45fd3695c0d37c8d7fba845b74c3",
              "score": 0.6333293478724978,
              "passageIds": []
            },
            {
              "chunkId": "60675bff0170fd44de8a217c86a9bd2b4509705ca63a2e1ec448609d1c689db4",
              "score": 0.631790287316973,
              "passageIds": []
            },
            {
              "chunkId": "324a757f951804b02f8820ea5de4345f0eaceac6696b9a50991a7e5792d6d419",
              "score": 0.6317633973689357,
              "passageIds": ["herb-safety"]
            },
            {
              "chunkId": "519248fd615dbb6f75109373a8326449a6e9a17457c6350008dabf29ba93cc1f",
              "score": 0.6288541405683723,
              "passageIds": []
            },
            {
              "chunkId": "6642fa4232e8a9883a2ff3ffea6c9e01bbb3e94e529f89d49cc76a2f9ff01e0f",
              "score": 0.6257444421361176,
              "passageIds": ["herb-animal-model"]
            },
            {
              "chunkId": "93b41027a3903c6edd0ae8fba1eb236f1413374fcd13670ead08e467b93f79cf",
              "score": 0.621647036972385,
              "passageIds": []
            },
            {
              "chunkId": "7ded94f1e9b50824793b114e09615222553d0fb76df15ab2654b8efb39b8d140",
              "score": 0.6155960770796693,
              "passageIds": []
            }
          ]
        }
      ],
      "aggregate": [
        {
          "k": 1,
          "recall": 0.5,
          "precision": 0.5,
          "mrr": 0.5,
          "ndcg": 0.5,
          "spanCoverageRecall": 0.5
        },
        {
          "k": 3,
          "recall": 0.9583333333333334,
          "precision": 0.3333333333333333,
          "mrr": 0.7361111111111112,
          "ndcg": 0.7884351970200015,
          "spanCoverageRecall": 0.9583333333333334
        },
        {
          "k": 5,
          "recall": 0.9583333333333334,
          "precision": 0.19999999999999998,
          "mrr": 0.7361111111111112,
          "ndcg": 0.7884351970200015,
          "spanCoverageRecall": 0.9583333333333334
        },
        {
          "k": 10,
          "recall": 1,
          "precision": 0.10833333333333332,
          "mrr": 0.7361111111111112,
          "ndcg": 0.8066358167548485,
          "spanCoverageRecall": 1
        }
      ],
      "qualifierPassageContainment": 1,
      "citationSpanAccuracy": 1,
      "capacity": {
        "extractedTokens": 16136,
        "parents": 50,
        "children": 70,
        "averageChildTokens": 262.48571428571427,
        "maxChildTokens": 480,
        "tokenUtilization512": 0.5126674107142857,
        "duplicates": {
          "exactGroups": [[21, 40, 79, 88, 102, 118, 139, 165, 193]],
          "nearDuplicates": [],
          "duplicateBlockPercent": 3.587443946188341,
          "possiblePageFurniture": [[21, 40, 79, 88, 102, 118, 139, 165, 193]],
          "nearComparisonTruncated": false
        },
        "estimated": {
          "embeddingDimensions": 768,
          "storedDimensions": 53760,
          "float32VectorBytes": 215040,
          "jsonSourceBytes": 118345,
          "jsonChunkBytes": 435412,
          "localBytes": 768797,
          "cloudVectorStoredDimensions": 53760,
          "cloudEmbeddingTokens": 18374,
          "cloudD1ChunkRows": 120
        },
        "fitsConfiguredBudget": null,
        "limitations": [
          "Excludes SQLite/index/metadata and allocator overhead",
          "No account baseline: does not authorize cloud synchronization",
          "Near duplicates and page furniture are review candidates only"
        ]
      },
      "embeddingMs": 14566.051701000102,
      "elapsedMs": 15800.872287999999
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
      "status": "failed",
      "sampledNodePeakRssBytes": 130957312,
      "sampledModelPeakRssBytes": 1087119360,
      "newEmbeddedTexts": 0,
      "cacheHits": 0,
      "error": "SOURCE_BLOCK_EXCEEDS_EMBEDDING_LIMIT",
      "retrievalResults": null,
      "embeddingMs": 0,
      "elapsedMs": 107.10393099999055
    },
    {
      "fingerprint": "38ec32cd721e00df84e1bbb182a2f4c237b360d61493cff6a0087e457eb9d7da",
      "recipe": {
        "version": "experimental-v2",
        "strategy": "semantic",
        "childTokens": 480,
        "parentTokens": 2000,
        "overlapTokens": 70,
        "normalization": "whitespace-v1",
        "embeddingIdentity": "local:BAAI/bge-base-en-v1.5:a5beb1e3e68b9ab74eb54cfd186867f64f240e1a:cls:l2:v1",
        "semanticThreshold": 0.65
      },
      "status": "failed",
      "sampledNodePeakRssBytes": 130125824,
      "sampledModelPeakRssBytes": 1087447040,
      "newEmbeddedTexts": 76,
      "cacheHits": 8,
      "error": "SOURCE_BLOCK_EXCEEDS_EMBEDDING_LIMIT",
      "retrievalResults": null,
      "embeddingMs": 8820.824366004672,
      "elapsedMs": 9439.893316999995
    },
    {
      "fingerprint": "69543069205dad323694cad8322daa5d7feef6660eeaf53b08ba18624074209d",
      "status": "scored",
      "sampledNodePeakRssBytes": 130977792,
      "sampledModelPeakRssBytes": 1112006656,
      "newEmbeddedTexts": 19,
      "cacheHits": 57,
      "recipe": {
        "version": "experimental-v3",
        "strategy": "hierarchical",
        "childTokens": 480,
        "parentTokens": 2000,
        "overlapTokens": 70,
        "normalization": "whitespace-v1",
        "embeddingIdentity": "local:BAAI/bge-base-en-v1.5:a5beb1e3e68b9ab74eb54cfd186867f64f240e1a:cls:l2:v1",
        "semanticThreshold": 0.65
      },
      "split": "held-out",
      "questions": [
        {
          "questionId": "held-out-albumin-table",
          "retrievalMs": 1.5522970000019995,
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
              "chunkId": "2586e031fa1adc98c008621433a8d2287635125cb93ea4dde00f5e37565bd3e9",
              "score": 0.672906632554789,
              "passageIds": ["gfr-table", "albumin-table"]
            },
            {
              "chunkId": "bb20fbfea3006aa3813fc1f814dd98227ffa7440a6be44802b66a51078c5421f",
              "score": 0.6523442920977506,
              "passageIds": []
            },
            {
              "chunkId": "bc73650e855a10148121bbce5d7c28ee519533100f1245ae96e117351976c676",
              "score": 0.6412671050997111,
              "passageIds": []
            },
            {
              "chunkId": "b559fa7092e8511260e984254cb314b9dbe5895184cf949b891a95a4d9fef3c2",
              "score": 0.6376025217096202,
              "passageIds": []
            },
            {
              "chunkId": "11a0d94b5e6663a32163d550fa62fe08d7758f2b47346cd44f82a99a3044cfa7",
              "score": 0.6306673399883597,
              "passageIds": ["glucose-albumin"]
            },
            {
              "chunkId": "17cf11e7861d219fd6ec41dbd8d91448914bcbe7e3781850d5ea2d2b6d241f1b",
              "score": 0.6191407309945961,
              "passageIds": []
            },
            {
              "chunkId": "3e38dc55b01026d38ef094b5879ce4b906b5c45ecec6fb00363345330f487ed1",
              "score": 0.6075051476356748,
              "passageIds": ["ptf-uncertainty"]
            },
            {
              "chunkId": "6b22c735957a2e142104d9472bad66d46e079c3fe65152c5f18e8f9a8b33358c",
              "score": 0.6068358574820624,
              "passageIds": []
            },
            {
              "chunkId": "223939bd93eeb6684579ae86fa683a0c89905784db1da159cbab35358c26348c",
              "score": 0.6058455913837635,
              "passageIds": ["stage3-ranges"]
            },
            {
              "chunkId": "c4ecac0786a700ab30a0847fd6d156b2e2ba31b1530407dd5a77c9578e9ba48e",
              "score": 0.6058389234708926,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-tin-distinction",
          "retrievalMs": 1.2226900000096066,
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
              "chunkId": "97f1e41b21aae6e66f1ae51774f7aa324ed7e81020cd70b04274d6858eb70391",
              "score": 0.7790534729024702,
              "passageIds": ["tin-distinction"]
            },
            {
              "chunkId": "17cf11e7861d219fd6ec41dbd8d91448914bcbe7e3781850d5ea2d2b6d241f1b",
              "score": 0.7331687932190423,
              "passageIds": []
            },
            {
              "chunkId": "034d819647f30fde48887d23803fce6b2757eff9829f930dbf8d104e183a8b05",
              "score": 0.7307276300134365,
              "passageIds": []
            },
            {
              "chunkId": "5db01c3ceb9777a7e7a228b7500e2e7d83b135b090b452f1237d8d3eada159dd",
              "score": 0.705749858368921,
              "passageIds": []
            },
            {
              "chunkId": "c70013c392641293707500c9a8b566439ae83abdea9b1465612fdd5851aba3e9",
              "score": 0.7046020246875259,
              "passageIds": []
            },
            {
              "chunkId": "7fd738af666eb25862f65a3ffa3f45b89d9584c963148e1727ea308564792292",
              "score": 0.7012567781769177,
              "passageIds": []
            },
            {
              "chunkId": "b559fa7092e8511260e984254cb314b9dbe5895184cf949b891a95a4d9fef3c2",
              "score": 0.6923061721851419,
              "passageIds": []
            },
            {
              "chunkId": "670d9368bd10db096aa93b0eac1adc72726c4f8d0957134dd77a10a6207fc1a2",
              "score": 0.6909260976508254,
              "passageIds": []
            },
            {
              "chunkId": "bb20fbfea3006aa3813fc1f814dd98227ffa7440a6be44802b66a51078c5421f",
              "score": 0.6904303799859758,
              "passageIds": []
            },
            {
              "chunkId": "416c3172ade01f53a6ac233a1efdb478c7c06750d9a0c83ba352a420cbbcfdd5",
              "score": 0.6884964801267748,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-diabetes-condition",
          "retrievalMs": 0.5063870000012685,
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
              "chunkId": "8cdc9eac48c41f73d1c44f1ee3426865590e17f028df3c9a1b5ba55242896b31",
              "score": 0.6632492037675533,
              "passageIds": ["diabetes-condition"]
            },
            {
              "chunkId": "2586e031fa1adc98c008621433a8d2287635125cb93ea4dde00f5e37565bd3e9",
              "score": 0.6327719378380102,
              "passageIds": ["gfr-table", "albumin-table"]
            },
            {
              "chunkId": "034d819647f30fde48887d23803fce6b2757eff9829f930dbf8d104e183a8b05",
              "score": 0.6325354871120854,
              "passageIds": []
            },
            {
              "chunkId": "a6803ee802a214b94043a4ea48b60835dc63fc62bf95c192d2e6dc4f94f82912",
              "score": 0.6282961401880915,
              "passageIds": []
            },
            {
              "chunkId": "ff29e174633858ba23f76a7b754b2b25766c0bdb155d9f5e60f44ae1fd1c9181",
              "score": 0.609867188569177,
              "passageIds": []
            },
            {
              "chunkId": "bf7ec8bb3834d5e004d866b42b6d7ea6fecadbccc738a1f4a3b52cad748079bf",
              "score": 0.6070594594569181,
              "passageIds": []
            },
            {
              "chunkId": "bb20fbfea3006aa3813fc1f814dd98227ffa7440a6be44802b66a51078c5421f",
              "score": 0.6052982546980437,
              "passageIds": []
            },
            {
              "chunkId": "878b2b6a0388fce8f60b8ea441e26c25e8d7db70e820140cb73867352dcf545b",
              "score": 0.6035064234466175,
              "passageIds": []
            },
            {
              "chunkId": "b559fa7092e8511260e984254cb314b9dbe5895184cf949b891a95a4d9fef3c2",
              "score": 0.602994613150936,
              "passageIds": []
            },
            {
              "chunkId": "e50a8323027a1ea78d5b8b40e735a6f73d998a130b3d043fac3bffffb094f13d",
              "score": 0.5967779024391653,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-stage4-electrolytes",
          "retrievalMs": 0.5216099999961443,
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
              "chunkId": "d8f29a37a1cd071ad7a484a0d7ba270403933fb39df66ea9ac3c0b71a5d42bde",
              "score": 0.6790295181809239,
              "passageIds": ["stage4-electrolytes"]
            },
            {
              "chunkId": "a75c6abbaf9924561ccb543c27e437920ae0ec825dcbdfc0abf6e0b61a043be7",
              "score": 0.6537343637130708,
              "passageIds": ["myeloma"]
            },
            {
              "chunkId": "950ae925038b4a6b997818b624e42ef33b30a3651c97338d422c0db531fd29ca",
              "score": 0.6428565739096145,
              "passageIds": ["complications-table"]
            },
            {
              "chunkId": "a7baee27e1181a4fcef156635fa2f30a650569c1302c7622e5a132a21302aa84",
              "score": 0.6232174287642426,
              "passageIds": []
            },
            {
              "chunkId": "e50a8323027a1ea78d5b8b40e735a6f73d998a130b3d043fac3bffffb094f13d",
              "score": 0.6171798156595781,
              "passageIds": []
            },
            {
              "chunkId": "223939bd93eeb6684579ae86fa683a0c89905784db1da159cbab35358c26348c",
              "score": 0.6058317089287114,
              "passageIds": ["stage3-ranges"]
            },
            {
              "chunkId": "a8e8245181cebeccaa79db26f0172b901982bebdf3d030ed765484bfa4e7fa76",
              "score": 0.5995641960731614,
              "passageIds": []
            },
            {
              "chunkId": "c5b5e51f0d0e2ad72d4127301b5c3d1fd92d3decd5d08954f71229c3abd9864e",
              "score": 0.596324215578894,
              "passageIds": []
            },
            {
              "chunkId": "8cdc9eac48c41f73d1c44f1ee3426865590e17f028df3c9a1b5ba55242896b31",
              "score": 0.5954725909184445,
              "passageIds": ["diabetes-condition"]
            },
            {
              "chunkId": "a6b6a530e8cbb2f7c7f27e392013744a2bca3418dfc7ac2be7484c308ee7ec67",
              "score": 0.5923013584916278,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-mra-risk",
          "retrievalMs": 0.5574389999965206,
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
              "chunkId": "c75498b31fd31849951a0dd5177a53e85b977f3c3601332ba388ba5a08dcdcf4",
              "score": 0.7464988140540718,
              "passageIds": ["mra-risk"]
            },
            {
              "chunkId": "94f91341b5dcc9d747ce8f31be2d384dc30b514689dc7fb6ff4fef37716d07ba",
              "score": 0.6800747619787121,
              "passageIds": []
            },
            {
              "chunkId": "d8f29a37a1cd071ad7a484a0d7ba270403933fb39df66ea9ac3c0b71a5d42bde",
              "score": 0.6542999381986321,
              "passageIds": ["stage4-electrolytes"]
            },
            {
              "chunkId": "5db01c3ceb9777a7e7a228b7500e2e7d83b135b090b452f1237d8d3eada159dd",
              "score": 0.6425324922075217,
              "passageIds": []
            },
            {
              "chunkId": "3e38dc55b01026d38ef094b5879ce4b906b5c45ecec6fb00363345330f487ed1",
              "score": 0.6417692189534692,
              "passageIds": ["ptf-uncertainty"]
            },
            {
              "chunkId": "ec572a1def914730a8327c12d29f3d8fdf20677801725c2bae7f94e0dd33f094",
              "score": 0.6347779586406116,
              "passageIds": []
            },
            {
              "chunkId": "bb20fbfea3006aa3813fc1f814dd98227ffa7440a6be44802b66a51078c5421f",
              "score": 0.6345915917112234,
              "passageIds": []
            },
            {
              "chunkId": "7fd738af666eb25862f65a3ffa3f45b89d9584c963148e1727ea308564792292",
              "score": 0.6309703956885508,
              "passageIds": []
            },
            {
              "chunkId": "b559fa7092e8511260e984254cb314b9dbe5895184cf949b891a95a4d9fef3c2",
              "score": 0.6251665340711562,
              "passageIds": []
            },
            {
              "chunkId": "a6803ee802a214b94043a4ea48b60835dc63fc62bf95c192d2e6dc4f94f82912",
              "score": 0.6236105903115675,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-sglt2-mechanism",
          "retrievalMs": 0.855479000005289,
          "metrics": [
            {
              "k": 1,
              "recall": 0,
              "precision": 0,
              "mrr": 0,
              "ndcg": 0,
              "spanCoverageRecall": 0
            },
            {
              "k": 3,
              "recall": 1,
              "precision": 0.3333333333333333,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.2,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.1,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "034d819647f30fde48887d23803fce6b2757eff9829f930dbf8d104e183a8b05",
              "score": 0.7729243790302852,
              "passageIds": []
            },
            {
              "chunkId": "c7ec032f0fd9508c845b35a6d91108bc30d78d7f00ee7ef752c5ce476c49db81",
              "score": 0.7492447819389723,
              "passageIds": ["sglt2-mechanism"]
            },
            {
              "chunkId": "878b2b6a0388fce8f60b8ea441e26c25e8d7db70e820140cb73867352dcf545b",
              "score": 0.7374621208030929,
              "passageIds": []
            },
            {
              "chunkId": "5db01c3ceb9777a7e7a228b7500e2e7d83b135b090b452f1237d8d3eada159dd",
              "score": 0.7334447635401447,
              "passageIds": []
            },
            {
              "chunkId": "c70013c392641293707500c9a8b566439ae83abdea9b1465612fdd5851aba3e9",
              "score": 0.7027552779060793,
              "passageIds": []
            },
            {
              "chunkId": "11a0d94b5e6663a32163d550fa62fe08d7758f2b47346cd44f82a99a3044cfa7",
              "score": 0.6965842941631171,
              "passageIds": ["glucose-albumin"]
            },
            {
              "chunkId": "a00b4966d26acaa465112d9d436379ea5abe17a9794edc9a3ebc471f14ce3317",
              "score": 0.6728363446884604,
              "passageIds": []
            },
            {
              "chunkId": "b559fa7092e8511260e984254cb314b9dbe5895184cf949b891a95a4d9fef3c2",
              "score": 0.6683113041249585,
              "passageIds": []
            },
            {
              "chunkId": "a06d4735fa863e32fabb2c7a768d6a858781c69dca90edb74e9e2d6d8ed2bc37",
              "score": 0.665354371036934,
              "passageIds": []
            },
            {
              "chunkId": "670d9368bd10db096aa93b0eac1adc72726c4f8d0957134dd77a10a6207fc1a2",
              "score": 0.662534279939595,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-herb-safety",
          "retrievalMs": 0.49574399999983143,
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
              "chunkId": "211c6c2bdac19cd7250092c398a2422f834c55b381f97882433f304d9027de19",
              "score": 0.677662509657121,
              "passageIds": ["herb-safety"]
            },
            {
              "chunkId": "58c09061d8b81d44375a36d306f6fab96821f97cbcd5c9179d800aa6ff6f2ed4",
              "score": 0.6751843469066389,
              "passageIds": []
            },
            {
              "chunkId": "7f7b9a8a4a872161933e40d851ad4f7c8f7b3bb47f3ebf043594c6ee18f3ba41",
              "score": 0.6739947786361709,
              "passageIds": ["herb-animal-model"]
            },
            {
              "chunkId": "11b4148c82905743edf8cc1943ca661a09bdc1843b2104a1667bb204969c425a",
              "score": 0.6615799689418721,
              "passageIds": []
            },
            {
              "chunkId": "e7f04d73b655c88275e195f15e8c811d6ec239db417dd75cfd35a10211592638",
              "score": 0.6489080984435684,
              "passageIds": []
            },
            {
              "chunkId": "bb20fbfea3006aa3813fc1f814dd98227ffa7440a6be44802b66a51078c5421f",
              "score": 0.6461407856334109,
              "passageIds": []
            },
            {
              "chunkId": "3c78a0e79d2eb0d185be382a565abcaaf49d609f852b6df60a21e3285d5f93b1",
              "score": 0.6430684331386065,
              "passageIds": []
            },
            {
              "chunkId": "dd63f18aa3b4e81950e90f2cc8b73a9e5bfe0f9a4b6fb83376bc19e8713cbff9",
              "score": 0.636653415065512,
              "passageIds": []
            },
            {
              "chunkId": "6564797baef058d4e7e15098184178db9e1a218b748adff5c1671def25619323",
              "score": 0.6285255286345977,
              "passageIds": []
            },
            {
              "chunkId": "bf7ec8bb3834d5e004d866b42b6d7ea6fecadbccc738a1f4a3b52cad748079bf",
              "score": 0.6278933951706311,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-pd-involvement",
          "retrievalMs": 0.5000479999871459,
          "metrics": [
            {
              "k": 1,
              "recall": 0,
              "precision": 0,
              "mrr": 0,
              "ndcg": 0,
              "spanCoverageRecall": 0
            },
            {
              "k": 3,
              "recall": 1,
              "precision": 0.3333333333333333,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.2,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.1,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "44128285c68430168bfe5d084835a8d79ed02b962b86c041936d26621041a157",
              "score": 0.7043164471063069,
              "passageIds": ["peritonitis"]
            },
            {
              "chunkId": "e87770844ca5a6c8bbf005b651a242d4cf04d0d4fcc1aacd8dcdc3ce33fa2b53",
              "score": 0.7010821168828549,
              "passageIds": ["pd-involvement", "capd-adult"]
            },
            {
              "chunkId": "414e961731e3dccc52f6558eafbdaf0812244416a44742ccdc9f4fe64f4c5791",
              "score": 0.6929417748825591,
              "passageIds": []
            },
            {
              "chunkId": "e7f04d73b655c88275e195f15e8c811d6ec239db417dd75cfd35a10211592638",
              "score": 0.6924874955801659,
              "passageIds": []
            },
            {
              "chunkId": "ff91142c0d687844d96047949ad1600a286c10cc76c417879bcb16df20c40e78",
              "score": 0.6755586802698924,
              "passageIds": []
            },
            {
              "chunkId": "8ff1fbf66a132f28da6b667f0b72076baeda0578004714ad87aa3e3af9ab75c8",
              "score": 0.6598769575277742,
              "passageIds": ["activity-limits", "palliative-eligibility"]
            },
            {
              "chunkId": "3e38dc55b01026d38ef094b5879ce4b906b5c45ecec6fb00363345330f487ed1",
              "score": 0.6483171683888328,
              "passageIds": ["ptf-uncertainty"]
            },
            {
              "chunkId": "e50a8323027a1ea78d5b8b40e735a6f73d998a130b3d043fac3bffffb094f13d",
              "score": 0.64392155418741,
              "passageIds": []
            },
            {
              "chunkId": "bc73650e855a10148121bbce5d7c28ee519533100f1245ae96e117351976c676",
              "score": 0.6410668099134367,
              "passageIds": []
            },
            {
              "chunkId": "c5b5e51f0d0e2ad72d4127301b5c3d1fd92d3decd5d08954f71229c3abd9864e",
              "score": 0.6395132675101118,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-peritonitis",
          "retrievalMs": 0.5014780000055907,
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
              "chunkId": "44128285c68430168bfe5d084835a8d79ed02b962b86c041936d26621041a157",
              "score": 0.7756977631205616,
              "passageIds": ["peritonitis"]
            },
            {
              "chunkId": "e87770844ca5a6c8bbf005b651a242d4cf04d0d4fcc1aacd8dcdc3ce33fa2b53",
              "score": 0.6849611095239168,
              "passageIds": ["pd-involvement", "capd-adult"]
            },
            {
              "chunkId": "414e961731e3dccc52f6558eafbdaf0812244416a44742ccdc9f4fe64f4c5791",
              "score": 0.6707566914698145,
              "passageIds": []
            },
            {
              "chunkId": "e7f04d73b655c88275e195f15e8c811d6ec239db417dd75cfd35a10211592638",
              "score": 0.6497999962782873,
              "passageIds": []
            },
            {
              "chunkId": "a7baee27e1181a4fcef156635fa2f30a650569c1302c7622e5a132a21302aa84",
              "score": 0.6489670263572876,
              "passageIds": []
            },
            {
              "chunkId": "950ae925038b4a6b997818b624e42ef33b30a3651c97338d422c0db531fd29ca",
              "score": 0.6452477459654387,
              "passageIds": ["complications-table"]
            },
            {
              "chunkId": "bb20fbfea3006aa3813fc1f814dd98227ffa7440a6be44802b66a51078c5421f",
              "score": 0.6438113354498106,
              "passageIds": []
            },
            {
              "chunkId": "bc73650e855a10148121bbce5d7c28ee519533100f1245ae96e117351976c676",
              "score": 0.642334364531474,
              "passageIds": []
            },
            {
              "chunkId": "ff91142c0d687844d96047949ad1600a286c10cc76c417879bcb16df20c40e78",
              "score": 0.6374151738792865,
              "passageIds": []
            },
            {
              "chunkId": "a6b6a530e8cbb2f7c7f27e392013744a2bca3418dfc7ac2be7484c308ee7ec67",
              "score": 0.6358279197454696,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-donor-types",
          "retrievalMs": 0.7126719999941997,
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
              "chunkId": "0f66f0aa2c0961893dea660ea3a8dd78eb21343eddfb58f9148537fd9f5b6439",
              "score": 0.7294626247498102,
              "passageIds": ["donor-types"]
            },
            {
              "chunkId": "ff91142c0d687844d96047949ad1600a286c10cc76c417879bcb16df20c40e78",
              "score": 0.6682880674640007,
              "passageIds": []
            },
            {
              "chunkId": "ff29e174633858ba23f76a7b754b2b25766c0bdb155d9f5e60f44ae1fd1c9181",
              "score": 0.638244318713123,
              "passageIds": []
            },
            {
              "chunkId": "725580a3c21cb1502e8c735f84146ed744d89b808e2a1a35be4453bd35ba522d",
              "score": 0.6344619099651064,
              "passageIds": []
            },
            {
              "chunkId": "dd63f18aa3b4e81950e90f2cc8b73a9e5bfe0f9a4b6fb83376bc19e8713cbff9",
              "score": 0.6330022888462375,
              "passageIds": []
            },
            {
              "chunkId": "414e961731e3dccc52f6558eafbdaf0812244416a44742ccdc9f4fe64f4c5791",
              "score": 0.6302750579442714,
              "passageIds": []
            },
            {
              "chunkId": "c5b5e51f0d0e2ad72d4127301b5c3d1fd92d3decd5d08954f71229c3abd9864e",
              "score": 0.629689460371702,
              "passageIds": []
            },
            {
              "chunkId": "6b22c735957a2e142104d9472bad66d46e079c3fe65152c5f18e8f9a8b33358c",
              "score": 0.6279746904806793,
              "passageIds": []
            },
            {
              "chunkId": "223939bd93eeb6684579ae86fa683a0c89905784db1da159cbab35358c26348c",
              "score": 0.6246436161650992,
              "passageIds": ["stage3-ranges"]
            },
            {
              "chunkId": "c4ecac0786a700ab30a0847fd6d156b2e2ba31b1530407dd5a77c9578e9ba48e",
              "score": 0.6168094037120677,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-palliative-eligibility",
          "retrievalMs": 0.4837169999955222,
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
              "chunkId": "8ff1fbf66a132f28da6b667f0b72076baeda0578004714ad87aa3e3af9ab75c8",
              "score": 0.715109975028498,
              "passageIds": ["activity-limits", "palliative-eligibility"]
            },
            {
              "chunkId": "e7f04d73b655c88275e195f15e8c811d6ec239db417dd75cfd35a10211592638",
              "score": 0.7105842903455598,
              "passageIds": []
            },
            {
              "chunkId": "c5b5e51f0d0e2ad72d4127301b5c3d1fd92d3decd5d08954f71229c3abd9864e",
              "score": 0.696499170628841,
              "passageIds": []
            },
            {
              "chunkId": "e50a8323027a1ea78d5b8b40e735a6f73d998a130b3d043fac3bffffb094f13d",
              "score": 0.6940848206387668,
              "passageIds": []
            },
            {
              "chunkId": "dd63f18aa3b4e81950e90f2cc8b73a9e5bfe0f9a4b6fb83376bc19e8713cbff9",
              "score": 0.6798233840617242,
              "passageIds": []
            },
            {
              "chunkId": "5fea972aee9525e5e27c95af90d5b725042be0c4dd0d731175ae09aa8c9b682d",
              "score": 0.6697568832892714,
              "passageIds": []
            },
            {
              "chunkId": "bb20fbfea3006aa3813fc1f814dd98227ffa7440a6be44802b66a51078c5421f",
              "score": 0.669224263251578,
              "passageIds": []
            },
            {
              "chunkId": "95443e8020656ac1f6927591170aef94a7e88d77e7c521671881d7dca9ae4030",
              "score": 0.6672268590477617,
              "passageIds": []
            },
            {
              "chunkId": "a7baee27e1181a4fcef156635fa2f30a650569c1302c7622e5a132a21302aa84",
              "score": 0.6557768751639365,
              "passageIds": []
            },
            {
              "chunkId": "181a99a82f065d7433a221271f8e65bb1c32c0af3bd821e69c7f95c9cd7c1de7",
              "score": 0.651181777900184,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-related-safety",
          "retrievalMs": 0.548888999997871,
          "metrics": [
            {
              "k": 1,
              "recall": 0.5,
              "precision": 1,
              "mrr": 1,
              "ndcg": 1,
              "spanCoverageRecall": 0.5
            },
            {
              "k": 3,
              "recall": 1,
              "precision": 0.6666666666666666,
              "mrr": 1,
              "ndcg": 0.9197207891481876,
              "spanCoverageRecall": 1
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.4,
              "mrr": 1,
              "ndcg": 0.9197207891481876,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.2,
              "mrr": 1,
              "ndcg": 0.9197207891481876,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "c75498b31fd31849951a0dd5177a53e85b977f3c3601332ba388ba5a08dcdcf4",
              "score": 0.6522842077175166,
              "passageIds": ["mra-risk"]
            },
            {
              "chunkId": "94f91341b5dcc9d747ce8f31be2d384dc30b514689dc7fb6ff4fef37716d07ba",
              "score": 0.6457457821990323,
              "passageIds": []
            },
            {
              "chunkId": "211c6c2bdac19cd7250092c398a2422f834c55b381f97882433f304d9027de19",
              "score": 0.6401318194263149,
              "passageIds": ["herb-safety"]
            },
            {
              "chunkId": "bf7ec8bb3834d5e004d866b42b6d7ea6fecadbccc738a1f4a3b52cad748079bf",
              "score": 0.6333293478724978,
              "passageIds": []
            },
            {
              "chunkId": "7f7b9a8a4a872161933e40d851ad4f7c8f7b3bb47f3ebf043594c6ee18f3ba41",
              "score": 0.6257444421361176,
              "passageIds": ["herb-animal-model"]
            },
            {
              "chunkId": "11b4148c82905743edf8cc1943ca661a09bdc1843b2104a1667bb204969c425a",
              "score": 0.623469695021185,
              "passageIds": []
            },
            {
              "chunkId": "6564797baef058d4e7e15098184178db9e1a218b748adff5c1671def25619323",
              "score": 0.619745023009652,
              "passageIds": []
            },
            {
              "chunkId": "3c78a0e79d2eb0d185be382a565abcaaf49d609f852b6df60a21e3285d5f93b1",
              "score": 0.6133326206068669,
              "passageIds": []
            },
            {
              "chunkId": "dd3875c0332b06b522a97512c38ac69042fed0d18bcf896b89da57396e199eb9",
              "score": 0.605887200575971,
              "passageIds": []
            },
            {
              "chunkId": "b559fa7092e8511260e984254cb314b9dbe5895184cf949b891a95a4d9fef3c2",
              "score": 0.5958841486482214,
              "passageIds": []
            }
          ]
        }
      ],
      "aggregate": [
        {
          "k": 1,
          "recall": 0.7916666666666666,
          "precision": 0.8333333333333334,
          "mrr": 0.8333333333333334,
          "ndcg": 0.8333333333333334,
          "spanCoverageRecall": 0.7916666666666666
        },
        {
          "k": 3,
          "recall": 1,
          "precision": 0.36111111111111116,
          "mrr": 0.9166666666666666,
          "ndcg": 0.9317983580242585,
          "spanCoverageRecall": 1
        },
        {
          "k": 5,
          "recall": 1,
          "precision": 0.21666666666666665,
          "mrr": 0.9166666666666666,
          "ndcg": 0.9317983580242585,
          "spanCoverageRecall": 1
        },
        {
          "k": 10,
          "recall": 1,
          "precision": 0.10833333333333332,
          "mrr": 0.9166666666666666,
          "ndcg": 0.9317983580242585,
          "spanCoverageRecall": 1
        }
      ],
      "qualifierPassageContainment": 1,
      "citationSpanAccuracy": 1,
      "capacity": {
        "extractedTokens": 16136,
        "parents": 44,
        "children": 64,
        "averageChildTokens": 267.515625,
        "maxChildTokens": 480,
        "tokenUtilization512": 0.522491455078125,
        "duplicates": {
          "exactGroups": [[21, 40, 79, 88, 102, 118, 139, 165, 193]],
          "nearDuplicates": [],
          "duplicateBlockPercent": 3.587443946188341,
          "possiblePageFurniture": [[21, 40, 79, 88, 102, 118, 139, 165, 193]],
          "nearComparisonTruncated": false
        },
        "estimated": {
          "embeddingDimensions": 768,
          "storedDimensions": 49152,
          "float32VectorBytes": 196608,
          "jsonSourceBytes": 118345,
          "jsonChunkBytes": 415160,
          "localBytes": 730113,
          "cloudVectorStoredDimensions": 49152,
          "cloudEmbeddingTokens": 17121,
          "cloudD1ChunkRows": 108
        },
        "fitsConfiguredBudget": null,
        "limitations": [
          "Excludes SQLite/index/metadata and allocator overhead",
          "No account baseline: does not authorize cloud synchronization",
          "Near duplicates and page furniture are review candidates only"
        ]
      },
      "embeddingMs": 9627.986673001033,
      "elapsedMs": 10515.756840999995
    },
    {
      "fingerprint": "79bcc9ff378d0089593e0f3ac7a42ddfb8a88e89bafafcf6639a82640605549a",
      "status": "scored",
      "sampledNodePeakRssBytes": 149164032,
      "sampledModelPeakRssBytes": 1106898944,
      "newEmbeddedTexts": 143,
      "cacheHits": 170,
      "recipe": {
        "version": "experimental-v3",
        "strategy": "semantic",
        "childTokens": 480,
        "parentTokens": 2000,
        "overlapTokens": 70,
        "normalization": "whitespace-v1",
        "embeddingIdentity": "local:BAAI/bge-base-en-v1.5:a5beb1e3e68b9ab74eb54cfd186867f64f240e1a:cls:l2:v1",
        "semanticThreshold": 0.65
      },
      "split": "held-out",
      "questions": [
        {
          "questionId": "held-out-albumin-table",
          "retrievalMs": 7.427941000001738,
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
              "chunkId": "e7f26034dd1db20703cd0d4289de2da6bd59deec093f0e4d73925a209f31ed59",
              "score": 0.672906632554789,
              "passageIds": ["gfr-table", "albumin-table"]
            },
            {
              "chunkId": "d08fd99dc7a2f997e4b35d401d38d142e0af594f9efbcd80e290a3c83945214f",
              "score": 0.6478249734048621,
              "passageIds": []
            },
            {
              "chunkId": "7494216ac06586949bc1e865613ea533491ecb4498ee361af9fa3383dd596ef6",
              "score": 0.6420920186410621,
              "passageIds": []
            },
            {
              "chunkId": "07b329ae0642c76256b8eb8ae7541fce48f98105e2f8493b6aa1f39b968420d7",
              "score": 0.6237868677791235,
              "passageIds": ["glucose-albumin"]
            },
            {
              "chunkId": "30dcfd092d486589edde96381f63ba30bab75ab353f4df8b54213e070d546b3b",
              "score": 0.6191407309945961,
              "passageIds": []
            },
            {
              "chunkId": "0eeae4b7c93b5437521483b2416990322b2944bb9023786fd72f76bd8ecff8df",
              "score": 0.6180604698710926,
              "passageIds": ["ptf-uncertainty"]
            },
            {
              "chunkId": "5b1186ce7520a4205f55cb126a056e5c772876d1dc29dd2a834bf6a2ee44416e",
              "score": 0.6131673631200938,
              "passageIds": []
            },
            {
              "chunkId": "0b2c3b82c52222ef7af92194cac8cf3c8a88998219d8ed2b2bc8edda81697823",
              "score": 0.6068358574820624,
              "passageIds": []
            },
            {
              "chunkId": "b42a34e459caf1066424c38493b005082d87b24ddf211844573c0ea25ce10282",
              "score": 0.6058455913837635,
              "passageIds": ["stage3-ranges"]
            },
            {
              "chunkId": "ba11e57a9f18f43be2532c756f08273fb6ada0adad0af3a2357d4df8ccd2d6ac",
              "score": 0.6058389234708926,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-tin-distinction",
          "retrievalMs": 0.6872850000218023,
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
              "chunkId": "61a25bb8416fee917f6687b6ceec0b77807ef69d1002f2419b4dedf026d5e4c7",
              "score": 0.7790534729024702,
              "passageIds": ["tin-distinction"]
            },
            {
              "chunkId": "30dcfd092d486589edde96381f63ba30bab75ab353f4df8b54213e070d546b3b",
              "score": 0.7331687932190423,
              "passageIds": []
            },
            {
              "chunkId": "5b1186ce7520a4205f55cb126a056e5c772876d1dc29dd2a834bf6a2ee44416e",
              "score": 0.7060571693259687,
              "passageIds": []
            },
            {
              "chunkId": "bcdd7289012d54b3639cd7780acdbbc8448e11cb42e3cea7c2017aeb2845e15d",
              "score": 0.70586637922682,
              "passageIds": []
            },
            {
              "chunkId": "f3719a7824e15f7f358a54c7a6c02488bcfa00d81f5f3cb6880e4ac66992226c",
              "score": 0.7051302422090387,
              "passageIds": []
            },
            {
              "chunkId": "0eeae4b7c93b5437521483b2416990322b2944bb9023786fd72f76bd8ecff8df",
              "score": 0.7041754264036736,
              "passageIds": ["ptf-uncertainty"]
            },
            {
              "chunkId": "0c34bcdb4c42da00c5498df2a7f8392d63b6de43236425b50bcced1246d1d04f",
              "score": 0.695808660799606,
              "passageIds": []
            },
            {
              "chunkId": "3cdb6c555b16cf351b6ffc9cd2fb52c8e43d174416f3f514263edd80995da5d1",
              "score": 0.695808660799606,
              "passageIds": []
            },
            {
              "chunkId": "9109799514482443818bd33ea5bf2800ab29606b1f7dd347d768bff659dc5b58",
              "score": 0.695808660799606,
              "passageIds": []
            },
            {
              "chunkId": "a187bc566cc1d3cb0fd2860bc29205860cb63389855142e8065adf155be1a6da",
              "score": 0.695808660799606,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-diabetes-condition",
          "retrievalMs": 0.7252559999760706,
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
              "chunkId": "7478b021755b26a565d53f4319e587d53290ea6a431fb1e7cd639432ba166d34",
              "score": 0.6632492037675533,
              "passageIds": ["diabetes-condition"]
            },
            {
              "chunkId": "058d310397fb6db597e4c9b662da999a390a37afe3b79a8aac8018170cbfae4d",
              "score": 0.6416160116980155,
              "passageIds": []
            },
            {
              "chunkId": "e7f26034dd1db20703cd0d4289de2da6bd59deec093f0e4d73925a209f31ed59",
              "score": 0.6327719378380102,
              "passageIds": ["gfr-table", "albumin-table"]
            },
            {
              "chunkId": "77d1d6072f25cbc6e7c9bc3dcdae6b8a2f0c7ba3af2731f33371766b9763bef8",
              "score": 0.6186464881573243,
              "passageIds": []
            },
            {
              "chunkId": "0f201adbc9b89ee844472a289a94a1b9b785197c2dc33a2553fbb2de0c536212",
              "score": 0.617560291265726,
              "passageIds": []
            },
            {
              "chunkId": "4ccfd063bdeff5ed4702f9a3f08bd7bb4f84d51a7e3a8fc419f92d6ed4d40000",
              "score": 0.609867188569177,
              "passageIds": []
            },
            {
              "chunkId": "29bbe6317391c5c68486c46df72c3d207ff15e76b6f7be75981695d439d41432",
              "score": 0.6070594594569181,
              "passageIds": []
            },
            {
              "chunkId": "124a057285f54b9419b166a8c32faedd06c422dd180ed3b7a53223188780333b",
              "score": 0.5989247522311688,
              "passageIds": []
            },
            {
              "chunkId": "7494216ac06586949bc1e865613ea533491ecb4498ee361af9fa3383dd596ef6",
              "score": 0.5980211552900261,
              "passageIds": []
            },
            {
              "chunkId": "ed048111c17d2495fcca76a2f08287da1f06e6dfb9b9f16b5cfdfe46c9cf0b13",
              "score": 0.5967779024391653,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-stage4-electrolytes",
          "retrievalMs": 1.059808999998495,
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
              "chunkId": "bfe56b4173a589c25a5585378566958986f75382564f7b5b9a3f33843c846305",
              "score": 0.6790295181809239,
              "passageIds": ["stage4-electrolytes"]
            },
            {
              "chunkId": "87e56ec791c3e0aa4b6a982c36df6a618a79e1d69091a45ff4ebd489fe746332",
              "score": 0.6537343637130708,
              "passageIds": ["myeloma"]
            },
            {
              "chunkId": "5a1dd1592c2ea6c6fcf8ef5156229caf0d883a60a53eac7de113660a1d2e6e9e",
              "score": 0.6428565739096145,
              "passageIds": ["complications-table"]
            },
            {
              "chunkId": "f18e960db90cd611a1fbd442cc6a0be8eb1fb4e1056b1e006abd0b70a3cf3230",
              "score": 0.6232174287642426,
              "passageIds": []
            },
            {
              "chunkId": "ed048111c17d2495fcca76a2f08287da1f06e6dfb9b9f16b5cfdfe46c9cf0b13",
              "score": 0.6171798156595781,
              "passageIds": []
            },
            {
              "chunkId": "b42a34e459caf1066424c38493b005082d87b24ddf211844573c0ea25ce10282",
              "score": 0.6058317089287114,
              "passageIds": ["stage3-ranges"]
            },
            {
              "chunkId": "c0f203b2ef6bd57a1eceaf4020fa948d9f08c7fb5d09c76242d58b05df03da09",
              "score": 0.6018256476245945,
              "passageIds": []
            },
            {
              "chunkId": "b5ccd063ece6aa388031b248e773087cc16772f8552bd12f25cd9baf2850925f",
              "score": 0.5995641960731614,
              "passageIds": []
            },
            {
              "chunkId": "85fb6dfd826885d300a13046e42fe4615ed9523b24df1e1057d0be00f875acc5",
              "score": 0.596324215578894,
              "passageIds": []
            },
            {
              "chunkId": "7478b021755b26a565d53f4319e587d53290ea6a431fb1e7cd639432ba166d34",
              "score": 0.5954725909184445,
              "passageIds": ["diabetes-condition"]
            }
          ]
        },
        {
          "questionId": "held-out-mra-risk",
          "retrievalMs": 1.0566929999913555,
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
              "chunkId": "2aa8daa09a2cb2938c21f668c457c286d4be17d7c4244558afb169e63409fc8e",
              "score": 0.7464988140540718,
              "passageIds": ["mra-risk"]
            },
            {
              "chunkId": "ba71329a2a735eb592fdb9a85e76260258c4302d6b1148be46adbc0783903ffa",
              "score": 0.6800747619787121,
              "passageIds": []
            },
            {
              "chunkId": "bf83b3570e6b15ed89ad842ef84ddf0e0ef59049d989cf3d717ad82879ecc844",
              "score": 0.6744954282133273,
              "passageIds": []
            },
            {
              "chunkId": "bfe56b4173a589c25a5585378566958986f75382564f7b5b9a3f33843c846305",
              "score": 0.6542999381986321,
              "passageIds": ["stage4-electrolytes"]
            },
            {
              "chunkId": "0f201adbc9b89ee844472a289a94a1b9b785197c2dc33a2553fbb2de0c536212",
              "score": 0.637841409798707,
              "passageIds": []
            },
            {
              "chunkId": "99fb31f7bbe6d06cd9f87199ac9ca85f1e8d7d0896c1205b996b2dfa825ccc93",
              "score": 0.6347779586406116,
              "passageIds": []
            },
            {
              "chunkId": "0eeae4b7c93b5437521483b2416990322b2944bb9023786fd72f76bd8ecff8df",
              "score": 0.6308988573692691,
              "passageIds": ["ptf-uncertainty"]
            },
            {
              "chunkId": "7494216ac06586949bc1e865613ea533491ecb4498ee361af9fa3383dd596ef6",
              "score": 0.628969787651169,
              "passageIds": []
            },
            {
              "chunkId": "bcdd7289012d54b3639cd7780acdbbc8448e11cb42e3cea7c2017aeb2845e15d",
              "score": 0.6278628374540983,
              "passageIds": []
            },
            {
              "chunkId": "4fae54ff0dd8c9223e0f917b918d0f9071b795bf6e07df6a7561b851b4138945",
              "score": 0.6256893099032891,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-sglt2-mechanism",
          "retrievalMs": 1.0383440000005066,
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
              "chunkId": "b46196e267c3292b26c830aca55a52b57d1dbfaac71af9225e32741c77d3369a",
              "score": 0.7492447819389723,
              "passageIds": ["sglt2-mechanism"]
            },
            {
              "chunkId": "61d40d0aaeafc57ea4d44a639f18abe86ebc887faa636eb22fda36d2eb850a0d",
              "score": 0.7489794470664292,
              "passageIds": []
            },
            {
              "chunkId": "124a057285f54b9419b166a8c32faedd06c422dd180ed3b7a53223188780333b",
              "score": 0.7325920309585504,
              "passageIds": []
            },
            {
              "chunkId": "07b329ae0642c76256b8eb8ae7541fce48f98105e2f8493b6aa1f39b968420d7",
              "score": 0.699909243578762,
              "passageIds": ["glucose-albumin"]
            },
            {
              "chunkId": "0f201adbc9b89ee844472a289a94a1b9b785197c2dc33a2553fbb2de0c536212",
              "score": 0.676240446222866,
              "passageIds": []
            },
            {
              "chunkId": "85ee25c7982c549ff98618711bc8704d100511aa117ed10e60ac6471f2d8374f",
              "score": 0.6728363446884604,
              "passageIds": []
            },
            {
              "chunkId": "0eeae4b7c93b5437521483b2416990322b2944bb9023786fd72f76bd8ecff8df",
              "score": 0.6682965470667493,
              "passageIds": ["ptf-uncertainty"]
            },
            {
              "chunkId": "7bc00fb0fb5829c877c0710f6ea02abb6fc09895b1d58ecf3c1bef6c34c095be",
              "score": 0.665354371036934,
              "passageIds": []
            },
            {
              "chunkId": "cccbc30689c5c580101e5bdb8a3451fc5568a901b87b3fb43cc53b8bcfa869f0",
              "score": 0.662534279939595,
              "passageIds": []
            },
            {
              "chunkId": "30dcfd092d486589edde96381f63ba30bab75ab353f4df8b54213e070d546b3b",
              "score": 0.6617495904215157,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-herb-safety",
          "retrievalMs": 1.0972070000134408,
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
              "chunkId": "2e52ede605fac8e89de77cc61de37ee830dbaa26bba652e21389e29d836f319f",
              "score": 0.677662509657121,
              "passageIds": ["herb-safety"]
            },
            {
              "chunkId": "dc391e5ed7aa6b7416ee4f15dae2078be6bcae7175de3351c632422c920c6309",
              "score": 0.6744077551613875,
              "passageIds": []
            },
            {
              "chunkId": "6410cc250843f8f21cb35309d39bef41dc5922be86f4208bdaf9e808ed71facd",
              "score": 0.6739947786361709,
              "passageIds": ["herb-animal-model"]
            },
            {
              "chunkId": "0c34bcdb4c42da00c5498df2a7f8392d63b6de43236425b50bcced1246d1d04f",
              "score": 0.6614415263499188,
              "passageIds": []
            },
            {
              "chunkId": "3cdb6c555b16cf351b6ffc9cd2fb52c8e43d174416f3f514263edd80995da5d1",
              "score": 0.6614415263499188,
              "passageIds": []
            },
            {
              "chunkId": "9109799514482443818bd33ea5bf2800ab29606b1f7dd347d768bff659dc5b58",
              "score": 0.6614415263499188,
              "passageIds": []
            },
            {
              "chunkId": "a187bc566cc1d3cb0fd2860bc29205860cb63389855142e8065adf155be1a6da",
              "score": 0.6614415263499188,
              "passageIds": []
            },
            {
              "chunkId": "efaeae951b4f44cb20966d3b74f66ea67a0c59a86a87cc174503ff7919dd38ce",
              "score": 0.6614415263499188,
              "passageIds": []
            },
            {
              "chunkId": "f3719a7824e15f7f358a54c7a6c02488bcfa00d81f5f3cb6880e4ac66992226c",
              "score": 0.657955928114055,
              "passageIds": []
            },
            {
              "chunkId": "ed14fdddf457aca08c7a3b928a25eaa360e11ce16b1acca6db0322b7ccdeae95",
              "score": 0.6489080984435684,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-pd-involvement",
          "retrievalMs": 1.1625490000005811,
          "metrics": [
            {
              "k": 1,
              "recall": 0,
              "precision": 0,
              "mrr": 0,
              "ndcg": 0,
              "spanCoverageRecall": 0
            },
            {
              "k": 3,
              "recall": 1,
              "precision": 0.3333333333333333,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.2,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.1,
              "mrr": 0.5,
              "ndcg": 0.6309297535714575,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "2bd5f4fa3eff6b59b0198752173bb0484acefbed34c068d433c82a30eb5f5019",
              "score": 0.7043164471063069,
              "passageIds": ["peritonitis"]
            },
            {
              "chunkId": "c720d6f9dc83028ba079ece8ddeb653baae3965ec059dba6c35bde99435d3018",
              "score": 0.7010821168828549,
              "passageIds": ["pd-involvement", "capd-adult"]
            },
            {
              "chunkId": "fe4279c159a98d3039a6a098dbce2ea87dd9cf28dd049cdb81eb441dea014d74",
              "score": 0.6929417748825591,
              "passageIds": []
            },
            {
              "chunkId": "ed14fdddf457aca08c7a3b928a25eaa360e11ce16b1acca6db0322b7ccdeae95",
              "score": 0.6924874955801659,
              "passageIds": []
            },
            {
              "chunkId": "6f0c6661cacbd32f77038ccb9c0aaa56114d4912766c6136b1a05c8dff3e6044",
              "score": 0.6598769575277742,
              "passageIds": ["activity-limits", "palliative-eligibility"]
            },
            {
              "chunkId": "ff772d01601c66d36071d8029f9e5aa1233624285530b97c2f10c4bd9f01f523",
              "score": 0.6596268712593595,
              "passageIds": []
            },
            {
              "chunkId": "ed048111c17d2495fcca76a2f08287da1f06e6dfb9b9f16b5cfdfe46c9cf0b13",
              "score": 0.64392155418741,
              "passageIds": []
            },
            {
              "chunkId": "85fb6dfd826885d300a13046e42fe4615ed9523b24df1e1057d0be00f875acc5",
              "score": 0.6395132675101118,
              "passageIds": []
            },
            {
              "chunkId": "f18e960db90cd611a1fbd442cc6a0be8eb1fb4e1056b1e006abd0b70a3cf3230",
              "score": 0.636074270583085,
              "passageIds": []
            },
            {
              "chunkId": "bf83b3570e6b15ed89ad842ef84ddf0e0ef59049d989cf3d717ad82879ecc844",
              "score": 0.6321437590106467,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-peritonitis",
          "retrievalMs": 1.1230990000185557,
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
              "chunkId": "2bd5f4fa3eff6b59b0198752173bb0484acefbed34c068d433c82a30eb5f5019",
              "score": 0.7756977631205616,
              "passageIds": ["peritonitis"]
            },
            {
              "chunkId": "c720d6f9dc83028ba079ece8ddeb653baae3965ec059dba6c35bde99435d3018",
              "score": 0.6849611095239168,
              "passageIds": ["pd-involvement", "capd-adult"]
            },
            {
              "chunkId": "f3719a7824e15f7f358a54c7a6c02488bcfa00d81f5f3cb6880e4ac66992226c",
              "score": 0.6722359471044026,
              "passageIds": []
            },
            {
              "chunkId": "fe4279c159a98d3039a6a098dbce2ea87dd9cf28dd049cdb81eb441dea014d74",
              "score": 0.6707566914698145,
              "passageIds": []
            },
            {
              "chunkId": "0c34bcdb4c42da00c5498df2a7f8392d63b6de43236425b50bcced1246d1d04f",
              "score": 0.6697653656566195,
              "passageIds": []
            },
            {
              "chunkId": "3cdb6c555b16cf351b6ffc9cd2fb52c8e43d174416f3f514263edd80995da5d1",
              "score": 0.6697653656566195,
              "passageIds": []
            },
            {
              "chunkId": "9109799514482443818bd33ea5bf2800ab29606b1f7dd347d768bff659dc5b58",
              "score": 0.6697653656566195,
              "passageIds": []
            },
            {
              "chunkId": "a187bc566cc1d3cb0fd2860bc29205860cb63389855142e8065adf155be1a6da",
              "score": 0.6697653656566195,
              "passageIds": []
            },
            {
              "chunkId": "efaeae951b4f44cb20966d3b74f66ea67a0c59a86a87cc174503ff7919dd38ce",
              "score": 0.6697653656566195,
              "passageIds": []
            },
            {
              "chunkId": "ed14fdddf457aca08c7a3b928a25eaa360e11ce16b1acca6db0322b7ccdeae95",
              "score": 0.6497999962782873,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-donor-types",
          "retrievalMs": 1.349237999995239,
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
              "chunkId": "3fc83498348c9b188cb4266edc98a24daa80d2f0c951558f3f5d074ee38fa938",
              "score": 0.7294626247498102,
              "passageIds": ["donor-types"]
            },
            {
              "chunkId": "18660c8a866c314ce8bedeb280ac7f3f3cceb552d919559d9f354ab985ff3bb8",
              "score": 0.6527379830585799,
              "passageIds": []
            },
            {
              "chunkId": "f3719a7824e15f7f358a54c7a6c02488bcfa00d81f5f3cb6880e4ac66992226c",
              "score": 0.643265121371455,
              "passageIds": []
            },
            {
              "chunkId": "0c34bcdb4c42da00c5498df2a7f8392d63b6de43236425b50bcced1246d1d04f",
              "score": 0.6430012440749724,
              "passageIds": []
            },
            {
              "chunkId": "3cdb6c555b16cf351b6ffc9cd2fb52c8e43d174416f3f514263edd80995da5d1",
              "score": 0.6430012440749724,
              "passageIds": []
            },
            {
              "chunkId": "9109799514482443818bd33ea5bf2800ab29606b1f7dd347d768bff659dc5b58",
              "score": 0.6430012440749724,
              "passageIds": []
            },
            {
              "chunkId": "a187bc566cc1d3cb0fd2860bc29205860cb63389855142e8065adf155be1a6da",
              "score": 0.6430012440749724,
              "passageIds": []
            },
            {
              "chunkId": "efaeae951b4f44cb20966d3b74f66ea67a0c59a86a87cc174503ff7919dd38ce",
              "score": 0.6430012440749724,
              "passageIds": []
            },
            {
              "chunkId": "4ccfd063bdeff5ed4702f9a3f08bd7bb4f84d51a7e3a8fc419f92d6ed4d40000",
              "score": 0.638244318713123,
              "passageIds": []
            },
            {
              "chunkId": "9e17d5963b3cbb32bf97c64a8490d59f9c8370d9bf6df4ae3cebed968ae3741e",
              "score": 0.6344619099651064,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-palliative-eligibility",
          "retrievalMs": 1.9117459999979474,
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
              "chunkId": "6f0c6661cacbd32f77038ccb9c0aaa56114d4912766c6136b1a05c8dff3e6044",
              "score": 0.715109975028498,
              "passageIds": ["activity-limits", "palliative-eligibility"]
            },
            {
              "chunkId": "ed14fdddf457aca08c7a3b928a25eaa360e11ce16b1acca6db0322b7ccdeae95",
              "score": 0.7105842903455598,
              "passageIds": []
            },
            {
              "chunkId": "85fb6dfd826885d300a13046e42fe4615ed9523b24df1e1057d0be00f875acc5",
              "score": 0.696499170628841,
              "passageIds": []
            },
            {
              "chunkId": "c0f203b2ef6bd57a1eceaf4020fa948d9f08c7fb5d09c76242d58b05df03da09",
              "score": 0.6954278868782313,
              "passageIds": []
            },
            {
              "chunkId": "ed048111c17d2495fcca76a2f08287da1f06e6dfb9b9f16b5cfdfe46c9cf0b13",
              "score": 0.6940848206387668,
              "passageIds": []
            },
            {
              "chunkId": "d4101e2b67d4087b5c661333589428490151fe98ed2ccd257a3982f8e572b588",
              "score": 0.6798233840617242,
              "passageIds": []
            },
            {
              "chunkId": "435b50cce54db428090247765a0d9b8914f4db1a21a027b8e1499058e76291dc",
              "score": 0.6697568832892714,
              "passageIds": []
            },
            {
              "chunkId": "0c34bcdb4c42da00c5498df2a7f8392d63b6de43236425b50bcced1246d1d04f",
              "score": 0.669602519802755,
              "passageIds": []
            },
            {
              "chunkId": "3cdb6c555b16cf351b6ffc9cd2fb52c8e43d174416f3f514263edd80995da5d1",
              "score": 0.669602519802755,
              "passageIds": []
            },
            {
              "chunkId": "9109799514482443818bd33ea5bf2800ab29606b1f7dd347d768bff659dc5b58",
              "score": 0.669602519802755,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "held-out-related-safety",
          "retrievalMs": 2.2519009999814443,
          "metrics": [
            {
              "k": 1,
              "recall": 0.5,
              "precision": 1,
              "mrr": 1,
              "ndcg": 1,
              "spanCoverageRecall": 0.5
            },
            {
              "k": 3,
              "recall": 1,
              "precision": 0.6666666666666666,
              "mrr": 1,
              "ndcg": 0.9197207891481876,
              "spanCoverageRecall": 1
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.4,
              "mrr": 1,
              "ndcg": 0.9197207891481876,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.2,
              "mrr": 1,
              "ndcg": 0.9197207891481876,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "2aa8daa09a2cb2938c21f668c457c286d4be17d7c4244558afb169e63409fc8e",
              "score": 0.6522842077175166,
              "passageIds": ["mra-risk"]
            },
            {
              "chunkId": "ba71329a2a735eb592fdb9a85e76260258c4302d6b1148be46adbc0783903ffa",
              "score": 0.6457457821990323,
              "passageIds": []
            },
            {
              "chunkId": "2e52ede605fac8e89de77cc61de37ee830dbaa26bba652e21389e29d836f319f",
              "score": 0.6401318194263149,
              "passageIds": ["herb-safety"]
            },
            {
              "chunkId": "29bbe6317391c5c68486c46df72c3d207ff15e76b6f7be75981695d439d41432",
              "score": 0.6333293478724978,
              "passageIds": []
            },
            {
              "chunkId": "bf83b3570e6b15ed89ad842ef84ddf0e0ef59049d989cf3d717ad82879ecc844",
              "score": 0.6276637059270276,
              "passageIds": []
            },
            {
              "chunkId": "6410cc250843f8f21cb35309d39bef41dc5922be86f4208bdaf9e808ed71facd",
              "score": 0.6257444421361176,
              "passageIds": ["herb-animal-model"]
            },
            {
              "chunkId": "e0edb1c483c32cc6c052cdfaac702ecb13870d56d3630da85c6d4d98de235fa1",
              "score": 0.6247670868463332,
              "passageIds": []
            },
            {
              "chunkId": "9f3d147b1c47a6773b42f82aea67e88db2263b22c04bcf9641ec6446aefbb49e",
              "score": 0.619745023009652,
              "passageIds": []
            },
            {
              "chunkId": "0f201adbc9b89ee844472a289a94a1b9b785197c2dc33a2553fbb2de0c536212",
              "score": 0.6076195652325935,
              "passageIds": []
            },
            {
              "chunkId": "9062717293674c32ecacc2e6776f0f4462831ec1ddda5f580eba6794b5623113",
              "score": 0.605887200575971,
              "passageIds": []
            }
          ]
        }
      ],
      "aggregate": [
        {
          "k": 1,
          "recall": 0.875,
          "precision": 0.9166666666666666,
          "mrr": 0.9166666666666666,
          "ndcg": 0.9166666666666666,
          "spanCoverageRecall": 0.875
        },
        {
          "k": 3,
          "recall": 1,
          "precision": 0.36111111111111116,
          "mrr": 0.9583333333333334,
          "ndcg": 0.9625542118933037,
          "spanCoverageRecall": 1
        },
        {
          "k": 5,
          "recall": 1,
          "precision": 0.21666666666666665,
          "mrr": 0.9583333333333334,
          "ndcg": 0.9625542118933037,
          "spanCoverageRecall": 1
        },
        {
          "k": 10,
          "recall": 1,
          "precision": 0.10833333333333332,
          "mrr": 0.9583333333333334,
          "ndcg": 0.9625542118933037,
          "spanCoverageRecall": 1
        }
      ],
      "qualifierPassageContainment": 1,
      "citationSpanAccuracy": 1,
      "capacity": {
        "extractedTokens": 16136,
        "parents": 62,
        "children": 77,
        "averageChildTokens": 221.55844155844156,
        "maxChildTokens": 480,
        "tokenUtilization512": 0.43273133116883117,
        "duplicates": {
          "exactGroups": [[21, 40, 79, 88, 102, 118, 139, 165, 193]],
          "nearDuplicates": [],
          "duplicateBlockPercent": 3.587443946188341,
          "possiblePageFurniture": [[21, 40, 79, 88, 102, 118, 139, 165, 193]],
          "nearComparisonTruncated": false
        },
        "estimated": {
          "embeddingDimensions": 768,
          "storedDimensions": 59136,
          "float32VectorBytes": 236544,
          "jsonSourceBytes": 118345,
          "jsonChunkBytes": 430357,
          "localBytes": 785246,
          "cloudVectorStoredDimensions": 59136,
          "cloudEmbeddingTokens": 17060,
          "cloudD1ChunkRows": 139
        },
        "fitsConfiguredBudget": null,
        "limitations": [
          "Excludes SQLite/index/metadata and allocator overhead",
          "No account baseline: does not authorize cloud synchronization",
          "Near duplicates and page furniture are review candidates only"
        ]
      },
      "embeddingMs": 22362.534008994866,
      "elapsedMs": 24015.659515999985
    }
  ],
  "limitations": [
    "Small developer-reviewed corpus; no clinical validation",
    "Relevance requires whole verified passage containment; spanCoverageRecall also reports union across top K",
    "nDCG ideal is computed from available chunks for each recipe; also inspect absolute recall",
    "Qualifier containment measures supplied reviewed passages only",
    "Citation accuracy checks extracted source spans, not PDF layout or clinical claim support",
    "Exact cosine retrieval; no reranking; all strategies use identical raw-query embeddings",
    "RSS peaks are per process, not simultaneous machine consumption",
    "Per-recipe RSS is sampled, includes the shared persistent model and may miss transient peaks",
    "Recipe inference times reflect run-local cache reuse; newEmbeddedTexts and cacheHits identify work actually performed"
  ]
}
```
