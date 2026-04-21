import { register } from '../router.js';
import * as core from '../../core/drawing.js';

function parsePoints(opts) {
  if (opts.points) {
    return JSON.parse(opts.points);
  }

  const points = [];
  if (opts.time !== undefined || opts.price !== undefined) {
    if (opts.time === undefined || opts.price === undefined) {
      throw new Error('Both --time and --price are required when using legacy point flags.');
    }
    points.push({ time: Number(opts.time), price: Number(opts.price) });
  }
  if (opts.time2 !== undefined || opts.price2 !== undefined) {
    if (opts.time2 === undefined || opts.price2 === undefined) {
      throw new Error('Both --time2 and --price2 are required when using legacy second-point flags.');
    }
    points.push({ time: Number(opts.time2), price: Number(opts.price2) });
  }
  return points;
}

function drawPreset(shape, opts) {
  return core.drawShape({
    shape,
    points: parsePoints(opts),
    overrides: opts.overrides,
    text: opts.text,
  });
}

register('draw', {
  description: 'Drawing tools (shape, fib, elliott-impulse, elliott-correction, long-position, short-position, list, get, remove, clear)',
  subcommands: new Map([
    ['shape', {
      description: 'Draw a shape on the chart',
      options: {
        type: { type: 'string', short: 't', description: `Shape type: ${Object.keys(core.DRAWING_SHAPE_SPECS).join(', ')}` },
        points: { type: 'string', description: 'JSON array of points, e.g. \'[{"time":1710000000,"price":5200},{"time":1710003600,"price":5300}]\'' },
        price: { type: 'string', short: 'p', description: 'Legacy first point price' },
        time: { type: 'string', description: 'Legacy first point unix timestamp' },
        price2: { type: 'string', description: 'Legacy second point price' },
        time2: { type: 'string', description: 'Legacy second point unix timestamp' },
        text: { type: 'string', description: 'Text content (for text shapes)' },
        overrides: { type: 'string', description: 'JSON style overrides' },
      },
      handler: (opts) => {
        const points = parsePoints(opts);
        return core.drawShape({
          shape: opts.type || 'horizontal_line',
          points,
          overrides: opts.overrides,
          text: opts.text,
        });
      },
    }],
    ['fib', {
      description: 'Draw a Fibonacci retracement',
      options: {
        points: { type: 'string', description: 'JSON array with exactly two points' },
        price: { type: 'string', short: 'p', description: 'Legacy first point price' },
        time: { type: 'string', description: 'Legacy first point unix timestamp' },
        price2: { type: 'string', description: 'Legacy second point price' },
        time2: { type: 'string', description: 'Legacy second point unix timestamp' },
        overrides: { type: 'string', description: 'JSON style overrides' },
      },
      handler: (opts) => drawPreset('fib_retracement', opts),
    }],
    ['elliott-impulse', {
      description: 'Draw an Elliott impulse wave',
      options: {
        points: { type: 'string', description: 'JSON array with exactly six points' },
        overrides: { type: 'string', description: 'JSON style overrides' },
      },
      handler: (opts) => drawPreset('elliott_impulse_wave', opts),
    }],
    ['elliott-correction', {
      description: 'Draw an Elliott correction',
      options: {
        points: { type: 'string', description: 'JSON array with exactly four points' },
        overrides: { type: 'string', description: 'JSON style overrides' },
      },
      handler: (opts) => drawPreset('elliott_correction', opts),
    }],
    ['long-position', {
      description: 'Draw a long position box',
      options: {
        points: { type: 'string', description: 'JSON array with exactly two points' },
        price: { type: 'string', short: 'p', description: 'Legacy first point price' },
        time: { type: 'string', description: 'Legacy first point unix timestamp' },
        price2: { type: 'string', description: 'Legacy second point price' },
        time2: { type: 'string', description: 'Legacy second point unix timestamp' },
        overrides: { type: 'string', description: 'JSON style overrides' },
      },
      handler: (opts) => drawPreset('long_position', opts),
    }],
    ['short-position', {
      description: 'Draw a short position box',
      options: {
        points: { type: 'string', description: 'JSON array with exactly two points' },
        price: { type: 'string', short: 'p', description: 'Legacy first point price' },
        time: { type: 'string', description: 'Legacy first point unix timestamp' },
        price2: { type: 'string', description: 'Legacy second point price' },
        time2: { type: 'string', description: 'Legacy second point unix timestamp' },
        overrides: { type: 'string', description: 'JSON style overrides' },
      },
      handler: (opts) => drawPreset('short_position', opts),
    }],
    ['list', {
      description: 'List all drawings on the chart',
      handler: () => core.listDrawings(),
    }],
    ['get', {
      description: 'Get properties of a drawing',
      handler: (opts, positionals) => core.getProperties({ entity_id: positionals[0] }),
    }],
    ['remove', {
      description: 'Remove a drawing by entity ID',
      handler: (opts, positionals) => core.removeOne({ entity_id: positionals[0] }),
    }],
    ['clear', {
      description: 'Remove all drawings',
      handler: () => core.clearAll(),
    }],
  ]),
});
