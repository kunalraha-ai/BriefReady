import { useEffect, useId, useRef, type ReactNode } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  CircleDashed,
  Clock3,
  FileCheck2,
  FileText,
  History,
  Mail,
  MessageSquareText,
  PackageCheck,
  Pencil,
  X,
  Download,
} from 'lucide-react'
import type { Entry, Material, Requirement } from './model'

export function Brand() {
  return (
    <a className="brand" href="#/" aria-label="BriefReady home">
      <img src="/mark.svg" width="33" height="33" alt="" />
      <span>BriefReady</span>
    </a>
  )
}

export function ProjectIcon({ name, size = 36 }: { name: string; size?: number }) {
  // Choose a consistent geometric monogram for each project, including on reload.
  const palettes = [
    ['#e8eeff', '#345aef'],
    ['#e1f8f3', '#07816b'],
    ['#fff0e6', '#de562b'],
    ['#f2eaff', '#8652dd'],
    ['#ffeaf4', '#d94c90'],
    ['#e1f4ff', '#1787b8'],
  ]
  const key = Array.from(name).reduce((seed, c) => (Math.imul(seed, 31) + c.charCodeAt(0)) >>> 0, 0)
  const [background, color] = palettes[key % palettes.length]
  return (
    <span
      aria-hidden="true"
      className="project-icon"
      style={{ width: size, height: size, background, color }}
    >
      <svg viewBox="0 0 24 24" fill="currentColor">
        {
          [
            <path key="a" d="M2 22 10 2h5L7 22zm8 0 6-15 6 15z" />,
            <path
              key="b"
              d="M12 12C-4 11 1-4 10 3c3 2 2 6 2 9C13-4 28 1 21 10c-2 3-6 2-9 2 16 1 11 16 2 9-3-2-2-6-2-9C11 28-4 23 3 14c2-3 6-2 9-2Z"
            />,
            <path
              key="c"
              d="M10 1h4v7l6-3.5 2 3.5-6 4 6 3.5-2 3.5-6-3.5V23h-4v-7.5L4 19l-2-3.5L8 12 2 8l2-3.5L10 8Z"
            />,
            <path
              key="d"
              d="M12 1 1 7l11 6 11-6Zm0 14 9-5 2 1.5-11 6-11-6L3 10Zm0 5 9-5 2 1.5-11 6-11-6L3 15Z"
            />,
            <path key="e" d="M12 0q1 11 12 12-11 1-12 12Q11 13 0 12 11 11 12 0" />,
            <path key="f" d="M2 10 10 2v20l-8-8zm10-8 10 8v4L12 22Z" />,
          ][key % 6]
        }
      </svg>
    </span>
  )
}

export function Modal({
  title,
  onClose,
  children,
  large = false,
  subtitle,
}: {
  title: ReactNode
  onClose: () => void
  children: ReactNode
  large?: boolean
  subtitle?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const label = useId()
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      dialog.close()
      document.body.style.overflow = before
    }
  }, [])
  return (
    <dialog
      className={'modal' + (large ? ' large' : '')}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
      aria-labelledby={label}
    >
      <div className="modal-inner">
        <div className="modal-title">
          <h2 id={label}>{title}</h2>
          <button type="button" aria-label="Close" className="icon-btn" onClick={onClose}>
            <X size={19} />
          </button>
        </div>
        {subtitle && <p className="modal-sub">{subtitle}</p>}
        {children}
      </div>
    </dialog>
  )
}

type StatusType =
  | Requirement['status']
  | Material['status']
  | 'Approved'
  | 'In review'
  | 'Ready for approval'
const statusIcons = {
  Confirmed: CheckCircle2,
  Missing: CircleDashed,
  Unclear: AlertCircle,
  Promised: Clock3,
  Received: PackageCheck,
  Reviewed: FileCheck2,
  Approved: CheckCircle2,
  'In review': Clock3,
  'Ready for approval': FileCheck2,
}
export function Badge({ status }: { status: StatusType }) {
  const Icon = statusIcons[status]
  return (
    <span className={'badge s-' + status.split(' ')[0]}>
      <Icon size={13.5} />
      {status}
    </span>
  )
}

export const activityIcons: Record<Entry['type'], typeof History> = {
  brief: FileText,
  edit: Pencil,
  reply: MessageSquareText,
  material: PackageCheck,
  email: Mail,
  download: Download,
  approval: FileCheck2,
}
