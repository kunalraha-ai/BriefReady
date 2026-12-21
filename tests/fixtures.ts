import type { Project } from '../src/model'

export const sampleBrief = {
  name: 'Kiln Workshop Bookings',
  client: 'Kiln Ceramics',
  brief: `We need a booking website for our pottery studio. Show a weekly workshop schedule with class prices. Guests should be able to reserve a place. We might need online payments.

We'll send the logo and photos on Monday. We'd love to launch soon.`,
  reply: `1. Take the full class fee by card at checkout using Stripe.
2. Launch on 1 March ${new Date().getFullYear() + 1}, before our spring workshops open.
3. Mira, our studio manager, will test the booking flow and give final approval.`,
}

const formaBrief = `Hi, we’re ready to rebuild the Forma Studio website. We need a responsive portfolio for our architecture practice.

Please include Home, Work, Studio and Contact pages. Each project should open in a full-screen gallery with a short description. Route contact form enquiries to our studio inbox.

It would be good to add projects ourselves. We’d love to go live early next year.

I’ve attached our wordmark and brand guidelines. I’ll send the photography and copy on Friday.`

const driftBrief = `We need a new range of labels for Drift Coffee. Please design a front and back label for each roast. Keep the existing wordmark and use a different colour for each roast.

We haven’t settled on the number of roasts yet. We might want a foil finish on the wordmark. Please supply print-ready PDFs with 3 mm bleed.

The logo and bag templates are attached. We’ll send the tasting notes next week. We don’t have the printer’s colour profile yet.`

const driftReply =
  'We’ve settled on three roasts for launch. Please design six labels in total, a front and back for each of Dawn, Noon and Dusk.'

const paceBrief = `Please design an iOS prototype for Pace in Figma. It needs three screens for starting a run, tracking a run and reviewing the result.

Show elapsed time, distance in kilometres and live pace on the tracking screen. Runners should be able to pause and resume. The summary should show the route on a map.

Use the attached design system and sample route. We only need a clickable prototype, so please leave live GPS integration out of scope.`

