import { currentApproval, versionOf, type Approval, type Project } from './model.ts'

// Keep pasted content on a single line inside its checklist item. Escape
// markup, HTML and the automatic link patterns used by Markdown viewers.
function plain(value: string) {
  return value
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/&(?=#?\w+;)/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/[\\`*_\[\]~|]/g, '\\$&')
    .replace(/\b(https?|ftp):\/\//gi, '$1&#58;//')
    .replace(/\b(www)\./gi, '$1&#46;')
    .replace(/(\S)@(\S)/g, '$1&#64;$2')
}

export function checklist(p: Project, snapshot?: Approval): string {
  const approval = snapshot ?? currentApproval(p)
  if (approval?.markdown) return approval.markdown
  const version = approval?.version ?? versionOf(p)
  const { requirements, materials } = approval ?? p
  const open = requirements.filter((r) => r.status !== 'Confirmed')
  const pending = materials.filter((m) => m.status !== 'Reviewed')
  const lines = [
    `# ${plain(p.name) || 'Untitled project'}`,
    '',
    [`Scope v${version}`, approval ? 'Approved' : 'Draft', plain(p.client)].filter(Boolean).join(' · '),
    '',
    `${requirements.length - open.length} of ${requirements.length} requirements confirmed · ${materials.length - pending.length} of ${materials.length} materials reviewed`,
    '',
    '## Requirements',
    '',
  ]

  if (!requirements.length) lines.push('No requirements recorded yet.')
  for (const r of requirements) {
    lines.push(`- [${r.status === 'Confirmed' ? 'x' : ' '}] ${plain(r.id)} · ${r.status} · ${plain(r.title)}`)
    if (r.evidence.trim()) lines.push(`  - Brief “${plain(r.evidence)}”`)
    if (r.answer?.trim()) {
      if (r.question.trim()) lines.push(`  - Question “${plain(r.question)}”`)
      lines.push(`  - Answer “${plain(r.answer)}”`)
    }
  }

  lines.push('', '## Open questions', '')
  if (!open.length) lines.push('No open questions.')
  open.forEach((r, i) => {
    const question = plain(r.question) || `What should we agree on for “${plain(r.title)}”?`
    lines.push(`${i + 1}. ${plain(r.id)} — ${question}`)
  })

  lines.push('', '## Materials', '')
  if (!materials.length) lines.push('No materials requested.')
  for (const m of materials) {
    lines.push(`- [${m.status === 'Reviewed' ? 'x' : ' '}] ${plain(m.id)} · ${m.status} · ${plain(m.name)}`)
    if (m.note.trim()) lines.push(`  - ${plain(m.note)}`)
  }

  lines.push('', '## Scope approval', '')
  if (approval) {
    lines.push(
      `Approved v${version} on ${new Date(approval.at).toISOString().replace('T', ' ').slice(0, 19) + ' UTC'}.`,
    )
    if (approval.note.trim()) lines.push('', plain(approval.note))
  } else {
    if (!requirements.length) lines.push('- [ ] Add requirements from the client brief.')
    if (open.length)
      lines.push(`- [ ] Resolve open questions for ${open.map((r) => plain(r.id)).join(', ')}.`)
    if (pending.length) lines.push(`- [ ] Follow up on ${pending.map((m) => plain(m.id)).join(', ')}.`)
    lines.push(`- [ ] Review and approve scope v${version}.`)
  }
  return lines.join('\n') + '\n'
}
