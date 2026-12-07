// All copy and figures for the page live here.
// Deck = taken from the Kineos pitch deck. Target = a prototype target set during R&D
// (worded as a target on the page, never as a shipped measurement).

export const PRIMARY_ACTION = 'Join the waitlist'

export const nav = [
  { label: 'Problem', href: '#problem' },
  { label: 'Hardware', href: '#hardware' },
  { label: 'Simulator', href: '#simulator' },
  { label: 'Buyers', href: '#buyers' },
  { label: 'Market', href: '#market' },
] as const

export const hero = {
  // h1: category and buyer (deck slide 4 title, shortened)
  h1: 'Smart compression shirt for lifting',
  // Deck slide 1 lead + its beachhead buyers (slide 6)
  lead:
    'Performance intelligence for serious strength training: 8 sEMG muscle channels, 3 spine IMUs and an on-device model in one shirt, read live by physiotherapists and remote coaches.',
  fact: 'Sensor counts are prototype targets',
  secondary: 'See the sensors',
}

// Deck slide 2 and 3, told as four beats of the pinned narrative
export const beats = [
  {
    id: 'cardio',
    label: '01 · The gap',
    title: 'Cardio was quantified a decade ago.',
    body: 'Runners have pace, cadence and VO2 max. Lifters have guesswork: 100 metrics for a 5k run, zero for a heavy deadlift.',
  },
  {
    id: 'guesswork',
    label: '02 · Guesswork',
    title: 'Form and intensity go unmeasured.',
    body: 'Muscle activation, barbell velocity and plane of motion are never recorded. Lifters rely on a few subjective cues.',
  },
  {
    id: 'loop',
    label: '03 · Blind loop',
    title: 'Programming is changed blindly.',
    body: 'Training is adjusted on qualitative, retrospective and incomplete data, so progressive overload stalls into a chronic plateau.',
  },
  {
    id: 'kineos',
    label: '04 · Kineos',
    title: 'The shirt reads every rep.',
    body: 'sEMG reads each muscle firing, the IMUs read the spine, and the pod turns both into reps, fatigue and form calls as you lift.',
  },
] as const

// Deck slide 4 parts, with target specs for the prototype
export const layers = [
  {
    id: 'fabric',
    name: 'Compression fabric and capacitive seams',
    deck: 'Woven conductive pathways carry data from every sensor to the pod.',
    specs: [
      ['Seam bus', 'silver-plated yarn, 6 lines'],
      ['Seam strain sensing', 'capacitive, ±0.5 mm'],
      ['Fabric', 'nylon-elastane, 40% stretch'],
    ],
  },
  {
    id: 'semg',
    name: 'sEMG sensor array',
    deck: 'Integrated sensors detect the electrical signals of active muscles.',
    specs: [
      ['Channels', '8 dry textile electrode pairs'],
      ['Sampling', '1,000 Hz per channel'],
      ['Band', '20 to 450 Hz'],
    ],
  },
  {
    id: 'imu',
    name: 'IMU orientation modules',
    deck: 'Accelerometers and gyroscopes monitor spinal alignment.',
    specs: [
      ['Modules', '3 nine-axis IMUs, T2, T12, L4'],
      ['Rate', '200 Hz'],
      ['Spine angle', '±1.5° target error'],
    ],
  },
  {
    id: 'ml',
    name: 'On-device ML processing unit',
    deck: 'An edge processor analyses raw sensor data and drives haptic cues.',
    specs: [
      ['Model', '210 KB, int8'],
      ['Latency', 'under 20 ms per rep window'],
      ['Battery', '8 hours, 2 haptic motors'],
    ],
  },
] as const

// Simulator profiles. Activation figures are a model for the demo, not measurements.
export type Muscle = { key: string; name: string }
export const muscles: Muscle[] = [
  { key: 'pec', name: 'Pectoralis' },
  { key: 'delt', name: 'Anterior deltoid' },
  { key: 'tri', name: 'Triceps' },
  { key: 'lat', name: 'Latissimus' },
  { key: 'erec', name: 'Erector spinae' },
  { key: 'quad', name: 'Quadriceps' },
  { key: 'glute', name: 'Gluteus maximus' },
]

export type Exercise = {
  id: 'bench' | 'squat' | 'deadlift'
  name: string
  peak: Record<string, number> // peak activation, % of max voluntary contraction
  baseHz: number // median frequency, fresh
  alerts: { at: [number, number]; text: string; when: 'always' | 'fatigue' }[]
}

