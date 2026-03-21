# auto-doc

> Automatically update or generate documentation every time your code changes —
> powered by LLMs and zero manual effort.

`auto-doc` is a GitHub Action that watches for code commits, analyses what
changed using an LLM, and updates (or creates) the relevant documentation
files.  It only touches the sections that need updating — it never blindly
rewrites docs that are still accurate.

---

## Features

| Feature | Details |
|---|---|
| **Multiple doc modes** | User Guide, Technical Reference, Architecture Overview — or all three at once |
| **Smart diff analysis** | The LLM decides whether the changes are meaningful before writing anything |
| **Incremental updates** | Existing docs are updated in-place; only affected sections change |
| **Auto-commit** | Updated docs are committed and pushed back to your branch automatically |
| **Configurable** | Choose model, docs directory, skip threshold, commit message, and more |
| **Drop-in** | Works in any repository — add one workflow file and set one secret |

---

## Documentation Modes

| Mode | Input value | Output file | What it covers |
|---|---|---|---|
| User Guide | `user-facing` | `docs/user-guide.md` | What the project does, how to install and use it, examples |
| Technical Reference | `technical` | `docs/technical.md` | API reference, configuration, internal behaviour |
| Architecture Overview | `architecture` | `docs/architecture.md` | System design, components, data flow, technology choices |
| All modes | `all` *(default)* | all three files | Runs all three modes in sequence |

---

## Quick Start

### 1 — Add the secret

In your repository go to **Settings → Secrets and variables → Actions** and
add a secret named `OPENAI_API_KEY` with your OpenAI API key.

### 2 — Add the workflow

Create `.github/workflows/auto-doc.yml`:

```yaml
name: Auto-update Documentation

on:
  push:
    branches: [main]
    paths-ignore:
      - 'docs/**'
      - '*.md'

permissions:
  contents: write

jobs:
  update-docs:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 2
          token: ${{ secrets.GITHUB_TOKEN }}

      - uses: mstalcup/auto-doc@main
        with:
          openai-api-key: ${{ secrets.OPENAI_API_KEY }}
          github-token: ${{ secrets.GITHUB_TOKEN }}
```  On every push to `main` the action will:

1. Detect which source files changed.
2. Ask the LLM whether the changes are worth documenting.
3. Generate or update the relevant doc files.
4. Commit and push the docs back to the branch.

---

## Inputs

| Input | Required | Default | Description |
|---|---|---|---|
| `openai-api-key` | **yes** | — | OpenAI API key |
| `mode` | no | `all` | Doc mode: `user-facing`, `technical`, `architecture`, or `all` |
| `openai-model` | no | `gpt-4o` | OpenAI model to use |
| `docs-directory` | no | `docs` | Directory where docs will be written |
| `skip-threshold` | no | `10` | Min changed lines to trigger an update (set `0` to always run) |
| `commit-docs` | no | `true` | Whether to commit and push updated docs |
| `commit-message` | no | `docs: auto-update documentation [skip ci]` | Commit message |
| `github-token` | no | — | Token used to push doc commits (pass `${{ secrets.GITHUB_TOKEN }}`) |
| `max-files-context` | no | `20` | Max changed files sent to the LLM (avoids token limits) |

## Outputs

| Output | Description |
|---|---|
| `docs-updated` | `"true"` if docs were committed, `"false"` otherwise |
| `modes-updated` | Comma-separated list of modes that were updated |

---

## Advanced Usage

### Run a specific mode only

```yaml
- uses: mstalcup/auto-doc@main
  with:
    openai-api-key: ${{ secrets.OPENAI_API_KEY }}
    mode: technical
```

### Manual trigger with mode selection

```yaml
on:
  workflow_dispatch:
    inputs:
      mode:
        description: Documentation mode
        default: all
        type: choice
        options: [all, user-facing, technical, architecture]

jobs:
  update-docs:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 2, token: '${{ secrets.GITHUB_TOKEN }}' }
      - uses: mstalcup/auto-doc@main
        with:
          openai-api-key: ${{ secrets.OPENAI_API_KEY }}
          mode: ${{ inputs.mode }}
```

### Use a different OpenAI model

```yaml
- uses: mstalcup/auto-doc@main
  with:
    openai-api-key: ${{ secrets.OPENAI_API_KEY }}
    openai-model: gpt-4-turbo
```

### Never skip (always update docs)

```yaml
- uses: mstalcup/auto-doc@main
  with:
    openai-api-key: ${{ secrets.OPENAI_API_KEY }}
    skip-threshold: '0'
```

---

## How It Works

```
Push to main
    │
    ▼
Get changed files (git diff)
    │
    ▼
Below skip threshold?  ──yes──► stop
    │ no
    ▼
LLM: are changes meaningful?  ──no──► stop
    │ yes
    ▼
For each enabled mode:
  ├─ Read existing doc (if any)
  ├─ LLM: generate or update doc
  └─ Write file to docs/
    │
    ▼
git add → git commit → git push
```

---

## Contributing

```bash
npm install
npm run build   # compile TypeScript → dist/
npm test        # run Jest test suite
npm run all     # build + bundle with ncc
```

---

## License

MIT

