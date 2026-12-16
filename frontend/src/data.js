export const LOAD_STEPS = [
  'Reading resume…',
  'Parsing job description…',
  'Matching skills…',
  'Identifying gaps…',
  'Generating questions…',
  'Finalising report…',
];

export const MATCH_BARS = [
  { name: 'Years of experience',  pct: 100, color: '#4ADE80' },
  { name: 'Industry relevance',   pct: 85,  color: '#4ADE80' },
  { name: 'Role level match',     pct: 90,  color: '#4ADE80' },
  { name: 'Technical stack',      pct: 60,  color: '#FBBF24' },
  { name: 'Infrastructure skills',pct: 30,  color: '#F87171' },
];

export const RADAR_SKILLS = [
  { label: 'Python',     pct: 95 },
  { label: 'REST APIs',  pct: 90 },
  { label: 'SQL',        pct: 85 },
  { label: 'CI/CD',      pct: 80 },
  { label: 'Terraform',  pct: 5  },
  { label: 'Kubernetes', pct: 10 },
  { label: 'DevOps',     pct: 60 },
  { label: 'GraphQL',    pct: 30 },
];

export const INTERVIEW_QUESTIONS = [
  { cls: 'behavioral', label: 'Behavioural', text: 'Tell me about a time you had to migrate a service to a containerised environment. What were the main challenges?' },
  { cls: 'technical',  label: 'Technical',   text: 'How would you structure a CI/CD pipeline deploying to a Kubernetes cluster with Terraform for infrastructure management?' },
  { cls: 'gap',        label: 'Gap area',    text: "Your resume doesn't mention Kubernetes. Have you worked with container orchestration in another form, or do you have plans to get certified?" },
  { cls: 'behavioral', label: 'Behavioural', text: 'Describe a situation where you delivered a large engineering project with competing deadlines and limited resources.' },
];

export const MATCHED_SKILLS = [
  ['Python',          'Required'],
  ['REST APIs',       'Required'],
  ['PostgreSQL',      'Required'],
  ['Git / CI/CD',     'Required'],
  ['Agile delivery',  'Preferred'],
  ['Team leadership', 'Preferred'],
];

export const GAP_SKILLS = [
  ['Kubernetes', 'Required', 'red'],
  ['Terraform',  'Required', 'red'],
  ['GraphQL',    'Preferred','amber'],
  ['Redis',      'Preferred','amber'],
];
