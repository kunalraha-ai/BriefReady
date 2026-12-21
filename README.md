# BriefReady

A complete hackathon-ready React + TypeScript + Vite frontend and Gnani Evon serverless backend for Vercel. It includes the original black and ice-blue design, animated Greek typography, Apollo artwork, contextual guides, demo emails, requirements, evidence, clarification emails, reply matching, materials, versioned approvals, Markdown checklists and history.

## Run locally

1. Install Node.js 22 or newer.
2. In this folder, open the included `.env` file. Set `GNANI_API_KEY` to your Gnani API key. The Evon endpoint and model are preconfigured.
3. Run:

   ```sh
   npm ci
   npm run dev
   ```

4. Open the URL printed by Vite. Click Open dashboard, then New project. The page guide includes a demo email. Use the demo reply in the Replies page.

If your key is unavailable or inference fails, BriefReady uses local classification and matching rules. Each result identifies the engine actually used. The demo examples are opt-in and never seed the dashboard.

## Deploy to Vercel

1. Create a Git repository from the contents of this folder (do not commit `.env`).
2. Push the repository and import it into Vercel. Select the Vite framework preset. The included `vercel.json` sets the build command, output directory and API function maximum duration.
3. In the Vercel project's environment variable settings, add:

   | Name | Value |
   | --- | --- |
   | GNANI_API_KEY | Your actual Gnani API key (mark as sensitive) |

   The API endpoint defaults to `https://api.vachana.ai/v1/chat/completions` and the model defaults to `evon-v3.5`. You can optionally set `GNANI_CHAT_URL`, `GNANI_MODEL` and `BRIEFREADY_LLM_PROVIDER=gnani` in Vercel. No other service credentials are needed.

4. Deploy. Vercel builds the frontend into `dist/` and serves the function in `api/ai.ts` at `/api/ai`. To test inference, create a project using the demo email and inspect the Requirements page's analysis label. With a valid key and a successful model response, the label identifies Gnani Evon v3.5. Repeat with the demo reply.

Keep the API key on the server. Never prefix it with `VITE_`. The provided blank .env is ignored by Git and is intended for local development. Configure the key in Vercel's environment settings for deployment.

## Storage

The Vercel edition uses IndexedDB in the browser. Projects, history, draft emails, material statuses and approval snapshots survive page refreshes and browser restarts. Each browser profile and site origin has its own workspace. Private browsing or clearing site data can remove it. A second device, browser or Vercel preview URL has a different workspace. This approach is suitable for a live single-user hackathon demo. Export approved checklists before clearing the workspace. For a public multi-user product, add account-based access and a managed database.

Browser storage is not used for inference credentials. The serverless endpoint sends relevant brief and reply information to Gnani for inference. It does not save projects to Vercel's filesystem.

## Main source files

- `src/Landing.tsx` and `src/Constellation.tsx` – landing page and animation.
- `src/main.tsx`, `src/Workspace.tsx`, `src/Correspondence.tsx` and `src/Tutorial.tsx` – project workflow and page guides.
- `src/database.ts` – IndexedDB read/write transactions and revision checks.
- `src/workflow.ts` – requirement, material, email, reply, approval and checklist transitions.
- `api/ai.ts` and `server/ai-route.ts` – Vercel function entry and validated request dispatch.
- `server/gnani.ts` and `server/intelligence.ts` – Gnani Evon provider, evidence-linked extraction and reply matching, with fallback.
- `src/assets/` – original artwork and font assets.

## Checks

```sh
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

The tests use simulated Evon responses or local rules so they do not require a live API key. Live Evon use requires a valid credential. For a public website keep a provider usage limit or Vercel deployment protection appropriate to your audience, since anonymous visitors may run inference.
