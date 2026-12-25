import { useEffect, useRef, useState, type FormEvent } from 'react';
import { GitBranch, LockKeyhole } from 'lucide-react';
import './github-mcp.css';

export type GitHubEvidence = { path: string; line: number; text: string };
export type GitHubSummary = {
  source: 'github'; label: string; filesScanned: number; filesSkipped: number;
  truncated: boolean; limitations: string[];
};

export function GitHubMcp({ onScan, onScanStart }: { onScanStart?: () => void; onScan: (evidence: GitHubEvidence[], summary: GitHubSummary) => void }) {
  const token = useRef<HTMLInputElement>(null);
  const current = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [completed, setCompleted] = useState('');
  useEffect(() => () => current.current?.abort(), []);

  async function scan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (current.current || !token.current) return;
    const form = new FormData(event.currentTarget);
    const secret = token.current.value.trim();
    token.current.value = '';
    setError(''); setCompleted('');
    if (window.location.protocol !== 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)) {
      setError('Use HTTPS or a local loopback address before sharing a token.'); return;
    }
    if (!secret.startsWith('github_pat_')) {
      setError('Use a fine-grained GitHub token, not a classic token.'); return;
    }
    const repository = String(form.get('repository') ?? '').trim();
    const sha = String(form.get('sha') ?? '').trim();
    const paths = String(form.get('paths') ?? '').split(/\r?\n/).map(v => v.trim()).filter(Boolean);
    if (paths.length < 1 || paths.length > 8) { setError('Choose 1–8 exact paths, one per line.'); return; }
    const controller = new AbortController();
    current.current = controller;
    onScanStart?.();
    setBusy(true);
    try {
      const response = await fetch('/api/github_scan', {
        method: 'POST', mode: 'same-origin', credentials: 'omit', redirect: 'error',
        referrerPolicy: 'no-referrer', cache: 'no-store', signal: controller.signal,
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + secret },
        body: JSON.stringify({ repository, sha, paths }),
      });
      const data = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok) {
        setError(typeof data.error === 'string' ? data.error : 'The read could not be completed.'); return;
      }
      if (!Array.isArray(data.evidence) || data.summary?.source !== 'github') {
        setError('No valid scan result was returned.'); return;
      }
      onScan(data.evidence, data.summary);
      setCompleted(`Read ${data.summary.filesScanned} file(s); skipped ${data.summary.filesSkipped}.`);
    } catch {
      if (!controller.signal.aborted) setError('Could not reach the scan service. Try again with a fresh token.');
    } finally {
      if (current.current === controller) current.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return <section className="br-github" aria-label="GitHub MCP source">
    <header><span className="br-github__mark"><GitBranch size={19} aria-hidden="true" /></span>
      <div><h3>Read from GitHub</h3><p>Inspect selected source files at one exact commit through GitHub’s read-only MCP server.</p></div>
    </header>
    <form onSubmit={scan} autoComplete="off">
      <label>Repository (owner/repo)<input name="repository" required maxLength={141} placeholder="octocat/project" spellCheck={false} /></label>
      <label>Commit SHA<input name="sha" required minLength={40} maxLength={40} pattern="[A-Fa-f0-9]{40}" title="Full 40-character commit SHA" placeholder="Full 40-character commit SHA" spellCheck={false} /></label>
      <label>Source file paths (one per line)<textarea name="paths" required maxLength={2000} rows={3} placeholder={'src/app.tsx\nbackend/service.py'} spellCheck={false} /></label>
      <label>Fine-grained access token<input ref={token} type="password" required autoComplete="off" spellCheck={false} placeholder="github_pat_…" maxLength={256} /></label>
      <div className="br-github__note"><LockKeyhole size={16} aria-hidden="true" />
        <p>Use a short-lived token for <strong>only this repository</strong> with <strong>Contents: Read-only</strong>. BriefReady passes it to GitHub’s official MCP server for this scan. The app does not save the token or send it to an AI model. Only choose files you are allowed to share with this BriefReady instance.</p>
      </div>
      <label className="br-github__consent"><input type="checkbox" required />I authorize this one-time read of the selected files.</label>
      {error && <p className="br-github__error" role="alert">{error}</p>}
      {completed && <p role="status">{completed}</p>}
      <button className="br-github__submit" type="submit" disabled={busy}>{busy ? 'Reading selected files…' : 'Read selected files'}</button>
    </form>
  </section>;
}
