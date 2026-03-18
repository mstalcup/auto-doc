import { DocMode } from './types';

// ---------------------------------------------------------------------------
// Assessment prompt
// ---------------------------------------------------------------------------

/**
 * Builds the system + user messages to assess whether the given changes
 * are meaningful enough to warrant a documentation update.
 */
export function buildAssessmentMessages(
  diffSummary: string
): Array<{ role: 'system' | 'user'; content: string }> {
  return [
    {
      role: 'system',
      content: `You are a senior software engineer reviewing code changes.
Your job is to determine whether a set of code changes is significant enough
to warrant updating the project's documentation.

Guidelines:
- Trivial changes (formatting, typo fixes, minor variable renames, comment
  updates, test adjustments) do NOT require documentation updates.
- Meaningful changes include: new features, changed APIs, new configuration
  options, behaviour changes, added/removed modules, architecture shifts.

Respond ONLY with valid JSON matching this schema:
{
  "meaningful": <boolean>,
  "reason": "<one-sentence explanation>",
  "affectedAreas": ["<area1>", "<area2>", ...]
}`,
    },
    {
      role: 'user',
      content: `Assess the following code changes:\n\n${diffSummary}`,
    },
  ];
}

// ---------------------------------------------------------------------------
// Documentation generation / update prompts
// ---------------------------------------------------------------------------

/** Returns the system prompt for a given documentation mode */
export function getSystemPrompt(mode: DocMode): string {
  switch (mode) {
    case 'user-facing':
      return USER_FACING_SYSTEM_PROMPT;
    case 'technical':
      return TECHNICAL_SYSTEM_PROMPT;
    case 'architecture':
      return ARCHITECTURE_SYSTEM_PROMPT;
  }
}

/** Builds the user message for generating or updating a doc */
export function buildDocUserMessage(
  mode: DocMode,
  diffSummary: string,
  existingDoc: string | null,
  repoContext: string
): string {
  const modeContext = getModeContext(mode);

  if (existingDoc) {
    return `${modeContext}

## Repository Context
${repoContext}

## Current Code Changes
${diffSummary}

## Existing Documentation
\`\`\`markdown
${existingDoc}
\`\`\`

Update the documentation above to reflect the code changes.
Rules:
1. Only modify sections that are directly affected by the changes.
2. Do NOT rewrite sections that are unrelated to the changes.
3. Preserve the existing structure, tone, and formatting.
4. Return the COMPLETE updated document (not just the changed sections).
5. Do not include any explanation — only the updated markdown document.`;
  }

  return `${modeContext}

## Repository Context
${repoContext}

## Code Changes
${diffSummary}

Generate a new ${getDocLabel(mode)} document for this project.
Rules:
1. Use clear, well-structured markdown.
2. Be comprehensive but concise.
3. Do not include any explanation outside the document — only the markdown.`;
}

// ---------------------------------------------------------------------------
// Private helpers
// ---------------------------------------------------------------------------

function getModeContext(mode: DocMode): string {
  switch (mode) {
    case 'user-facing':
      return `You are writing a USER GUIDE for end-users of this project.
Focus on: what the project does, how to install it, how to use it,
configuration options, and practical examples.`;

    case 'technical':
      return `You are writing a TECHNICAL REFERENCE for developers.
Focus on: API reference, public functions/classes/interfaces, configuration
parameters, error handling, and internal behaviour.`;

    case 'architecture':
      return `You are writing an ARCHITECTURE OVERVIEW for contributors and architects.
Focus on: high-level system design, component relationships, data flow,
key technology choices, and design rationale.`;
  }
}

function getDocLabel(mode: DocMode): string {
  switch (mode) {
    case 'user-facing':
      return 'User Guide';
    case 'technical':
      return 'Technical Reference';
    case 'architecture':
      return 'Architecture Overview';
  }
}

// ---------------------------------------------------------------------------
// System prompts (detailed)
// ---------------------------------------------------------------------------

const USER_FACING_SYSTEM_PROMPT = `You are a technical writer specialising in end-user documentation.
You produce clear, friendly, well-structured markdown documents that help
non-expert users understand and use software projects.

Your output must be a valid markdown document with:
- A clear title
- A brief introduction / "What is this?" section
- Prerequisites / Installation section
- Usage / Getting Started section
- Configuration section (if applicable)
- Examples section with practical, copy-paste-ready snippets
- Troubleshooting section (if applicable)

Write in an active, welcoming tone. Avoid jargon unless it is explained.`;

const TECHNICAL_SYSTEM_PROMPT = `You are a technical writer specialising in API and developer documentation.
You produce precise, accurate, well-structured markdown documents for
developers integrating or extending software projects.

Your output must be a valid markdown document with:
- A clear title
- Overview section describing the module / package purpose
- Installation / Setup section
- API Reference section with all public symbols documented
- Configuration Reference section (all options with types and defaults)
- Error handling / Edge cases section
- Examples section with realistic code snippets

Be precise and complete. Document every public API surface.`;

const ARCHITECTURE_SYSTEM_PROMPT = `You are a software architect writing high-level design documentation.
You produce clear, insightful markdown documents that help new contributors
understand how a system is put together and why.

Your output must be a valid markdown document with:
- A clear title
- System overview (one paragraph)
- Goals and non-goals section
- Component diagram or description of major components
- Data flow section
- Key design decisions and rationale
- Technology choices section
- Future considerations / known limitations section

Use ASCII diagrams or structured lists to illustrate relationships.
Write for a technical audience (senior engineers, architects).`;
