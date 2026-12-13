/**
 * TDD: daily-briefing builder tests.
 * Written BEFORE the implementation files exist — they should fail until ported.
 */
import { describe, it, expect, afterEach, vi } from 'vitest';

import {
  buildWorkbenchDailyBriefingText,
  buildWorkbenchDailyBriefingMarkdown,
  buildWorkbenchDailyBriefingEmailSubject,
  buildWorkbenchDailyBriefingEmailText,
  buildWorkbenchDailyBriefingEmailHtml,
  buildWorkbenchDailyBriefingEmailDocument,
  buildWorkbenchDailyBriefingMailtoUrl,
  buildWorkbenchDailyBriefingShareHtml,
  buildWorkbenchDailyBriefingShareDocument,
  buildWorkbenchDailyBriefingFilename,
  formatWorkbenchDailyBriefingExportedAt,
} from '../dailyBriefing';

import { openDailyBriefingDocument } from '../dailyBriefingHelpers';

// ---------------------------------------------------------------------------
// Minimal briefing payload used across tests
// ---------------------------------------------------------------------------
const minimalBriefing = {
  headline: '今日聚焦跨市场定价',
  summary: '当前工作台共 3 个新任务待处理。',
  chips: [
    { label: '新任务', value: 3 },
    { label: '进行中', value: 7 },
  ],
  details: ['重新评估 AAPL 估值模型', '跟进 SPY 宏观对冲论点'],
};

// ---------------------------------------------------------------------------
// formatWorkbenchDailyBriefingExportedAt
// ---------------------------------------------------------------------------
describe('formatWorkbenchDailyBriefingExportedAt', () => {
  it('formats a known date correctly', () => {
    const date = new Date(2026, 5, 5, 9, 7); // 2026-06-05 09:07
    expect(formatWorkbenchDailyBriefingExportedAt(date)).toBe('2026-06-05 09:07');
  });

  it('returns empty string for invalid date', () => {
    expect(formatWorkbenchDailyBriefingExportedAt(new Date('invalid'))).toBe('');
  });
});

// ---------------------------------------------------------------------------
// buildWorkbenchDailyBriefingText
// ---------------------------------------------------------------------------
describe('buildWorkbenchDailyBriefingText', () => {
  it('returns empty string when briefing is null', () => {
    expect(buildWorkbenchDailyBriefingText({ briefing: null })).toBe('');
  });

  it('includes headline and summary', () => {
    const result = buildWorkbenchDailyBriefingText({
      briefing: minimalBriefing,
      brandLabel: 'SPS',
      exportedAtLabel: '2026-06-05 09:00',
    });
    expect(result).toContain('今日聚焦跨市场定价');
    expect(result).toContain('当前工作台共 3 个新任务待处理。');
  });

  it('includes metric line', () => {
    const result = buildWorkbenchDailyBriefingText({ briefing: minimalBriefing });
    expect(result).toContain('新任务 3');
    expect(result).toContain('进行中 7');
  });

  it('includes detail items numbered', () => {
    const result = buildWorkbenchDailyBriefingText({ briefing: minimalBriefing });
    expect(result).toContain('1. 重新评估 AAPL 估值模型');
    expect(result).toContain('2. 跟进 SPY 宏观对冲论点');
  });

  it('includes optional labels when provided', () => {
    const result = buildWorkbenchDailyBriefingText({
      briefing: minimalBriefing,
      morningPresetLabel: '晨会',
      currentViewLabel: '全部任务',
      focusLabel: 'AAPL',
      teamNote: '今日复盘重点',
      url: 'https://sps.example.com/workbench',
    });
    expect(result).toContain('晨间视图：晨会');
    expect(result).toContain('当前视图：全部任务');
    expect(result).toContain('当前焦点：AAPL');
    expect(result).toContain('团队备注：今日复盘重点');
    expect(result).toContain('打开工作台：https://sps.example.com/workbench');
  });
});

// ---------------------------------------------------------------------------
// buildWorkbenchDailyBriefingMarkdown
// ---------------------------------------------------------------------------
describe('buildWorkbenchDailyBriefingMarkdown', () => {
  it('returns empty string when briefing is null', () => {
    expect(buildWorkbenchDailyBriefingMarkdown({ briefing: null })).toBe('');
  });

  it('starts with the main heading', () => {
    const result = buildWorkbenchDailyBriefingMarkdown({ briefing: minimalBriefing });
    expect(result).toContain('# 研究工作台每日简报');
  });

  it('includes headline as h2', () => {
    const result = buildWorkbenchDailyBriefingMarkdown({ briefing: minimalBriefing });
    expect(result).toContain('## 今日聚焦跨市场定价');
  });

  it('includes metrics section', () => {
    const result = buildWorkbenchDailyBriefingMarkdown({ briefing: minimalBriefing });
    expect(result).toContain('### 指标');
    expect(result).toContain('- 新任务: 3');
    expect(result).toContain('- 进行中: 7');
  });

  it('includes details section', () => {
    const result = buildWorkbenchDailyBriefingMarkdown({ briefing: minimalBriefing });
    expect(result).toContain('### 要点');
    expect(result).toContain('- 重新评估 AAPL 估值模型');
  });

  it('includes url as markdown link', () => {
    const result = buildWorkbenchDailyBriefingMarkdown({
      briefing: minimalBriefing,
      url: 'https://sps.example.com/workbench',
    });
    expect(result).toContain('[打开工作台](https://sps.example.com/workbench)');
  });
});

