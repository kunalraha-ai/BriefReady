# Round 3 verification

The delivery review is available inside each project's **Code verification** tab. The two supported sources feed one report. The main scope and its approval history remain authoritative and are never changed by a scan.

| Check | Coverage |
| --- | --- |
| `npm test` | Python API tests, including 12 synthetic GitHub MCP protocol and request-boundary cases. |
| `npm run test:code` | 10 ZIP tests and 11 tests of matching, references, indeterminate results and approval snapshots. |
| `npm run test:browser` | Builds the production bundles and exercises the whole scope workflow at desktop and narrow mobile sizes (1,312 px and 375 px). The new steps scan a real deflated ZIP in a Worker; assert that no POST was sent; compare versions; follow file/line citations; clear the scan; read a pinned file using the real FastAPI integration and a simulated remote MCP response; switch project and refresh to check isolation. |
| `node tests/requirement-verification-browser.mjs` | Standalone component tests: filter, scope selection, references, responsive layout and escaped source snippets. |

These checks can run offline once npm/Python dependencies and Chromium are installed. A live GitHub fine-grained token is **not** included; no authenticated production repository read, live Gnani inference or deployment was part of these checks. Source matches are review leads, not execution tests.
