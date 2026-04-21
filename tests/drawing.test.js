import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DRAWING_SHAPE_SPECS,
  drawShape,
  normalizeDrawRequest,
} from '../src/core/drawing.js';

function mockDeps({ entity_id = 'entity-1', directError, uiFallback } = {}) {
  const calls = [];
  const evaluate = async (expr) => {
    calls.push(expr);
    if (expr.includes('getAllShapes')) return [];
    return undefined;
  };
  const evaluateAsync = async (expr) => {
    calls.push(expr);
    if (directError) throw new Error(directError);
    return { entity_id };
  };

  return {
    calls,
    _deps: {
      evaluate,
      evaluateAsync,
      getChartApi: async () => 'window.__chartApi',
      ...(uiFallback ? { uiFallback } : {}),
    },
  };
}

describe('drawing specs', () => {
  it('include the advanced shapes with expected point counts', () => {
    assert.deepEqual(DRAWING_SHAPE_SPECS.fib_retracement.pointCounts, [2]);
    assert.deepEqual(DRAWING_SHAPE_SPECS.elliott_impulse_wave.pointCounts, [6]);
    assert.deepEqual(DRAWING_SHAPE_SPECS.elliott_correction.pointCounts, [4]);
    assert.deepEqual(DRAWING_SHAPE_SPECS.long_position.pointCounts, [2]);
    assert.deepEqual(DRAWING_SHAPE_SPECS.short_position.pointCounts, [2]);
  });
});

describe('normalizeDrawRequest', () => {
  it('prefers points arrays and preserves validated output', () => {
    const request = normalizeDrawRequest({
      shape: 'fib_retracement',
      points: [
        { time: 1710000000, price: 100 },
        { time: 1710003600, price: 110 },
      ],
    });
    assert.equal(request.points.length, 2);
    assert.equal(request.options.shape, 'fib_retracement');
  });

  it('rejects wrong point counts for advanced shapes', () => {
    assert.throws(
      () => normalizeDrawRequest({
        shape: 'elliott_impulse_wave',
        points: [
          { time: 1, price: 1 },
          { time: 2, price: 2 },
          { time: 3, price: 3 },
        ],
      }),
      /Wrong points count/,
    );
  });

  it('requires text for text drawings', () => {
    assert.throws(
      () => normalizeDrawRequest({
        shape: 'text',
        points: [{ time: 1, price: 1 }],
      }),
      /requires non-empty text/,
    );
  });
});

describe('drawShape', () => {
  it('keeps legacy point and point2 input working', async () => {
    const { _deps } = mockDeps();
    const result = await drawShape({
      shape: 'trend_line',
      point: { time: 100, price: 50 },
      point2: { time: 200, price: 60 },
      _deps,
    });
    assert.equal(result.success, true);
    assert.equal(result.points.length, 2);
  });

  it('returns warnings when text is ignored for a non-text drawing', async () => {
    const { _deps } = mockDeps();
    const result = await drawShape({
      shape: 'fib_retracement',
      points: [
        { time: 1, price: 1 },
        { time: 2, price: 2 },
      ],
      text: 'ignored',
      _deps,
    });
    assert.equal(result.success, true);
    assert.ok(result.warnings?.[0].includes('Ignored text'));
  });

  it('returns a structured error with fallback details when direct creation fails', async () => {
    const { _deps } = mockDeps({ directError: 'shape not supported by direct API' });
    await assert.rejects(
      () => drawShape({
        shape: 'long_position',
        points: [
          { time: 1, price: 100 },
          { time: 2, price: 105 },
        ],
        _deps,
      }),
      (err) => {
        assert.equal(err.code, 'DRAWING_CREATE_FAILED');
        assert.equal(err.details.shape, 'long_position');
        assert.equal(err.details.fallback.available, false);
        return true;
      },
    );
  });

  it('returns a successful fallback result when a UI fallback succeeds', async () => {
    const { _deps } = mockDeps({
      directError: 'direct path failed',
      uiFallback: async () => ({
        success: true,
        entity_id: 'ui-fallback-entity',
        method: 'mock-ui',
      }),
    });
    const result = await drawShape({
      shape: 'short_position',
      points: [
        { time: 1, price: 100 },
        { time: 2, price: 95 },
      ],
      _deps,
    });
    assert.equal(result.success, true);
    assert.equal(result.fallback_used, true);
    assert.equal(result.entity_id, 'ui-fallback-entity');
  });
});
