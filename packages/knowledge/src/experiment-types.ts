import { z } from 'zod';
import { registrationSchema } from './types.ts';
export const corpusSchema = z.object({
  version: z.string().min(1),
  reviewStatus: z.literal('developer-reviewed-not-clinical'),
  sources: z
    .array(
      z.object({
        id: z.string().regex(/^[a-z0-9-]+$/),
        file: z.string(),
        sha256: z.string().regex(/^[a-f0-9]{64}$/),
        metadata: registrationSchema,
      }),
    )
    .min(1)
    .max(5),
  passages: z
    .array(
      z.object({
        id: z.string(),
        source: z.string(),
        page: z.number().int().positive(),
        quote: z.string().min(1),
        qualifier: z.string().optional(),
      }),
    )
    .min(1),
  questions: z
    .array(
      z.object({
        id: z.string(),
        split: z.enum(['development', 'held-out']),
        query: z.string().min(1),
        relevant: z
          .array(
            z.object({
              passageId: z.string(),
              relevance: z.number().int().min(1).max(3),
            }),
          )
          .min(1),
      }),
    )
    .min(2),
});
