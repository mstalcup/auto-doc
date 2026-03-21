/**
 * Shared types for the auto-doc GitHub Action.
 */

/** Documentation modes supported by this action */
export type DocMode = 'user-facing' | 'technical' | 'architecture';

/** All recognised mode strings, including the "all" alias */
export type DocModeInput = DocMode | 'all';

/** Status of a file in the current commit */
export type FileStatus = 'added' | 'modified' | 'deleted' | 'renamed';

/** A single file that changed in the triggering commit / push */
export interface ChangedFile {
  /** Relative path from repository root */
  filename: string;
  /** How the file changed */
  status: FileStatus;
  /** Raw unified diff for this file (may be empty for binary files) */
  diff: string;
  /** Current file content (undefined if deleted or unreadable) */
  content?: string;
}

/** Result from asking the LLM whether changes are meaningful */
export interface AssessmentResult {
  /** Whether the changes warrant a documentation update */
  meaningful: boolean;
  /** Short explanation of the assessment */
  reason: string;
  /** High-level areas/modules that were affected */
  affectedAreas: string[];
}

/** Configuration for a single documentation mode */
export interface DocModeConfig {
  mode: DocMode;
  /** Output file path relative to the docs directory */
  filename: string;
  /** Human-readable label used in prompts and log messages */
  label: string;
  /** Short description of what this document covers */
  description: string;
}

/** All available doc mode configurations */
export const DOC_MODE_CONFIGS: Record<DocMode, DocModeConfig> = {
  'user-facing': {
    mode: 'user-facing',
    filename: 'user-guide.md',
    label: 'User Guide',
    description:
      'End-user facing documentation: what the project does, how to install and use it, and practical examples.',
  },
  technical: {
    mode: 'technical',
    filename: 'technical.md',
    label: 'Technical Reference',
    description:
      'Technical documentation: API reference, function/class signatures, configuration options, and internal behaviour.',
  },
  architecture: {
    mode: 'architecture',
    filename: 'architecture.md',
    label: 'Architecture Overview',
    description:
      'High-level architecture: system design, component relationships, data flow, and key technology decisions.',
  },
};

/** Resolves the "all" alias to a concrete list of modes */
export function resolveModes(input: string): DocMode[] {
  const trimmed = input.trim().toLowerCase();
  if (trimmed === 'all') {
    return ['user-facing', 'technical', 'architecture'];
  }
  const parts = trimmed.split(',').map(s => s.trim()) as DocMode[];
  const valid: DocMode[] = ['user-facing', 'technical', 'architecture'];
  return parts.filter(p => valid.includes(p));
}
