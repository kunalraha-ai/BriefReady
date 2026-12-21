import { useEffect, useState } from 'react'
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  FileCheck2,
  FileDown,
  FileText,
  History,
  ListChecks,
  Mail,
  Menu,
  MessageSquareText,
  Package,
  Pause,
  Play,
  Quote,
  ScanText,
  X,
} from 'lucide-react'
import { Brand, Badge, Gem, Modal } from './shared'
import { Constellation } from './Constellation'
import './landing.css'

const steps = [
  {
    label: 'Paste the client brief',
    description:
      'Start with the message you received, whether it’s an email, a chat or a few notes from a call.',
    icon: FileText,
  },
  {
    label: 'Review the requirements',
    description:
      'Check what’s confirmed, unclear or missing against the client’s exact words. Edit any finding.',
    icon: ListChecks,
  },
  {
    label: 'Clarify the gaps',
    description: 'Copy a draft email, paste the reply, then check each suggested answer before applying it.',
    icon: Mail,
  },
  {
    label: 'Approve the scope',
    description:
      'Review the decisions and materials, approve a specific version and download your checklist.',
    icon: FileCheck2,
  },
]
const features = [
  [
    ScanText,
    'Editable requirements',
    'Break a request into individual deliverables you can review and refine.',
  ],
  [Quote, 'Source evidence', 'Read the original phrasing behind each classification.'],
  [Mail, 'Clarification email', 'Turn open issues into a numbered email, ready for your edits.'],
  [FileDown, 'Markdown checklist', 'Download checklist.md with IDs, statuses, questions and materials.'],
  [MessageSquareText, 'Reply mapping', 'Connect answers to requirements and keep the original reply.'],
  [
    Package,
    'Materials tracker',
    'Follow each client asset from missing or promised to received and reviewed.',
  ],
  [FileCheck2, 'Scope approval', 'Save an approved version and revisit it when something changes.'],
  [History, 'Project history', 'Keep the original brief, decisions, documents and revisions together.'],
] as const

function Preview({ step }: { step: number }) {
  const Icon = steps[step].icon
  return (
    <div className="demo-preview" key={step}>
      <header>
        <Icon size={19} />
        {['Client brief', 'Requirements', 'Clarification email', 'Scope approval'][step]}
        <span>Workflow guide</span>
      </header>
      {step === 0 ? (
        <div className="demo-letter">
          Paste a client email, chat or meeting notes to begin.
          <br />
          <br />
          BriefReady highlights the <mark>original wording</mark> behind each requirement.
        </div>
      ) : step === 1 ? (
        <div className="demo-reqs">
          {(['Confirmed', 'Unclear', 'Missing'] as const).map((status, i) => (
            <div key={i}>
              {['Explicit requirement', 'Needs clarification', 'Missing detail'][i]}
              <Badge status={status} />
            </div>
          ))}
        </div>
      ) : step === 2 ? (
        <div className="demo-letter">
          BriefReady drafts questions from your open requirements.
          <ol>
            <li>Review the questions.</li>
            <li>Copy your email.</li>
            <li>Paste the client's reply.</li>
          </ol>
        </div>
      ) : (
        <div className="demo-done">
          <CircleCheck size={39} />
          <h3>Approve the scope</h3>
          <p>Review and confirm the requirements</p>
          <div>
            <Check size={16} /> Record a scope version
          </div>
          <div>
            <Check size={16} /> Keep a decision history
          </div>
          <div>
            <Check size={16} /> Download checklist.md
          </div>
        </div>
      )}
    </div>
  )
}

function Demo({ close }: { close: () => void }) {
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(!matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    if (!playing) return
    const t = setTimeout(() => {
      if (step === 3) setPlaying(false)
      else setStep((n) => n + 1)
    }, 5200)
    return () => clearTimeout(t)
  }, [step, playing])
  return (
    <Modal title="BriefReady in action" onClose={close}>
      <div className="demo-reel">
        <div className="demo-meter">
          {steps.map((s, i) => (
            <button
              key={i}
              aria-label={s.label}
              className={i <= step ? 'filled' : ''}
              onClick={() => {
                setStep(i)
                setPlaying(false)
              }}
            />
          ))}
        </div>
        <Preview step={step} />
        <h3>
          {step + 1}. {steps[step].label}
        </h3>
        <p>{steps[step].description}</p>
        <div className="demo-controls">
          <button
            className="icon-btn"
            disabled={step === 0}
            aria-label="Previous step"
            onClick={() => {
              setPlaying(false)
              setStep(step - 1)
            }}
          >
            <ChevronLeft size={20} />
          </button>
          <button
            className="icon-btn"
            aria-label={playing ? 'Pause demo' : 'Play demo'}
            onClick={() => {
              if (!playing && step === 3) setStep(0)
              setPlaying(!playing)
            }}
          >
            {playing ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <button
            className="icon-btn"
            disabled={step === 3}
            aria-label="Next step"
            onClick={() => {
              setPlaying(false)
              setStep(step + 1)
            }}
          >
            <ChevronRight size={20} />
          </button>
          <a className="btn primary arrow" href="#/dashboard">
            Open dashboard <ArrowRight size={16} />
          </a>
        </div>
      </div>
    </Modal>
  )
}
const links = [
  ['overview', 'Overview'],
  ['workflow', 'How it works'],
  ['features', 'Features'],
]

