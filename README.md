<div align="center">
  <img src="docs/briefready-logo.svg" alt="BriefReady logo" width="96" height="96" />

  <h1>BriefReady</h1>

  <p><strong>Turn client briefs into evidence-backed, approved project scopes.</strong></p>
  <p>An AI-assisted scoping workspace for freelancers, agencies and project teams.</p>

  <p>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-a4c7ff?style=flat-square" alt="MIT license" /></a>
    <img src="https://img.shields.io/badge/Version-1.1.0-2b3b52?style=flat-square" alt="Version 1.1.0" />
    <img src="https://img.shields.io/badge/Status-MVP-2b3b52?style=flat-square" alt="MVP" />
  </p>

  <p>
    <a href="#workflow-demo">Demo</a> ·
    <a href="#features">Features</a> ·
    <a href="#architecture">Architecture</a> ·
    <a href="#getting-started">Quick start</a> ·
    <a href="#deploy-to-vercel">Deployment</a>
  </p>

  <p>
    <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-101722?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React" /></a>
    <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-101722?style=for-the-badge&logo=typescript&logoColor=629aee" alt="TypeScript" /></a>
    <a href="https://vite.dev/"><img src="https://img.shields.io/badge/Vite-101722?style=for-the-badge&logo=vite&logoColor=bd9bff" alt="Vite" /></a>
    <a href="https://fastapi.tiangolo.com/"><img src="https://img.shields.io/badge/FastAPI-101722?style=for-the-badge&logo=fastapi&logoColor=40c8a2" alt="FastAPI" /></a>
    <a href="https://vercel.com/"><img src="https://img.shields.io/badge/Vercel-101722?style=for-the-badge&logo=vercel&logoColor=white" alt="Vercel" /></a>
    <a href="https://www.python.org/"><img src="https://img.shields.io/badge/Python-101722?style=for-the-badge&logo=python&logoColor=6fa7e3" alt="Python" /></a>
  </p>
  <p>
    <a href="https://www.gnani.ai/resources/evon-v3-5"><img src="https://img.shields.io/badge/Gnani_AI-Evon_v3.5-497da6?style=flat-square" alt="Gnani AI Evon v3.5" /></a>
    <a href="https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API"><img src="https://img.shields.io/badge/Storage-IndexedDB-497da6?style=flat-square" alt="IndexedDB" /></a>
  </p>
</div>

---

## Workflow demo

<div align="center">
  <a href="docs/workflow.gif"><img src="docs/workflow.gif" alt="BriefReady walkthrough showing project creation, requirements, evidence, clarification, reply matching, materials, scope approval, history and checklist export" width="100%" /></a>
  <p><em>A recording of the actual application using the fictional bakery demo and the rules fallback.</em></p>
  <p><a href="docs/preview.webp">View landing page still</a> · <a href="#getting-started">Run the demo locally</a></p>
</div>

## Overview

Client requests often arrive as emails full of implicit assumptions, unresolved questions and details scattered across replies. BriefReady brings those decisions together in a structured workspace, helping teams reach an agreed scope before development begins.

The application combines evidence-linked requirement extraction and client reply matching with human review, material tracking, versioned approvals and a portable Markdown checklist. The dashboard lets you filter by approval status, switch between list and grid views, star projects, and review recent activity. Press **Ctrl+K** or **⌘K** to find a project by name or client. Each project screen has a guide you can dismiss and reopen.

## Features

| Capability | What it does |
| --- | --- |
| Requirement extraction | Converts a pasted brief into editable requirements with stable IDs. |
| Evidence-linked classification | Distinguishes Confirmed, Unclear and Missing requirements, linking findings to exact source text when evidence exists. |
| Clarification email | Generates a focused, editable email from outstanding questions. |
| Reply processing | Suggests matches between client answers and open requirements, leaving every decision subject to review. |
| Materials tracker | Records promised, received, reviewed and missing client assets. |
| Scope approval | Captures an approved, versioned snapshot of the requirements and materials. |
| Markdown export | Previews and downloads a portable `checklist.md` for the current or an approved scope. |
| Codebase ZIP | Reads a source-only ZIP in a dedicated browser worker without running the uploaded code. |
| Requirement-to-code verification | Compares the working or approved scope with source excerpts and shows actionable file:line references, partial coverage and cases requiring review. |
| Limited GitHub MCP integration | Reads only explicitly selected files from one repository and pinned commit using GitHub’s remote MCP server. |
| Project workspace and history | Keeps original briefs, drafts, client replies, revisions, approvals and export events accessible. |