export function seedProjects(): (Project & { exampleReply?: string })[] {
  const now = Date.now()
  const hoursAgo = (hours: number) => now - hours * 3_600_000
  const nextYear = new Date(now).getFullYear() + 1
  const paceRequirements: Project['requirements'] = [
    {
      id: 'REQ-001',
      title: 'Three-screen iOS prototype in Figma',
      status: 'Confirmed',
      evidence:
        'Please design an iOS prototype for Pace in Figma. It needs three screens for starting a run, tracking a run and reviewing the result.',
      question: '',
    },
    {
      id: 'REQ-002',
      title: 'Show time, distance and pace',
      status: 'Confirmed',
      evidence: 'Show elapsed time, distance in kilometres and live pace on the tracking screen.',
      question: '',
    },
    {
      id: 'REQ-003',
      title: 'Pause and resume a run',
      status: 'Confirmed',
      evidence: 'Runners should be able to pause and resume.',
      question: '',
    },
    {
      id: 'REQ-004',
      title: 'Map the route in the run summary',
      status: 'Confirmed',
      evidence: 'The summary should show the route on a map.',
      question: '',
    },
    {
      id: 'REQ-005',
      title: 'Exclude live GPS integration',
      status: 'Confirmed',
      evidence: 'We only need a clickable prototype, so please leave live GPS integration out of scope.',
      question: '',
    },
  ]
  const paceMaterials: Project['materials'] = [
    {
      id: 'MAT-001',
      name: 'Design system',
      status: 'Reviewed',
      note: 'Checked the Figma components and type styles.',
    },
    {
      id: 'MAT-002',
      name: 'Sample route',
      status: 'Reviewed',
      note: 'Verified the route data for the summary map.',
    },
  ]
  const paceNote = 'Approved for a clickable Figma prototype using the supplied route. Live GPS is excluded.'

  return [
    {
      id: 'forma',
      name: 'Forma Studio Website',
      client: 'Forma Studio',
      icon: 0,
      created: hoursAgo(1),
      updated: hoursAgo(1),
      brief: formaBrief,
      requirements: [
        {
          id: 'REQ-001',
          title: 'Responsive architecture portfolio',
          status: 'Confirmed',
          evidence: 'We need a responsive portfolio for our architecture practice.',
          question: '',
        },
        {
          id: 'REQ-002',
          title: 'Home, Work, Studio and Contact pages',
          status: 'Confirmed',
          evidence: 'Please include Home, Work, Studio and Contact pages.',
          question: '',
        },
        {
          id: 'REQ-003',
          title: 'Full-screen project galleries',
          status: 'Confirmed',
          evidence: 'Each project should open in a full-screen gallery with a short description.',
          question: '',
        },
        {
          id: 'REQ-004',
          title: 'Contact form linked to the studio inbox',
          status: 'Confirmed',
          evidence: 'Route contact form enquiries to our studio inbox.',
          question: '',
        },
        {
          id: 'REQ-005',
          title: 'Self-service project publishing',
          status: 'Unclear',
          evidence: 'It would be good to add projects ourselves.',
          question:
            'Do you need an editor to publish projects at launch? If so, which fields should you be able to change?',
        },
        {
          id: 'REQ-006',
          title: 'Launch date',
          status: 'Unclear',
          evidence: 'We’d love to go live early next year.',
          question: 'What date should the new site go live?',
        },
        {
          id: 'REQ-007',
          title: 'Initial portfolio size',
          status: 'Missing',
          evidence: '',
          question: 'How many projects should we populate before launch?',
        },
      ],
      materials: [
        {
          id: 'MAT-001',
          name: 'Studio wordmark',
          status: 'Received',
          note: 'Attached to the original brief.',
        },
        {
          id: 'MAT-002',
          name: 'Brand guidelines',
          status: 'Received',
          note: 'Attached to the original brief.',
        },
        { id: 'MAT-003', name: 'Project photography', status: 'Promised', note: 'Expected on Friday.' },
        { id: 'MAT-004', name: 'Website copy', status: 'Promised', note: 'Expected on Friday.' },
      ],
      exampleReply: `1. Yes, we need an editor at launch for project titles, descriptions and image galleries.
2. Please launch on 15 February ${nextYear}.
3. Include eight projects in the initial portfolio.`,
      history: [{ title: 'Original brief added', body: formaBrief, at: hoursAgo(1), type: 'brief' }],
      approvals: [],
    },
    {
      id: 'drift',
      name: 'Drift Coffee Packaging',
      client: 'Drift Coffee',
      icon: 1,
      created: hoursAgo(96),
      updated: hoursAgo(20),
      brief: driftBrief,
      requirements: [
        {
          id: 'REQ-001',
          title: 'Front and back labels for each roast',
          status: 'Confirmed',
          evidence: 'Please design a front and back label for each roast.',
          question: '',
        },
        {
          id: 'REQ-002',
          title: 'Existing wordmark and distinct roast colours',
          status: 'Confirmed',
          evidence: 'Keep the existing wordmark and use a different colour for each roast.',
          question: '',
        },
        {
          id: 'REQ-003',
          title: 'Number of roasts at launch',
          status: 'Confirmed',
          evidence: 'We haven’t settled on the number of roasts yet.',
          question: 'How many roasts should the first run include?',
          answer: driftReply,
        },
        {
          id: 'REQ-004',
          title: 'Foil finish on the wordmark',
          status: 'Unclear',
          evidence: 'We might want a foil finish on the wordmark.',
          question:
            'Should we include a separate foil layer for the printer, or use standard ink for the wordmark?',
        },
        {
          id: 'REQ-005',
          title: 'Print-ready PDFs with 3 mm bleed',
          status: 'Confirmed',
          evidence: 'Please supply print-ready PDFs with 3 mm bleed.',
          question: '',
        },
      ],
      materials: [
        { id: 'MAT-001', name: 'Drift wordmark', status: 'Reviewed', note: 'Vector file checked.' },
        {
          id: 'MAT-002',
          name: 'Bag templates',
          status: 'Received',
          note: 'Front and back templates from the printer.',
        },
        { id: 'MAT-003', name: 'Tasting notes', status: 'Promised', note: 'Due next week.' },
        {
          id: 'MAT-004',
          name: 'Printer’s colour profile',
          status: 'Missing',
          note: 'Request the profile before preparing final artwork.',
        },
      ],
      exampleReply: '1. Use standard ink for the wordmark. We won’t use foil for this run.',
      history: [
        { title: 'Client clarified the print run', body: driftReply, at: hoursAgo(20), type: 'reply' },
        {
          title: 'Wordmark reviewed',
          body: 'Checked the vector artwork for print.',
          at: hoursAgo(72),
          type: 'material',
        },
        { title: 'Original brief added', body: driftBrief, at: hoursAgo(96), type: 'brief' },
      ],
      approvals: [],
    },
    {
      id: 'pace',
      name: 'Pace Run Tracker',
      client: 'Pace',
      icon: 2,
      created: hoursAgo(192),
      updated: hoursAgo(72),
      brief: paceBrief,
      requirements: paceRequirements,
      materials: paceMaterials,
      history: [
        { title: 'Scope v1 approved', body: paceNote, at: hoursAgo(72), type: 'approval' },
        {
          title: 'Design system and sample route reviewed',
          body: 'Both assets are ready for the prototype.',
          at: hoursAgo(120),
          type: 'material',
        },
        { title: 'Original brief added', body: paceBrief, at: hoursAgo(192), type: 'brief' },
      ],
      approvals: [
        {
          version: 1,
          at: hoursAgo(72),
          note: paceNote,
          requirements: paceRequirements.map((item) => ({ ...item })),
          materials: paceMaterials.map((item) => ({ ...item })),
        },
      ],
    },
  ]
}
