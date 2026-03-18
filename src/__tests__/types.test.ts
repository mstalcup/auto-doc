import { resolveModes, DOC_MODE_CONFIGS } from '../types';

describe('resolveModes', () => {
  it('resolves "all" to all three modes', () => {
    expect(resolveModes('all')).toEqual(['user-facing', 'technical', 'architecture']);
  });

  it('resolves "ALL" (case-insensitive)', () => {
    expect(resolveModes('ALL')).toEqual(['user-facing', 'technical', 'architecture']);
  });

  it('resolves a single valid mode', () => {
    expect(resolveModes('technical')).toEqual(['technical']);
    expect(resolveModes('user-facing')).toEqual(['user-facing']);
    expect(resolveModes('architecture')).toEqual(['architecture']);
  });

  it('resolves a comma-separated list of modes', () => {
    expect(resolveModes('technical,architecture')).toEqual([
      'technical',
      'architecture',
    ]);
  });

  it('filters out invalid mode names', () => {
    expect(resolveModes('technical,invalid-mode')).toEqual(['technical']);
  });

  it('returns empty array for completely invalid input', () => {
    expect(resolveModes('nonsense')).toEqual([]);
  });
});

describe('DOC_MODE_CONFIGS', () => {
  it('defines configs for all three modes', () => {
    expect(DOC_MODE_CONFIGS['user-facing']).toBeDefined();
    expect(DOC_MODE_CONFIGS['technical']).toBeDefined();
    expect(DOC_MODE_CONFIGS['architecture']).toBeDefined();
  });

  it('each config has required fields', () => {
    for (const config of Object.values(DOC_MODE_CONFIGS)) {
      expect(typeof config.mode).toBe('string');
      expect(typeof config.filename).toBe('string');
      expect(typeof config.label).toBe('string');
      expect(typeof config.description).toBe('string');
    }
  });

  it('user-facing config points to user-guide.md', () => {
    expect(DOC_MODE_CONFIGS['user-facing'].filename).toBe('user-guide.md');
  });

  it('technical config points to technical.md', () => {
    expect(DOC_MODE_CONFIGS['technical'].filename).toBe('technical.md');
  });

  it('architecture config points to architecture.md', () => {
    expect(DOC_MODE_CONFIGS['architecture'].filename).toBe('architecture.md');
  });
});
