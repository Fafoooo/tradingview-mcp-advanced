#!/usr/bin/env node

import * as health from '../src/core/health.js';
import * as chart from '../src/core/chart.js';
import * as data from '../src/core/data.js';
import * as drawing from '../src/core/drawing.js';
import * as capture from '../src/core/capture.js';

function pointFromBar(bar, priceKey = 'close') {
  return { time: bar.time, price: bar[priceKey] };
}

async function main() {
  const summary = {
    started_at: new Date().toISOString(),
    smoke: {},
    advanced_drawings: {},
    cleanup: {},
  };

  const createdIds = [];
  const originalState = await chart.getState();

  try {
    summary.smoke.health = await health.healthCheck();
    summary.smoke.original_state = originalState;
    summary.smoke.symbol_change = await chart.setSymbol({ symbol: 'AAPL' });
    summary.smoke.timeframe_change = await chart.setTimeframe({ timeframe: '60' });
    summary.smoke.current_state = await chart.getState();
    summary.smoke.quote = await data.getQuote({});

    const ohlcv = await data.getOhlcv({ count: 12 });
    const bars = ohlcv.bars.slice(-6);
    const correctionBars = ohlcv.bars.slice(-4);

    summary.smoke.ohlcv_sample = {
      bar_count: ohlcv.bar_count,
      first_time: ohlcv.bars[0]?.time,
      last_time: ohlcv.bars.at(-1)?.time,
    };

    const basic = await drawing.drawShape({
      shape: 'horizontal_line',
      points: [{ time: bars.at(-1).time, price: bars.at(-1).close }],
    });
    summary.smoke.basic_draw = basic;
    if (basic.entity_id) createdIds.push(basic.entity_id);

    const fib = await drawing.drawShape({
      shape: 'fib_retracement',
      points: [
        pointFromBar(bars[0], 'low'),
        pointFromBar(bars.at(-1), 'high'),
      ],
    });
    summary.advanced_drawings.fib_retracement = fib;
    if (fib.entity_id) createdIds.push(fib.entity_id);

    const longPosition = await drawing.drawShape({
      shape: 'long_position',
      points: [
        pointFromBar(bars[1], 'low'),
        pointFromBar(bars[4], 'high'),
      ],
    });
    summary.advanced_drawings.long_position = longPosition;
    if (longPosition.entity_id) createdIds.push(longPosition.entity_id);

    const shortPosition = await drawing.drawShape({
      shape: 'short_position',
      points: [
        pointFromBar(bars[1], 'high'),
        pointFromBar(bars[4], 'low'),
      ],
    });
    summary.advanced_drawings.short_position = shortPosition;
    if (shortPosition.entity_id) createdIds.push(shortPosition.entity_id);

    const elliottImpulse = await drawing.drawShape({
      shape: 'elliott_impulse_wave',
      points: bars.map((bar, index) => ({
        time: bar.time,
        price: index % 2 === 0 ? bar.low : bar.high,
      })),
    });
    summary.advanced_drawings.elliott_impulse_wave = elliottImpulse;
    if (elliottImpulse.entity_id) createdIds.push(elliottImpulse.entity_id);

    const elliottCorrection = await drawing.drawShape({
      shape: 'elliott_correction',
      points: correctionBars.map((bar, index) => ({
        time: bar.time,
        price: index % 2 === 0 ? bar.high : bar.low,
      })),
    });
    summary.advanced_drawings.elliott_correction = elliottCorrection;
    if (elliottCorrection.entity_id) createdIds.push(elliottCorrection.entity_id);

    summary.smoke.screenshot = await capture.captureScreenshot({
      region: 'chart',
      filename: 'smoke-chart-advanced',
    });
    summary.smoke.ui_state = await health.uiState();
  } catch (err) {
    summary.error = {
      message: err.message,
      details: err.details || null,
    };
    process.exitCode = 1;
  } finally {
    for (const entityId of createdIds.reverse()) {
      try {
        await drawing.removeOne({ entity_id: entityId });
      } catch (err) {
        summary.cleanup[entityId] = { removed: false, error: err.message };
      }
    }

    try {
      await chart.setSymbol({ symbol: originalState.symbol });
      await chart.setTimeframe({ timeframe: originalState.resolution });
      summary.cleanup.restored = true;
    } catch (err) {
      summary.cleanup.restored = false;
      summary.cleanup.restore_error = err.message;
      process.exitCode = 1;
    }
  }

  summary.finished_at = new Date().toISOString();
  console.log(JSON.stringify(summary, null, 2));
}

await main();
process.exit(process.exitCode ?? 0);
