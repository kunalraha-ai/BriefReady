import { useCallback, useEffect, useRef, useState } from 'react'
import { questions, type Project, type ProjectProps, type ProjectSummary } from './model'
import { changeProject, getProject, listProjects, createRecord, deleteProject } from './database'
import type { NewBrief } from './contracts'

export function messageOf(error: unknown) {
  return error instanceof Error ? error.message : 'Please try again.'
}

async function inference<T>(data: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch('/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal,
    cache: 'no-store',
  }).catch(() => {
    throw new Error('The analysis server is unreachable. Try again in a moment.')
  })
  const result = await response.json().catch(() => {
    throw new Error('Could not read the analysis response. Try again.')
  })
  if (!response.ok) throw new Error(result.error || 'Could not complete your request.')
  return result
}

export async function createProject(input: NewBrief, signal: AbortSignal) {
  const { project } = await inference<{ project: Project }>({ action: 'create', brief: input }, signal)
  signal.throwIfAborted()
  return { project: await createRecord(project) }
}

function saveMarkdown(markdown: string) {
  const url = URL.createObjectURL(new Blob([markdown], { type: 'text/markdown;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'checklist.md'
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

export function useWorkspace(home: boolean, id: string | undefined, notify: ProjectProps['notify']) {
  const [projects, setProjects] = useState<ProjectSummary[]>()
  const [loaded, setLoaded] = useState<Project>()
  const [loadError, setLoadError] = useState('')
  const [failure, setFailure] = useState('')
  const [pending, setPending] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const revisions = useRef(new Map<string, number>())
  // Serialize writes including an email autosave that may outlive its editor.
  const writes = useRef(Promise.resolve())
  useEffect(() => {
    setLoaded(undefined)
    setProjects(undefined)
    setFailure('')
    setLoadError('')
    if (home) return
    const controller = new AbortController()
    const signal = controller.signal
    const load = async () => {
      await writes.current
      if (id) {
        const project = await getProject(id)
        if (signal.aborted) return
        revisions.current.set(id, project.revision!)
        setLoaded(project)
      } else {
        const result = await listProjects()
        if (!signal.aborted) setProjects(result)
      }
    }
    load().catch((error) => {
      if (!signal.aborted) setLoadError(messageOf(error))
    })
    return () => controller.abort()
  }, [home, id, attempt])

  const commit = useCallback<ProjectProps['commit']>(
    (command, toast) => {
      if (!id) return Promise.resolve(false)
      setPending((n) => n + 1)
      const task = writes.current.then(async () => {
        try {
          const result = await changeProject(id, revisions.current.get(id), command)
          revisions.current.set(id, result.project.revision!)
          setLoaded((old) => (old?.id === id ? result.project : old))
          if (result.markdown) saveMarkdown(result.markdown)
          setFailure('')
          if (toast) notify(toast)
          return true
        } catch (error) {
          setFailure(messageOf(error))
          return false
        } finally {
          setPending((n) => n - 1)
        }
      })
      writes.current = task.then(() => {})
      return task
    },
    [id, notify],
  )
  const download: ProjectProps['download'] = (snapshot) => {
    void commit({ type: 'download', version: snapshot?.version }, 'Downloaded checklist.md')
  }
  const matchReply: ProjectProps['matchReply'] = async (text, signal) => {
    if (!id) throw new Error('Open the project again.')
    setPending((n) => n + 1)
    try {
      await writes.current
      const revision = revisions.current.get(id)
      const project = await getProject(id, revision)
      const answer = await inference<Awaited<ReturnType<ProjectProps['matchReply']>>>(
        { action: 'match', text, questions: questions(project) }, signal,
      )
      await getProject(id, revision)
      return answer
    } finally {
      setPending((n) => n - 1)
    }
  }
  const removeProject = useCallback((summary: ProjectSummary) => {
    setPending((n) => n + 1)
    const task = writes.current.then(async () => {
      try {
        await deleteProject(summary.id, summary.revision)
        revisions.current.delete(summary.id)
        setProjects((old) => old?.filter((project) => project.id !== summary.id))
        setLoaded((old) => old?.id === summary.id ? undefined : old)
      } finally {
        setPending((n) => n - 1)
      }
    })
    writes.current = task.then(() => {}, () => {})
    return task
  }, [])
  return {
    removeProject,
    project: loaded?.id === id ? loaded : undefined,
    projects,
    loadError,
    retry: () => setAttempt((n) => n + 1),
    controls: { commit, download, busy: pending > 0, matchReply, notify, failure },
  }
}
