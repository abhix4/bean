import { it, expect } from 'vitest';
import { LocalBge } from '../../scripts/knowledge/bge';
it.skipIf(process.env.BEAN_BGE_TEST !== '1')(
  'uses real pinned offline BGE vectors and ranks related software text first',
  async () => {
    const model = new LocalBge('services/document-parser/.venv/bin/python');
    try {
      const rows = await model.embed([
        'Blue widgets require cool storage.',
        'Red widgets require dry storage.',
        'Where should a blue widget be stored?',
      ]);
      expect(rows).toHaveLength(3);
      expect(rows[0]).toHaveLength(768);
      expect(Math.hypot(...rows[0])).toBeCloseTo(1, 5);
      const dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i], 0);
      expect(dot(rows[2], rows[0])).toBeGreaterThan(dot(rows[2], rows[1]));
      expect(model.peakRssBytes).toBeLessThan(3 * 1024 ** 3);
    } finally {
      model.close();
    }
  },
  120000,
);
