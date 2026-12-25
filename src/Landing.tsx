import { useEffect, useState } from 'react'
import {
  Sparkles,
  Plus,
  Minus,
  BookOpen,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Waves,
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
import { Brand, Badge, Modal } from './shared'
import { Form } from './Forms'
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
    description:
      'Copy a draft email, paste the reply, then check each suggested answer before applying it.',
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
        <span>Bakery website</span>
      </header>
      {step === 0 ? (
        <div className="demo-letter">
          Hi, we’d love a new website for our bakery. We need a product catalog and a contact form.
          <br />
          <br />
          We <mark>might also want online payments</mark>. We’d like to launch soon if possible.
        </div>
      ) : step === 1 ? (
        <div className="demo-reqs">
          {(['Confirmed', 'Unclear', 'Missing'] as const).map((status, i) => (
            <div key={i}>
              {['Product catalog', 'Online payments', 'Launch date'][i]}
              <Badge status={status} />
            </div>
          ))}
        </div>
      ) : step === 2 ? (
        <div className="demo-letter">
          Hi Alex, could you confirm two details?
          <ol>
            <li>Should we take payments online?</li>
            <li>When do you want to launch?</li>
          </ol>
          <div className="demo-reply">
            <strong>Alex</strong> Yes, use Stripe. Let’s launch on March 9.
          </div>
        </div>
      ) : (
        <div className="demo-done">
          <div className="between">
            <strong>Scope v1</strong>
            <Badge status="Approved" />
          </div>
          <div>
            <Check size={16} /> Product catalog and contact form
          </div>
          <div>
            <Check size={16} /> Online payments via Stripe
          </div>
          <div>
            <Check size={16} /> March 9 launch
          </div>
        </div>
      )}
    </div>
  )
}

export function Demo({ close }: { close: () => void }) {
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
          <a className="btn primary arrow" onClick={close} href="#/dashboard">
            Open dashboard <ArrowRight size={16} />
          </a>
        </div>
      </div>
    </Modal>
  )
}
const links = [
  ['workflow', 'How it works'],
  ['features', 'Features'],
  ['faq', 'FAQ'],
]

const faq = [
  [
    'What can I use as a brief?',
    'Paste the text of a client email, chat, meeting notes, or a project request. Keep the original wording so you can trace each requirement back to the source.',
  ],
  [
    'Can I try BriefReady without a client brief?',
    'Yes. Try the bakery tutorial to work through a sample brief, a client reply and an incomplete website ZIP, all from your browser. Or choose New project → Use demo email in the dashboard.',
  ],
  [
    'Where does my project data go?',
    'Your browser saves projects, drafts, and approvals on this device. BriefReady sends brief and reply text to the analysis service, which uses Gnani Evon when available and built-in rules as a fallback. Different browsers and devices have separate workspaces.',
  ],
  [
    'Will BriefReady send emails to my clients?',
    'You decide what to send. Edit the draft, copy it into your email app, and paste the reply back into BriefReady to review the suggested matches.',
  ],
  [
    'What happens when a project changes?',
    'A change to an approved requirement or material starts a new draft. Your earlier approved versions remain available, each with its own downloadable Markdown checklist.',
  ],
]
const examples = [
  { label: 'Product catalog', status: 'Confirmed', quote: 'a product catalog' },
  { label: 'Contact form', status: 'Confirmed', quote: 'a contact form' },
  { label: 'Online payments', status: 'Unclear', quote: 'online payments' },
  { label: 'Launch date', status: 'Missing', quote: 'launch soon' },
] as const

function BriefExample() {
  const [index, select] = useState(2)
  const excerpt = (i: number) => <mark className={index === i ? 'highlight' : ''}>{examples[i].quote}</mark>
  return (
    <div className="example-stage" aria-label="Example brief and requirements">
      <article className="paper incoming">
        <div className="paper-title">
          <span>
            <Mail size={18} />
          </span>
          <h2>Client brief</h2>
          <small>Example email</small>
        </div>
        <div className="letter">
          <strong>Bakery website</strong>
          <p>
            Hi, we’d love a new website for our bakery. We need {excerpt(0)} and {excerpt(1)}.
          </p>
          <p>
            We might also want {excerpt(2)}. We’d like to {excerpt(3)} if possible.
          </p>
          <p>
            Thanks,
            <br />
            Alex
          </p>
        </div>
      </article>
      <div className="converter" aria-hidden="true">
        <span>
          <Sparkles size={25} />
        </span>
      </div>
      <article className="paper outgoing">
        <div className="paper-title">
          <span>
            <ListChecks size={19} />
          </span>
          <h2>Requirements</h2>
          <small>4 items</small>
        </div>
        <div className="sample-rows">
          {examples.map(({ label, status }, i) => (
            <button
              key={label}
              aria-pressed={index === i}
              onClick={() => select(i)}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') select(i)
              }}
              onFocus={() => select(i)}
            >
              <span>{label}</span>
              <Badge status={status} />
            </button>
          ))}
        </div>
        <div className="sample-evidence" aria-live="polite">
          <Quote size={15} /> “{examples[index].quote}”
        </div>
      </article>
    </div>
  )
}

