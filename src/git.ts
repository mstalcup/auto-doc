import * as core from '@actions/core';
import * as exec from '@actions/exec';
import * as fs from 'fs';
import * as path from 'path';
import { ChangedFile, FileStatus } from './types';

/**
 * Returns the list of files changed between two git SHAs, together with
 * their diffs and current content.
 */
export async function getChangedFiles(
  baseSha: string,
  headSha: string,
  maxFiles: number
): Promise<ChangedFile[]> {
  let nameStatusOutput = '';

  await exec.exec('git', ['diff', '--name-status', baseSha, headSha], {
    listeners: {
      stdout: (data: Buffer) => {
        nameStatusOutput += data.toString();
      },
    },
    silent: true,
  });

  const lines = nameStatusOutput
    .trim()
    .split('\n')
    .filter(l => l.length > 0);

  // Respect the max-files-context limit
  const limitedLines = lines.slice(0, maxFiles);
  if (lines.length > maxFiles) {
    core.info(
      `Limiting context to first ${maxFiles} of ${lines.length} changed files.`
    );
  }

  const files: ChangedFile[] = [];

  for (const line of limitedLines) {
    const parts = line.split('\t');
    const statusChar = parts[0].charAt(0);
    // For renames, git outputs: R<score>\told-name\tnew-name
    const filename = parts.length >= 3 ? parts[2] : parts[1];

    const status: FileStatus =
      statusChar === 'A'
        ? 'added'
        : statusChar === 'D'
          ? 'deleted'
          : statusChar === 'R'
            ? 'renamed'
            : 'modified';

    // Skip documentation files themselves to avoid circular updates
    if (isDocFile(filename)) {
      core.debug(`Skipping doc file in diff: ${filename}`);
      continue;
    }

    const diff = await getFileDiff(baseSha, headSha, filename);
    const content =
      status !== 'deleted' ? await getFileContent(filename) : undefined;

    files.push({ filename, status, diff, content });
  }

  return files;
}

/** Returns the unified diff for a single file between two SHAs */
async function getFileDiff(
  baseSha: string,
  headSha: string,
  filename: string
): Promise<string> {
  let diff = '';
  try {
    await exec.exec('git', ['diff', baseSha, headSha, '--', filename], {
      listeners: {
        stdout: (data: Buffer) => {
          diff += data.toString();
        },
      },
      silent: true,
    });
  } catch (err) {
    core.debug(`Could not get diff for ${filename}: ${err}`);
  }
  return diff;
}

/** Returns the current content of a tracked file from HEAD */
async function getFileContent(filename: string): Promise<string | undefined> {
  let content = '';
  try {
    await exec.exec('git', ['show', `HEAD:${filename}`], {
      listeners: {
        stdout: (data: Buffer) => {
          content += data.toString();
        },
      },
      silent: true,
    });
    return content;
  } catch {
    // File may exist on disk but not yet in HEAD (e.g. initial add)
    try {
      const fullPath = path.resolve(process.cwd(), filename);
      if (fs.existsSync(fullPath)) {
        return fs.readFileSync(fullPath, 'utf-8');
      }
    } catch {
      // ignore
    }
    return undefined;
  }
}

/**
 * Returns true if the file lives inside the docs output directory.
 * We skip these to avoid including the generated docs themselves as context
 * for further generation.
 */
function isDocFile(filename: string): boolean {
  const lower = filename.toLowerCase();
  // Only exclude files that are inside a docs/ subtree (not arbitrary .md files
  // at the root such as CONTRIBUTING.md or CHANGELOG.md)
  return lower.startsWith('docs/');
}

/** Counts total lines changed across all files */
export function countChangedLines(files: ChangedFile[]): number {
  let total = 0;
  for (const file of files) {
    const lines = file.diff.split('\n');
    for (const line of lines) {
      // Only count genuine additions (+) and deletions (-).
      // Exclude diff header lines (+++ and ---) which are metadata.
      if (
        (line.startsWith('+') && !line.startsWith('+++')) ||
        (line.startsWith('-') && !line.startsWith('---'))
      ) {
        total++;
      }
    }
  }
  return total;
}

/** Configure git author for the bot commits */
export async function configureGitUser(): Promise<void> {
  await exec.exec('git', ['config', 'user.name', 'auto-doc[bot]']);
  await exec.exec('git', [
    'config',
    'user.email',
    'auto-doc[bot]@users.noreply.github.com',
  ]);
}

/**
 * Stage, commit, and push changes inside docsDirectory.
 * Returns true if a commit was made.
 */
export async function commitAndPush(
  docsDirectory: string,
  commitMessage: string
): Promise<boolean> {
  let statusOutput = '';

  await exec.exec('git', ['status', '--porcelain', docsDirectory], {
    listeners: {
      stdout: (data: Buffer) => {
        statusOutput += data.toString();
      },
    },
    silent: true,
  });

  if (!statusOutput.trim()) {
    core.info('No documentation changes to commit.');
    return false;
  }

  await exec.exec('git', ['add', docsDirectory]);
  await exec.exec('git', ['commit', '-m', commitMessage]);
  await exec.exec('git', ['push']);

  core.info(`Documentation committed: "${commitMessage}"`);
  return true;
}
