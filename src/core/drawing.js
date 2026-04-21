/**
 * Core drawing logic with shape-aware point validation.
 */
import {
  evaluate as _evaluate,
  evaluateAsync as _evaluateAsync,
  getChartApi as _getChartApi,
  requireFinite,
  safeString,
} from '../connection.js';

export const DRAWING_SHAPE_SPECS = Object.freeze({
  horizontal_line: { api: 'single', pointCounts: [1], text: 'ignored' },
  vertical_line: { api: 'single', pointCounts: [1], text: 'ignored' },
  trend_line: { api: 'multi', pointCounts: [2], text: 'ignored' },
  rectangle: { api: 'multi', pointCounts: [2], text: 'ignored' },
  text: { api: 'single', pointCounts: [1], text: 'required' },
  fib_retracement: { api: 'multi', pointCounts: [2], text: 'ignored', uiLabel: 'Fib Retracement' },
  elliott_impulse_wave: { api: 'multi', pointCounts: [6], text: 'ignored', uiLabel: 'Elliott Impulse Wave' },
  elliott_correction: { api: 'multi', pointCounts: [4], text: 'ignored', uiLabel: 'Elliott Correction' },
  long_position: { api: 'multi', pointCounts: [2], text: 'ignored', uiLabel: 'Long Position' },
  short_position: { api: 'multi', pointCounts: [2], text: 'ignored', uiLabel: 'Short Position' },
});

function _resolve(deps) {
  return {
    evaluate: deps?.evaluate || _evaluate,
    evaluateAsync: deps?.evaluateAsync || _evaluateAsync,
    getChartApi: deps?.getChartApi || _getChartApi,
    uiFallback: deps?.uiFallback,
  };
}

function makeDrawingError(code, message, details = {}) {
  const err = new Error(message);
  err.code = code;
  err.details = { code, ...details };
  return err;
}

function getShapeSpec(shape) {
  const spec = DRAWING_SHAPE_SPECS[shape];
  if (!spec) {
    throw makeDrawingError(
      'DRAWING_UNSUPPORTED_SHAPE',
      `Unsupported drawing shape: ${shape}`,
      { shape, supported_shapes: Object.keys(DRAWING_SHAPE_SPECS) },
    );
  }
  return spec;
}

function parseOverrides(overridesRaw) {
  if (!overridesRaw) return {};
  const parsed = typeof overridesRaw === 'string' ? JSON.parse(overridesRaw) : overridesRaw;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('overrides must be a JSON object');
  }
  return parsed;
}

function normalizePoints({ points, point, point2 }) {
  const rawPoints = [];

  if (Array.isArray(points)) {
    rawPoints.push(...points);
  } else if (typeof points === 'string' && points.trim()) {
    rawPoints.push(...JSON.parse(points));
  } else {
    if (point) rawPoints.push(point);
    if (point2) rawPoints.push(point2);
  }

  if (rawPoints.length === 0) {
    throw makeDrawingError('DRAWING_POINTS_REQUIRED', 'At least one drawing point is required');
  }

  return rawPoints.map((candidate, index) => ({
    time: requireFinite(candidate?.time, `points[${index}].time`),
    price: requireFinite(candidate?.price, `points[${index}].price`),
  }));
}

function validatePointCount(shape, points, spec) {
  if (!spec.pointCounts.includes(points.length)) {
    throw makeDrawingError(
      'DRAWING_INVALID_POINT_COUNT',
      `Wrong points count for "${shape}". Expected ${spec.pointCounts.join(' or ')}, received ${points.length}.`,
      {
        shape,
        expected_point_counts: spec.pointCounts,
        received_point_count: points.length,
      },
    );
  }
}

function prepareCreateOptions(shape, spec, overrides, text) {
  const warnings = [];
  const options = { shape, overrides };

  if (spec.text === 'required') {
    if (!text || !String(text).trim()) {
      throw makeDrawingError('DRAWING_TEXT_REQUIRED', `Shape "${shape}" requires non-empty text.`, { shape });
    }
    options.text = String(text);
  } else if (spec.text === 'optional') {
    if (text) options.text = String(text);
  } else if (text) {
    warnings.push(`Ignored text for shape "${shape}" because TradingView does not use text for this drawing.`);
  }

  return { options, warnings };
}

async function readShapeIds(evaluate, apiPath) {
  return (await evaluate(`${apiPath}.getAllShapes().map(function(s) { return s.id; })`)) || [];
}

async function createDirectDrawing({ evaluate, evaluateAsync, apiPath, spec, points, options }) {
  const before = await readShapeIds(evaluate, apiPath);
  const creation = await evaluateAsync(`
    (async function() {
      var api = ${apiPath};
      var points = ${JSON.stringify(points)};
      var options = ${JSON.stringify(options)};
      var entityId;
      if (${safeString(spec.api)} === "single") {
        entityId = await Promise.resolve(api.createShape(points[0], options));
      } else {
        entityId = await Promise.resolve(api.createMultipointShape(points, options));
      }
      return { entity_id: entityId || null };
    })()
  `);

  let entityId = creation?.entity_id || null;
  if (!entityId) {
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 200));
    const after = await readShapeIds(evaluate, apiPath);
    entityId = after.find((id) => !before.includes(id)) || null;
  }

  return entityId;
}

