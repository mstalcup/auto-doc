import * as core from '@actions/core';
import * as fs from 'fs';
import * as path from 'path';
import { DocMode, DOC_MODE_CONFIGS, ChangedFile } from './types';
import { LLMClient } from './llm';

/** Reads a documentation file; returns null if it does not exist */
function readDocFile(filePath: string): string | null {
  try {
    return fs.readFileSync(filePath, 'utf-8');
  } catch {
    return null;
  }
}

/** Writes a documentation file, creating parent directories as needed */
function writeDocFile(filePath: string, content: string): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf-8');
}

/**
 * Builds a brief repository context string (file tree excerpt) to include
 * in LLM prompts so the model understands the project structure.
 * Limits output to avoid exceeding LLM token budgets.
 */
function buildRepoContext(repoRoot: string): string {
  const MAX_ENTRIES = 80;
  try {
    const entries: string[] = [];
    const walk = (dir: string, prefix: string, depth: number): void => {
      if (depth > 3 || entries.length >= MAX_ENTRIES) return;
      const names = fs.readdirSync(dir).filter(n => !n.startsWith('.') && n !== 'node_modules' && n !== 'dist');
      for (const name of names) {
        if (entries.length >= MAX_ENTRIES) break;
        const fullPath = path.join(dir, name);
        const stat = fs.statSync(fullPath);
        const rel = path.join(prefix, name);
        entries.push(rel);
        if (stat.isDirectory() && depth < 3) {
          walk(fullPath, rel, depth + 1);
        }
      }
    };
    walk(repoRoot, '', 0);
    return `Repository file tree (excerpt):\n${entries.join('\n')}`;
  } catch {
    return '';
  }
}

/** Orchestrates documentation generation / update for all requested modes */
export class DocsUpdater {
  private llm: LLMClient;
  private docsDir: string;
  private repoRoot: string;

  constructor(llm: LLMClient, docsDir: string, repoRoot: string) {
    this.llm = llm;
    this.docsDir = docsDir;
    this.repoRoot = repoRoot;
  }

  /**
   * Updates documentation for a single mode.
   * Returns true if the doc file was written (created or updated).
   */
  async updateMode(mode: DocMode, changedFiles: ChangedFile[]): Promise<boolean> {
    const config = DOC_MODE_CONFIGS[mode];
    const docPath = path.join(this.docsDir, config.filename);

    const existingDoc = readDocFile(docPath);
    const repoContext = buildRepoContext(this.repoRoot);

    const action = existingDoc ? 'Updating' : 'Creating';
    core.info(`${action} ${config.label} at ${docPath}`);

    const updatedContent = await this.llm.generateOrUpdateDoc(
      mode,
      changedFiles,
      existingDoc,
      repoContext
    );

    if (!updatedContent) {
      core.warning(`LLM returned empty content for ${mode} mode; skipping write.`);
      return false;
    }

    // Only write if content actually changed
    if (existingDoc && existingDoc.trim() === updatedContent.trim()) {
      core.info(`No changes to ${config.label}; skipping write.`);
      return false;
    }

    writeDocFile(docPath, updatedContent + '\n');
    core.info(`✅ ${config.label} written to ${docPath}`);
    return true;
  }

  /**
   * Runs updateMode for each of the given modes.
   * Returns the list of modes that were actually updated.
   */
  async updateModes(modes: DocMode[], changedFiles: ChangedFile[]): Promise<DocMode[]> {
    const updated: DocMode[] = [];
    for (const mode of modes) {
      try {
        const wasUpdated = await this.updateMode(mode, changedFiles);
        if (wasUpdated) updated.push(mode);
      } catch (err) {
        core.error(`Failed to update ${mode} documentation: ${err}`);
      }
    }
    return updated;
  }
}