// ---------------------------------------------------------------------------
// buildWorkbenchDailyBriefingEmailSubject
// ---------------------------------------------------------------------------
describe('buildWorkbenchDailyBriefingEmailSubject', () => {
  it('returns empty string when briefing is null', () => {
    expect(buildWorkbenchDailyBriefingEmailSubject({ briefing: null })).toBe('');
  });

  it('combines brand label and headline', () => {
    const result = buildWorkbenchDailyBriefingEmailSubject({
      briefing: minimalBriefing,
      brandLabel: 'SPS',
    });
    expect(result).toBe('SPS | 今日聚焦跨市场定价');
  });

  it('uses default brand prefix when no brandLabel', () => {
    const result = buildWorkbenchDailyBriefingEmailSubject({ briefing: minimalBriefing });
    expect(result).toContain('Super Pricing System');
    expect(result).toContain('今日聚焦跨市场定价');
  });
});

// ---------------------------------------------------------------------------
// buildWorkbenchDailyBriefingEmailText
// ---------------------------------------------------------------------------
describe('buildWorkbenchDailyBriefingEmailText', () => {
  it('returns empty string when briefing is null', () => {
    expect(buildWorkbenchDailyBriefingEmailText({ briefing: null })).toBe('');
  });

  it('contains greeting and sign-off', () => {
    const result = buildWorkbenchDailyBriefingEmailText({ briefing: minimalBriefing });
    expect(result).toContain('各位好，');
    expect(result).toContain('谢谢。');
  });

  it('includes detail points', () => {
    const result = buildWorkbenchDailyBriefingEmailText({ briefing: minimalBriefing });
    expect(result).toContain('重新评估 AAPL 估值模型');
  });
});

// ---------------------------------------------------------------------------
// buildWorkbenchDailyBriefingEmailHtml
// ---------------------------------------------------------------------------
describe('buildWorkbenchDailyBriefingEmailHtml', () => {
  it('returns empty string when briefing is null', () => {
    expect(buildWorkbenchDailyBriefingEmailHtml({ briefing: null })).toBe('');
  });

  it('contains share-card section', () => {
    const result = buildWorkbenchDailyBriefingEmailHtml({ briefing: minimalBriefing });
    expect(result).toContain('share-card');
  });

  it('includes headline and summary (html-escaped)', () => {
    const result = buildWorkbenchDailyBriefingEmailHtml({
      briefing: minimalBriefing,
      brandLabel: 'SPS',
    });
    expect(result).toContain('今日聚焦跨市场定价');
    expect(result).toContain('当前工作台共 3 个新任务待处理。');
  });

  it('escapes XSS characters in labels', () => {
    const xssBriefing = {
      ...minimalBriefing,
      headline: '<script>alert(1)</script>',
    };
    const result = buildWorkbenchDailyBriefingEmailHtml({ briefing: xssBriefing });
    expect(result).not.toContain('<script>alert(1)</script>');
    expect(result).toContain('&lt;script&gt;');
  });

  it('includes recipients section when provided', () => {
    const result = buildWorkbenchDailyBriefingEmailHtml({
      briefing: minimalBriefing,
      toRecipients: 'alice@example.com',
      ccRecipients: 'bob@example.com',
    });
    expect(result).toContain('alice@example.com');
    expect(result).toContain('bob@example.com');
  });
});

// ---------------------------------------------------------------------------
// buildWorkbenchDailyBriefingEmailDocument
// ---------------------------------------------------------------------------
describe('buildWorkbenchDailyBriefingEmailDocument', () => {
  it('returns a full HTML document string', () => {
    const result = buildWorkbenchDailyBriefingEmailDocument({ briefing: minimalBriefing });
    expect(result).toContain('<!DOCTYPE html>');
    expect(result).toContain('研究工作台邮件模板');
  });
});

// ---------------------------------------------------------------------------
// buildWorkbenchDailyBriefingMailtoUrl
// ---------------------------------------------------------------------------
describe('buildWorkbenchDailyBriefingMailtoUrl', () => {
  it('builds a basic mailto url', () => {
    const url = buildWorkbenchDailyBriefingMailtoUrl({
      toRecipients: 'alice@example.com',
      emailSubject: '今日简报',
    });
    expect(url).toMatch(/^mailto:/);
    expect(url).toContain('alice%40example.com');
    expect(url).toContain('subject=');
  });

  it('includes cc when provided', () => {
    const url = buildWorkbenchDailyBriefingMailtoUrl({
      toRecipients: 'alice@example.com',
      ccRecipients: 'bob@example.com',
      emailSubject: '简报',
      emailBody: 'body text',
    });
    expect(url).toContain('cc=');
    expect(url).toContain('bob%40example.com');
  });

  it('handles multiple recipients separated by comma', () => {
    const url = buildWorkbenchDailyBriefingMailtoUrl({
      toRecipients: 'a@a.com,b@b.com',
    });
    expect(url).toMatch(/^mailto:/);
  });
});

