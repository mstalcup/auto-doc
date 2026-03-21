import OpenAI from 'openai';
import * as core from '@actions/core';
import { ChangedFile, AssessmentResult, DocMode } from './types';
import {
  buildAssessmentMessages,
  getSystemPrompt,
  buildDocUserMessage,
} from './prompts';

/** Wraps the OpenAI client with doc-specific helpers */
export class LLMClient {
  private client: OpenAI;
  private model: string;

  constructor(apiKey: string, model = 'gpt-4o') {
    this.client = new OpenAI({ apiKey });
    this.model = model;
  }

  /**
   * Asks the LLM whether the given file changes are significant enough to
   * warrant a documentation update.
   */
  async assessChanges(files: ChangedFile[]): Promise<AssessmentResult> {
    const diffSummary = buildDiffSummary(files);
    const messages = buildAssessmentMessages(diffSummary);

    core.debug('Assessing changes with LLM...');

    const response = await this.client.chat.completions.create({
      model: this.model,
      messages,
      response_format: { type: 'json_object' },
      temperature: 0,
    });

    const raw = response.choices[0]?.message?.content ?? '{}';
    core.debug(`Assessment response: ${raw}`);

    try {
      const parsed = JSON.parse(raw) as AssessmentResult;
      return {
        meaningful: Boolean(parsed.meaningful),
        reason: parsed.reason ?? '',
        affectedAreas: Array.isArray(parsed.affectedAreas)
          ? parsed.affectedAreas
          : [],
      };
    } catch {
      core.warning(
        `Could not parse LLM assessment response (raw: ${raw.slice(0, 200)}); treating as meaningful.`
      );
      return { meaningful: true, reason: 'Parse error – defaulting to meaningful', affectedAreas: [] };
    }
  }

  /**
   * Generates new documentation or updates existing documentation for the
   * given mode, returning the full updated markdown string.
   */
  async generateOrUpdateDoc(
    mode: DocMode,
    files: ChangedFile[],
    existingDoc: string | null,
    repoContext: string
  ): Promise<string> {
    const diffSummary = buildDiffSummary(files);
    const systemPrompt = getSystemPrompt(mode);
    const userMessage = buildDocUserMessage(
      mode,
      diffSummary,
      existingDoc,
      repoContext
    );

    core.debug(`Generating/updating ${mode} documentation with LLM...`);

    const response = await this.client.chat.completions.create({
      model: this.model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
      temperature: 0.3,
    });

    return response.choices[0]?.message?.content?.trim() ?? '';
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Builds a compact summary of changed files suitable for use in LLM prompts.
 * Diffs are truncated to keep prompt size manageable.
 */
export function buildDiffSummary(files: ChangedFile[]): string {
  return files
    .map(f => {
      const header = `### ${f.filename} (${f.status})`;
      const diff = f.diff
        ? `\`\`\`diff\n${truncate(f.diff, 1500)}\n\`\`\``
        : '(binary or empty)';
      return `${header}\n${diff}`;
    })
    .join('\n\n');
}

function truncate(str: string, maxLength: number): string {
  if (str.length <= maxLength) return str;
  return str.slice(0, maxLength) + '\n... (truncated)';
}
