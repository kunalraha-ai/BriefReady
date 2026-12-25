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

Open the included `.env` file. If working from a Git clone, copy `.env.example` to `.env` first.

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

Open the URL printed by Vite. It forwards `/api/ai` to FastAPI on port 8000. If you use a different Uvicorn port, set `BRIEFREADY_API_PORT` to that port before starting Vite. A blank workspace is presented on the first visit. The rules fallback keeps the demo usable without a configured API key, and each analysis identifies the engine that produced the result.

### Judge walkthrough

1. Select **Open dashboard → New project → Use demo email → Analyze brief**. The sample creates a fictional bakery website project.
2. In **Requirements**, inspect a finding and its original evidence. Check the open questions.
3. Open **Clarification email** to edit the generated questions, copy the email and save the draft.
4. Open **Replies → Use demo reply → Match answers**. Review the proposed answers and select **Apply answers**.
5. Under **Materials**, move the promised logo to Received and then Reviewed to simulate the handoff.
6. Open **Scope approval**, review the project and confirm version 1.
7. Download `checklist.md` and explore **History** to review the recorded decisions.

The translucent guides appear only in the relevant project screens. Demo content is inserted on request.

## Deploy to Vercel

The repository includes [`vercel.json`](vercel.json) with the Vite preset, build output and API function duration.

1. Push the project to a GitHub repository. Keep your real `.env` file untracked.
2. Import the repository into Vercel and select the **Vite** framework preset.
3. In **Project Settings → Environment Variables**, add `GNANI_API_KEY` and mark it as sensitive.
4. Deploy the project. Vercel builds the static frontend into `dist/` and serves the FastAPI app in `api/ai.py` at `/api/ai`. The Python function installs its dependencies from `requirements.txt`. See the [Vercel Python function documentation](https://vercel.com/docs/functions/runtimes/python/api-directory).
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
npm run build
npx playwright install chromium
npm run test:browser
```

The tests use simulated provider responses or local rules and exercise brief analysis, reply matching, evidence links, material tracking, approval snapshots, persistence, checklist downloads and desktop/mobile workflows. Live inference requires a valid Gnani key.

## License

BriefReady is released under the [MIT License](LICENSE).

The bundled Inter font retains its [SIL Open Font License](src/assets/Inter-LICENSE.txt). The [artwork notes](src/assets/ARTWORK.md) describe the original 3D shapes and logo. Third-party names and logos identify the technologies used and remain the property of their respective owners.

---

<div align="center">
  <img src="docs/briefready-logo.svg" alt="" width="32" />
  <p><strong>BriefReady</strong> · From brief to clear scope.</p>
</div>
