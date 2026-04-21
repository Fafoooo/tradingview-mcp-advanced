/**
 * Morning brief workflow: read local rules, scan a watchlist, and persist session notes.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as chartCore from './chart.js';
import * as dataCore from './data.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = resolve(__dirname, '../../');
const DEFAULT_RULES_PATHS = [
  join(PROJECT_ROOT, 'rules.json'),
  join(homedir(), '.tradingview-mcp', 'rules.json'),
];
const DEFAULT_SESSIONS_DIR = join(homedir(), '.tradingview-mcp', 'sessions');

function sleep(ms) {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
}

export function loadRules(rulesPath) {
  const candidates = [rulesPath, ...DEFAULT_RULES_PATHS].filter(Boolean);

  for (const candidate of candidates) {
    if (!existsSync(candidate)) continue;
    try {
      return {
        rules: JSON.parse(readFileSync(candidate, 'utf8')),
        path: candidate,
      };
    } catch (err) {
      throw new Error(`Failed to parse rules.json at ${candidate}: ${err.message}`);
    }
  }

  throw new Error(
    [
      'No rules.json found.',
      'Copy rules.example.json to rules.json and fill in your watchlist, bias criteria, and risk rules.',
      'Looked in:',
      ...candidates.map((candidate) => `  - ${candidate}`),
    ].join('\n'),
  );
}

export async function runBrief({ rules_path, _deps } = {}) {
  const chart = _deps?.chart || chartCore;
  const data = _deps?.data || dataCore;
  const { rules, path: loadedFrom } = loadRules(rules_path);
  const { watchlist = [], default_timeframe = '240' } = rules;

  if (!Array.isArray(watchlist) || watchlist.length === 0) {
    throw new Error('rules.json watchlist is empty. Add at least one symbol to the watchlist array.');
  }

  let originalState = null;
  try {
    originalState = await chart.getState();
  } catch {
    originalState = null;
  }

  const results = [];
  try {
    for (const symbol of watchlist) {
      try {
        await chart.setSymbol({ symbol });
        await chart.setTimeframe({ timeframe: default_timeframe });
        await sleep(600);

        const [state, indicators, quote] = await Promise.all([
          chart.getState(),
          data.getStudyValues(),
          data.getQuote({}),
        ]);

        results.push({
          symbol,
          timeframe: default_timeframe,
          state,
          indicators,
          quote,
        });
      } catch (err) {
        results.push({
          symbol,
          timeframe: default_timeframe,
          error: err.message,
        });
      }
    }
  } finally {
    if (originalState?.symbol) {
      try {
        await chart.setSymbol({ symbol: originalState.symbol });
        if (originalState.resolution) {
          await chart.setTimeframe({ timeframe: originalState.resolution });
        }
      } catch {
        // Best-effort restore only.
      }
    }
  }

  return {
    success: true,
    generated_at: new Date().toISOString(),
    rules_loaded_from: loadedFrom,
    rules: {
      bias_criteria: rules.bias_criteria || null,
      risk_rules: rules.risk_rules || null,
      notes: rules.notes || null,
    },
    symbols_scanned: results,
    instruction: [
      'Apply the bias_criteria to each symbol using the returned quote and indicator values.',
      'Return one line per symbol: SYMBOL | BIAS | KEY LEVEL | WATCH.',
      'Finish with one direct sentence for the overall session read.',
    ].join(' '),
  };
}

export function saveSession({ brief, date, sessions_dir = DEFAULT_SESSIONS_DIR } = {}) {
  if (!brief || !String(brief).trim()) {
    throw new Error('brief is required');
  }

  mkdirSync(sessions_dir, { recursive: true });
  const dateStr = date || new Date().toISOString().split('T')[0];
  const filePath = join(sessions_dir, `${dateStr}.json`);
  const existing = existsSync(filePath) ? JSON.parse(readFileSync(filePath, 'utf8')) : {};

  const record = {
    ...existing,
    date: dateStr,
    saved_at: new Date().toISOString(),
    brief,
  };

  writeFileSync(filePath, JSON.stringify(record, null, 2));
  return { success: true, path: filePath, date: dateStr };
}

export function getSession({ date, sessions_dir = DEFAULT_SESSIONS_DIR } = {}) {
  const dateStr = date || new Date().toISOString().split('T')[0];
  const filePath = join(sessions_dir, `${dateStr}.json`);

  if (existsSync(filePath)) {
    return { success: true, ...JSON.parse(readFileSync(filePath, 'utf8')) };
  }

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split('T')[0];
  const yesterdayPath = join(sessions_dir, `${yesterdayStr}.json`);

  if (existsSync(yesterdayPath)) {
    return {
      success: true,
      note: 'No session for today; returning yesterday.',
      ...JSON.parse(readFileSync(yesterdayPath, 'utf8')),
    };
  }

  return {
    success: false,
    error: `No session found for ${dateStr} or ${yesterdayStr}`,
    sessions_dir,
  };
}
