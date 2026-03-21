import { countChangedLines } from '../git';
import { ChangedFile } from '../types';

describe('countChangedLines', () => {
  it('counts added and removed lines', () => {
    const files: ChangedFile[] = [
      {
        filename: 'a.ts',
        status: 'modified',
        diff: '+added line one\n+added line two\n-removed line\n context line',
      },
      {
        filename: 'b.ts',
        status: 'modified',
        diff: '+another add\n context',
      },
    ];
    // a.ts: 3 (2 additions + 1 removal), b.ts: 1 (1 addition) = 4
    expect(countChangedLines(files)).toBe(4);
  });

  it('does not count diff header lines (+++ and ---)', () => {
    const files: ChangedFile[] = [
      {
        filename: 'a.ts',
        status: 'modified',
        diff: '--- a/a.ts\n+++ b/a.ts\n@@ -1,1 +1,2 @@\n+new line\n context',
      },
    ];
    // Only the genuine "+new line" should be counted, not +++ or ---
    expect(countChangedLines(files)).toBe(1);
  });

  it('returns 0 for empty diff', () => {
    const files: ChangedFile[] = [
      { filename: 'x.ts', status: 'modified', diff: '' },
    ];
    expect(countChangedLines(files)).toBe(0);
  });

  it('returns 0 for empty array', () => {
    expect(countChangedLines([])).toBe(0);
  });

  it('counts additions in added files', () => {
    const files: ChangedFile[] = [
      {
        filename: 'new.ts',
        status: 'added',
        diff: '+line one\n+line two\n+line three',
      },
    ];
    expect(countChangedLines(files)).toBe(3);
  });
});