async function attemptUiFallback({ shape, points, text, overrides, _deps }) {
  if (typeof _deps?.uiFallback === 'function') {
    return _deps.uiFallback({ shape, points, text, overrides });
  }

  const spec = DRAWING_SHAPE_SPECS[shape];
  return {
    attempted: false,
    available: false,
    reason: 'No automated UI fallback handler is configured for this runtime.',
    ui_label: spec?.uiLabel || null,
  };
}

export function normalizeDrawRequest({ shape, points, point, point2, overrides: overridesRaw, text }) {
  const spec = getShapeSpec(shape);
  const normalizedPoints = normalizePoints({ points, point, point2 });
  validatePointCount(shape, normalizedPoints, spec);
  const overrides = parseOverrides(overridesRaw);
  const { options, warnings } = prepareCreateOptions(shape, spec, overrides, text);

  return {
    shape,
    spec,
    points: normalizedPoints,
    options,
    warnings,
  };
}

export async function drawShape({ shape, points, point, point2, overrides: overridesRaw, text, _deps }) {
  const { evaluate, evaluateAsync, getChartApi } = _resolve(_deps);
  const request = normalizeDrawRequest({ shape, points, point, point2, overrides: overridesRaw, text });
  const apiPath = await getChartApi();

  try {
    const entityId = await createDirectDrawing({
      evaluate,
      evaluateAsync,
      apiPath,
      spec: request.spec,
      points: request.points,
      options: request.options,
    });

    return {
      success: true,
      shape,
      entity_id: entityId,
      points: request.points,
      ...(request.warnings.length > 0 ? { warnings: request.warnings } : {}),
    };
  } catch (err) {
    const fallback = await attemptUiFallback({
      shape,
      points: request.points,
      text,
      overrides: request.options.overrides,
      _deps,
    });

    if (fallback?.success) {
      return {
        success: true,
        shape,
        entity_id: fallback.entity_id || null,
        points: request.points,
        fallback_used: true,
        fallback,
        ...(request.warnings.length > 0 ? { warnings: request.warnings } : {}),
      };
    }

    throw makeDrawingError(
      'DRAWING_CREATE_FAILED',
      `Failed to create shape "${shape}": ${err.message}`,
      {
        shape,
        points: request.points,
        direct_error: err.message,
        fallback,
        ...(request.warnings.length > 0 ? { warnings: request.warnings } : {}),
      },
    );
  }
}

export async function listDrawings() {
  const apiPath = await _getChartApi();
  const shapes = await _evaluate(`
    (function() {
      var api = ${apiPath};
      var all = api.getAllShapes();
      return all.map(function(s) { return { id: s.id, name: s.name }; });
    })()
  `);
  return { success: true, count: shapes?.length || 0, shapes: shapes || [] };
}

export async function getProperties({ entity_id }) {
  const apiPath = await _getChartApi();
  const result = await _evaluate(`
    (function() {
      var api = ${apiPath};
      var eid = ${safeString(entity_id)};
      var props = { entity_id: eid };
      var shape = api.getShapeById(eid);
      if (!shape) return { error: 'Shape not found: ' + eid };
      var methods = [];
      try { for (var key in shape) { if (typeof shape[key] === 'function') methods.push(key); } props.available_methods = methods; } catch(e) {}
      try { var pts = shape.getPoints(); if (pts) props.points = pts; } catch(e) { props.points_error = e.message; }
      try { var ovr = shape.getProperties(); if (ovr) props.properties = ovr; } catch(e) {
        try { var ovr2 = shape.properties(); if (ovr2) props.properties = ovr2; } catch(e2) { props.properties_error = e2.message; }
      }
      try { props.visible = shape.isVisible(); } catch(e) {}
      try { props.locked = shape.isLocked(); } catch(e) {}
      try { props.selectable = shape.isSelectionEnabled(); } catch(e) {}
      try {
        var all = api.getAllShapes();
        for (var i = 0; i < all.length; i++) { if (all[i].id === eid) { props.name = all[i].name; break; } }
      } catch(e) {}
      return props;
    })()
  `);
  if (result?.error) throw new Error(result.error);
  return { success: true, ...result };
}

export async function removeOne({ entity_id }) {
  const apiPath = await _getChartApi();
  const result = await _evaluate(`
    (function() {
      var api = ${apiPath};
      var eid = ${safeString(entity_id)};
      var before = api.getAllShapes();
      var found = false;
      for (var i = 0; i < before.length; i++) { if (before[i].id === eid) { found = true; break; } }
      if (!found) return { removed: false, error: 'Shape not found: ' + eid, available: before.map(function(s) { return s.id; }) };
      api.removeEntity(eid);
      var after = api.getAllShapes();
      var stillExists = false;
      for (var j = 0; j < after.length; j++) { if (after[j].id === eid) { stillExists = true; break; } }
      return { removed: !stillExists, entity_id: eid, remaining_shapes: after.length };
    })()
  `);
  if (result?.error) throw new Error(result.error);
  return { success: true, entity_id: result?.entity_id, removed: result?.removed, remaining_shapes: result?.remaining_shapes };
}

export async function clearAll() {
  const apiPath = await _getChartApi();
  await _evaluate(`${apiPath}.removeAllShapes()`);
  return { success: true, action: 'all_shapes_removed' };
}
