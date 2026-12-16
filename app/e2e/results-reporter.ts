// Writes e2e/RESULTS.md after every Playwright run.
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { FullResult, Reporter, TestCase, TestResult } from '@playwright/test/reporter';

interface Row {
  title: string;
  status: string;
  ms: number;
  error?: string;
}

export default class ResultsReporter implements Reporter {
  private rows: Row[] = [];
  private started = new Date();

  onTestEnd(test: TestCase, result: TestResult): void {
    const firstLine = result.error?.message?.split('\n')[0]?.replace(/\u001b\[[0-9;]*m/g, '');
    this.rows.push({ title: test.titlePath().slice(2).join(' › '), status: result.status, ms: result.duration, error: firstLine });
  }

  onEnd(result: FullResult): void {
    const passed = this.rows.filter((r) => r.status === 'passed').length;
    const lines = [
      '# E2E results',
      '',
      `- Run: ${this.started.toISOString()}`,
      '- Browser: Chromium (Playwright), against `vite preview` of the production build; `/api/checkout` mocked per test',
      `- Overall: **${result.status}**, ${passed}/${this.rows.length} passed`,
      '',
      '| Test | Status | Time (ms) |',
      '|---|---|---|',
      ...this.rows
        .sort((a, b) => a.title.localeCompare(b.title))
        .map((r) => `| ${r.title.replace(/\|/g, '\\|')} | ${r.status}${r.error ? ` (${r.error.replace(/\|/g, '\\|')})` : ''} | ${r.ms} |`),
      '',
    ];
    writeFileSync(resolve(__dirname, 'RESULTS.md'), lines.join('\n'));
  }
}
