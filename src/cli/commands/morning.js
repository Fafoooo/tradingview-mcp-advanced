import { register } from '../router.js';
import * as core from '../../core/morning.js';

register('brief', {
  description: 'Run the morning brief workflow from rules.json',
  options: {
    rules: {
      type: 'string',
      short: 'r',
      description: 'Path to rules.json (default: ./rules.json or ~/.tradingview-mcp/rules.json)',
    },
  },
  handler: (opts) => core.runBrief({ rules_path: opts.rules }),
});

register('session', {
  description: 'Get or save persisted morning session notes',
  subcommands: new Map([
    [
      'get',
      {
        description: 'Get today\'s session, or yesterday\'s if today is missing',
        options: {
          date: { type: 'string', description: 'Optional YYYY-MM-DD date override' },
        },
        handler: (opts) => core.getSession({ date: opts.date }),
      },
    ],
    [
      'save',
      {
        description: 'Save a session brief to disk',
        options: {
          brief: { type: 'string', short: 'b', description: 'Brief text to save' },
          date: { type: 'string', description: 'Optional YYYY-MM-DD date override' },
        },
        handler: (opts) => core.saveSession({ brief: opts.brief, date: opts.date }),
      },
    ],
  ]),
});