export default function Landing() {
  const [paused, setPaused] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [menu, setMenu] = useState(false)
  const [demo, setDemo] = useState(false)
  const [step, setStep] = useState(0)
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenu(false)
    }
    const mq = matchMedia('(prefers-reduced-motion: reduce)')
    const reduce = () => setPaused(mq.matches)
    window.addEventListener('keydown', escape)
    mq.addEventListener('change', reduce)
    return () => {
      window.removeEventListener('keydown', escape)
      mq.removeEventListener('change', reduce)
    }
  }, [])
  return (
    <main className={'landing' + (paused ? ' still' : '')} id="overview">
      <header className="topbar landing-wrap">
        <Brand />
        <nav aria-label="Main" id="main-nav" className={menu ? 'open' : ''}>
          {links.map(([id, label]) => (
            <a key={id} href={'#' + id} onClick={() => setMenu(false)}>
              {label}
            </a>
          ))}
        </nav>
        <div className="top-actions">
          <a className="btn btn-ink" href="#/dashboard">
            Dashboard <ArrowUpRight size={17} />
          </a>
          <button
            className="icon-btn menu-toggle"
            aria-controls="main-nav"
            aria-expanded={menu}
            aria-label={menu ? 'Close navigation' : 'Open navigation'}
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <section className="hero">
        <div className="shapes" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <Form key={i} index={i} />
          ))}
          <span className="orb orb-a" />
          <span className="orb orb-b" />
        </div>
        <div className="hero-copy">
          <span className="eyebrow">
            <Sparkles size={16} />
            AI-powered project scoping
          </span>
          <h1>
            From client brief
            <br />
            to <em>clear scope.</em>
          </h1>
          <p>
            Turn messy client requests into clear requirements, focused questions, and an approved project
            scope.
          </p>
          <div className="hero-buttons">
            <a className="btn primary arrow hero-cta" href="#/dashboard">
              Open dashboard <ArrowRight size={19} />
            </a>
            <button className="btn demo-link" onClick={() => setDemo(true)}>
              <Play size={15} fill="currentColor" />
              Watch demo
            </button>
          </div>
          <a href="#/dashboard/bakery" className="bakery-entry"><BookOpen size={16} aria-hidden="true" /> Try the bakery tutorial <ArrowRight size={14} aria-hidden="true" /></a>
        </div>
        <button
          className="motion"
          title={paused ? 'Enable background motion' : 'Pause background motion'}
          aria-label={paused ? 'Enable background motion' : 'Pause background motion'}
          aria-pressed={!paused}
          onClick={() => setPaused(!paused)}
        >
          <Waves size={16} />
          <span>Motion {paused ? 'off' : 'on'}</span>
        </button>
      </section>
      <div className="showcase landing-wrap">
        <BriefExample />
      </div>
      <section id="workflow" className="landing-section landing-wrap">
        <div className="kicker">
          <BookOpen size={17} /> How it works
        </div>
        <h2>One brief, four steps.</h2>
        <div className="step-area">
          <div className="steps">
            {steps.map((s, i) => (
              <button key={i} aria-expanded={step === i} onClick={() => setStep(i)}>
                <span>0{i + 1}</span>
                <span>
                  <strong>{s.label}</strong>
                  {step === i && <span>{s.description}</span>}
                </span>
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
        <div className="kicker">
          <ListChecks size={18} /> Features
        </div>
        <h2>Inside the workspace.</h2>
        <div className="features">
          {features.map(([Icon, label, description], index) => (
            <article key={label}>
              <span className={'feature-icon stat-' + (index % 4)}>
                <Icon size={22} />
              </span>
              <h3>{label}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>
      <section id="faq" className="faq landing-section landing-wrap">
        <h2>Common questions</h2>
        <div>
          {faq.map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <Plus size={19} />
                <Minus size={19} />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
      <div className="end-cta landing-wrap">
        <Form index={2} />
        <Form index={3} />
        <h2>Start with a brief.</h2>
        <a className="btn primary arrow hero-cta" href="#/dashboard">
          Open dashboard <ArrowRight size={19} />
        </a>
      </div>
      <footer className="landing-wrap">
        <Brand />
        <a href="https://github.com/kunalraha-ai/BriefReady" target="_blank" rel="noreferrer">
          GitHub <ArrowUpRight size={16} />
        </a>
        <a href="#overview">
          Back to top <ArrowUp size={16} />
        </a>
      </footer>
      {demo && <Demo close={() => setDemo(false)} />}
    </main>
  )
}