// ---------------------------------------------------------------------------
// buildWorkbenchDailyBriefingShareHtml
// ---------------------------------------------------------------------------
describe('buildWorkbenchDailyBriefingShareHtml', () => {
  it('returns empty string when briefing is null', () => {
    expect(buildWorkbenchDailyBriefingShareHtml({ briefing: null })).toBe('');
  });

  it('includes headline and summary', () => {
    const result = buildWorkbenchDailyBriefingShareHtml({ briefing: minimalBriefing });
    expect(result).toContain('今日聚焦跨市场定价');
    expect(result).toContain('当前工作台共 3 个新任务待处理。');
  });

  it('includes detail cards', () => {
    const result = buildWorkbenchDailyBriefingShareHtml({ briefing: minimalBriefing });
    expect(result).toContain('要点 1');
    expect(result).toContain('重新评估 AAPL 估值模型');
  });
});

// ---------------------------------------------------------------------------
// buildWorkbenchDailyBriefingShareDocument
// ---------------------------------------------------------------------------
describe('buildWorkbenchDailyBriefingShareDocument', () => {
  it('returns a full HTML document with DOCTYPE', () => {
    const result = buildWorkbenchDailyBriefingShareDocument({ briefing: minimalBriefing });
    expect(result).toContain('<!DOCTYPE html>');
    expect(result).toContain('研究工作台每日简报');
  });
});

// ---------------------------------------------------------------------------
// buildWorkbenchDailyBriefingFilename
// ---------------------------------------------------------------------------
describe('buildWorkbenchDailyBriefingFilename', () => {
  it('returns a dated filename with default extension', () => {
    const date = new Date(2026, 5, 5); // 2026-06-05
    const result = buildWorkbenchDailyBriefingFilename({ date });
    expect(result).toMatch(/research-workbench-daily-briefing-2026-06-05\.html$/);
  });

  it('includes sanitized symbol when provided', () => {
    const date = new Date(2026, 5, 5);
    const result = buildWorkbenchDailyBriefingFilename({ date, symbol: 'AAPL US' });
    expect(result).toContain('aapl-us');
  });

  it('uses taskId as fallback for subject part', () => {
    const date = new Date(2026, 5, 5);
    const result = buildWorkbenchDailyBriefingFilename({ date, taskId: 'task-123' });
    expect(result).toContain('task-123');
  });

  it('respects custom extension', () => {
    const date = new Date(2026, 5, 5);
    const result = buildWorkbenchDailyBriefingFilename({ date, extension: 'pdf' });
    expect(result).toMatch(/\.pdf$/);
  });

  it('always starts with the prefix', () => {
    const result = buildWorkbenchDailyBriefingFilename({ date: new Date() });
    expect(result).toMatch(/^research-workbench-daily-briefing/);
  });
});

// ---------------------------------------------------------------------------
// openDailyBriefingDocument
// ---------------------------------------------------------------------------
describe('openDailyBriefingDocument', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it('reports a blocked window', () => {
    vi.spyOn(window, 'open').mockReturnValue(null);
    expect(openDailyBriefingDocument('<p>简报</p>', 'briefing')).toBe(false);
  });

  it('prints the sanitized, visible report with its original link', async () => {
    const previewDocument = document.implementation.createHTMLDocument();
    Object.defineProperty(previewDocument, 'fonts', { value: { ready: Promise.resolve() } });
    const previewWindow = {
      opener: window as Window | null,
      document: previewDocument,
      focus: vi.fn(),
      print: vi.fn(),
      requestAnimationFrame: (callback: FrameRequestCallback) => callback(0),
    };
    vi.spyOn(window, 'open').mockReturnValue(previewWindow as unknown as Window);
    const html = `<html lang="zh-CN">
      <head><style>@media print { body { color: black } }</style></head>
      <body><p>当前焦点 AAPL</p><a href="/workbench?taskId=abc">打开工作台</a>
      <script>window.__xss=true;</script><img src="x" onerror="window.__xss=true"></body>
      </html>`;

    expect(openDailyBriefingDocument(html, 'briefing-aapl')).toBe(true);
    await previewDocument.fonts.ready;
    expect(previewWindow.opener).toBeNull();
    expect(previewDocument.title).toBe('briefing-aapl');
    expect(previewDocument.body.textContent).toContain('当前焦点 AAPL');
    expect(previewDocument.body.querySelector('a')?.getAttribute('href')).toBe('/workbench?taskId=abc');
    expect(previewDocument.body.querySelector('script, [onerror]')).toBeNull();
    expect(previewDocument.head.querySelector('style')?.textContent).toContain('@media print');
    expect(previewWindow.print).toHaveBeenCalledOnce();
  });
});