## Architecture

<div align="center">
  <a href="docs/architecture.svg"><img src="docs/architecture.svg" alt="Architecture diagram showing browser-local workflow and IndexedDB, Vercel inference endpoint, Gnani Evon API and rules fallback" width="100%" /></a>
</div>

### How data flows

1. The user pastes a client brief. The frontend sends it to the same-origin `POST /api/ai` serverless endpoint.
2. The inference adapter calls Gnani Evon using a server-side API key, validates requests and model responses with Pydantic and links findings to the original statements. When inference is unavailable, the rules engine extracts conservative findings.
3. Requirements, questions and materials return to the browser. IndexedDB stores the project. The browser handles edits, drafts, history, review and exports.
4. A pasted client reply goes to the same endpoint with the currently open questions. Suggestions are reviewed by the user before they are saved.
5. Confirming a scope stores an approval snapshot. Later revisions keep that version available, and each version can be exported as Markdown.

### Round 3: from scope to code evidence

Open a project and choose **Code verification**. You can scan your own ZIP without an account or API key, or explicitly authorize a one-time GitHub read. Scans are not stored in IndexedDB. Leaving the current project, switching sources, clearing the scan, or refreshing clears the source excerpts. Changing tabs within the same open project retains a completed scan. This review never changes the client's scope or approvals.

```mermaid
flowchart LR
  ZIP[Source ZIP] --> W[Isolated browser worker]
  S[Approved snapshot or working scope] --> M[Local requirement matcher]
  W --> E[Ephemeral file and line excerpts]
  U[One repo, commit and selected paths] --> F[FastAPI GitHub scan]
  F -->|Read-only MCP| GH[GitHub get_file_contents]
  GH -->|Selected source lines| F
  F --> E
  E --> M
  M --> R[Evidence, limits and human review]
```

**ZIP review.** Choose a UTF-8 source ZIP up to 12 MiB. The worker reads supported ZIP32 stored or deflated text sources; it skips dependencies, generated output, common sensitive files and unsupported formats. It caps file size, directory entries, total decompressed bytes, evidence lines and runtime. It does not unpack to disk, install packages, build the project, contact an AI model or execute the source. Secret filters are best-effort: choose source-only inputs, never credential archives.

**Requirement evidence.** The report opens on the latest approved scope (or the draft if unapproved). Select an older approval or the current working scope, filter findings and open a requirement to inspect its exact snippets. **Evidence found** is a textual implementation lead; **Needs review** flags ambiguous, partial or non-code evidence; **Not located** means not found *in this input*, never that the feature is absent. **Not scanned** is distinct from an empty match. No finding certifies runtime behavior or replaces a test.

**GitHub review.** Choose **GitHub MCP**, specify one repository, a full commit SHA and up to eight exact file paths, then explicitly authorize a read. Use a short-lived fine-grained token restricted to that repository and **Contents: read-only**. BriefReady’s server transmits it to GitHub's fixed official MCP endpoint for this request only; it does not save it or send it to a model. GitHub is the only networked source. If the provider cannot return an exact path-and-commit-bound source resource, the file is skipped rather than trusted. See the [GitHub MCP guide](docs/github-mcp.md) for supported paths, limits, permissions and deployment considerations.

