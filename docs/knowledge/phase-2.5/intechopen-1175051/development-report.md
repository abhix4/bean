# Local BGE retrieval experiment

Developer-reviewed; not clinical validation.

```json
{
  "state": "complete",
  "measuredArtifactBytesBeforeReport": 12946091,
  "measuredEmbeddingCacheBytes": 5685248,
  "corpusVersion": "intechopen-1175051-candidates-v1",
  "corpusHash": "ed4270c8f49544abebdfe362cc16a6a8e9067ad9552b4b279159e4aa3a1d86ee",
  "stage": "smoke",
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
  "modelLoadMs": 201.67268799968951,
  "embeddingMs": 82065.33196399969,
  "embeddingCacheHits": 291,
  "modelPeakRssBytes": 1113575424,
  "nodePeakRssBytes": 142352384,
  "elapsedMs": 137073.941621,
  "extraction": [
    {
      "source": "intechopen-1175051",
      "metrics": {
        "elapsedSeconds": 40.95836839100002,
        "peakRssKiB": 1681484,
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
      "sampledNodePeakRssBytes": 127000576,
      "sampledModelPeakRssBytes": 719724544,
      "newEmbeddedTexts": 0,
      "cacheHits": 0,
      "error": "SOURCE_BLOCK_EXCEEDS_EMBEDDING_LIMIT",
      "retrievalResults": null,
      "embeddingMs": 0,
      "elapsedMs": 28.234408000003896
    },
    {
      "fingerprint": "f703016939f7d3947497d5e8d28070fe8e4d75128f7d8dd4e6dddd5cb4eb5397",
      "status": "scored",
      "sampledNodePeakRssBytes": 128364544,
      "sampledModelPeakRssBytes": 1088569344,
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
      "split": "development",
      "questions": [
        {
          "questionId": "development-glucose-albumin",
          "retrievalMs": 1.340864000012516,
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
              "chunkId": "ff14ba5227e292aff16d6bb80e7509aa47b7f2dcfe1e1e34a8f5a3dd2d733fa2",
              "score": 0.7059793357109587,
              "passageIds": ["glucose-albumin"]
            },
            {
              "chunkId": "ba0113b9eb2cccec7e6fca02e77190677d64ae580748a665965e981829babae9",
              "score": 0.7033389298742695,
              "passageIds": []
            },
            {
              "chunkId": "5b8efaf048e30ab5e339aca0f53dafc6df322f5bcc5267ac57dcab56be3c05a7",
              "score": 0.6880428666935058,
              "passageIds": []
            },
            {
              "chunkId": "ae0ead580e7a9cf1ad0eb1e098c219ad23c3d25a3f2396d6e44c0b86be014640",
              "score": 0.6727548606629958,
              "passageIds": ["albumin-table"]
            },
            {
              "chunkId": "8e2e891a15a9e6cb77820b45d712056d8d5d2dc0576bd88e9549eda2a8d9e3ba",
              "score": 0.6488453335316219,
              "passageIds": []
            },
            {
              "chunkId": "d1f677a39db80f5758a73c88326691a9cb4ad921c4a842dc7f5c1406055ccfa3",
              "score": 0.6374933806878916,
              "passageIds": ["diabetes-condition"]
            },
            {
              "chunkId": "4d69bf0384a0480fa28c2406f3495c2a942c22c9c0309ac178acc1f9959b5b3f",
              "score": 0.6348267546927288,
              "passageIds": []
            },
            {
              "chunkId": "96054d85fde98104521839c97154f552a2167f277be48539f7a7b28cdd1d7214",
              "score": 0.633892592474481,
              "passageIds": []
            },
            {
              "chunkId": "4f301003261a94b4171a0fedd180fd34a3637f062f5b332ab56fc2dfcb3e37c5",
              "score": 0.6255632343933492,
              "passageIds": ["gfr-table"]
            },
            {
              "chunkId": "21f38f7e4328762be044a0a94f86585a873de07c817cfb3f08f475a500900c42",
              "score": 0.6238295616965351,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-gfr-table",
          "retrievalMs": 1.1801799999957439,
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
              "chunkId": "0cb59ec9754515712189f49ffb04323e1995bfc5ed98d53c567608645c40fd67",
              "score": 0.7665312315338321,
              "passageIds": ["stage3-ranges"]
            },
            {
              "chunkId": "4f301003261a94b4171a0fedd180fd34a3637f062f5b332ab56fc2dfcb3e37c5",
              "score": 0.7601715167521071,
              "passageIds": ["gfr-table"]
            },
            {
              "chunkId": "61fe1c65e4d3edd078e05d260d79ddd5e76d9272260d331e3b9aa167ed454017",
              "score": 0.750506399500489,
              "passageIds": []
            },
            {
              "chunkId": "4c60e592ff506d82144b32c00462533940253111810670b1d6e131bb82f496b1",
              "score": 0.7269795668521367,
              "passageIds": []
            },
            {
              "chunkId": "d1f677a39db80f5758a73c88326691a9cb4ad921c4a842dc7f5c1406055ccfa3",
              "score": 0.717291243131679,
              "passageIds": ["diabetes-condition"]
            },
            {
              "chunkId": "c3ec4b80ac4f0982726e713328b3b5226af32adc4d1a0a9147df45ec736ae872",
              "score": 0.7078004815106411,
              "passageIds": []
            },
            {
              "chunkId": "a3c3bdb6f83d6a0d3f62308d773c4239cb5858a17941a592806eedeef2e1dede",
              "score": 0.6898093833262077,
              "passageIds": []
            },
            {
              "chunkId": "5b8efaf048e30ab5e339aca0f53dafc6df322f5bcc5267ac57dcab56be3c05a7",
              "score": 0.6886594713838495,
              "passageIds": []
            },
            {
              "chunkId": "54cb599d779c8614a7410a3c5c51dbf7f6ef2c829d6335f118d1821926575192",
              "score": 0.6865865882092527,
              "passageIds": []
            },
            {
              "chunkId": "3522ea5e30f32985392a1ecf1ba57144c09f39593872da059d57a59929a9eed5",
              "score": 0.6828508047663643,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-hypertension-cycle",
          "retrievalMs": 0.5798440000071423,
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
              "chunkId": "d0e709e4d8de743e4271f1e2866e111748874e8e72734e617d410e5ef825623f",
              "score": 0.7738870384107682,
              "passageIds": ["hypertension-cycle"]
            },
            {
              "chunkId": "fdd16b2be16ab6094d4d3f9b2c5a1c31cb1c3235411960b44158cc2854ecc203",
              "score": 0.7020805652479248,
              "passageIds": []
            },
            {
              "chunkId": "ba0113b9eb2cccec7e6fca02e77190677d64ae580748a665965e981829babae9",
              "score": 0.6988811754873037,
              "passageIds": []
            },
            {
              "chunkId": "9cc8081b44df3d21e8dc703e6a0c48693c30486acf46a7e67d2cfdeddc9e5177",
              "score": 0.6846480960518991,
              "passageIds": []
            },
            {
              "chunkId": "ddae2156e2823e368c51831aeb6f20745428dab4a6f0257a37c632a86193ea1b",
              "score": 0.6790973997795327,
              "passageIds": []
            },
            {
              "chunkId": "ff14ba5227e292aff16d6bb80e7509aa47b7f2dcfe1e1e34a8f5a3dd2d733fa2",
              "score": 0.6757046326459609,
              "passageIds": ["glucose-albumin"]
            },
            {
              "chunkId": "581d1fbc3473031351f340f5b49f966efed1e3dbebc5e375b0bb49ee953ae4f9",
              "score": 0.6653176800217306,
              "passageIds": []
            },
            {
              "chunkId": "dea0fcbb86c284788f1b075f5a72785da5145129eafa8700b1739edf647e540e",
              "score": 0.6643180945577655,
              "passageIds": []
            },
            {
              "chunkId": "0b37020d02e5695768a29a554b47b97bd6a5352b04287503484a297729e61910",
              "score": 0.6624022577660446,
              "passageIds": ["tin-distinction"]
            },
            {
              "chunkId": "d1617b86b495dd9ff904c8f75bb9837a57e6e45a6363235bc6b845ae78adf587",
              "score": 0.6584293796004328,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-myeloma",
          "retrievalMs": 1.0015659999917261,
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
              "chunkId": "040b42df738e943881a9aef6a6133cfaa05ea73faad566149681b4321a2a2b20",
              "score": 0.8149176064739115,
              "passageIds": ["myeloma"]
            },
            {
              "chunkId": "0b37020d02e5695768a29a554b47b97bd6a5352b04287503484a297729e61910",
              "score": 0.6643688919474188,
              "passageIds": ["tin-distinction"]
            },
            {
              "chunkId": "ba0113b9eb2cccec7e6fca02e77190677d64ae580748a665965e981829babae9",
              "score": 0.661403995434404,
              "passageIds": []
            },
            {
              "chunkId": "d1f677a39db80f5758a73c88326691a9cb4ad921c4a842dc7f5c1406055ccfa3",
              "score": 0.6575432425444293,
              "passageIds": ["diabetes-condition"]
            },
            {
              "chunkId": "ff14ba5227e292aff16d6bb80e7509aa47b7f2dcfe1e1e34a8f5a3dd2d733fa2",
              "score": 0.6475264720296966,
              "passageIds": ["glucose-albumin"]
            },
            {
              "chunkId": "3522ea5e30f32985392a1ecf1ba57144c09f39593872da059d57a59929a9eed5",
              "score": 0.6327584819515794,
              "passageIds": []
            },
            {
              "chunkId": "5b8efaf048e30ab5e339aca0f53dafc6df322f5bcc5267ac57dcab56be3c05a7",
              "score": 0.6306694759388454,
              "passageIds": []
            },
            {
              "chunkId": "c3ec4b80ac4f0982726e713328b3b5226af32adc4d1a0a9147df45ec736ae872",
              "score": 0.6294959411251402,
              "passageIds": []
            },
            {
              "chunkId": "229241b674045ba897b7ed363130398f67b2c31e1dc6839dc449bc482e0fe77f",
              "score": 0.6286954395531178,
              "passageIds": ["stage4-electrolytes"]
            },
            {
              "chunkId": "fa381f1cde697fc3e9cf97bae30ee72d82a8d64f3f2bff0ab9955c2650601336",
              "score": 0.6233623335370403,
              "passageIds": ["complications-table"]
            }
          ]
        },
        {
          "questionId": "development-stage3-ranges",
          "retrievalMs": 1.095686000000569,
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
              "chunkId": "0cb59ec9754515712189f49ffb04323e1995bfc5ed98d53c567608645c40fd67",
              "score": 0.7361004328775748,
              "passageIds": ["stage3-ranges"]
            },
            {
              "chunkId": "61fe1c65e4d3edd078e05d260d79ddd5e76d9272260d331e3b9aa167ed454017",
              "score": 0.7034705824683147,
              "passageIds": []
            },
            {
              "chunkId": "4f301003261a94b4171a0fedd180fd34a3637f062f5b332ab56fc2dfcb3e37c5",
              "score": 0.6935690425653849,
              "passageIds": ["gfr-table"]
            },
            {
              "chunkId": "c3ec4b80ac4f0982726e713328b3b5226af32adc4d1a0a9147df45ec736ae872",
              "score": 0.6707956736881063,
              "passageIds": []
            },
            {
              "chunkId": "54cb599d779c8614a7410a3c5c51dbf7f6ef2c829d6335f118d1821926575192",
              "score": 0.6704605174890784,
              "passageIds": []
            },
            {
              "chunkId": "d1f677a39db80f5758a73c88326691a9cb4ad921c4a842dc7f5c1406055ccfa3",
              "score": 0.6634515995851537,
              "passageIds": ["diabetes-condition"]
            },
            {
              "chunkId": "a3c3bdb6f83d6a0d3f62308d773c4239cb5858a17941a592806eedeef2e1dede",
              "score": 0.6547045612089794,
              "passageIds": []
            },
            {
              "chunkId": "ddae2156e2823e368c51831aeb6f20745428dab4a6f0257a37c632a86193ea1b",
              "score": 0.6503094605639187,
              "passageIds": []
            },
            {
              "chunkId": "dea0fcbb86c284788f1b075f5a72785da5145129eafa8700b1739edf647e540e",
              "score": 0.6502271147661218,
              "passageIds": []
            },
            {
              "chunkId": "3522ea5e30f32985392a1ecf1ba57144c09f39593872da059d57a59929a9eed5",
              "score": 0.6359649237296062,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-complications-table",
          "retrievalMs": 0.8306089999969117,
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
              "chunkId": "19a6cd6b67f8d5facae87b0971de92e46ab6677c187b46f3c8b429001ef0140b",
              "score": 0.6705197622474827,
              "passageIds": []
            },
            {
              "chunkId": "fa381f1cde697fc3e9cf97bae30ee72d82a8d64f3f2bff0ab9955c2650601336",
              "score": 0.6443466820209479,
              "passageIds": ["complications-table"]
            },
            {
              "chunkId": "0cb59ec9754515712189f49ffb04323e1995bfc5ed98d53c567608645c40fd67",
              "score": 0.6003720005781213,
              "passageIds": ["stage3-ranges"]
            },
            {
              "chunkId": "c3ec4b80ac4f0982726e713328b3b5226af32adc4d1a0a9147df45ec736ae872",
              "score": 0.5857126881492862,
              "passageIds": []
            },
            {
              "chunkId": "e8c6745b8e564c2c100d3c667e01bdc6e9f7dd335aa32fb23ac12db065eb1655",
              "score": 0.5855950457064234,
              "passageIds": []
            },
            {
              "chunkId": "781f577fa8576ec75f7d4be44cfde28c8da2ccaea315d92aac2076feabac1b8a",
              "score": 0.5744261170826243,
              "passageIds": []
            },
            {
              "chunkId": "ae0ead580e7a9cf1ad0eb1e098c219ad23c3d25a3f2396d6e44c0b86be014640",
              "score": 0.5725626530569329,
              "passageIds": ["albumin-table"]
            },
            {
              "chunkId": "f24275a58435a81fbe7846b7bf1fd64393f6cfe9493c2f64a8575841842d85ec",
              "score": 0.5707926345780258,
              "passageIds": []
            },
            {
              "chunkId": "4f301003261a94b4171a0fedd180fd34a3637f062f5b332ab56fc2dfcb3e37c5",
              "score": 0.5698619039742543,
              "passageIds": ["gfr-table"]
            },
            {
              "chunkId": "a3c3bdb6f83d6a0d3f62308d773c4239cb5858a17941a592806eedeef2e1dede",
              "score": 0.5630737410640703,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-ptf-uncertainty",
          "retrievalMs": 0.8049440000031609,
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
              "chunkId": "9ca241fdffb358b265d3345a319ea05c6cfaae9c84ebe88e366074487c80606a",
              "score": 0.7822091696549512,
              "passageIds": ["ptf-uncertainty"]
            },
            {
              "chunkId": "8e2e891a15a9e6cb77820b45d712056d8d5d2dc0576bd88e9549eda2a8d9e3ba",
              "score": 0.7304051942940865,
              "passageIds": []
            },
            {
              "chunkId": "a6c49003a17954db07680f4888dfa23895abe132128a40b3d13a1a25c964c46d",
              "score": 0.7232277052207052,
              "passageIds": []
            },
            {
              "chunkId": "c3ec4b80ac4f0982726e713328b3b5226af32adc4d1a0a9147df45ec736ae872",
              "score": 0.6996786106790144,
              "passageIds": []
            },
            {
              "chunkId": "781f577fa8576ec75f7d4be44cfde28c8da2ccaea315d92aac2076feabac1b8a",
              "score": 0.6913851494097816,
              "passageIds": []
            },
            {
              "chunkId": "4d69bf0384a0480fa28c2406f3495c2a942c22c9c0309ac178acc1f9959b5b3f",
              "score": 0.6872333505150102,
              "passageIds": []
            },
            {
              "chunkId": "ddae2156e2823e368c51831aeb6f20745428dab4a6f0257a37c632a86193ea1b",
              "score": 0.6823680472264969,
              "passageIds": []
            },
            {
              "chunkId": "d1617b86b495dd9ff904c8f75bb9837a57e6e45a6363235bc6b845ae78adf587",
              "score": 0.6816863258166991,
              "passageIds": []
            },
            {
              "chunkId": "8a63e70003e11024992bf7b689fa8ab291b996df60c19062a2f2a1b9db3db508",
              "score": 0.6807719115094035,
              "passageIds": []
            },
            {
              "chunkId": "f24275a58435a81fbe7846b7bf1fd64393f6cfe9493c2f64a8575841842d85ec",
              "score": 0.6792827502744202,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-herb-animal-model",
          "retrievalMs": 0.9029410000075586,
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
              "recall": 0,
              "precision": 0,
              "mrr": 0,
              "ndcg": 0,
              "spanCoverageRecall": 0
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.2,
              "mrr": 0.2,
              "ndcg": 0.38685280723454163,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.1,
              "mrr": 0.2,
              "ndcg": 0.38685280723454163,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "41ec88f067fa9337fef4430a00aaf890ac3f6b63919b54cd5a18352478765ebe",
              "score": 0.6546201057249855,
              "passageIds": []
            },
            {
              "chunkId": "9809dd899a99a6dba9fb0c20db60bc227b96bdd272dd71ef3e7f892aef7d342e",
              "score": 0.622756427507267,
              "passageIds": []
            },
            {
              "chunkId": "e50ec0b4ccfcaf5cf090ee5c8de6e27abd85de115cf03f0a02c625435df5e405",
              "score": 0.6224813279773277,
              "passageIds": ["herb-safety"]
            },
            {
              "chunkId": "c6e4ca3af06c20b119306ab626cc8f798454bb05b783481b271328ace5cacdd5",
              "score": 0.6189651307766172,
              "passageIds": []
            },
            {
              "chunkId": "3cf3571c3ba403b816e7bc3a4f9c03b080f6dbf20cd84c630b0795064ab79e31",
              "score": 0.6144974419162977,
              "passageIds": ["herb-animal-model"]
            },
            {
              "chunkId": "2440f16b3c2156d4f230092edf26ebdb59adb1aed989f78b4f0077cd56e08ae9",
              "score": 0.6032007106714828,
              "passageIds": []
            },
            {
              "chunkId": "e8c6745b8e564c2c100d3c667e01bdc6e9f7dd335aa32fb23ac12db065eb1655",
              "score": 0.5865953011572076,
              "passageIds": []
            },
            {
              "chunkId": "781f577fa8576ec75f7d4be44cfde28c8da2ccaea315d92aac2076feabac1b8a",
              "score": 0.5777462525252264,
              "passageIds": []
            },
            {
              "chunkId": "8a63e70003e11024992bf7b689fa8ab291b996df60c19062a2f2a1b9db3db508",
              "score": 0.5678998481650325,
              "passageIds": []
            },
            {
              "chunkId": "96054d85fde98104521839c97154f552a2167f277be48539f7a7b28cdd1d7214",
              "score": 0.5675528780794652,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-rrt-modalities",
          "retrievalMs": 0.7854200000001583,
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
              "chunkId": "09e77aeb7596b11b8809cfa89aae90d5c07ff8a79a33b8404c1e139a23e40224",
              "score": 0.6337280941339867,
              "passageIds": ["rrt-modalities"]
            },
            {
              "chunkId": "f24275a58435a81fbe7846b7bf1fd64393f6cfe9493c2f64a8575841842d85ec",
              "score": 0.5372144611059217,
              "passageIds": []
            },
            {
              "chunkId": "0e1d1ac9fc192bcbf291e6b6589ea07757c80de1465a80d3563802bcfa56f2f2",
              "score": 0.5304707945449663,
              "passageIds": []
            },
            {
              "chunkId": "ddae2156e2823e368c51831aeb6f20745428dab4a6f0257a37c632a86193ea1b",
              "score": 0.5176753706171724,
              "passageIds": []
            },
            {
              "chunkId": "1565bb71cebcc2d888fb0382f11e54cc207041f015d858ebe20da028c2d17867",
              "score": 0.5138181893453496,
              "passageIds": []
            },
            {
              "chunkId": "c3ec4b80ac4f0982726e713328b3b5226af32adc4d1a0a9147df45ec736ae872",
              "score": 0.507283363842406,
              "passageIds": []
            },
            {
              "chunkId": "a6c49003a17954db07680f4888dfa23895abe132128a40b3d13a1a25c964c46d",
              "score": 0.504390959948311,
              "passageIds": []
            },
            {
              "chunkId": "9cc8081b44df3d21e8dc703e6a0c48693c30486acf46a7e67d2cfdeddc9e5177",
              "score": 0.5025216903101102,
              "passageIds": []
            },
            {
              "chunkId": "b33ce03d02b6df2f518fb70257d43303976cf7277707b16f14e838fdad511ed0",
              "score": 0.4786963869322061,
              "passageIds": []
            },
            {
              "chunkId": "bee9a4155bd3905ba7298087ae9a121627fc14460a6c24caa5c0216c74d28e6c",
              "score": 0.4756161858351949,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-capd-adult",
          "retrievalMs": 0.7701020000095014,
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
              "recall": 0,
              "precision": 0,
              "mrr": 0,
              "ndcg": 0,
              "spanCoverageRecall": 0
            },
            {
              "k": 5,
              "recall": 0,
              "precision": 0,
              "mrr": 0,
              "ndcg": 0,
              "spanCoverageRecall": 0
            },
            {
              "k": 10,
              "recall": 0,
              "precision": 0,
              "mrr": 0,
              "ndcg": 0,
              "spanCoverageRecall": 0
            }
          ],
          "top": [
            {
              "chunkId": "4c60e592ff506d82144b32c00462533940253111810670b1d6e131bb82f496b1",
              "score": 0.6087173571740364,
              "passageIds": []
            },
            {
              "chunkId": "4f301003261a94b4171a0fedd180fd34a3637f062f5b332ab56fc2dfcb3e37c5",
              "score": 0.576101053958458,
              "passageIds": ["gfr-table"]
            },
            {
              "chunkId": "5b8efaf048e30ab5e339aca0f53dafc6df322f5bcc5267ac57dcab56be3c05a7",
              "score": 0.5649344667517844,
              "passageIds": []
            },
            {
              "chunkId": "89be1ce8681bc69d4708318434dbf9d3fad243b7bb98960b81dabbea63007ba8",
              "score": 0.5628003642426569,
              "passageIds": []
            },
            {
              "chunkId": "a6c49003a17954db07680f4888dfa23895abe132128a40b3d13a1a25c964c46d",
              "score": 0.5609183202248634,
              "passageIds": []
            },
            {
              "chunkId": "c3ec4b80ac4f0982726e713328b3b5226af32adc4d1a0a9147df45ec736ae872",
              "score": 0.5560701733981152,
              "passageIds": []
            },
            {
              "chunkId": "6bf3b5b0c43425ebb13bf3e87609bff2a438eb329b559b055ee79ea9e26d12d7",
              "score": 0.5486221299751733,
              "passageIds": []
            },
            {
              "chunkId": "9cc8081b44df3d21e8dc703e6a0c48693c30486acf46a7e67d2cfdeddc9e5177",
              "score": 0.5485763789380952,
              "passageIds": []
            },
            {
              "chunkId": "ba33838ff28e914ff0b0ba6d327901436ffa17a47604540268a9b169f451fe10",
              "score": 0.5485301843588941,
              "passageIds": []
            },
            {
              "chunkId": "ae0ead580e7a9cf1ad0eb1e098c219ad23c3d25a3f2396d6e44c0b86be014640",
              "score": 0.5481178123196522,
              "passageIds": ["albumin-table"]
            }
          ]
        },
        {
          "questionId": "development-activity-limits",
          "retrievalMs": 0.7781169999943813,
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
              "mrr": 0.3333333333333333,
              "ndcg": 0.5,
              "spanCoverageRecall": 1
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.2,
              "mrr": 0.3333333333333333,
              "ndcg": 0.5,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.1,
              "mrr": 0.3333333333333333,
              "ndcg": 0.5,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "c3ec4b80ac4f0982726e713328b3b5226af32adc4d1a0a9147df45ec736ae872",
              "score": 0.7144771959970009,
              "passageIds": []
            },
            {
              "chunkId": "dea0fcbb86c284788f1b075f5a72785da5145129eafa8700b1739edf647e540e",
              "score": 0.7056369125644469,
              "passageIds": []
            },
            {
              "chunkId": "238810ed3e0c38f56290a8851b0c194c9a016fed9068748291721346d4d16989",
              "score": 0.6999003866436846,
              "passageIds": ["activity-limits", "palliative-eligibility"]
            },
            {
              "chunkId": "f24275a58435a81fbe7846b7bf1fd64393f6cfe9493c2f64a8575841842d85ec",
              "score": 0.6850227951730216,
              "passageIds": []
            },
            {
              "chunkId": "0cb59ec9754515712189f49ffb04323e1995bfc5ed98d53c567608645c40fd67",
              "score": 0.6798677745580147,
              "passageIds": ["stage3-ranges"]
            },
            {
              "chunkId": "a3c3bdb6f83d6a0d3f62308d773c4239cb5858a17941a592806eedeef2e1dede",
              "score": 0.6759157264429801,
              "passageIds": []
            },
            {
              "chunkId": "7e85d5a617ec37c91a8c4e44e1230b91fa93c4ae406fdb4de432b3da48d748cb",
              "score": 0.6635140131970623,
              "passageIds": []
            },
            {
              "chunkId": "d1f677a39db80f5758a73c88326691a9cb4ad921c4a842dc7f5c1406055ccfa3",
              "score": 0.6622105015726539,
              "passageIds": ["diabetes-condition"]
            },
            {
              "chunkId": "229241b674045ba897b7ed363130398f67b2c31e1dc6839dc449bc482e0fe77f",
              "score": 0.6618896504892862,
              "passageIds": ["stage4-electrolytes"]
            },
            {
              "chunkId": "19a6cd6b67f8d5facae87b0971de92e46ab6677c187b46f3c8b429001ef0140b",
              "score": 0.6613837326569642,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-related-rrt-capd",
          "retrievalMs": 0.8140470000071218,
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
              "mrr": 0.5,
              "ndcg": 0.38685280723454163,
              "spanCoverageRecall": 0.5
            },
            {
              "k": 5,
              "recall": 0.5,
              "precision": 0.2,
              "mrr": 0.5,
              "ndcg": 0.38685280723454163,
              "spanCoverageRecall": 0.5
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.2,
              "mrr": 0.5,
              "ndcg": 0.6052602440527057,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "ba33838ff28e914ff0b0ba6d327901436ffa17a47604540268a9b169f451fe10",
              "score": 0.6741653206294618,
              "passageIds": []
            },
            {
              "chunkId": "09e77aeb7596b11b8809cfa89aae90d5c07ff8a79a33b8404c1e139a23e40224",
              "score": 0.6724978680711206,
              "passageIds": ["rrt-modalities"]
            },
            {
              "chunkId": "f24275a58435a81fbe7846b7bf1fd64393f6cfe9493c2f64a8575841842d85ec",
              "score": 0.6690804392339237,
              "passageIds": []
            },
            {
              "chunkId": "89be1ce8681bc69d4708318434dbf9d3fad243b7bb98960b81dabbea63007ba8",
              "score": 0.667690007595725,
              "passageIds": []
            },
            {
              "chunkId": "c3ec4b80ac4f0982726e713328b3b5226af32adc4d1a0a9147df45ec736ae872",
              "score": 0.6635473188501411,
              "passageIds": []
            },
            {
              "chunkId": "3c0d41bd6e5a408019221836abe495d743d546d1549e10886ae13b070d3b9f03",
              "score": 0.6601667196690129,
              "passageIds": ["pd-involvement", "capd-adult"]
            },
            {
              "chunkId": "fdd16b2be16ab6094d4d3f9b2c5a1c31cb1c3235411960b44158cc2854ecc203",
              "score": 0.6550296916007624,
              "passageIds": []
            },
            {
              "chunkId": "bee9a4155bd3905ba7298087ae9a121627fc14460a6c24caa5c0216c74d28e6c",
              "score": 0.6475705542331058,
              "passageIds": []
            },
            {
              "chunkId": "2440f16b3c2156d4f230092edf26ebdb59adb1aed989f78b4f0077cd56e08ae9",
              "score": 0.6465526011257159,
              "passageIds": []
            },
            {
              "chunkId": "b99e02fa0916a0c884244112001f1e13b07a35da1e42d076828b05591b916c4d",
              "score": 0.6458978015717175,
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
          "recall": 0.7916666666666666,
          "precision": 0.2777777777777778,
          "mrr": 0.6527777777777778,
          "ndcg": 0.6790593595314548,
          "spanCoverageRecall": 0.7916666666666666
        },
        {
          "k": 5,
          "recall": 0.875,
          "precision": 0.18333333333333332,
          "mrr": 0.6694444444444444,
          "ndcg": 0.7112970934676666,
          "spanCoverageRecall": 0.875
        },
        {
          "k": 10,
          "recall": 0.9166666666666666,
          "precision": 0.09999999999999999,
          "mrr": 0.6694444444444444,
          "ndcg": 0.7294977132025137,
          "spanCoverageRecall": 0.9166666666666666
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
      "embeddingMs": 27292.989779998607,
      "elapsedMs": 28598.146512999992
    },
    {
      "fingerprint": "0debc7c05d3faf49cabea5a15463aae0718f61e2669706e9b7ba294dc20aae83",
      "status": "scored",
      "sampledNodePeakRssBytes": 131170304,
      "sampledModelPeakRssBytes": 1107607552,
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
      "split": "development",
      "questions": [
        {
          "questionId": "development-glucose-albumin",
          "retrievalMs": 1.2825969999976223,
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
              "chunkId": "957fdaba54a0f3270ba9c27db87926f8951f556c3440c729691c8258aa4a8b93",
              "score": 0.7059793357109587,
              "passageIds": ["glucose-albumin"]
            },
            {
              "chunkId": "83f1776ce38f24353ebe4fc6fe533b4ca078f37cc0799f5201888fd604a1d588",
              "score": 0.7033389298742695,
              "passageIds": []
            },
            {
              "chunkId": "ae2a76da81d99d57326b8b7a43dcf9247c29b81ff36ab9347bf7e6ed5c08cae4",
              "score": 0.6880428666935058,
              "passageIds": []
            },
            {
              "chunkId": "8c6176006be57f1ad9a27354e11cb2ff8e61dc1d548760f6393778cd2642c3de",
              "score": 0.6727548606629958,
              "passageIds": ["albumin-table"]
            },
            {
              "chunkId": "2439c1c09d83c6ee9db69f6ee7a92054f23883d8262e15321514c1dfa547463c",
              "score": 0.6571615418525351,
              "passageIds": []
            },
            {
              "chunkId": "f2d8bbde86901c1d6b7992e08b56e9d8a1b01abc57621c3721d2e7daa9ef97c3",
              "score": 0.6488453335316219,
              "passageIds": []
            },
            {
              "chunkId": "1ab9739440eb8c0a03a4e26206d5015d719f3504c5c636a136ade208c41ea178",
              "score": 0.6384292426568209,
              "passageIds": []
            },
            {
              "chunkId": "5935c8f7120d611e4f7fbcbf8648a2c88eaaa34c93e80001629ca34a9ba08218",
              "score": 0.6374933806878916,
              "passageIds": ["diabetes-condition"]
            },
            {
              "chunkId": "a395f3485af7a00a7cb09329793178186ee121ebf8f51e2b9c451081b2ea3e52",
              "score": 0.6316728299859982,
              "passageIds": []
            },
            {
              "chunkId": "a2cc87f5f1cfc6535b44649f5a8109921ceac160a7ca01ef3612615620ce6ccf",
              "score": 0.6255632343933492,
              "passageIds": ["gfr-table"]
            }
          ]
        },
        {
          "questionId": "development-gfr-table",
          "retrievalMs": 0.7232130000047619,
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
              "chunkId": "5872968e4f589b2cd7b5c08b32e9942800ad28e6c069e29ea105c10ed75dfce2",
              "score": 0.7665312315338321,
              "passageIds": ["stage3-ranges"]
            },
            {
              "chunkId": "a2cc87f5f1cfc6535b44649f5a8109921ceac160a7ca01ef3612615620ce6ccf",
              "score": 0.7601715167521071,
              "passageIds": ["gfr-table"]
            },
            {
              "chunkId": "d5f55ca384aa9afd3ace0bc4d0d5866c680631e3ad1125712ef175a7fbbde65a",
              "score": 0.750506399500489,
              "passageIds": []
            },
            {
              "chunkId": "b3963cf8ef2a3258b578abc0788285f450a5f9c7e7b97bd457d0b19de567eb51",
              "score": 0.7269795668521367,
              "passageIds": []
            },
            {
              "chunkId": "5935c8f7120d611e4f7fbcbf8648a2c88eaaa34c93e80001629ca34a9ba08218",
              "score": 0.717291243131679,
              "passageIds": ["diabetes-condition"]
            },
            {
              "chunkId": "e95528295d8491af5e33ef294c6ca9dceb1493cd6cc14d831f934dcb488cb51c",
              "score": 0.7044639854748443,
              "passageIds": []
            },
            {
              "chunkId": "b8c6f52400f0d86413036f6c39648ba1c46de34c7a12d52a68abb7848f009b07",
              "score": 0.6898093833262077,
              "passageIds": []
            },
            {
              "chunkId": "ae2a76da81d99d57326b8b7a43dcf9247c29b81ff36ab9347bf7e6ed5c08cae4",
              "score": 0.6886594713838495,
              "passageIds": []
            },
            {
              "chunkId": "a3479c004330e7a94d512ed3b1c6ad4bfd77cabc4c31b7b216eeecbcd633f090",
              "score": 0.6865865882092527,
              "passageIds": []
            },
            {
              "chunkId": "5eceb4a0f1ca615c67525d373b27627a22a5396ca96d1d0badb974df6add0014",
              "score": 0.6828508047663643,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-hypertension-cycle",
          "retrievalMs": 0.6817619999928866,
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
              "chunkId": "32594819a24240f2295deb069b88b73a58839b700acc6e695cab2ee34012d7c6",
              "score": 0.7738870384107682,
              "passageIds": ["hypertension-cycle"]
            },
            {
              "chunkId": "25da7c7c7c8cb6d68880f2247458f63f8b8842e708349e0cc1697c829fb2f7e7",
              "score": 0.7020805652479248,
              "passageIds": []
            },
            {
              "chunkId": "83f1776ce38f24353ebe4fc6fe533b4ca078f37cc0799f5201888fd604a1d588",
              "score": 0.6988811754873037,
              "passageIds": []
            },
            {
              "chunkId": "8635dec9c5586ddf6c1592ac547af1821fcff63724bee7ba43c85f7882f3c677",
              "score": 0.6846480960518991,
              "passageIds": []
            },
            {
              "chunkId": "957fdaba54a0f3270ba9c27db87926f8951f556c3440c729691c8258aa4a8b93",
              "score": 0.6757046326459609,
              "passageIds": ["glucose-albumin"]
            },
            {
              "chunkId": "364e79962f2410c3b38ae17189bc3a2509dea8d0aad108dea02d86431dc73539",
              "score": 0.6653176800217306,
              "passageIds": []
            },
            {
              "chunkId": "4ac7db875416104086b068c7acf822e6708cd7edd441465fecc618a82ae2670a",
              "score": 0.6643180945577655,
              "passageIds": []
            },
            {
              "chunkId": "1341c46100f7080b5ad6425c87b5fdbebae0ae158090b5661e39500e6c56013d",
              "score": 0.6624022577660446,
              "passageIds": ["tin-distinction"]
            },
            {
              "chunkId": "6703e0b073750b2a1d93e2027daa1f4313f2cb55b4190e6f69844d44eef39256",
              "score": 0.657999353934946,
              "passageIds": []
            },
            {
              "chunkId": "baec12a922867fdebf474dbd21ee9bf32358c818255b0f9f7eec4368447c12a8",
              "score": 0.6576581279617381,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-myeloma",
          "retrievalMs": 0.6500289999967208,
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
              "chunkId": "a4b4d079aec511fa4b30892df7a1f1870d750bc12e1c97b0c287bbf5981cebd9",
              "score": 0.8149176064739115,
              "passageIds": ["myeloma"]
            },
            {
              "chunkId": "1341c46100f7080b5ad6425c87b5fdbebae0ae158090b5661e39500e6c56013d",
              "score": 0.6643688919474188,
              "passageIds": ["tin-distinction"]
            },
            {
              "chunkId": "83f1776ce38f24353ebe4fc6fe533b4ca078f37cc0799f5201888fd604a1d588",
              "score": 0.661403995434404,
              "passageIds": []
            },
            {
              "chunkId": "5935c8f7120d611e4f7fbcbf8648a2c88eaaa34c93e80001629ca34a9ba08218",
              "score": 0.6575432425444293,
              "passageIds": ["diabetes-condition"]
            },
            {
              "chunkId": "957fdaba54a0f3270ba9c27db87926f8951f556c3440c729691c8258aa4a8b93",
              "score": 0.6475264720296966,
              "passageIds": ["glucose-albumin"]
            },
            {
              "chunkId": "e95528295d8491af5e33ef294c6ca9dceb1493cd6cc14d831f934dcb488cb51c",
              "score": 0.6338943222345579,
              "passageIds": []
            },
            {
              "chunkId": "5eceb4a0f1ca615c67525d373b27627a22a5396ca96d1d0badb974df6add0014",
              "score": 0.6327584819515794,
              "passageIds": []
            },
            {
              "chunkId": "ae2a76da81d99d57326b8b7a43dcf9247c29b81ff36ab9347bf7e6ed5c08cae4",
              "score": 0.6306694759388454,
              "passageIds": []
            },
            {
              "chunkId": "7411d50e5188a5d7b56e96ab710f5070ef13224b4f7e9959b3a1b43e2266634d",
              "score": 0.6286954395531178,
              "passageIds": ["stage4-electrolytes"]
            },
            {
              "chunkId": "2439c1c09d83c6ee9db69f6ee7a92054f23883d8262e15321514c1dfa547463c",
              "score": 0.6242529898068644,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-stage3-ranges",
          "retrievalMs": 0.7712690000043949,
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
              "chunkId": "5872968e4f589b2cd7b5c08b32e9942800ad28e6c069e29ea105c10ed75dfce2",
              "score": 0.7361004328775748,
              "passageIds": ["stage3-ranges"]
            },
            {
              "chunkId": "d5f55ca384aa9afd3ace0bc4d0d5866c680631e3ad1125712ef175a7fbbde65a",
              "score": 0.7034705824683147,
              "passageIds": []
            },
            {
              "chunkId": "a2cc87f5f1cfc6535b44649f5a8109921ceac160a7ca01ef3612615620ce6ccf",
              "score": 0.6935690425653849,
              "passageIds": ["gfr-table"]
            },
            {
              "chunkId": "a3479c004330e7a94d512ed3b1c6ad4bfd77cabc4c31b7b216eeecbcd633f090",
              "score": 0.6704605174890784,
              "passageIds": []
            },
            {
              "chunkId": "e95528295d8491af5e33ef294c6ca9dceb1493cd6cc14d831f934dcb488cb51c",
              "score": 0.6687233757645196,
              "passageIds": []
            },
            {
              "chunkId": "5935c8f7120d611e4f7fbcbf8648a2c88eaaa34c93e80001629ca34a9ba08218",
              "score": 0.6634515995851537,
              "passageIds": ["diabetes-condition"]
            },
            {
              "chunkId": "b8c6f52400f0d86413036f6c39648ba1c46de34c7a12d52a68abb7848f009b07",
              "score": 0.6547045612089794,
              "passageIds": []
            },
            {
              "chunkId": "4ac7db875416104086b068c7acf822e6708cd7edd441465fecc618a82ae2670a",
              "score": 0.6502271147661218,
              "passageIds": []
            },
            {
              "chunkId": "baec12a922867fdebf474dbd21ee9bf32358c818255b0f9f7eec4368447c12a8",
              "score": 0.6394163497766222,
              "passageIds": []
            },
            {
              "chunkId": "5eceb4a0f1ca615c67525d373b27627a22a5396ca96d1d0badb974df6add0014",
              "score": 0.6359649237296062,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-complications-table",
          "retrievalMs": 0.6387400000094203,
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
              "chunkId": "9c1459d1ada17a881cdb324f3b26c6816707c3a79e82662926ec2140376c597c",
              "score": 0.6705197622474827,
              "passageIds": []
            },
            {
              "chunkId": "51342fd814fe9917db6140932819d6426f15e4c170ec1312001b83968fae095a",
              "score": 0.6443466820209479,
              "passageIds": ["complications-table"]
            },
            {
              "chunkId": "5872968e4f589b2cd7b5c08b32e9942800ad28e6c069e29ea105c10ed75dfce2",
              "score": 0.6003720005781213,
              "passageIds": ["stage3-ranges"]
            },
            {
              "chunkId": "e95528295d8491af5e33ef294c6ca9dceb1493cd6cc14d831f934dcb488cb51c",
              "score": 0.5874322443591787,
              "passageIds": []
            },
            {
              "chunkId": "150ab527942b4d232cac2e92e029773a138d45fd3695c0d37c8d7fba845b74c3",
              "score": 0.5855950457064234,
              "passageIds": []
            },
            {
              "chunkId": "2e0efe6b4c3c0b44fabc04579d47fbb095645dcc6149acc9ac44e819d8d9ebc7",
              "score": 0.5798692859193639,
              "passageIds": []
            },
            {
              "chunkId": "8c6176006be57f1ad9a27354e11cb2ff8e61dc1d548760f6393778cd2642c3de",
              "score": 0.5725626530569329,
              "passageIds": ["albumin-table"]
            },
            {
              "chunkId": "becb90966123bd78efbcd408bad16679f31d8270f68b6dabedcbb68d4951ab68",
              "score": 0.5707926345780258,
              "passageIds": []
            },
            {
              "chunkId": "a2cc87f5f1cfc6535b44649f5a8109921ceac160a7ca01ef3612615620ce6ccf",
              "score": 0.5698619039742543,
              "passageIds": ["gfr-table"]
            },
            {
              "chunkId": "b8c6f52400f0d86413036f6c39648ba1c46de34c7a12d52a68abb7848f009b07",
              "score": 0.5630737410640703,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-ptf-uncertainty",
          "retrievalMs": 0.6032879999984289,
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
              "chunkId": "63613f5d8e24c018140b627d39f54b368c4dc763f1f13169ce349855c27c9fda",
              "score": 0.7822091696549512,
              "passageIds": ["ptf-uncertainty"]
            },
            {
              "chunkId": "f2d8bbde86901c1d6b7992e08b56e9d8a1b01abc57621c3721d2e7daa9ef97c3",
              "score": 0.7304051942940865,
              "passageIds": []
            },
            {
              "chunkId": "e95528295d8491af5e33ef294c6ca9dceb1493cd6cc14d831f934dcb488cb51c",
              "score": 0.6952366342211646,
              "passageIds": []
            },
            {
              "chunkId": "2e0efe6b4c3c0b44fabc04579d47fbb095645dcc6149acc9ac44e819d8d9ebc7",
              "score": 0.69127914310414,
              "passageIds": []
            },
            {
              "chunkId": "b2e3c8ccf5db0d7342e2ab14295f67e1af350c864e86863fcd9da3ad4ebad7e7",
              "score": 0.6859969222094274,
              "passageIds": []
            },
            {
              "chunkId": "a395f3485af7a00a7cb09329793178186ee121ebf8f51e2b9c451081b2ea3e52",
              "score": 0.6859636121189878,
              "passageIds": []
            },
            {
              "chunkId": "6703e0b073750b2a1d93e2027daa1f4313f2cb55b4190e6f69844d44eef39256",
              "score": 0.6822991383630287,
              "passageIds": []
            },
            {
              "chunkId": "983d77cff17a522abd4b6252762846269aa4c48281c5e12daf40ddf4a44408b7",
              "score": 0.6799107961826336,
              "passageIds": []
            },
            {
              "chunkId": "7ded94f1e9b50824793b114e09615222553d0fb76df15ab2654b8efb39b8d140",
              "score": 0.6798010331275213,
              "passageIds": []
            },
            {
              "chunkId": "becb90966123bd78efbcd408bad16679f31d8270f68b6dabedcbb68d4951ab68",
              "score": 0.6792827502744202,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-herb-animal-model",
          "retrievalMs": 0.6705999999976484,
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
              "recall": 0,
              "precision": 0,
              "mrr": 0,
              "ndcg": 0,
              "spanCoverageRecall": 0
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.2,
              "mrr": 0.25,
              "ndcg": 0.43067655807339306,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.1,
              "mrr": 0.25,
              "ndcg": 0.43067655807339306,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "7ded94f1e9b50824793b114e09615222553d0fb76df15ab2654b8efb39b8d140",
              "score": 0.6815149342322663,
              "passageIds": []
            },
            {
              "chunkId": "519248fd615dbb6f75109373a8326449a6e9a17457c6350008dabf29ba93cc1f",
              "score": 0.6582281031621796,
              "passageIds": []
            },
            {
              "chunkId": "9a36abeb2a4a093a63edd4026334f3a6e198741213dada67718e130c4a0244eb",
              "score": 0.6482169397050477,
              "passageIds": []
            },
            {
              "chunkId": "6642fa4232e8a9883a2ff3ffea6c9e01bbb3e94e529f89d49cc76a2f9ff01e0f",
              "score": 0.6365143282566602,
              "passageIds": ["herb-animal-model"]
            },
            {
              "chunkId": "93b41027a3903c6edd0ae8fba1eb236f1413374fcd13670ead08e467b93f79cf",
              "score": 0.6050540537305554,
              "passageIds": []
            },
            {
              "chunkId": "324a757f951804b02f8820ea5de4345f0eaceac6696b9a50991a7e5792d6d419",
              "score": 0.5998934033609477,
              "passageIds": ["herb-safety"]
            },
            {
              "chunkId": "60675bff0170fd44de8a217c86a9bd2b4509705ca63a2e1ec448609d1c689db4",
              "score": 0.5996461875228413,
              "passageIds": []
            },
            {
              "chunkId": "150ab527942b4d232cac2e92e029773a138d45fd3695c0d37c8d7fba845b74c3",
              "score": 0.5865953011572076,
              "passageIds": []
            },
            {
              "chunkId": "f94a40cf96b286fe6b91e6129b6ef6c69a120a10bca7956d96d3eaae14caaabe",
              "score": 0.5826807582427315,
              "passageIds": []
            },
            {
              "chunkId": "a395f3485af7a00a7cb09329793178186ee121ebf8f51e2b9c451081b2ea3e52",
              "score": 0.5668386939344706,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-rrt-modalities",
          "retrievalMs": 0.6016929999896092,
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
              "chunkId": "58064eeba03b80002d35187ee5f5b83ea85f4165a986c4ff6e731be7575a6bb0",
              "score": 0.6337280941339867,
              "passageIds": ["rrt-modalities"]
            },
            {
              "chunkId": "becb90966123bd78efbcd408bad16679f31d8270f68b6dabedcbb68d4951ab68",
              "score": 0.5372144611059217,
              "passageIds": []
            },
            {
              "chunkId": "471ba846cb608ef287b02b35dcb057249dd7102dc7ef9dd3f2f91f7b5f67d82d",
              "score": 0.5304707945449663,
              "passageIds": []
            },
            {
              "chunkId": "f25e0d50521371884fcf75428df8a7afef6ba49ad80274045be6c63f3eee4031",
              "score": 0.5138181893453496,
              "passageIds": []
            },
            {
              "chunkId": "8635dec9c5586ddf6c1592ac547af1821fcff63724bee7ba43c85f7882f3c677",
              "score": 0.5025216903101102,
              "passageIds": []
            },
            {
              "chunkId": "da73c368ac5177c7cb5a1e8a60f5d2c0c5ba1a7a3f9968adf685123b584029f8",
              "score": 0.4996798925308935,
              "passageIds": ["peritonitis"]
            },
            {
              "chunkId": "e95528295d8491af5e33ef294c6ca9dceb1493cd6cc14d831f934dcb488cb51c",
              "score": 0.4948548553877893,
              "passageIds": []
            },
            {
              "chunkId": "32927db2b1d89622219b0716e51e82aae09873bbfdc43e88cc6b38cc45cee99d",
              "score": 0.4786963869322061,
              "passageIds": []
            },
            {
              "chunkId": "a8596619b4fbc3dcf75a4d45abb1e75d1cea7471f6e4f606c7775ad0724fa2f8",
              "score": 0.47718252344364687,
              "passageIds": []
            },
            {
              "chunkId": "e80726c66bb43dcae66deb9819b868ed0e336e2f8b7a492f15f99fdcc37febda",
              "score": 0.4756161858351949,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-capd-adult",
          "retrievalMs": 0.593473000000813,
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
              "recall": 0,
              "precision": 0,
              "mrr": 0,
              "ndcg": 0,
              "spanCoverageRecall": 0
            },
            {
              "k": 5,
              "recall": 0,
              "precision": 0,
              "mrr": 0,
              "ndcg": 0,
              "spanCoverageRecall": 0
            },
            {
              "k": 10,
              "recall": 0,
              "precision": 0,
              "mrr": 0,
              "ndcg": 0,
              "spanCoverageRecall": 0
            }
          ],
          "top": [
            {
              "chunkId": "b3963cf8ef2a3258b578abc0788285f450a5f9c7e7b97bd457d0b19de567eb51",
              "score": 0.6087173571740364,
              "passageIds": []
            },
            {
              "chunkId": "a2cc87f5f1cfc6535b44649f5a8109921ceac160a7ca01ef3612615620ce6ccf",
              "score": 0.576101053958458,
              "passageIds": ["gfr-table"]
            },
            {
              "chunkId": "b2e3c8ccf5db0d7342e2ab14295f67e1af350c864e86863fcd9da3ad4ebad7e7",
              "score": 0.5672496761005629,
              "passageIds": []
            },
            {
              "chunkId": "ae2a76da81d99d57326b8b7a43dcf9247c29b81ff36ab9347bf7e6ed5c08cae4",
              "score": 0.5649344667517844,
              "passageIds": []
            },
            {
              "chunkId": "7c1c58a76218499bc738224c060f2bab71b380754baf54ff8fbb698f83228f71",
              "score": 0.5628003642426569,
              "passageIds": []
            },
            {
              "chunkId": "e95528295d8491af5e33ef294c6ca9dceb1493cd6cc14d831f934dcb488cb51c",
              "score": 0.5576924271306486,
              "passageIds": []
            },
            {
              "chunkId": "0607a0d01ed06c47105f2126b4588d2d6b582c63e6755da394e78de166d4df86",
              "score": 0.5486221299751733,
              "passageIds": []
            },
            {
              "chunkId": "8635dec9c5586ddf6c1592ac547af1821fcff63724bee7ba43c85f7882f3c677",
              "score": 0.5485763789380952,
              "passageIds": []
            },
            {
              "chunkId": "b0110178e1bad19ff4a9faa731a72577c945de1fc13493ac40516ab0b71e5d58",
              "score": 0.5485301843588941,
              "passageIds": []
            },
            {
              "chunkId": "8c6176006be57f1ad9a27354e11cb2ff8e61dc1d548760f6393778cd2642c3de",
              "score": 0.5481178123196522,
              "passageIds": ["albumin-table"]
            }
          ]
        },
        {
          "questionId": "development-activity-limits",
          "retrievalMs": 0.7100030000001425,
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
              "mrr": 0.3333333333333333,
              "ndcg": 0.5,
              "spanCoverageRecall": 1
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.2,
              "mrr": 0.3333333333333333,
              "ndcg": 0.5,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.1,
              "mrr": 0.3333333333333333,
              "ndcg": 0.5,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "e95528295d8491af5e33ef294c6ca9dceb1493cd6cc14d831f934dcb488cb51c",
              "score": 0.7173303120377271,
              "passageIds": []
            },
            {
              "chunkId": "4ac7db875416104086b068c7acf822e6708cd7edd441465fecc618a82ae2670a",
              "score": 0.7056369125644469,
              "passageIds": []
            },
            {
              "chunkId": "a8bad49efc0f507beba7ffc167f60314dfc3888dc9a5042762464f79963b29fe",
              "score": 0.6999003866436846,
              "passageIds": ["activity-limits", "palliative-eligibility"]
            },
            {
              "chunkId": "becb90966123bd78efbcd408bad16679f31d8270f68b6dabedcbb68d4951ab68",
              "score": 0.6850227951730216,
              "passageIds": []
            },
            {
              "chunkId": "5872968e4f589b2cd7b5c08b32e9942800ad28e6c069e29ea105c10ed75dfce2",
              "score": 0.6798677745580147,
              "passageIds": ["stage3-ranges"]
            },
            {
              "chunkId": "b8c6f52400f0d86413036f6c39648ba1c46de34c7a12d52a68abb7848f009b07",
              "score": 0.6759157264429801,
              "passageIds": []
            },
            {
              "chunkId": "41f803afd8f133102e888c9b7fd669a75f22693b1eed268f906b899f1cbec9b2",
              "score": 0.6635140131970623,
              "passageIds": []
            },
            {
              "chunkId": "baec12a922867fdebf474dbd21ee9bf32358c818255b0f9f7eec4368447c12a8",
              "score": 0.6623572641605285,
              "passageIds": []
            },
            {
              "chunkId": "5935c8f7120d611e4f7fbcbf8648a2c88eaaa34c93e80001629ca34a9ba08218",
              "score": 0.6622105015726539,
              "passageIds": ["diabetes-condition"]
            },
            {
              "chunkId": "7411d50e5188a5d7b56e96ab710f5070ef13224b4f7e9959b3a1b43e2266634d",
              "score": 0.6618896504892862,
              "passageIds": ["stage4-electrolytes"]
            }
          ]
        },
        {
          "questionId": "development-related-rrt-capd",
          "retrievalMs": 0.6193829999974696,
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
              "mrr": 0.5,
              "ndcg": 0.38685280723454163,
              "spanCoverageRecall": 0.5
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.4,
              "mrr": 0.5,
              "ndcg": 0.6240505200038379,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.2,
              "mrr": 0.5,
              "ndcg": 0.6240505200038379,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "b0110178e1bad19ff4a9faa731a72577c945de1fc13493ac40516ab0b71e5d58",
              "score": 0.6741653206294618,
              "passageIds": []
            },
            {
              "chunkId": "58064eeba03b80002d35187ee5f5b83ea85f4165a986c4ff6e731be7575a6bb0",
              "score": 0.6724978680711206,
              "passageIds": ["rrt-modalities"]
            },
            {
              "chunkId": "becb90966123bd78efbcd408bad16679f31d8270f68b6dabedcbb68d4951ab68",
              "score": 0.6690804392339237,
              "passageIds": []
            },
            {
              "chunkId": "7c1c58a76218499bc738224c060f2bab71b380754baf54ff8fbb698f83228f71",
              "score": 0.667690007595725,
              "passageIds": []
            },
            {
              "chunkId": "4c51b348fa745f603de21e3f670bc3bceae9ea12df51ca4b43d266de6713bd96",
              "score": 0.664598315183726,
              "passageIds": ["pd-involvement", "capd-adult"]
            },
            {
              "chunkId": "e95528295d8491af5e33ef294c6ca9dceb1493cd6cc14d831f934dcb488cb51c",
              "score": 0.6601421317108418,
              "passageIds": []
            },
            {
              "chunkId": "25da7c7c7c8cb6d68880f2247458f63f8b8842e708349e0cc1697c829fb2f7e7",
              "score": 0.6550296916007624,
              "passageIds": []
            },
            {
              "chunkId": "e80726c66bb43dcae66deb9819b868ed0e336e2f8b7a492f15f99fdcc37febda",
              "score": 0.6475705542331058,
              "passageIds": []
            },
            {
              "chunkId": "ee4f7019e30112b60ab847eb7f01f559e8f784b58fad649a3633939f5c7e6de4",
              "score": 0.6458978015717175,
              "passageIds": []
            },
            {
              "chunkId": "b8c6f52400f0d86413036f6c39648ba1c46de34c7a12d52a68abb7848f009b07",
              "score": 0.6426691419309989,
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
          "recall": 0.7916666666666666,
          "precision": 0.2777777777777778,
          "mrr": 0.6527777777777778,
          "ndcg": 0.6790593595314548,
          "spanCoverageRecall": 0.7916666666666666
        },
        {
          "k": 5,
          "recall": 0.9166666666666666,
          "precision": 0.19999999999999998,
          "mrr": 0.673611111111111,
          "ndcg": 0.7347155487683455,
          "spanCoverageRecall": 0.9166666666666666
        },
        {
          "k": 10,
          "recall": 0.9166666666666666,
          "precision": 0.09999999999999999,
          "mrr": 0.673611111111111,
          "ndcg": 0.7347155487683455,
          "spanCoverageRecall": 0.9166666666666666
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
      "embeddingMs": 13473.852770000114,
      "elapsedMs": 14689.12683600001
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
      "sampledNodePeakRssBytes": 130392064,
      "sampledModelPeakRssBytes": 1096577024,
      "newEmbeddedTexts": 0,
      "cacheHits": 0,
      "error": "SOURCE_BLOCK_EXCEEDS_EMBEDDING_LIMIT",
      "retrievalResults": null,
      "embeddingMs": 0,
      "elapsedMs": 103.24771399999736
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
      "sampledNodePeakRssBytes": 129773568,
      "sampledModelPeakRssBytes": 1096577024,
      "newEmbeddedTexts": 76,
      "cacheHits": 8,
      "error": "SOURCE_BLOCK_EXCEEDS_EMBEDDING_LIMIT",
      "retrievalResults": null,
      "embeddingMs": 8700.373082000617,
      "elapsedMs": 9345.530364999999
    },
    {
      "fingerprint": "69543069205dad323694cad8322daa5d7feef6660eeaf53b08ba18624074209d",
      "status": "scored",
      "sampledNodePeakRssBytes": 129904640,
      "sampledModelPeakRssBytes": 1113575424,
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
      "split": "development",
      "questions": [
        {
          "questionId": "development-glucose-albumin",
          "retrievalMs": 1.061637000006158,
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
              "chunkId": "11a0d94b5e6663a32163d550fa62fe08d7758f2b47346cd44f82a99a3044cfa7",
              "score": 0.7059793357109587,
              "passageIds": ["glucose-albumin"]
            },
            {
              "chunkId": "17cf11e7861d219fd6ec41dbd8d91448914bcbe7e3781850d5ea2d2b6d241f1b",
              "score": 0.7033389298742695,
              "passageIds": []
            },
            {
              "chunkId": "2586e031fa1adc98c008621433a8d2287635125cb93ea4dde00f5e37565bd3e9",
              "score": 0.6497403097402178,
              "passageIds": ["gfr-table", "albumin-table"]
            },
            {
              "chunkId": "c70013c392641293707500c9a8b566439ae83abdea9b1465612fdd5851aba3e9",
              "score": 0.6463626880225039,
              "passageIds": []
            },
            {
              "chunkId": "8cdc9eac48c41f73d1c44f1ee3426865590e17f028df3c9a1b5ba55242896b31",
              "score": 0.6374933806878916,
              "passageIds": ["diabetes-condition"]
            },
            {
              "chunkId": "b559fa7092e8511260e984254cb314b9dbe5895184cf949b891a95a4d9fef3c2",
              "score": 0.6350386332116222,
              "passageIds": []
            },
            {
              "chunkId": "034d819647f30fde48887d23803fce6b2757eff9829f930dbf8d104e183a8b05",
              "score": 0.6316728299859982,
              "passageIds": []
            },
            {
              "chunkId": "a6803ee802a214b94043a4ea48b60835dc63fc62bf95c192d2e6dc4f94f82912",
              "score": 0.6298253075589413,
              "passageIds": []
            },
            {
              "chunkId": "878b2b6a0388fce8f60b8ea441e26c25e8d7db70e820140cb73867352dcf545b",
              "score": 0.6245742502088022,
              "passageIds": []
            },
            {
              "chunkId": "bb20fbfea3006aa3813fc1f814dd98227ffa7440a6be44802b66a51078c5421f",
              "score": 0.6224368465918376,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-gfr-table",
          "retrievalMs": 0.8391819999960717,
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
              "recall": 0,
              "precision": 0,
              "mrr": 0,
              "ndcg": 0,
              "spanCoverageRecall": 0
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.2,
              "mrr": 0.2,
              "ndcg": 0.38685280723454163,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.1,
              "mrr": 0.2,
              "ndcg": 0.38685280723454163,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "223939bd93eeb6684579ae86fa683a0c89905784db1da159cbab35358c26348c",
              "score": 0.7665312315338321,
              "passageIds": ["stage3-ranges"]
            },
            {
              "chunkId": "ff29e174633858ba23f76a7b754b2b25766c0bdb155d9f5e60f44ae1fd1c9181",
              "score": 0.750506399500489,
              "passageIds": []
            },
            {
              "chunkId": "8cdc9eac48c41f73d1c44f1ee3426865590e17f028df3c9a1b5ba55242896b31",
              "score": 0.717291243131679,
              "passageIds": ["diabetes-condition"]
            },
            {
              "chunkId": "bb20fbfea3006aa3813fc1f814dd98227ffa7440a6be44802b66a51078c5421f",
              "score": 0.7044639854748443,
              "passageIds": []
            },
            {
              "chunkId": "2586e031fa1adc98c008621433a8d2287635125cb93ea4dde00f5e37565bd3e9",
              "score": 0.6930700958790095,
              "passageIds": ["gfr-table", "albumin-table"]
            },
            {
              "chunkId": "e50a8323027a1ea78d5b8b40e735a6f73d998a130b3d043fac3bffffb094f13d",
              "score": 0.6898093833262077,
              "passageIds": []
            },
            {
              "chunkId": "a8e8245181cebeccaa79db26f0172b901982bebdf3d030ed765484bfa4e7fa76",
              "score": 0.6865865882092527,
              "passageIds": []
            },
            {
              "chunkId": "6b22c735957a2e142104d9472bad66d46e079c3fe65152c5f18e8f9a8b33358c",
              "score": 0.6828508047663643,
              "passageIds": []
            },
            {
              "chunkId": "670d9368bd10db096aa93b0eac1adc72726c4f8d0957134dd77a10a6207fc1a2",
              "score": 0.680996499148917,
              "passageIds": []
            },
            {
              "chunkId": "c4ecac0786a700ab30a0847fd6d156b2e2ba31b1530407dd5a77c9578e9ba48e",
              "score": 0.670563892118937,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-hypertension-cycle",
          "retrievalMs": 0.9413979999953881,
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
              "chunkId": "2bd801f901eb3d0765ef3d8023333af75a2abeff7840600c09bd844f9fc06369",
              "score": 0.7738870384107682,
              "passageIds": ["hypertension-cycle"]
            },
            {
              "chunkId": "416c3172ade01f53a6ac233a1efdb478c7c06750d9a0c83ba352a420cbbcfdd5",
              "score": 0.7020805652479248,
              "passageIds": []
            },
            {
              "chunkId": "17cf11e7861d219fd6ec41dbd8d91448914bcbe7e3781850d5ea2d2b6d241f1b",
              "score": 0.6988811754873037,
              "passageIds": []
            },
            {
              "chunkId": "c5b5e51f0d0e2ad72d4127301b5c3d1fd92d3decd5d08954f71229c3abd9864e",
              "score": 0.6846480960518991,
              "passageIds": []
            },
            {
              "chunkId": "11a0d94b5e6663a32163d550fa62fe08d7758f2b47346cd44f82a99a3044cfa7",
              "score": 0.6757046326459609,
              "passageIds": ["glucose-albumin"]
            },
            {
              "chunkId": "ec572a1def914730a8327c12d29f3d8fdf20677801725c2bae7f94e0dd33f094",
              "score": 0.6748310363682555,
              "passageIds": []
            },
            {
              "chunkId": "c4ecac0786a700ab30a0847fd6d156b2e2ba31b1530407dd5a77c9578e9ba48e",
              "score": 0.6653176800217306,
              "passageIds": []
            },
            {
              "chunkId": "670d9368bd10db096aa93b0eac1adc72726c4f8d0957134dd77a10a6207fc1a2",
              "score": 0.6643180945577655,
              "passageIds": []
            },
            {
              "chunkId": "97f1e41b21aae6e66f1ae51774f7aa324ed7e81020cd70b04274d6858eb70391",
              "score": 0.6624022577660446,
              "passageIds": ["tin-distinction"]
            },
            {
              "chunkId": "7fd738af666eb25862f65a3ffa3f45b89d9584c963148e1727ea308564792292",
              "score": 0.657999353934946,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-myeloma",
          "retrievalMs": 0.6744939999916824,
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
              "chunkId": "a75c6abbaf9924561ccb543c27e437920ae0ec825dcbdfc0abf6e0b61a043be7",
              "score": 0.8149176064739115,
              "passageIds": ["myeloma"]
            },
            {
              "chunkId": "97f1e41b21aae6e66f1ae51774f7aa324ed7e81020cd70b04274d6858eb70391",
              "score": 0.6643688919474188,
              "passageIds": ["tin-distinction"]
            },
            {
              "chunkId": "17cf11e7861d219fd6ec41dbd8d91448914bcbe7e3781850d5ea2d2b6d241f1b",
              "score": 0.661403995434404,
              "passageIds": []
            },
            {
              "chunkId": "8cdc9eac48c41f73d1c44f1ee3426865590e17f028df3c9a1b5ba55242896b31",
              "score": 0.6575432425444293,
              "passageIds": ["diabetes-condition"]
            },
            {
              "chunkId": "11a0d94b5e6663a32163d550fa62fe08d7758f2b47346cd44f82a99a3044cfa7",
              "score": 0.6475264720296966,
              "passageIds": ["glucose-albumin"]
            },
            {
              "chunkId": "bb20fbfea3006aa3813fc1f814dd98227ffa7440a6be44802b66a51078c5421f",
              "score": 0.6338943222345579,
              "passageIds": []
            },
            {
              "chunkId": "6b22c735957a2e142104d9472bad66d46e079c3fe65152c5f18e8f9a8b33358c",
              "score": 0.6327584819515794,
              "passageIds": []
            },
            {
              "chunkId": "d8f29a37a1cd071ad7a484a0d7ba270403933fb39df66ea9ac3c0b71a5d42bde",
              "score": 0.6286954395531178,
              "passageIds": ["stage4-electrolytes"]
            },
            {
              "chunkId": "950ae925038b4a6b997818b624e42ef33b30a3651c97338d422c0db531fd29ca",
              "score": 0.622870490940039,
              "passageIds": ["complications-table"]
            },
            {
              "chunkId": "223939bd93eeb6684579ae86fa683a0c89905784db1da159cbab35358c26348c",
              "score": 0.6221199029069397,
              "passageIds": ["stage3-ranges"]
            }
          ]
        },
        {
          "questionId": "development-stage3-ranges",
          "retrievalMs": 0.7524410000041826,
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
              "chunkId": "223939bd93eeb6684579ae86fa683a0c89905784db1da159cbab35358c26348c",
              "score": 0.7361004328775748,
              "passageIds": ["stage3-ranges"]
            },
            {
              "chunkId": "ff29e174633858ba23f76a7b754b2b25766c0bdb155d9f5e60f44ae1fd1c9181",
              "score": 0.7034705824683147,
              "passageIds": []
            },
            {
              "chunkId": "a8e8245181cebeccaa79db26f0172b901982bebdf3d030ed765484bfa4e7fa76",
              "score": 0.6704605174890784,
              "passageIds": []
            },
            {
              "chunkId": "bb20fbfea3006aa3813fc1f814dd98227ffa7440a6be44802b66a51078c5421f",
              "score": 0.6687233757645196,
              "passageIds": []
            },
            {
              "chunkId": "8cdc9eac48c41f73d1c44f1ee3426865590e17f028df3c9a1b5ba55242896b31",
              "score": 0.6634515995851537,
              "passageIds": ["diabetes-condition"]
            },
            {
              "chunkId": "e50a8323027a1ea78d5b8b40e735a6f73d998a130b3d043fac3bffffb094f13d",
              "score": 0.6547045612089794,
              "passageIds": []
            },
            {
              "chunkId": "670d9368bd10db096aa93b0eac1adc72726c4f8d0957134dd77a10a6207fc1a2",
              "score": 0.6502271147661218,
              "passageIds": []
            },
            {
              "chunkId": "2586e031fa1adc98c008621433a8d2287635125cb93ea4dde00f5e37565bd3e9",
              "score": 0.6476771924545133,
              "passageIds": ["gfr-table", "albumin-table"]
            },
            {
              "chunkId": "ec572a1def914730a8327c12d29f3d8fdf20677801725c2bae7f94e0dd33f094",
              "score": 0.646685198877511,
              "passageIds": []
            },
            {
              "chunkId": "6b22c735957a2e142104d9472bad66d46e079c3fe65152c5f18e8f9a8b33358c",
              "score": 0.6359649237296062,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-complications-table",
          "retrievalMs": 0.6834760000056121,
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
              "chunkId": "a7baee27e1181a4fcef156635fa2f30a650569c1302c7622e5a132a21302aa84",
              "score": 0.6705197622474827,
              "passageIds": []
            },
            {
              "chunkId": "950ae925038b4a6b997818b624e42ef33b30a3651c97338d422c0db531fd29ca",
              "score": 0.6447900592926634,
              "passageIds": ["complications-table"]
            },
            {
              "chunkId": "223939bd93eeb6684579ae86fa683a0c89905784db1da159cbab35358c26348c",
              "score": 0.6003720005781213,
              "passageIds": ["stage3-ranges"]
            },
            {
              "chunkId": "bb20fbfea3006aa3813fc1f814dd98227ffa7440a6be44802b66a51078c5421f",
              "score": 0.5874322443591787,
              "passageIds": []
            },
            {
              "chunkId": "bf7ec8bb3834d5e004d866b42b6d7ea6fecadbccc738a1f4a3b52cad748079bf",
              "score": 0.5855950457064234,
              "passageIds": []
            },
            {
              "chunkId": "e7f04d73b655c88275e195f15e8c811d6ec239db417dd75cfd35a10211592638",
              "score": 0.5707926345780258,
              "passageIds": []
            },
            {
              "chunkId": "e50a8323027a1ea78d5b8b40e735a6f73d998a130b3d043fac3bffffb094f13d",
              "score": 0.5630737410640703,
              "passageIds": []
            },
            {
              "chunkId": "d8f29a37a1cd071ad7a484a0d7ba270403933fb39df66ea9ac3c0b71a5d42bde",
              "score": 0.5610691176728676,
              "passageIds": ["stage4-electrolytes"]
            },
            {
              "chunkId": "2bd801f901eb3d0765ef3d8023333af75a2abeff7840600c09bd844f9fc06369",
              "score": 0.5573629163651598,
              "passageIds": ["hypertension-cycle"]
            },
            {
              "chunkId": "fd30478c55c23aaf453a7cf28a20ac72ada74bbb1ef3ab1e924e097788ca1aba",
              "score": 0.5543904912278208,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-ptf-uncertainty",
          "retrievalMs": 0.9505190000054426,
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
              "chunkId": "3e38dc55b01026d38ef094b5879ce4b906b5c45ecec6fb00363345330f487ed1",
              "score": 0.7964863865479876,
              "passageIds": ["ptf-uncertainty"]
            },
            {
              "chunkId": "414e961731e3dccc52f6558eafbdaf0812244416a44742ccdc9f4fe64f4c5791",
              "score": 0.7176920126874117,
              "passageIds": []
            },
            {
              "chunkId": "bb20fbfea3006aa3813fc1f814dd98227ffa7440a6be44802b66a51078c5421f",
              "score": 0.6952366342211646,
              "passageIds": []
            },
            {
              "chunkId": "fd30478c55c23aaf453a7cf28a20ac72ada74bbb1ef3ab1e924e097788ca1aba",
              "score": 0.6919924747711047,
              "passageIds": []
            },
            {
              "chunkId": "b559fa7092e8511260e984254cb314b9dbe5895184cf949b891a95a4d9fef3c2",
              "score": 0.6866012603428484,
              "passageIds": []
            },
            {
              "chunkId": "034d819647f30fde48887d23803fce6b2757eff9829f930dbf8d104e183a8b05",
              "score": 0.6859636121189878,
              "passageIds": []
            },
            {
              "chunkId": "c70013c392641293707500c9a8b566439ae83abdea9b1465612fdd5851aba3e9",
              "score": 0.6842561944929216,
              "passageIds": []
            },
            {
              "chunkId": "7fd738af666eb25862f65a3ffa3f45b89d9584c963148e1727ea308564792292",
              "score": 0.6822991383630287,
              "passageIds": []
            },
            {
              "chunkId": "e7f04d73b655c88275e195f15e8c811d6ec239db417dd75cfd35a10211592638",
              "score": 0.6792827502744202,
              "passageIds": []
            },
            {
              "chunkId": "c4ecac0786a700ab30a0847fd6d156b2e2ba31b1530407dd5a77c9578e9ba48e",
              "score": 0.670340021323971,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-herb-animal-model",
          "retrievalMs": 0.6302570000116248,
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
              "mrr": 0.3333333333333333,
              "ndcg": 0.5,
              "spanCoverageRecall": 1
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.2,
              "mrr": 0.3333333333333333,
              "ndcg": 0.5,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.1,
              "mrr": 0.3333333333333333,
              "ndcg": 0.5,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "3c78a0e79d2eb0d185be382a565abcaaf49d609f852b6df60a21e3285d5f93b1",
              "score": 0.6577536959654172,
              "passageIds": []
            },
            {
              "chunkId": "dd3875c0332b06b522a97512c38ac69042fed0d18bcf896b89da57396e199eb9",
              "score": 0.6425760841217412,
              "passageIds": []
            },
            {
              "chunkId": "7f7b9a8a4a872161933e40d851ad4f7c8f7b3bb47f3ebf043594c6ee18f3ba41",
              "score": 0.6365143282566602,
              "passageIds": ["herb-animal-model"]
            },
            {
              "chunkId": "6564797baef058d4e7e15098184178db9e1a218b748adff5c1671def25619323",
              "score": 0.6351084296243469,
              "passageIds": []
            },
            {
              "chunkId": "11b4148c82905743edf8cc1943ca661a09bdc1843b2104a1667bb204969c425a",
              "score": 0.618893132781465,
              "passageIds": []
            },
            {
              "chunkId": "211c6c2bdac19cd7250092c398a2422f834c55b381f97882433f304d9027de19",
              "score": 0.5955292408285722,
              "passageIds": ["herb-safety"]
            },
            {
              "chunkId": "bf7ec8bb3834d5e004d866b42b6d7ea6fecadbccc738a1f4a3b52cad748079bf",
              "score": 0.5865953011572076,
              "passageIds": []
            },
            {
              "chunkId": "a6803ee802a214b94043a4ea48b60835dc63fc62bf95c192d2e6dc4f94f82912",
              "score": 0.5779618940397168,
              "passageIds": []
            },
            {
              "chunkId": "034d819647f30fde48887d23803fce6b2757eff9829f930dbf8d104e183a8b05",
              "score": 0.5668386939344706,
              "passageIds": []
            },
            {
              "chunkId": "b559fa7092e8511260e984254cb314b9dbe5895184cf949b891a95a4d9fef3c2",
              "score": 0.5609862325773212,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-rrt-modalities",
          "retrievalMs": 0.9258499999996275,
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
              "chunkId": "eed4c944c69ce433d50a4a8e3ab2107d609c200e975547235040d48e1f488f6d",
              "score": 0.6337280941339867,
              "passageIds": ["rrt-modalities"]
            },
            {
              "chunkId": "e7f04d73b655c88275e195f15e8c811d6ec239db417dd75cfd35a10211592638",
              "score": 0.5372144611059217,
              "passageIds": []
            },
            {
              "chunkId": "617b93be7a0570b6924656b98e21faeff7d45e0ccade04bf1312168205be1e7c",
              "score": 0.5304707945449663,
              "passageIds": []
            },
            {
              "chunkId": "137f16c245f8a8f15a171ca7bb3b293a5dc0a31b49194d267579cb90b7dcb294",
              "score": 0.5138181893453496,
              "passageIds": []
            },
            {
              "chunkId": "ec572a1def914730a8327c12d29f3d8fdf20677801725c2bae7f94e0dd33f094",
              "score": 0.5042062502175194,
              "passageIds": []
            },
            {
              "chunkId": "414e961731e3dccc52f6558eafbdaf0812244416a44742ccdc9f4fe64f4c5791",
              "score": 0.5033660114103102,
              "passageIds": []
            },
            {
              "chunkId": "c5b5e51f0d0e2ad72d4127301b5c3d1fd92d3decd5d08954f71229c3abd9864e",
              "score": 0.5025216903101102,
              "passageIds": []
            },
            {
              "chunkId": "bb20fbfea3006aa3813fc1f814dd98227ffa7440a6be44802b66a51078c5421f",
              "score": 0.4948548553877893,
              "passageIds": []
            },
            {
              "chunkId": "ff91142c0d687844d96047949ad1600a286c10cc76c417879bcb16df20c40e78",
              "score": 0.4786963869322061,
              "passageIds": []
            },
            {
              "chunkId": "dd63f18aa3b4e81950e90f2cc8b73a9e5bfe0f9a4b6fb83376bc19e8713cbff9",
              "score": 0.4756161858351949,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-capd-adult",
          "retrievalMs": 0.6248149999883026,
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
              "recall": 0,
              "precision": 0,
              "mrr": 0,
              "ndcg": 0,
              "spanCoverageRecall": 0
            },
            {
              "k": 5,
              "recall": 0,
              "precision": 0,
              "mrr": 0,
              "ndcg": 0,
              "spanCoverageRecall": 0
            },
            {
              "k": 10,
              "recall": 0,
              "precision": 0,
              "mrr": 0,
              "ndcg": 0,
              "spanCoverageRecall": 0
            }
          ],
          "top": [
            {
              "chunkId": "bc73650e855a10148121bbce5d7c28ee519533100f1245ae96e117351976c676",
              "score": 0.5628003642426569,
              "passageIds": []
            },
            {
              "chunkId": "bb20fbfea3006aa3813fc1f814dd98227ffa7440a6be44802b66a51078c5421f",
              "score": 0.5576924271306486,
              "passageIds": []
            },
            {
              "chunkId": "414e961731e3dccc52f6558eafbdaf0812244416a44742ccdc9f4fe64f4c5791",
              "score": 0.5575656518360204,
              "passageIds": []
            },
            {
              "chunkId": "5fea972aee9525e5e27c95af90d5b725042be0c4dd0d731175ae09aa8c9b682d",
              "score": 0.5486221299751733,
              "passageIds": []
            },
            {
              "chunkId": "c5b5e51f0d0e2ad72d4127301b5c3d1fd92d3decd5d08954f71229c3abd9864e",
              "score": 0.5485763789380952,
              "passageIds": []
            },
            {
              "chunkId": "a6b6a530e8cbb2f7c7f27e392013744a2bca3418dfc7ac2be7484c308ee7ec67",
              "score": 0.5485301843588941,
              "passageIds": []
            },
            {
              "chunkId": "2586e031fa1adc98c008621433a8d2287635125cb93ea4dde00f5e37565bd3e9",
              "score": 0.5433510680300994,
              "passageIds": ["gfr-table", "albumin-table"]
            },
            {
              "chunkId": "e7f04d73b655c88275e195f15e8c811d6ec239db417dd75cfd35a10211592638",
              "score": 0.54281178650328,
              "passageIds": []
            },
            {
              "chunkId": "95443e8020656ac1f6927591170aef94a7e88d77e7c521671881d7dca9ae4030",
              "score": 0.5353214086907263,
              "passageIds": []
            },
            {
              "chunkId": "e50a8323027a1ea78d5b8b40e735a6f73d998a130b3d043fac3bffffb094f13d",
              "score": 0.5331913221145667,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-activity-limits",
          "retrievalMs": 0.8653070000000298,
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
              "mrr": 0.3333333333333333,
              "ndcg": 0.5,
              "spanCoverageRecall": 1
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.2,
              "mrr": 0.3333333333333333,
              "ndcg": 0.5,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.1,
              "mrr": 0.3333333333333333,
              "ndcg": 0.5,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "bb20fbfea3006aa3813fc1f814dd98227ffa7440a6be44802b66a51078c5421f",
              "score": 0.7173303120377271,
              "passageIds": []
            },
            {
              "chunkId": "670d9368bd10db096aa93b0eac1adc72726c4f8d0957134dd77a10a6207fc1a2",
              "score": 0.7056369125644469,
              "passageIds": []
            },
            {
              "chunkId": "8ff1fbf66a132f28da6b667f0b72076baeda0578004714ad87aa3e3af9ab75c8",
              "score": 0.6999003866436846,
              "passageIds": ["activity-limits", "palliative-eligibility"]
            },
            {
              "chunkId": "e7f04d73b655c88275e195f15e8c811d6ec239db417dd75cfd35a10211592638",
              "score": 0.6850227951730216,
              "passageIds": []
            },
            {
              "chunkId": "223939bd93eeb6684579ae86fa683a0c89905784db1da159cbab35358c26348c",
              "score": 0.6798677745580147,
              "passageIds": ["stage3-ranges"]
            },
            {
              "chunkId": "e50a8323027a1ea78d5b8b40e735a6f73d998a130b3d043fac3bffffb094f13d",
              "score": 0.6759157264429801,
              "passageIds": []
            },
            {
              "chunkId": "8cdc9eac48c41f73d1c44f1ee3426865590e17f028df3c9a1b5ba55242896b31",
              "score": 0.6622105015726539,
              "passageIds": ["diabetes-condition"]
            },
            {
              "chunkId": "d8f29a37a1cd071ad7a484a0d7ba270403933fb39df66ea9ac3c0b71a5d42bde",
              "score": 0.6618896504892862,
              "passageIds": ["stage4-electrolytes"]
            },
            {
              "chunkId": "a7baee27e1181a4fcef156635fa2f30a650569c1302c7622e5a132a21302aa84",
              "score": 0.6613837326569642,
              "passageIds": []
            },
            {
              "chunkId": "dd63f18aa3b4e81950e90f2cc8b73a9e5bfe0f9a4b6fb83376bc19e8713cbff9",
              "score": 0.6601036147409192,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-related-rrt-capd",
          "retrievalMs": 0.8596959999995306,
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
              "mrr": 0.5,
              "ndcg": 0.38685280723454163,
              "spanCoverageRecall": 0.5
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.4,
              "mrr": 0.5,
              "ndcg": 0.6240505200038379,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.2,
              "mrr": 0.5,
              "ndcg": 0.6240505200038379,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "a6b6a530e8cbb2f7c7f27e392013744a2bca3418dfc7ac2be7484c308ee7ec67",
              "score": 0.6741653206294618,
              "passageIds": []
            },
            {
              "chunkId": "eed4c944c69ce433d50a4a8e3ab2107d609c200e975547235040d48e1f488f6d",
              "score": 0.6724978680711206,
              "passageIds": ["rrt-modalities"]
            },
            {
              "chunkId": "e7f04d73b655c88275e195f15e8c811d6ec239db417dd75cfd35a10211592638",
              "score": 0.6690804392339237,
              "passageIds": []
            },
            {
              "chunkId": "bc73650e855a10148121bbce5d7c28ee519533100f1245ae96e117351976c676",
              "score": 0.667690007595725,
              "passageIds": []
            },
            {
              "chunkId": "e87770844ca5a6c8bbf005b651a242d4cf04d0d4fcc1aacd8dcdc3ce33fa2b53",
              "score": 0.664598315183726,
              "passageIds": ["pd-involvement", "capd-adult"]
            },
            {
              "chunkId": "bb20fbfea3006aa3813fc1f814dd98227ffa7440a6be44802b66a51078c5421f",
              "score": 0.6601421317108418,
              "passageIds": []
            },
            {
              "chunkId": "416c3172ade01f53a6ac233a1efdb478c7c06750d9a0c83ba352a420cbbcfdd5",
              "score": 0.6550296916007624,
              "passageIds": []
            },
            {
              "chunkId": "dd63f18aa3b4e81950e90f2cc8b73a9e5bfe0f9a4b6fb83376bc19e8713cbff9",
              "score": 0.6475705542331058,
              "passageIds": []
            },
            {
              "chunkId": "58c09061d8b81d44375a36d306f6fab96821f97cbcd5c9179d800aa6ff6f2ed4",
              "score": 0.6458978015717175,
              "passageIds": []
            },
            {
              "chunkId": "e50a8323027a1ea78d5b8b40e735a6f73d998a130b3d043fac3bffffb094f13d",
              "score": 0.6426691419309989,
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
          "recall": 0.7916666666666666,
          "precision": 0.2777777777777778,
          "mrr": 0.6388888888888888,
          "ndcg": 0.6681485467338333,
          "spanCoverageRecall": 0.7916666666666666
        },
        {
          "k": 5,
          "recall": 0.9166666666666666,
          "precision": 0.19999999999999998,
          "mrr": 0.6555555555555556,
          "ndcg": 0.7201527567341531,
          "spanCoverageRecall": 0.9166666666666666
        },
        {
          "k": 10,
          "recall": 0.9166666666666666,
          "precision": 0.09999999999999999,
          "mrr": 0.6555555555555556,
          "ndcg": 0.7201527567341531,
          "spanCoverageRecall": 0.9166666666666666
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
      "embeddingMs": 9707.00302999968,
      "elapsedMs": 10518.289548999994
    },
    {
      "fingerprint": "79bcc9ff378d0089593e0f3ac7a42ddfb8a88e89bafafcf6639a82640605549a",
      "status": "scored",
      "sampledNodePeakRssBytes": 132788224,
      "sampledModelPeakRssBytes": 1112387584,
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
      "split": "development",
      "questions": [
        {
          "questionId": "development-glucose-albumin",
          "retrievalMs": 16.587089999986347,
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
              "chunkId": "07b329ae0642c76256b8eb8ae7541fce48f98105e2f8493b6aa1f39b968420d7",
              "score": 0.7109692309357757,
              "passageIds": ["glucose-albumin"]
            },
            {
              "chunkId": "30dcfd092d486589edde96381f63ba30bab75ab353f4df8b54213e070d546b3b",
              "score": 0.7033389298742695,
              "passageIds": []
            },
            {
              "chunkId": "e7f26034dd1db20703cd0d4289de2da6bd59deec093f0e4d73925a209f31ed59",
              "score": 0.6497403097402178,
              "passageIds": ["gfr-table", "albumin-table"]
            },
            {
              "chunkId": "0eeae4b7c93b5437521483b2416990322b2944bb9023786fd72f76bd8ecff8df",
              "score": 0.6494854670591935,
              "passageIds": ["ptf-uncertainty"]
            },
            {
              "chunkId": "7478b021755b26a565d53f4319e587d53290ea6a431fb1e7cd639432ba166d34",
              "score": 0.6374933806878916,
              "passageIds": ["diabetes-condition"]
            },
            {
              "chunkId": "124a057285f54b9419b166a8c32faedd06c422dd180ed3b7a53223188780333b",
              "score": 0.621643058764516,
              "passageIds": []
            },
            {
              "chunkId": "61d40d0aaeafc57ea4d44a639f18abe86ebc887faa636eb22fda36d2eb850a0d",
              "score": 0.6191848405239163,
              "passageIds": []
            },
            {
              "chunkId": "0f201adbc9b89ee844472a289a94a1b9b785197c2dc33a2553fbb2de0c536212",
              "score": 0.6185387321576498,
              "passageIds": []
            },
            {
              "chunkId": "87e56ec791c3e0aa4b6a982c36df6a618a79e1d69091a45ff4ebd489fe746332",
              "score": 0.6176574418966576,
              "passageIds": ["myeloma"]
            },
            {
              "chunkId": "7494216ac06586949bc1e865613ea533491ecb4498ee361af9fa3383dd596ef6",
              "score": 0.6170098705867504,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-gfr-table",
          "retrievalMs": 1.0329649999912363,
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
              "recall": 0,
              "precision": 0,
              "mrr": 0,
              "ndcg": 0,
              "spanCoverageRecall": 0
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.2,
              "mrr": 0.25,
              "ndcg": 0.43067655807339306,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.1,
              "mrr": 0.25,
              "ndcg": 0.43067655807339306,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "b42a34e459caf1066424c38493b005082d87b24ddf211844573c0ea25ce10282",
              "score": 0.7665312315338321,
              "passageIds": ["stage3-ranges"]
            },
            {
              "chunkId": "4ccfd063bdeff5ed4702f9a3f08bd7bb4f84d51a7e3a8fc419f92d6ed4d40000",
              "score": 0.750506399500489,
              "passageIds": []
            },
            {
              "chunkId": "7478b021755b26a565d53f4319e587d53290ea6a431fb1e7cd639432ba166d34",
              "score": 0.717291243131679,
              "passageIds": ["diabetes-condition"]
            },
            {
              "chunkId": "e7f26034dd1db20703cd0d4289de2da6bd59deec093f0e4d73925a209f31ed59",
              "score": 0.6930700958790095,
              "passageIds": ["gfr-table", "albumin-table"]
            },
            {
              "chunkId": "7494216ac06586949bc1e865613ea533491ecb4498ee361af9fa3383dd596ef6",
              "score": 0.6920403492719108,
              "passageIds": []
            },
            {
              "chunkId": "ed048111c17d2495fcca76a2f08287da1f06e6dfb9b9f16b5cfdfe46c9cf0b13",
              "score": 0.6898093833262077,
              "passageIds": []
            },
            {
              "chunkId": "b5ccd063ece6aa388031b248e773087cc16772f8552bd12f25cd9baf2850925f",
              "score": 0.6865865882092527,
              "passageIds": []
            },
            {
              "chunkId": "0b2c3b82c52222ef7af92194cac8cf3c8a88998219d8ed2b2bc8edda81697823",
              "score": 0.6828508047663643,
              "passageIds": []
            },
            {
              "chunkId": "cccbc30689c5c580101e5bdb8a3451fc5568a901b87b3fb43cc53b8bcfa869f0",
              "score": 0.680996499148917,
              "passageIds": []
            },
            {
              "chunkId": "ba11e57a9f18f43be2532c756f08273fb6ada0adad0af3a2357d4df8ccd2d6ac",
              "score": 0.670563892118937,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-hypertension-cycle",
          "retrievalMs": 1.0630950000195298,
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
              "chunkId": "1f6e30daf55a232ae0e8dd8da2627d34b75fd55d3338501c0334362ed832f454",
              "score": 0.7707754615420922,
              "passageIds": ["hypertension-cycle"]
            },
            {
              "chunkId": "48433e6f62522c9efdd82dbf51e97a6f4f2568c5ac922cc55e709e72f46fe12f",
              "score": 0.7020805652479248,
              "passageIds": []
            },
            {
              "chunkId": "30dcfd092d486589edde96381f63ba30bab75ab353f4df8b54213e070d546b3b",
              "score": 0.6988811754873037,
              "passageIds": []
            },
            {
              "chunkId": "07b329ae0642c76256b8eb8ae7541fce48f98105e2f8493b6aa1f39b968420d7",
              "score": 0.6872824133737745,
              "passageIds": ["glucose-albumin"]
            },
            {
              "chunkId": "85fb6dfd826885d300a13046e42fe4615ed9523b24df1e1057d0be00f875acc5",
              "score": 0.6846480960518991,
              "passageIds": []
            },
            {
              "chunkId": "99fb31f7bbe6d06cd9f87199ac9ca85f1e8d7d0896c1205b996b2dfa825ccc93",
              "score": 0.6748310363682555,
              "passageIds": []
            },
            {
              "chunkId": "4fae54ff0dd8c9223e0f917b918d0f9071b795bf6e07df6a7561b851b4138945",
              "score": 0.672749422893932,
              "passageIds": []
            },
            {
              "chunkId": "ba11e57a9f18f43be2532c756f08273fb6ada0adad0af3a2357d4df8ccd2d6ac",
              "score": 0.6653176800217306,
              "passageIds": []
            },
            {
              "chunkId": "cccbc30689c5c580101e5bdb8a3451fc5568a901b87b3fb43cc53b8bcfa869f0",
              "score": 0.6643180945577655,
              "passageIds": []
            },
            {
              "chunkId": "61a25bb8416fee917f6687b6ceec0b77807ef69d1002f2419b4dedf026d5e4c7",
              "score": 0.6624022577660446,
              "passageIds": ["tin-distinction"]
            }
          ]
        },
        {
          "questionId": "development-myeloma",
          "retrievalMs": 1.0639519999967888,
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
              "chunkId": "87e56ec791c3e0aa4b6a982c36df6a618a79e1d69091a45ff4ebd489fe746332",
              "score": 0.8149176064739115,
              "passageIds": ["myeloma"]
            },
            {
              "chunkId": "61a25bb8416fee917f6687b6ceec0b77807ef69d1002f2419b4dedf026d5e4c7",
              "score": 0.6643688919474188,
              "passageIds": ["tin-distinction"]
            },
            {
              "chunkId": "c0f203b2ef6bd57a1eceaf4020fa948d9f08c7fb5d09c76242d58b05df03da09",
              "score": 0.6636180742000475,
              "passageIds": []
            },
            {
              "chunkId": "30dcfd092d486589edde96381f63ba30bab75ab353f4df8b54213e070d546b3b",
              "score": 0.661403995434404,
              "passageIds": []
            },
            {
              "chunkId": "7478b021755b26a565d53f4319e587d53290ea6a431fb1e7cd639432ba166d34",
              "score": 0.6575432425444293,
              "passageIds": ["diabetes-condition"]
            },
            {
              "chunkId": "07b329ae0642c76256b8eb8ae7541fce48f98105e2f8493b6aa1f39b968420d7",
              "score": 0.6527734809581403,
              "passageIds": ["glucose-albumin"]
            },
            {
              "chunkId": "0b2c3b82c52222ef7af92194cac8cf3c8a88998219d8ed2b2bc8edda81697823",
              "score": 0.6327584819515794,
              "passageIds": []
            },
            {
              "chunkId": "bfe56b4173a589c25a5585378566958986f75382564f7b5b9a3f33843c846305",
              "score": 0.6286954395531178,
              "passageIds": ["stage4-electrolytes"]
            },
            {
              "chunkId": "7494216ac06586949bc1e865613ea533491ecb4498ee361af9fa3383dd596ef6",
              "score": 0.6280496730595564,
              "passageIds": []
            },
            {
              "chunkId": "5a1dd1592c2ea6c6fcf8ef5156229caf0d883a60a53eac7de113660a1d2e6e9e",
              "score": 0.622870490940039,
              "passageIds": ["complications-table"]
            }
          ]
        },
        {
          "questionId": "development-stage3-ranges",
          "retrievalMs": 1.0498030000017025,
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
              "chunkId": "b42a34e459caf1066424c38493b005082d87b24ddf211844573c0ea25ce10282",
              "score": 0.7361004328775748,
              "passageIds": ["stage3-ranges"]
            },
            {
              "chunkId": "4ccfd063bdeff5ed4702f9a3f08bd7bb4f84d51a7e3a8fc419f92d6ed4d40000",
              "score": 0.7034705824683147,
              "passageIds": []
            },
            {
              "chunkId": "b5ccd063ece6aa388031b248e773087cc16772f8552bd12f25cd9baf2850925f",
              "score": 0.6704605174890784,
              "passageIds": []
            },
            {
              "chunkId": "7478b021755b26a565d53f4319e587d53290ea6a431fb1e7cd639432ba166d34",
              "score": 0.6634515995851537,
              "passageIds": ["diabetes-condition"]
            },
            {
              "chunkId": "7494216ac06586949bc1e865613ea533491ecb4498ee361af9fa3383dd596ef6",
              "score": 0.6567905330765126,
              "passageIds": []
            },
            {
              "chunkId": "3d59afab6f5afa7328f494bb19543bcadbf9bdc92f9bb855adfb417c3d2f324d",
              "score": 0.6557717991678277,
              "passageIds": []
            },
            {
              "chunkId": "ed048111c17d2495fcca76a2f08287da1f06e6dfb9b9f16b5cfdfe46c9cf0b13",
              "score": 0.6547045612089794,
              "passageIds": []
            },
            {
              "chunkId": "cccbc30689c5c580101e5bdb8a3451fc5568a901b87b3fb43cc53b8bcfa869f0",
              "score": 0.6502271147661218,
              "passageIds": []
            },
            {
              "chunkId": "e7f26034dd1db20703cd0d4289de2da6bd59deec093f0e4d73925a209f31ed59",
              "score": 0.6476771924545133,
              "passageIds": ["gfr-table", "albumin-table"]
            },
            {
              "chunkId": "99fb31f7bbe6d06cd9f87199ac9ca85f1e8d7d0896c1205b996b2dfa825ccc93",
              "score": 0.646685198877511,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-complications-table",
          "retrievalMs": 1.9463809999870136,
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
              "mrr": 0.3333333333333333,
              "ndcg": 0.5,
              "spanCoverageRecall": 1
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.2,
              "mrr": 0.3333333333333333,
              "ndcg": 0.5,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.1,
              "mrr": 0.3333333333333333,
              "ndcg": 0.5,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "f18e960db90cd611a1fbd442cc6a0be8eb1fb4e1056b1e006abd0b70a3cf3230",
              "score": 0.6705197622474827,
              "passageIds": []
            },
            {
              "chunkId": "3d59afab6f5afa7328f494bb19543bcadbf9bdc92f9bb855adfb417c3d2f324d",
              "score": 0.6590940910768278,
              "passageIds": []
            },
            {
              "chunkId": "5a1dd1592c2ea6c6fcf8ef5156229caf0d883a60a53eac7de113660a1d2e6e9e",
              "score": 0.6447900592926634,
              "passageIds": ["complications-table"]
            },
            {
              "chunkId": "1fa396baa79e002d50ca0e9b6cd070868ab6f840dcf844644449f2aaeec9cd36",
              "score": 0.6064003003984814,
              "passageIds": []
            },
            {
              "chunkId": "b42a34e459caf1066424c38493b005082d87b24ddf211844573c0ea25ce10282",
              "score": 0.6003720005781213,
              "passageIds": ["stage3-ranges"]
            },
            {
              "chunkId": "0c34bcdb4c42da00c5498df2a7f8392d63b6de43236425b50bcced1246d1d04f",
              "score": 0.5870857281742099,
              "passageIds": []
            },
            {
              "chunkId": "3cdb6c555b16cf351b6ffc9cd2fb52c8e43d174416f3f514263edd80995da5d1",
              "score": 0.5870857281742099,
              "passageIds": []
            },
            {
              "chunkId": "9109799514482443818bd33ea5bf2800ab29606b1f7dd347d768bff659dc5b58",
              "score": 0.5870857281742099,
              "passageIds": []
            },
            {
              "chunkId": "a187bc566cc1d3cb0fd2860bc29205860cb63389855142e8065adf155be1a6da",
              "score": 0.5870857281742099,
              "passageIds": []
            },
            {
              "chunkId": "efaeae951b4f44cb20966d3b74f66ea67a0c59a86a87cc174503ff7919dd38ce",
              "score": 0.5870857281742099,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-ptf-uncertainty",
          "retrievalMs": 1.3817050000070594,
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
              "chunkId": "0eeae4b7c93b5437521483b2416990322b2944bb9023786fd72f76bd8ecff8df",
              "score": 0.7247187092482005,
              "passageIds": ["ptf-uncertainty"]
            },
            {
              "chunkId": "fe4279c159a98d3039a6a098dbce2ea87dd9cf28dd049cdb81eb441dea014d74",
              "score": 0.7176920126874117,
              "passageIds": []
            },
            {
              "chunkId": "bcdd7289012d54b3639cd7780acdbbc8448e11cb42e3cea7c2017aeb2845e15d",
              "score": 0.7156104728857122,
              "passageIds": []
            },
            {
              "chunkId": "5b1186ce7520a4205f55cb126a056e5c772876d1dc29dd2a834bf6a2ee44416e",
              "score": 0.7059680322841347,
              "passageIds": []
            },
            {
              "chunkId": "f3719a7824e15f7f358a54c7a6c02488bcfa00d81f5f3cb6880e4ac66992226c",
              "score": 0.6965807473885532,
              "passageIds": []
            },
            {
              "chunkId": "7494216ac06586949bc1e865613ea533491ecb4498ee361af9fa3383dd596ef6",
              "score": 0.6911329522983911,
              "passageIds": []
            },
            {
              "chunkId": "0c34bcdb4c42da00c5498df2a7f8392d63b6de43236425b50bcced1246d1d04f",
              "score": 0.6852889052436295,
              "passageIds": []
            },
            {
              "chunkId": "3cdb6c555b16cf351b6ffc9cd2fb52c8e43d174416f3f514263edd80995da5d1",
              "score": 0.6852889052436295,
              "passageIds": []
            },
            {
              "chunkId": "9109799514482443818bd33ea5bf2800ab29606b1f7dd347d768bff659dc5b58",
              "score": 0.6852889052436295,
              "passageIds": []
            },
            {
              "chunkId": "a187bc566cc1d3cb0fd2860bc29205860cb63389855142e8065adf155be1a6da",
              "score": 0.6852889052436295,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-herb-animal-model",
          "retrievalMs": 1.8061809999926481,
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
              "chunkId": "9062717293674c32ecacc2e6776f0f4462831ec1ddda5f580eba6794b5623113",
              "score": 0.6425760841217412,
              "passageIds": []
            },
            {
              "chunkId": "6410cc250843f8f21cb35309d39bef41dc5922be86f4208bdaf9e808ed71facd",
              "score": 0.6365143282566602,
              "passageIds": ["herb-animal-model"]
            },
            {
              "chunkId": "9f3d147b1c47a6773b42f82aea67e88db2263b22c04bcf9641ec6446aefbb49e",
              "score": 0.6351084296243469,
              "passageIds": []
            },
            {
              "chunkId": "c769fbf72ed3bac717d679457ac26cec479a9c9b39044ad2cf11f2478e35c618",
              "score": 0.6110172186926501,
              "passageIds": []
            },
            {
              "chunkId": "e0edb1c483c32cc6c052cdfaac702ecb13870d56d3630da85c6d4d98de235fa1",
              "score": 0.6086452928593231,
              "passageIds": []
            },
            {
              "chunkId": "2e52ede605fac8e89de77cc61de37ee830dbaa26bba652e21389e29d836f319f",
              "score": 0.5955292408285722,
              "passageIds": ["herb-safety"]
            },
            {
              "chunkId": "29bbe6317391c5c68486c46df72c3d207ff15e76b6f7be75981695d439d41432",
              "score": 0.5865953011572076,
              "passageIds": []
            },
            {
              "chunkId": "bcdd7289012d54b3639cd7780acdbbc8448e11cb42e3cea7c2017aeb2845e15d",
              "score": 0.5722909594114878,
              "passageIds": []
            },
            {
              "chunkId": "0f201adbc9b89ee844472a289a94a1b9b785197c2dc33a2553fbb2de0c536212",
              "score": 0.5721771676603897,
              "passageIds": []
            },
            {
              "chunkId": "bf83b3570e6b15ed89ad842ef84ddf0e0ef59049d989cf3d717ad82879ecc844",
              "score": 0.5690908309849331,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-rrt-modalities",
          "retrievalMs": 1.6806099999812432,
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
              "chunkId": "2880bd01cfdd576de8c326abdeb1382576d0e0f2fb1fe208832a4c65c2eafd23",
              "score": 0.6337280941339867,
              "passageIds": ["rrt-modalities"]
            },
            {
              "chunkId": "914972a45a6fe1f9fcf0886c1de93c267a28bd47a3fec2dc6b7396a27504baaa",
              "score": 0.5404252541571484,
              "passageIds": []
            },
            {
              "chunkId": "ed14fdddf457aca08c7a3b928a25eaa360e11ce16b1acca6db0322b7ccdeae95",
              "score": 0.5372144611059217,
              "passageIds": []
            },
            {
              "chunkId": "7a4f83be7e11b51c3937523e323b68286efdf9a388e00ec7d9b359c1445f3df2",
              "score": 0.5304707945449663,
              "passageIds": []
            },
            {
              "chunkId": "1fa396baa79e002d50ca0e9b6cd070868ab6f840dcf844644449f2aaeec9cd36",
              "score": 0.5272790638431214,
              "passageIds": []
            },
            {
              "chunkId": "dbce05768932298cb33d9ed8bacca783aa311ad860215556f7e9624c6bd31a87",
              "score": 0.5138181893453496,
              "passageIds": []
            },
            {
              "chunkId": "3d59afab6f5afa7328f494bb19543bcadbf9bdc92f9bb855adfb417c3d2f324d",
              "score": 0.5127055913855276,
              "passageIds": []
            },
            {
              "chunkId": "f3719a7824e15f7f358a54c7a6c02488bcfa00d81f5f3cb6880e4ac66992226c",
              "score": 0.5092299950163931,
              "passageIds": []
            },
            {
              "chunkId": "0c34bcdb4c42da00c5498df2a7f8392d63b6de43236425b50bcced1246d1d04f",
              "score": 0.5067908088615594,
              "passageIds": []
            },
            {
              "chunkId": "3cdb6c555b16cf351b6ffc9cd2fb52c8e43d174416f3f514263edd80995da5d1",
              "score": 0.5067908088615594,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-capd-adult",
          "retrievalMs": 1.9098809999995865,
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
              "recall": 0,
              "precision": 0,
              "mrr": 0,
              "ndcg": 0,
              "spanCoverageRecall": 0
            },
            {
              "k": 5,
              "recall": 0,
              "precision": 0,
              "mrr": 0,
              "ndcg": 0,
              "spanCoverageRecall": 0
            },
            {
              "k": 10,
              "recall": 0,
              "precision": 0,
              "mrr": 0,
              "ndcg": 0,
              "spanCoverageRecall": 0
            }
          ],
          "top": [
            {
              "chunkId": "d08fd99dc7a2f997e4b35d401d38d142e0af594f9efbcd80e290a3c83945214f",
              "score": 0.5723843641301171,
              "passageIds": []
            },
            {
              "chunkId": "fe4279c159a98d3039a6a098dbce2ea87dd9cf28dd049cdb81eb441dea014d74",
              "score": 0.5575656518360204,
              "passageIds": []
            },
            {
              "chunkId": "77d1d6072f25cbc6e7c9bc3dcdae6b8a2f0c7ba3af2731f33371766b9763bef8",
              "score": 0.550835709870582,
              "passageIds": []
            },
            {
              "chunkId": "435b50cce54db428090247765a0d9b8914f4db1a21a027b8e1499058e76291dc",
              "score": 0.5486221299751733,
              "passageIds": []
            },
            {
              "chunkId": "85fb6dfd826885d300a13046e42fe4615ed9523b24df1e1057d0be00f875acc5",
              "score": 0.5485763789380952,
              "passageIds": []
            },
            {
              "chunkId": "f24160568882046aac74a47c2cf054ce5c5abbeb2465a047624db89d915c730e",
              "score": 0.5485301843588941,
              "passageIds": []
            },
            {
              "chunkId": "7494216ac06586949bc1e865613ea533491ecb4498ee361af9fa3383dd596ef6",
              "score": 0.546527251157084,
              "passageIds": []
            },
            {
              "chunkId": "e7f26034dd1db20703cd0d4289de2da6bd59deec093f0e4d73925a209f31ed59",
              "score": 0.5433510680300994,
              "passageIds": ["gfr-table", "albumin-table"]
            },
            {
              "chunkId": "ed14fdddf457aca08c7a3b928a25eaa360e11ce16b1acca6db0322b7ccdeae95",
              "score": 0.54281178650328,
              "passageIds": []
            },
            {
              "chunkId": "ed048111c17d2495fcca76a2f08287da1f06e6dfb9b9f16b5cfdfe46c9cf0b13",
              "score": 0.5331913221145667,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-activity-limits",
          "retrievalMs": 1.9908759999962058,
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
              "mrr": 0.3333333333333333,
              "ndcg": 0.5,
              "spanCoverageRecall": 1
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.2,
              "mrr": 0.3333333333333333,
              "ndcg": 0.5,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.1,
              "mrr": 0.3333333333333333,
              "ndcg": 0.5,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "7494216ac06586949bc1e865613ea533491ecb4498ee361af9fa3383dd596ef6",
              "score": 0.7098700291223643,
              "passageIds": []
            },
            {
              "chunkId": "cccbc30689c5c580101e5bdb8a3451fc5568a901b87b3fb43cc53b8bcfa869f0",
              "score": 0.7056369125644469,
              "passageIds": []
            },
            {
              "chunkId": "6f0c6661cacbd32f77038ccb9c0aaa56114d4912766c6136b1a05c8dff3e6044",
              "score": 0.6999003866436846,
              "passageIds": ["activity-limits", "palliative-eligibility"]
            },
            {
              "chunkId": "ed14fdddf457aca08c7a3b928a25eaa360e11ce16b1acca6db0322b7ccdeae95",
              "score": 0.6850227951730216,
              "passageIds": []
            },
            {
              "chunkId": "b42a34e459caf1066424c38493b005082d87b24ddf211844573c0ea25ce10282",
              "score": 0.6798677745580147,
              "passageIds": ["stage3-ranges"]
            },
            {
              "chunkId": "ed048111c17d2495fcca76a2f08287da1f06e6dfb9b9f16b5cfdfe46c9cf0b13",
              "score": 0.6759157264429801,
              "passageIds": []
            },
            {
              "chunkId": "7478b021755b26a565d53f4319e587d53290ea6a431fb1e7cd639432ba166d34",
              "score": 0.6622105015726539,
              "passageIds": ["diabetes-condition"]
            },
            {
              "chunkId": "bfe56b4173a589c25a5585378566958986f75382564f7b5b9a3f33843c846305",
              "score": 0.6618896504892862,
              "passageIds": ["stage4-electrolytes"]
            },
            {
              "chunkId": "f18e960db90cd611a1fbd442cc6a0be8eb1fb4e1056b1e006abd0b70a3cf3230",
              "score": 0.6613837326569642,
              "passageIds": []
            },
            {
              "chunkId": "dc391e5ed7aa6b7416ee4f15dae2078be6bcae7175de3351c632422c920c6309",
              "score": 0.6601202027897002,
              "passageIds": []
            }
          ]
        },
        {
          "questionId": "development-related-rrt-capd",
          "retrievalMs": 1.7795379999733996,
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
              "mrr": 0.5,
              "ndcg": 0.38685280723454163,
              "spanCoverageRecall": 0.5
            },
            {
              "k": 5,
              "recall": 1,
              "precision": 0.4,
              "mrr": 0.5,
              "ndcg": 0.6509209298071326,
              "spanCoverageRecall": 1
            },
            {
              "k": 10,
              "recall": 1,
              "precision": 0.2,
              "mrr": 0.5,
              "ndcg": 0.6509209298071326,
              "spanCoverageRecall": 1
            }
          ],
          "top": [
            {
              "chunkId": "f24160568882046aac74a47c2cf054ce5c5abbeb2465a047624db89d915c730e",
              "score": 0.6741653206294618,
              "passageIds": []
            },
            {
              "chunkId": "2880bd01cfdd576de8c326abdeb1382576d0e0f2fb1fe208832a4c65c2eafd23",
              "score": 0.6724978680711206,
              "passageIds": ["rrt-modalities"]
            },
            {
              "chunkId": "ed14fdddf457aca08c7a3b928a25eaa360e11ce16b1acca6db0322b7ccdeae95",
              "score": 0.6690804392339237,
              "passageIds": []
            },
            {
              "chunkId": "c720d6f9dc83028ba079ece8ddeb653baae3965ec059dba6c35bde99435d3018",
              "score": 0.664598315183726,
              "passageIds": ["pd-involvement", "capd-adult"]
            },
            {
              "chunkId": "d08fd99dc7a2f997e4b35d401d38d142e0af594f9efbcd80e290a3c83945214f",
              "score": 0.656537324761394,
              "passageIds": []
            },
            {
              "chunkId": "48433e6f62522c9efdd82dbf51e97a6f4f2568c5ac922cc55e709e72f46fe12f",
              "score": 0.6550296916007624,
              "passageIds": []
            },
            {
              "chunkId": "7494216ac06586949bc1e865613ea533491ecb4498ee361af9fa3383dd596ef6",
              "score": 0.6543631508755147,
              "passageIds": []
            },
            {
              "chunkId": "d4101e2b67d4087b5c661333589428490151fe98ed2ccd257a3982f8e572b588",
              "score": 0.6475705542331058,
              "passageIds": []
            },
            {
              "chunkId": "ed048111c17d2495fcca76a2f08287da1f06e6dfb9b9f16b5cfdfe46c9cf0b13",
              "score": 0.6426691419309989,
              "passageIds": []
            },
            {
              "chunkId": "dc391e5ed7aa6b7416ee4f15dae2078be6bcae7175de3351c632422c920c6309",
              "score": 0.6426476945585685,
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
          "recall": 0.7916666666666666,
          "precision": 0.2777777777777778,
          "mrr": 0.6388888888888888,
          "ndcg": 0.6681485467338333,
          "spanCoverageRecall": 0.7916666666666666
        },
        {
          "k": 5,
          "recall": 0.9166666666666666,
          "precision": 0.19999999999999998,
          "mrr": 0.6597222222222222,
          "ndcg": 0.7260439367876653,
          "spanCoverageRecall": 0.9166666666666666
        },
        {
          "k": 10,
          "recall": 0.9166666666666666,
          "precision": 0.09999999999999999,
          "mrr": 0.6597222222222222,
          "ndcg": 0.7260439367876653,
          "spanCoverageRecall": 0.9166666666666666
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
      "embeddingMs": 22891.113302000675,
      "elapsedMs": 24650.374765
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
