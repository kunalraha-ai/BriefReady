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
      <svg aria-hidden="true" viewBox="0 0 40 40" fill="currentColor">
        <path d="M1.5 6.8 20 1l18.5 5.8V9h-37zm2 4.6h33v2.7h-33zM7 16.5h4.5v15H7zm7.3 0h4.3v15h-4.3zm7.1 0h4.3v15h-4.3zm7.1 0H33v15h-4.5zM4 34h32v2.5H4zM2 38h36v2H2z" />
      </svg>
      <span>BriefReady</span>
    </a>
  )
}

export function Gem() {
  return (
    <svg className="gem" aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 0q.9 11.1 12 12-11.1.9-12 12Q11.1 12.9 0 12 11.1 11.1 12 0" />
    </svg>
  )
}

export function Modal({
  title,
  onClose,
  children,
  large = false,
  subtitle,
}: {
  title: string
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

type StatusType = Requirement['status'] | Material['status'] | 'Approved' | 'In review' | 'Ready for approval'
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
