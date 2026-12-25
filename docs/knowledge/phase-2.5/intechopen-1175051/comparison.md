# IntechOpen 1175051: exploratory local BGE comparison

Chronic Kidney Disease: Etiology, Pathophysiology, and Management Strategies to Increase Quality of Life. DOI 10.5772/intechopen.1005083. CC BY 3.0; attribution in corpus metadata.

24 candidate questions: 12 development, 12 held-out. Source spans are verified; independent human review remains pending. These results measure source retrieval and preservation, not clinical accuracy.

## development

| Strategy                     |                            R@1 |   R@3 |   R@5 |  R@10 |   P@5 | MRR@10 | nDCG@10 | Union R@10 | Qualifier containment |
| ---------------------------- | -----------------------------: | ----: | ----: | ----: | ----: | -----: | ------: | ---------: | --------------------: |
| baseline structure-bge-v1    | Failed: oversized atomic block |     — |     — |     — |     — |      — |       — |          — |                     — |
| fixed experimental-v2        |                          50.0% | 79.2% | 87.5% | 91.7% | 18.3% |  0.669 |   0.729 |      91.7% |                100.0% |
| recursive experimental-v2    |                          50.0% | 79.2% | 91.7% | 91.7% | 20.0% |  0.674 |   0.735 |      91.7% |                100.0% |
| hierarchical experimental-v2 | Failed: oversized atomic block |     — |     — |     — |     — |      — |       — |          — |                     — |
| semantic experimental-v2     | Failed: oversized atomic block |     — |     — |     — |     — |      — |       — |          — |                     — |
| hierarchical experimental-v3 |                          50.0% | 79.2% | 91.7% | 91.7% | 20.0% |  0.656 |   0.720 |      91.7% |                100.0% |
| semantic experimental-v3     |                          50.0% | 79.2% | 91.7% | 91.7% | 20.0% |  0.660 |   0.726 |      91.7% |                100.0% |

| Strategy                     | Parents / children | Raw float32 vector bytes (estimate) | Intact extracted tables | Extracted span consistency | Source character coverage | BGE inference ms | New embedded texts / cache hits | Retrieval p50 / p95 ms | Sampled Node / BGE RSS MiB |
| ---------------------------- | -----------------: | ----------------------------------: | ----------------------: | -------------------------: | ------------------------: | ---------------: | ------------------------------: | ---------------------: | -------------------------: |
| fixed experimental-v2        |            50 / 68 |                              208896 |                     3/3 |                     100.0% |                    100.0% |          27293.0 |                          80 / 0 |            0.81 / 1.34 |             122.4 / 1038.1 |
| recursive experimental-v2    |            50 / 70 |                              215040 |                     3/3 |                     100.0% |                    100.0% |          13473.9 |                         26 / 56 |            0.65 / 1.28 |             125.1 / 1056.3 |
| hierarchical experimental-v3 |            44 / 64 |                              196608 |                     3/3 |                     100.0% |                    100.0% |           9707.0 |                         19 / 57 |            0.84 / 1.06 |             123.9 / 1062.0 |
| semantic experimental-v3     |            62 / 77 |                              236544 |                     3/3 |                     100.0% |                    100.0% |          22891.1 |                       143 / 170 |           1.68 / 16.59 |             126.6 / 1060.9 |

## held-out

| Strategy                     |                            R@1 |    R@3 |    R@5 |   R@10 |   P@5 | MRR@10 | nDCG@10 | Union R@10 | Qualifier containment |
| ---------------------------- | -----------------------------: | -----: | -----: | -----: | ----: | -----: | ------: | ---------: | --------------------: |
| baseline structure-bge-v1    | Failed: oversized atomic block |      — |      — |      — |     — |      — |       — |          — |                     — |
| fixed experimental-v2        |                          62.5% |  95.8% | 100.0% | 100.0% | 21.7% |  0.833 |   0.867 |     100.0% |                100.0% |
| recursive experimental-v2    |                          50.0% |  95.8% |  95.8% | 100.0% | 20.0% |  0.736 |   0.807 |     100.0% |                100.0% |
| hierarchical experimental-v2 | Failed: oversized atomic block |      — |      — |      — |     — |      — |       — |          — |                     — |
| semantic experimental-v2     | Failed: oversized atomic block |      — |      — |      — |     — |      — |       — |          — |                     — |
| hierarchical experimental-v3 |                          79.2% | 100.0% | 100.0% | 100.0% | 21.7% |  0.917 |   0.932 |     100.0% |                100.0% |
| semantic experimental-v3     |                          87.5% | 100.0% | 100.0% | 100.0% | 21.7% |  0.958 |   0.963 |     100.0% |                100.0% |

| Strategy                     | Parents / children | Raw float32 vector bytes (estimate) | Intact extracted tables | Extracted span consistency | Source character coverage | BGE inference ms | New embedded texts / cache hits | Retrieval p50 / p95 ms | Sampled Node / BGE RSS MiB |
| ---------------------------- | -----------------: | ----------------------------------: | ----------------------: | -------------------------: | ------------------------: | ---------------: | ------------------------------: | ---------------------: | -------------------------: |
| fixed experimental-v2        |            50 / 68 |                              208896 |                     3/3 |                     100.0% |                    100.0% |          27829.2 |                          80 / 0 |            0.97 / 1.99 |             122.8 / 1038.2 |
| recursive experimental-v2    |            50 / 70 |                              215040 |                     3/3 |                     100.0% |                    100.0% |          14566.1 |                         26 / 56 |            0.69 / 1.62 |             125.0 / 1048.6 |
| hierarchical experimental-v3 |            44 / 64 |                              196608 |                     3/3 |                     100.0% |                    100.0% |           9628.0 |                         19 / 57 |            0.52 / 1.55 |             124.9 / 1060.5 |
| semantic experimental-v3     |            62 / 77 |                              236544 |                     3/3 |                     100.0% |                    100.0% |          22362.5 |                       143 / 170 |            1.10 / 7.43 |             142.3 / 1055.6 |

## Interpretation

Retain the production structure-bge-v1 default. It rejects this raw extraction safely. Review oversized source segmentation and candidate judgments before any promotion. The v3 variants are experimental and not clinician validated.

The unchanged baseline and v2 hierarchical/semantic recipes reject the 691-token cross-page prose block. Their scores are unavailable, rather than zero. V3 explicitly permits exact recursive slices of oversized prose, retains source offsets and flags every split for review; it does not split tables.

- One chapter and 24 candidate questions; no independent human adjudication
- Scores measure containment of chosen source passages, not clinical correctness
- Alternative relevant passages have not been exhaustively judged; precision is judged precision
- Source character coverage and intact tables refer to extracted text, not complete PDF layout/footnote reconstruction
- nDCG ideal is recipe-specific; compare absolute recall and span union coverage
- BGE inference timings include cache reuse and query embeddings; inspect newEmbeddedTexts and cacheHits
- Per-recipe memory is sampled with a shared persistent CPU model, not isolated cold-process peaks
- No strategy, threshold, overlap or size was tuned using held-out scores