### Technology stack

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Frontend | React, TypeScript, Vite | Responsive workspace, landing page and animation |
| UI | CSS, Lucide React, Inter | Components, icons and typography |
| Model | Gnani AI Evon v3.5 | Requirement extraction and free-text reply matching |
| Backend | Python, FastAPI, HTTPX, Vercel Functions | Server-side inference, evidence checks and rules fallback |
| Validation | Pydantic, Zod | API and model schemas in Python, browser workflow commands in TypeScript |
| Persistence | IndexedDB | Browser-local projects and approval snapshots |
| Testing | Python unittest, Playwright | API, workflow and responsive browser checks |

## Getting started

### Prerequisites

- Python 3.12+ and Node.js 22.13+ with npm
- A [Gnani AI API key](https://app.gnani.ai/) for live Evon inference

### Local development

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
npm ci
```

For optional live inference, copy `.env.example` to a private local `.env` file. No credential file is shipped.

```dotenv
BRIEFREADY_LLM_PROVIDER=gnani
GNANI_CHAT_URL=https://api.vachana.ai/v1/chat/completions
GNANI_MODEL=evon-v3.5
GNANI_API_KEY=
```

For live inference, fill in `GNANI_API_KEY`. The endpoint and model are preconfigured using [Gnani's developer guide](https://www.gnani.ai/resources/blogs/agent-artificial-intelligence-a-practical-guide-to-building-ai-agents).

Start FastAPI from the repository root.

```bash
python -m uvicorn api.ai:app --env-file .env --reload
```

Open a second terminal in the repository root and start Vite.

```bash
npm run dev
```

Open the URL printed by Vite. It forwards `/api/ai` and `/api/github_scan` to FastAPI on port 8000. If you use a different Uvicorn port, set `BRIEFREADY_API_PORT` to that port before starting Vite. A blank workspace is presented on the first visit. The rules fallback keeps the demo usable without a configured API key, and each analysis identifies the engine that produced the result.

### Judge walkthrough

1. On the landing page, select **Try the bakery tutorial** (or use **Open dashboard → New project → Use demo email**). Review the fictional bakery brief, then select **Analyze brief**.
2. In **Requirements**, inspect the extracted requirements and their original evidence. Check the open questions.
3. Open **Clarification email** to edit the generated questions and save the draft. Copy it if you like, but do not send it to anyone during the demo.
4. Open **Replies → Use demo reply → Match answers**. Review the proposed answers and select **Apply answers**. Resolve any remaining questions using the tutorial or your own explicit fictional decisions.
5. Under **Materials**, inspect the promised logo and keep it Promised. The sample does not include a client logo; scope approval can record that outstanding item.
6. Open **Scope approval**, review the project and confirm version 1. The tutorial does not approve on your behalf.
7. Open **Code verification → ZIP archive**. Drag the built-in `bakery-sample.zip` zipped-folder illustration along the arrow into the ZIP drop zone, or click or tap the folder. No download, file picker, account, or token is needed for the sample.
8. Inspect the findings and source references. The sample deliberately implements a responsive bakery product catalog but omits full contact and payment functionality. Expect a mixture of code evidence and gaps, not a completed implementation. Findings are real static text matches: actual status and wording depend on the scope extracted and confirmed. Inspect references and test behavior before making a delivery decision.
9. Open **History** to see recorded decisions, then **Checklist** to export `checklist.md`. You can also clear the scan and repeat it, or select your own source-only ZIP.

The tutorial inserts fictional content only on request and uses the same project, approval, and isolated ZIP scan paths as other work. The built-in sample archive is scanned locally; its contents are never executed or uploaded. GitHub MCP is optional and not required to finish the tutorial. See the [sample project notes](docs/bakery-demo.md) for its intentional omissions and reproducible ZIP build.

## Deploy to Vercel

The repository includes [`vercel.json`](vercel.json) with the Vite preset, build output and API function duration.

1. Push the project to a GitHub repository. Keep your real `.env` file untracked.
2. Import the repository into Vercel and select the **Vite** framework preset.
3. In **Project Settings → Environment Variables**, add `GNANI_API_KEY` and mark it as sensitive.
4. Deploy the project. Vercel builds the static frontend into `dist/` and serves the FastAPI app in `api/ai.py` at `/api/ai`. The separate `api/github_scan.py` entry serves `POST /api/github_scan`. Local Uvicorn serves both routes. The Python function installs its dependencies from `requirements.txt`. See the [Vercel Python function documentation](https://vercel.com/docs/functions/runtimes/python/api-directory).
5. Run the demo brief and reply. The Requirements and Replies screens display the analysis engine used. With valid credentials and successful provider responses, they identify Gnani Evon v3.5.

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `GNANI_API_KEY` | — | Required secret for live inference |
| `BRIEFREADY_LLM_PROVIDER` | Gnani when a key is present | AI provider selection |
| `GNANI_CHAT_URL` | `https://api.vachana.ai/v1/chat/completions` | Optional provider endpoint override |
| `GNANI_MODEL` | `evon-v3.5` | Optional model override |

Keep the API key server-side. Vite exposes variables prefixed with `VITE_` to the browser, so use the exact name `GNANI_API_KEY`. See the [Vercel environment variable documentation](https://vercel.com/docs/environment-variables) for deployment setup.

## Data and privacy

This MVP uses IndexedDB to persist projects, history, material states and approval snapshots. Data survives refreshes and browser restarts, subject to browser storage settings. Each browser profile and origin has its own workspace. Clearing site data can remove the data, and a different device has a separate workspace.

The browser also saves the sidebar, starred project IDs, and list or grid preferences in local storage.

The API receives the brief or reply content necessary for inference and does not persist project records to Vercel's filesystem. The Gnani key is held server-side. A shared production workspace would require account-based access, a managed database and an appropriate provider usage limit.

## Project structure

```text
BriefReady-Vercel/
├── api/
│   └── ai.py                   # FastAPI entry point for /api/ai
├── backend/
│   ├── schemas.py              # Pydantic request and model schemas
│   ├── projects.py             # Validated project creation
│   ├── gnani.py                # Gnani Evon client
│   ├── intelligence.py         # Evidence-linked extraction and reply matching
│   └── rules.py                # Local analysis and matching fallback
├── src/
│   ├── assets/                # 3D shapes and Inter font
│   ├── Landing.tsx            # Animated landing experience
│   ├── Dashboard.tsx          # Filters, list and grid views, activity
│   ├── Workspace.tsx          # Requirements, materials, scope, history
│   ├── Correspondence.tsx     # Clarification email and replies
│   ├── Tutorial.tsx           # Contextual demo guidance
│   ├── database.ts            # IndexedDB and revision checks
│   ├── workflow.ts            # Project state transitions
│   └── checklist.ts           # Markdown document generation
├── docs/                     # Logo, architecture and workflow GIF
├── public/                   # Site icon
├── tests/                    # API and browser verification
├── requirements.txt          # Python dependencies
├── .env.example              # Environment template
├── vercel.json               # Deployment configuration
└── LICENSE
```

## Testing

```bash
npm test
npm run test:code
npm run build
npx playwright install chromium
npm run test:browser
```

The new tests cover ZIP intake/limits, matching, immutable snapshots and the read-only MCP protocol. The browser suite uses the production build and a real local API, mocking only the external GitHub transport for its GitHub path. It needs no real PAT, does not send ZIPs anywhere and does not validate live GitHub access.

The tests use simulated provider responses or local rules and exercise brief analysis, reply matching, evidence links, material tracking, approval snapshots, persistence, checklist downloads and desktop/mobile workflows. Live inference requires a valid Gnani key.

## License

BriefReady is released under the [MIT License](LICENSE).

The bundled Inter font retains its [SIL Open Font License](src/assets/Inter-LICENSE.txt). The [artwork notes](src/assets/ARTWORK.md) describe the original 3D shapes and logo. Third-party names and logos identify the technologies used and remain the property of their respective owners.

---

<div align="center">
  <img src="docs/briefready-logo.svg" alt="" width="32" />
  <p><strong>BriefReady</strong> · From brief to clear scope.</p>
</div>