export default function Landing() {
  const [paused, setPaused] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [menu, setMenu] = useState(false)
  const [demo, setDemo] = useState(false)
  const [step, setStep] = useState(0)
  const [active, setActive] = useState('overview')
  useEffect(() => {
    const update = () => {
      let current = 'overview'
      for (const [id] of links)
        if ((document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < innerHeight * 0.38)
          current = id
      setActive(current)
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenu(false)
    }
    const mq = matchMedia('(prefers-reduced-motion: reduce)')
    const reduce = () => setPaused(mq.matches)
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('keydown', escape)
    mq.addEventListener('change', reduce)
    update()
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('keydown', escape)
      mq.removeEventListener('change', reduce)
    }
  }, [])
  return (
    <main className={'landing' + (paused ? ' still' : '')}>
      <section className="hero" id="overview">
        <Constellation paused={paused} />
        <header className="topbar landing-wrap">
          <Brand />
          <nav aria-label="Main" className={menu ? 'open' : ''}>
            {links.map(([id, label]) => (
              <a
                key={id}
                className={active === id ? 'active' : ''}
                href={'#' + id}
                onClick={() => setMenu(false)}
              >
                {label}
              </a>
            ))}
          </nav>
          <div className="top-actions">
            <a className="btn outline-ice" href="#/dashboard">
              Dashboard <ArrowUpRight size={18} />
            </a>
            <button
              aria-expanded={menu}
              aria-label={menu ? 'Close navigation' : 'Open navigation'}
              className="icon-btn menu-toggle"
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </header>
        <div className="hero-core landing-wrap">
          <div className="hero-content">
            <div className="cap">
              <span className="cap-line" />
              <Gem />
              Project scoping workspace
              <Gem />
            </div>
            <h1>
              From brief to
              <br />
              <em>clear scope.</em>
            </h1>
            <p>
              Turn messy client requests into clear requirements, focused questions, and an approved project
              scope.
            </p>
            <div className="hero-buttons">
              <a className="btn primary arrow hero-cta" href="#/dashboard">
                Open dashboard <ArrowRight size={20} />
              </a>
              <button className="demo-link" onClick={() => setDemo(true)}>
                <span>
                  <Play size={14} fill="currentColor" />
                </span>
                Watch demo
              </button>
            </div>
          </div>
        </div>
        <div className="hero-foot landing-wrap">
          <a href="#workflow" className="explore">
            <span>
              <ArrowDown size={16} />
            </span>
            Scroll to explore
          </a>
          <button
            className="motion"
            onClick={() => setPaused(!paused)}
            aria-pressed={!paused}
            aria-label={paused ? 'Enable background motion' : 'Pause background motion'}
          >
            <span className="waves">
              {[7, 14, 21, 12, 18, 8, 4].map((h, i) => (
                <i key={i} style={{ height: h, animationDelay: -0.26 * i + 's' }} />
              ))}
            </span>
            Motion {paused ? 'off' : 'on'}
          </button>
        </div>
      </section>
      <section id="workflow" className="landing-section landing-wrap">
        <div className="cap">
          <span className="cap-line" />
          <Gem />
          How it works
        </div>
        <h2>One brief, four steps.</h2>
        <div className="step-area">
          <div className="steps">
            {steps.map((s, i) => (
              <button key={i} aria-expanded={step === i} onClick={() => setStep(i)}>
                <span>0{i + 1}</span>
                <div>
                  <h3>{s.label}</h3>
                  {step === i && <p>{s.description}</p>}
                </div>
                <ChevronRight size={19} />
              </button>
            ))}
          </div>
          <div className="step-art">
            <Preview step={step} />
          </div>
        </div>
      </section>
      <section id="features" className="landing-section landing-wrap">
        <div className="cap">
          <span className="cap-line" />
          <Gem />
          Features
        </div>
        <h2>Inside the workspace.</h2>
        <div className="features">
          {features.map(([Icon, label, description]) => (
            <article key={label}>
              <Icon size={25} />
              <h3>{label}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>
      <div className="end-cta landing-wrap">
        <h2>Start with a brief.</h2>
        <a className="btn primary arrow hero-cta" href="#/dashboard">
          Open dashboard <ArrowRight size={20} />
        </a>
      </div>
      <footer className="landing-wrap">
        <Brand />
        <a href="#overview">
          Back to top <ArrowUp size={16} />
        </a>
      </footer>
      {demo && <Demo close={() => setDemo(false)} />}
    </main>
  )
}
