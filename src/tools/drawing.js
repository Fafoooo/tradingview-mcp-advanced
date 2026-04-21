import { z } from 'zod';
import { jsonResult } from './_format.js';
import * as core from '../core/drawing.js';

const pointSchema = z.object({
  time: z.coerce.number().describe('Unix timestamp in seconds'),
  price: z.coerce.number().describe('Price value'),
});

function drawingErrorPayload(err) {
  return {
    ...(err?.details && typeof err.details === 'object' ? err.details : {}),
    success: false,
    error: err.message,
  };
}

async function runDrawing(handler) {
  try {
    return jsonResult(await handler());
  } catch (err) {
    return jsonResult(drawingErrorPayload(err), true);
  }
}

export function registerDrawingTools(server) {
  server.tool('draw_shape', 'Draw a supported TradingView shape using explicit points. Legacy point/point2 input is still accepted.', {
    shape: z.string().describe(`Shape type: ${Object.keys(core.DRAWING_SHAPE_SPECS).join(', ')}`),
    points: z.array(pointSchema).optional().describe('Preferred drawing input: [{ time, price }, ...]'),
    point: pointSchema.optional().describe('Legacy single point input'),
    point2: pointSchema.optional().describe('Legacy second point input'),
    overrides: z.string().optional().describe('JSON string of style overrides'),
    text: z.string().optional().describe('Text content for text drawings'),
  }, async ({ shape, points, point, point2, overrides, text }) => runDrawing(
    () => core.drawShape({ shape, points, point, point2, overrides, text }),
  ));

  server.tool('draw_fibonacci_retracement', 'Draw a Fibonacci retracement using two priced points.', {
    points: z.array(pointSchema).length(2).describe('Exactly two points: anchor and extension'),
    overrides: z.string().optional().describe('Optional JSON string of TradingView overrides'),
  }, async ({ points, overrides }) => runDrawing(
    () => core.drawShape({ shape: 'fib_retracement', points, overrides }),
  ));

  server.tool('draw_elliott_impulse_wave', 'Draw an Elliott impulse wave using six priced points.', {
    points: z.array(pointSchema).length(6).describe('Exactly six points covering the full impulse structure'),
    overrides: z.string().optional().describe('Optional JSON string of TradingView overrides'),
  }, async ({ points, overrides }) => runDrawing(
    () => core.drawShape({ shape: 'elliott_impulse_wave', points, overrides }),
  ));

  server.tool('draw_elliott_correction', 'Draw an Elliott correction using four priced points.', {
    points: z.array(pointSchema).length(4).describe('Exactly four points covering the corrective structure'),
    overrides: z.string().optional().describe('Optional JSON string of TradingView overrides'),
  }, async ({ points, overrides }) => runDrawing(
    () => core.drawShape({ shape: 'elliott_correction', points, overrides }),
  ));

  server.tool('draw_long_position', 'Draw a long-position risk box using two priced points.', {
    points: z.array(pointSchema).length(2).describe('Exactly two points defining the position box'),
    overrides: z.string().optional().describe('Optional JSON string of TradingView overrides'),
  }, async ({ points, overrides }) => runDrawing(
    () => core.drawShape({ shape: 'long_position', points, overrides }),
  ));

  server.tool('draw_short_position', 'Draw a short-position risk box using two priced points.', {
    points: z.array(pointSchema).length(2).describe('Exactly two points defining the position box'),
    overrides: z.string().optional().describe('Optional JSON string of TradingView overrides'),
  }, async ({ points, overrides }) => runDrawing(
    () => core.drawShape({ shape: 'short_position', points, overrides }),
  ));

  server.tool('draw_list', 'List all shapes/drawings on the chart', {}, async () => {
    try { return jsonResult(await core.listDrawings()); }
    catch (err) { return jsonResult({ success: false, error: err.message }, true); }
  });

  server.tool('draw_clear', 'Remove all drawings from the chart', {}, async () => {
    try { return jsonResult(await core.clearAll()); }
    catch (err) { return jsonResult({ success: false, error: err.message }, true); }
  });

  server.tool('draw_remove_one', 'Remove a specific drawing by entity ID', {
    entity_id: z.string().describe('Entity ID of the drawing to remove (from draw_list)'),
  }, async ({ entity_id }) => {
    try { return jsonResult(await core.removeOne({ entity_id })); }
    catch (err) { return jsonResult({ success: false, error: err.message }, true); }
  });

  server.tool('draw_get_properties', 'Get properties and points of a specific drawing', {
    entity_id: z.string().describe('Entity ID of the drawing (from draw_list)'),
  }, async ({ entity_id }) => {
    try { return jsonResult(await core.getProperties({ entity_id })); }
    catch (err) { return jsonResult({ success: false, error: err.message }, true); }
  });
}