export const exercises: Exercise[] = [
  {
    id: 'bench',
    name: 'Bench press',
    peak: { pec: 88, delt: 64, tri: 71, lat: 22, erec: 14, quad: 9, glute: 12 },
    baseHz: 92,
    alerts: [
      { at: [0.42, 0.58], text: 'Bar touching high on the chest: tuck the elbows 10°', when: 'always' },
      { at: [0.55, 0.95], text: 'Left pec firing 14% under right: check grip width', when: 'fatigue' },
    ],
  },
  {
    id: 'squat',
    name: 'Back squat',
    peak: { pec: 6, delt: 10, tri: 5, lat: 28, erec: 62, quad: 91, glute: 74 },
    baseHz: 86,
    alerts: [
      { at: [0.4, 0.6], text: 'Lumbar flexion 9° at the bottom: brace before the descent', when: 'always' },
      { at: [0.6, 0.9], text: 'Right quad leading: weight shifting to the right foot', when: 'fatigue' },
    ],
  },
  {
    id: 'deadlift',
    name: 'Deadlift',
    peak: { pec: 8, delt: 18, tri: 12, lat: 58, erec: 86, quad: 63, glute: 82 },
    baseHz: 81,
    alerts: [
      { at: [0.5, 0.7], text: 'Bar drifting forward off the shins: engage the lats', when: 'always' },
      { at: [0.6, 1], text: 'Erector median frequency down 18%: end the set', when: 'fatigue' },
    ],
  },
]

// Deck slide 5 and 6
export const buyers = {
  beachhead: [
    {
      title: 'Physiotherapists',
      body: 'Objective AMI recovery data after ACL surgery, remote, billed through insurance for remote monitoring.',
    },
    {
      title: 'Remote coaches',
      body: '“Eyes on muscle” to justify fees and manage load. Today they judge form from 2D video, which misses neural drive.',
    },
  ],
  horizon: {
    title: 'Longevity athletes, later',
    body: 'High-net-worth biohackers paying for injury-free training. The expansion market once the clinical data exists.',
  },
  cases: [
    {
      name: 'Myontec',
      verdict: 'Medical rehab buyer',
      price: 900,
      prefix: '€',
      suffix: '+',
      unit: 'hardware',
      body: 'Sells premium sEMG hardware and software to research and rehab, focused on knee rehab and AMI after ACL surgery.',
      good: true,
    },
    {
      name: 'Strive Tech',
      verdict: 'Elite coach buyer',
      price: 184,
      prefix: '$',
      suffix: '',
      unit: 'a month per athlete',
      body: 'B2B load-management subscriptions for NFL, NBA and NCAA teams: coaches buy EMG and speed data, not shirts.',
      good: true,
    },
    {
      name: 'Athos',
      verdict: 'Consumer trap',
      price: 51,
      prefix: '$',
      suffix: 'M',
      unit: 'raised, then churned',
      body: 'A $700 consumer shirt with raw heat maps and no coaching. Users asked “so what?” and left. Kineos sells to B2B.',
      good: false,
    },
  ],
  workarounds: [
    ['Remote coaches', '2D video, which misses neural drive'],
    ['Physiotherapists', 'subjective tests or wired, clinic-only sEMG'],
    ['Athletes', 'wrist trackers: heart rate only, no load or alignment'],
  ],
}

// Deck slide 7. Bottom-up sizing at $2,000 a year per seat (hardware as a service).
export const market = [
  { tier: 'TAM', value: 2, unit: 'B+', note: '1M global facilities at $2k a year' },
  { tier: 'SAM', value: 100, unit: 'M', note: '50k ortho and rehab clinics at $2k a year' },
  { tier: 'SOM', value: 1, unit: 'M', note: '500 elite clinics and coaches at $2k a year' },
] as const

// Deck slide 7, product-market fit signals in the target market
export const signals = [
  'Physiotherapists already bill insurance for remote patient monitoring.',
  'Coaches change an athlete’s training block when the data says so.',
]

export const founder = {
  name: 'Vedant Somwanshi',
  role: 'Founder',
  line: 'Electrical engineering, second year, IIT Delhi. Building the sensor front end, the seam bus and the on-device model.',
}

export const status = {
  stage: 'In R&D',
  line: 'No customers or pilots yet. Next comes a working prototype, then a first pilot with physiotherapists.',
}

export const ticker = [
  'sEMG 1,000 Hz',
  'IMU 200 Hz',
  'Band 20 to 450 Hz',
  '8 muscle channels',
  'Spine angle ±1.5°',
  'Model 210 KB',
  'Under 20 ms a rep',
  'BLE 5.3',
  '8 hour battery',
  '2 haptic motors',
]
