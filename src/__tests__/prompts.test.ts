import { buildAssessmentMessages, buildDocUserMessage, getSystemPrompt } from '../prompts';

describe('buildAssessmentMessages', () => {
  it('returns system and user messages', () => {
    const messages = buildAssessmentMessages('## src/foo.ts (modified)\n```diff\n+const x = 1;\n```');
    expect(messages).toHaveLength(2);
    expect(messages[0].role).toBe('system');
    expect(messages[1].role).toBe('user');
  });

  it('includes the diff summary in the user message', () => {
    const summary = 'my-diff-summary';
    const messages = buildAssessmentMessages(summary);
    expect(messages[1].content).toContain(summary);
  });
});

describe('getSystemPrompt', () => {
  it('returns a non-empty string for each mode', () => {
    expect(getSystemPrompt('user-facing')).toBeTruthy();
    expect(getSystemPrompt('technical')).toBeTruthy();
    expect(getSystemPrompt('architecture')).toBeTruthy();
  });

  it('returns different prompts for different modes', () => {
    const uf = getSystemPrompt('user-facing');
    const tech = getSystemPrompt('technical');
    const arch = getSystemPrompt('architecture');
    expect(uf).not.toBe(tech);
    expect(tech).not.toBe(arch);
    expect(uf).not.toBe(arch);
  });
});

describe('buildDocUserMessage', () => {
  const diffSummary = '### src/index.ts (modified)\n```diff\n+new feature\n```';
  const repoContext = 'Repository file tree:\nsrc/index.ts';

  it('creates a new-doc prompt when existingDoc is null', () => {
    const msg = buildDocUserMessage('technical', diffSummary, null, repoContext);
    expect(msg).toContain('Generate a new');
    expect(msg).not.toContain('Existing Documentation');
  });

  it('creates an update prompt when existingDoc is provided', () => {
    const existing = '# Technical Reference\n\nSome existing content.';
    const msg = buildDocUserMessage('technical', diffSummary, existing, repoContext);
    expect(msg).toContain('Update the documentation');
    expect(msg).toContain('Existing Documentation');
    expect(msg).toContain(existing);
  });

  it('includes the diff summary in the message', () => {
    const msg = buildDocUserMessage('user-facing', diffSummary, null, repoContext);
    expect(msg).toContain(diffSummary);
  });

  it('includes repo context in the message', () => {
    const msg = buildDocUserMessage('architecture', diffSummary, null, repoContext);
    expect(msg).toContain(repoContext);
  });
});
