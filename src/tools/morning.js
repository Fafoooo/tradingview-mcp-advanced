import { z } from 'zod';
import { jsonResult } from './_format.js';
import * as core from '../core/morning.js';

export function registerMorningTools(server) {
  server.tool(
    'morning_brief',
    'Scan the watchlist from rules.json, collect indicator values, and return a structured morning brief payload.',
    {
      rules_path: z.string().optional().describe('Optional absolute or relative path to rules.json.'),
    },
    async ({ rules_path } = {}) => {
      try {
        return jsonResult(await core.runBrief({ rules_path }));
      } catch (err) {
        return jsonResult({ success: false, error: err.message }, true);
      }
    },
  );

  server.tool(
    'session_save',
    'Save a generated session brief to ~/.tradingview-mcp/sessions/YYYY-MM-DD.json.',
    {
      brief: z.string().describe('Final morning brief text to persist.'),
      date: z.string().optional().describe('Optional YYYY-MM-DD override. Defaults to today.'),
    },
    async ({ brief, date } = {}) => {
      try {
        return jsonResult(core.saveSession({ brief, date }));
      } catch (err) {
        return jsonResult({ success: false, error: err.message }, true);
      }
    },
  );

  server.tool(
    'session_get',
    'Retrieve a saved session brief for today, or yesterday if today is missing.',
    {
      date: z.string().optional().describe('Optional YYYY-MM-DD lookup date. Defaults to today.'),
    },
    async ({ date } = {}) => {
      try {
        return jsonResult(core.getSession({ date }));
      } catch (err) {
        return jsonResult({ success: false, error: err.message }, true);
      }
    },
  );
}
