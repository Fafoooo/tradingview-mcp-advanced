import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const README = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const LICENSE = readFileSync(new URL('../LICENSE', import.meta.url), 'utf8');
const THIRD_PARTY_NOTICES = readFileSync(new URL('../THIRD_PARTY_NOTICES.md', import.meta.url), 'utf8');

describe('project files', () => {
  it('README contains the required attribution strings', () => {
    assert.match(README, /Based on tradesdontlie\/tradingview-mcp/);
    assert.match(README, /Includes ideas and\/or code adapted from LewisWJackson\/tradingview-mcp-jackson/);
  });

  it('README clearly states the project is unofficial', () => {
    assert.match(README, /not affiliated with, endorsed by, or associated with TradingView Inc/i);
  });

  it('LICENSE preserves MIT terms and the additional TradingView notice', () => {
    assert.match(LICENSE, /^MIT License/m);
    assert.match(LICENSE, /not affiliated with, endorsed by, or\s+associated with TradingView Inc/i);
  });

  it('THIRD_PARTY_NOTICES documents both upstream repositories and their MIT license', () => {
    assert.match(THIRD_PARTY_NOTICES, /tradesdontlie\/tradingview-mcp/);
    assert.match(THIRD_PARTY_NOTICES, /LewisWJackson\/tradingview-mcp-jackson/);
    assert.match(THIRD_PARTY_NOTICES, /License: MIT/);
  });
});
