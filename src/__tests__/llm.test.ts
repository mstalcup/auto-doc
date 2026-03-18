import { buildDiffSummary } from '../llm';
import { ChangedFile } from '../types';

describe('buildDiffSummary', () => {
  it('produces a string with file names and diffs', () => {
    const files: ChangedFile[] = [
      {
        filename: 'src/foo.ts',
        status: 'modified',
        diff: '@@ -1,3 +1,4 @@\n const x = 1;\n+const y = 2;',
        content: 'const x = 1;\nconst y = 2;',
      },
    ];
    const summary = buildDiffSummary(files);
    expect(summary).toContain('src/foo.ts');
    expect(summary).toContain('modified');
    expect(summary).toContain('const y = 2');
  });

  it('handles deleted files (no content)', () => {
    const files: ChangedFile[] = [
      {
        filename: 'old-file.ts',
        status: 'deleted',
        diff: '-export function deprecated() {}',
      },
    ];
    const summary = buildDiffSummary(files);
    expect(summary).toContain('old-file.ts');
    expect(summary).toContain('deleted');
  });

  it('handles empty file list', () => {
    expect(buildDiffSummary([])).toBe('');
  });

  it('truncates very large diffs', () => {
    const largeDiff = 'a'.repeat(5000);
    const files: ChangedFile[] = [
      { filename: 'big.ts', status: 'modified', diff: largeDiff },
    ];
    const summary = buildDiffSummary(files);
    expect(summary).toContain('truncated');
    // Should not include the full 5000 chars
    expect(summary.length).toBeLessThan(largeDiff.length + 200);
  });
});
