import * as core from '@actions/core';
import * as github from '@actions/github';
import { getChangedFiles, countChangedLines, configureGitUser, commitAndPush } from './git';
import { LLMClient } from './llm';
import { DocsUpdater } from './docs-updater';
import { resolveModes, DocMode } from './types';

async function run(): Promise<void> {
  // -------------------------------------------------------------------------
  // 1. Read inputs
  // -------------------------------------------------------------------------
  const modeInput = core.getInput('mode') || 'all';
  const openaiApiKey = core.getInput('openai-api-key', { required: true });
  const openaiModel = core.getInput('openai-model') || 'gpt-4o';
  const docsDirectory = core.getInput('docs-directory') || 'docs';
  const skipThreshold = parseInt(core.getInput('skip-threshold') || '10', 10);
  const commitDocs = core.getInput('commit-docs') !== 'false';
  const commitMessage =
    core.getInput('commit-message') || 'docs: auto-update documentation [skip ci]';
  const maxFiles = parseInt(core.getInput('max-files-context') || '20', 10);

  // -------------------------------------------------------------------------
  // 2. Resolve SHAs and get changed files
  // -------------------------------------------------------------------------
  const { baseSha, headSha } = resolveCommitSHAs();
  core.info(`Comparing ${baseSha}..${headSha}`);

  const changedFiles = await getChangedFiles(baseSha, headSha, maxFiles);

  if (changedFiles.length === 0) {
    core.info('No relevant changed files detected. Skipping documentation update.');
    setOutputs(false, []);
    return;
  }

  core.info(`Found ${changedFiles.length} changed file(s).`);

  // -------------------------------------------------------------------------
  // 3. Check skip threshold
  // -------------------------------------------------------------------------
  const linesChanged = countChangedLines(changedFiles);
  core.info(`Total lines changed: ${linesChanged} (threshold: ${skipThreshold})`);

  if (skipThreshold > 0 && linesChanged < skipThreshold) {
    core.info(
      `Changes (${linesChanged} lines) are below the skip threshold (${skipThreshold}). Skipping.`
    );
    setOutputs(false, []);
    return;
  }

  // -------------------------------------------------------------------------
  // 4. Ask LLM if changes are meaningful
  // -------------------------------------------------------------------------
  const llm = new LLMClient(openaiApiKey, openaiModel);
  const assessment = await llm.assessChanges(changedFiles);

  core.info(`LLM assessment: meaningful=${assessment.meaningful} — ${assessment.reason}`);
  if (assessment.affectedAreas.length > 0) {
    core.info(`Affected areas: ${assessment.affectedAreas.join(', ')}`);
  }

  if (!assessment.meaningful) {
    core.info('LLM determined changes are not meaningful. Skipping documentation update.');
    setOutputs(false, []);
    return;
  }

  // -------------------------------------------------------------------------
  // 5. Update documentation for each requested mode
  // -------------------------------------------------------------------------
  const modes = resolveModes(modeInput);
  if (modes.length === 0) {
    core.warning(`No valid modes resolved from input "${modeInput}". Skipping.`);
    setOutputs(false, []);
    return;
  }

  core.info(`Running documentation modes: ${modes.join(', ')}`);

  const updater = new DocsUpdater(llm, docsDirectory, process.cwd());
  const updatedModes = await updater.updateModes(modes, changedFiles);

  // -------------------------------------------------------------------------
  // 6. Commit and push (if enabled)
  // -------------------------------------------------------------------------
  let docsPushed = false;
  if (updatedModes.length > 0 && commitDocs) {
    await configureGitUser();
    docsPushed = await commitAndPush(docsDirectory, commitMessage);
  }

  setOutputs(docsPushed, updatedModes);

  if (updatedModes.length > 0) {
    core.info(`Documentation updated for mode(s): ${updatedModes.join(', ')}`);
  } else {
    core.info('No documentation files were modified.');
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Resolves the base and head SHAs from the GitHub event context. */
function resolveCommitSHAs(): { baseSha: string; headSha: string } {
  const { eventName, payload } = github.context;

  let baseSha: string | undefined;
  let headSha: string | undefined;

  if (eventName === 'pull_request') {
    baseSha = payload.pull_request?.base?.sha as string | undefined;
    headSha = payload.pull_request?.head?.sha as string | undefined;
  } else if (eventName === 'push') {
    baseSha = payload.before as string | undefined;
    headSha = payload.after as string | undefined;
  }

  if (!baseSha || !headSha) {
    core.warning('Could not determine base/head SHAs from event payload; falling back to HEAD~1..HEAD');
    return { baseSha: 'HEAD~1', headSha: 'HEAD' };
  }

  return { baseSha, headSha };
}

/** Sets the action output variables. */
function setOutputs(docsUpdated: boolean, modes: DocMode[]): void {
  core.setOutput('docs-updated', docsUpdated ? 'true' : 'false');
  core.setOutput('modes-updated', modes.join(','));
}

run().catch(err => {
  core.setFailed(`Unhandled error: ${err}`);
});

