/* ------------------------------------------------------------------
   fs.js: the content of the site, shaped like a filesystem.

   Both the Terminal and the GUI apps read from here, so `cat about.txt`
   and the About window can never drift apart. Directories are plain
   objects; files are strings or functions returning strings.
   ------------------------------------------------------------------ */

export const PROFILE = {
  name: 'Ryan Wang',
  user: 'ryan',
  host: 'radiel-os',      // the shell hostname, lowercase by convention
  os: 'Radiel-OS',        // the product name, as the chrome shows it
  title: 'Computer Science & Business @ Lehigh',
  shell: '/bin/rsh',
  kernel: 'radiel 1.0.0-web',
  since: 2026,
};

export const ABOUT = {
  lede: 'I build data-backed software: databases, models, and the interfaces that make both legible.',
  rows: [
    ['Name', 'Ryan Wang'],
    ['Studying', 'B.S. Computer Science and Business, Lehigh University'],
    ['Graduating', 'June 2028'],
    ['Based', 'Bethlehem, Pennsylvania'],
    ['Working on', 'Relational database design, applied statistics, and full-stack tooling'],
    ['Stack', 'Java, Python, R, C, TypeScript and SQL (Oracle, PostgreSQL, AWS)'],
    ['Here', 'This site runs entirely in your browser. No tracking, no backend.'],
    ['Reach', 'Open Terminal and run `contact`'],
  ],
  body: [
    'Most of what I have built so far starts with a dataset and a question someone actually has to answer: which apartments are leased, which species are running out of time, what a hospital really charges. The interesting part is usually not the model. It is the schema, the constraint, and the thing that stops bad data getting in.',
    'This desktop is the other half of that: a whole environment in one tab, no framework and no build step. Drag the windows around. Open the terminal and type `help`.',
  ],
};

export const EDUCATION = {
  school: 'Lehigh University',
  degree: 'B.S. Computer Science and Business',
  where: 'Bethlehem, PA',
  when: 'Expected June 2028',
  gpa: '3.84',
  honors: ["Dean's List", 'Upsilon Pi Epsilon sponsorship'],
  courses: [
    'Software Engineering',
    'Systems Software',
    'Database Systems',
    'Data Structures & Algorithms',
    'Data Science',
    'Managerial Accounting',
    'Organizational Behavior',
    'Business Communication',
  ],
};

export const EXPERIENCE = [
  {
    role: 'Programming Tutor',
    org: 'CodaKids',
    where: 'Remote',
    when: 'Sep 2025 to Present',
    bullets: [
      'Taught foundational programming to over 20 students across Scratch, Minecraft modding, Roblox Studio (Luau), Python and Unity, working through the gaps that were actually blocking them.',
      'Picked up three students mid-course during staff turnover and kept them on their original learning plan without losing a session.',
      'Designed the project work myself (a racing game and a dodgeball simulation) so each concept arrived attached to something the student wanted to finish.',
    ],
  },
  {
    role: 'Product & User Experience Tester',
    org: 'Atlas Arena',
    where: 'Remote',
    when: 'Aug 2025 to Dec 2025',
    bullets: [
      'Ran usability and UX testing on pre-release builds, checking interface clarity and game balance against what the target players expected.',
      'Facilitated focus-group sessions to observe real user behaviour, collaboration and engagement rather than relying on self-reported feedback.',
      'Documented UI/UX flaws, usability bottlenecks and bugs as structured, actionable reports for the core development team.',
      'Argued for user-centric design changes that reached the shipped build, including adjustments to core mechanics.',
    ],
  },
];

export const ACTIVITIES = [
  ['Computer and Business Association', 'Member, Aug 2025 to Present'],
  ['AI Club', 'Member, Aug 2025 to Present'],
];

const GH = 'https://github.com/BLU36012';
const BITBUCKET = 'https://bitbucket.org/sml3/cse216_sp26_team_11/src/main/';

export const PROJECTS = [
  {
    slug: 'lu-uncommons',
    name: 'LU Uncommons: Rental Property Database',
    repo: `${GH}/Renter-and-Owner-Database-Simulation`,
    year: '2026',
    status: 'complete',
    featured: true,
    desc: 'A rental property management system built on Oracle and driven from a Java terminal client over JDBC. Four user roles (property manager, tenant, company manager and financial manager) each get their own menu over the same schema.',
    detail: [
      'Designed the relational schema: properties, apartments, leases, tenants, prospective visitors, payments and amenities, with common-area and per-apartment amenities modelled separately.',
      'Enforced the business rules in the database rather than the client. Triggers block edits to settled leases and payments, and refuse to sign a lease for an apartment the prospect never visited.',
      'Property-manager flow records a visit, converts it to a lease, attaches pets, and completes move-outs with deposit refunds; tenants check balances and post payments against them.',
      'Company manager adds a property with N auto-numbered apartments; financial manager runs per-property reports that total correctly across the portfolio.',
      'Java packaged as a runnable jar with a makefile build, Oracle JDBC driver (ojdbc11), and a generator script that produces the synthetic dataset.',
    ],
    tags: ['Java', 'Oracle', 'JDBC', 'SQL', 'Triggers'],
  },
  {
    slug: 'endangered-species',
    name: 'Endangered Species Detection',
    repo: `${GH}/Endangered-Species-Detection`,
    year: '2026',
    status: 'complete',
    featured: true,
    desc: 'A classification and clustering study in R over 2,384 US-listed species and populations, predicting Endangered vs Threatened status from US Fish & Wildlife management data, framed as advice to a nonprofit deciding where to spend.',
    detail: [
      'Built the shared evaluation module the whole team scored against, so kNN, logistic regression and the decision tree were compared on identical folds.',
      'Selected on F1 for the Threatened minority class, not accuracy. An all-Endangered baseline already scores 0.793 accuracy while finding nobody.',
      'Handled the 78/22 class imbalance by oversampling inside training folds only, with scaling fit on training statistics and a species-grouped 70/30 split.',
      'Final kNN model: k = 3 with a tuned 0.60 vote-share threshold, reaching 0.567 F1 and 0.641 recall on the held-out Threatened class.',
      'k-means over the management features found four groups that separate how a species is managed rather than its status, which became the actual recommendation: build a watchlist, treat foreign-listed species as their own programme, prioritise recently listed Southeastern freshwater species.',
    ],
    tags: ['R', 'kNN', 'k-means', 'Classification', 'Data Science'],
  },
  {
    slug: 'hospital-prices',
    name: 'Hospital Price Transparency',
    repo: `${GH}/Lehigh-2026-AWS-Hackathon`,
    year: '2026',
    status: 'live',
    desc: 'Lehigh AWS Hackathon project: compares what Lehigh Valley Health Network and St. Luke’s have negotiated with insurers for common procedures, using the machine-readable price files hospitals are required to publish.',
    detail: [
      'ETL in Python reduces 1.2 GB of published price files to a 6,856-row SQLite database with documented provenance.',
      'Java query layer over the SQLite JDBC driver, plus a static front end served from S3 and CloudFront.',
      'Deployed with AWS SAM: API Gateway, Lambda and DynamoDB behind the site.',
    ],
    tags: ['Python', 'Java', 'SQLite', 'AWS', 'ETL'],
  },
  {
    slug: 'file-sharing',
    name: 'File-Sharing & Messaging Platform',
    repo: BITBUCKET,
    year: '2026',
    status: 'complete',
    desc: 'Full-stack web application for file sharing and messaging, built across a semester of Software Engineering. Java (Javalin) REST backend, Google Cloud Storage for files, PostgreSQL for everything else.',
    detail: [
      'Served as project manager in an Agile/Scrum team: Jira Kanban boards, sprint planning, and a project charter and demos delivered to prospective customers.',
      'Set up CI/CD with Gradle and deployed to Dokku.',
      'Hosted on Bitbucket rather than GitHub, as the course required. The repository is team-restricted, so the link asks for a Bitbucket login.',
    ],
    tags: ['Java', 'Javalin', 'PostgreSQL', 'GCP', 'Agile'],
  },
  {
    slug: 'asset-generator',
    name: 'Asset Generator',
    repo: `${GH}/Asset-Generator`,
    year: '2026',
    status: 'building',
    desc: 'A web app that turns a text prompt, photos or video into game-ready 3D models and 2D sprites, exported for Unity, Godot, Roblox Studio and Unreal.',
    detail: [
      'TypeScript monorepo: React and Vite on the client, Express with node:sqlite on the server, and a shared package holding the engine compatibility matrix.',
      'Runs its own local LLM through Ollama for prompt-to-parts layout, with keyword matching as the fallback when no model is available.',
      'Exports GLB, glTF, OBJ/MTL and FBX with per-engine unit scaling, and PNG/JPG/TGA sprite sheets within Roblox’s texture limits.',
    ],
    tags: ['TypeScript', 'React', 'Express', 'Three.js', 'Ollama'],
  },
  {
    slug: 'pa1-assembly',
    name: 'CSE 202: x86-64 Assembly',
    repo: `${GH}/CSE202-pa1-assembly`,
    year: '2026',
    status: 'coursework',
    desc: 'Ten functions written directly in x86-64 assembly, assembled with GNU as and linked against a C driver: binary search, recursive gcd, Heron’s formula with an integer square root, linked-list traversal and more.',
    detail: [
      'Hand-rolled multiply-by-7-divide-by-8 using only shifts and add/sub, with overflow reported through an out-parameter.',
      'Debugged register state and stack frames in gdb; all test cases passing against the reference output.',
    ],
    tags: ['x86-64', 'Assembly', 'C', 'GDB'],
  },
  {
    slug: 'pa0-bitwise',
    name: 'CSE 202: Binary Representations',
    repo: `${GH}/CSE202-pa0`,
    year: '2026',
    status: 'coursework',
    desc: 'Unsigned, signed and IEEE-754 manipulation in C using bitwise operations only. No library functions allowed.',
    detail: [
      'Rotations, leftmost-set-bit, and saturating addition that returns TMAX/TMIN instead of wrapping.',
      'float_twice and float_half implemented over the raw bit pattern, passing infinity and NaN through untouched.',
      'All 32 test cases passing, 80/80.',
    ],
    tags: ['C', 'Bitwise', 'IEEE-754'],
  },
  {
    slug: 'structured-agent',
    name: 'Structured Output Agent',
    repo: `${GH}/Instructor-Project`,
    year: '2026',
    status: 'archived',
    desc: 'A small FastAPI service that takes free-form text and returns a validated profile object, using the Google Gemini API through the instructor library to force structured output.',
    detail: [
      'Pydantic models define the contract; instructor retries the model until the response actually fits it.',
      'Written as a spike to work out how far schema enforcement can replace prompt engineering.',
    ],
    tags: ['Python', 'FastAPI', 'Pydantic', 'Gemini'],
  },
  {
    slug: 'textalive',
    name: 'TextAlive Lyric Player',
    repo: `${GH}/TextAliveStarterProject`,
    year: '2026',
    status: 'archived',
    desc: 'A web music-video player built on the TextAlive App API, rendering lyrics in sync with the playing song and a linked video, for a contest entry.',
    detail: [
      'Song metadata and timed lyrics pulled from the TextAlive App API and driven off playback position.',
      'Custom HTML5 and CSS3 interface over an animated gradient; bundled and served locally with Parcel.',
    ],
    tags: ['JavaScript', 'TextAlive', 'CSS3', 'Parcel'],
  },
  {
    slug: 'course-planner',
    name: 'AI Course Planner',
    repo: `${GH}/Ryan-AI-Hackathon`,
    year: '2025',
    status: 'archived',
    desc: 'Hackathon build: a Lehigh course catalog and academic advising app, with a Gemini-backed chatbot that helps plan a schedule across semesters.',
    detail: [
      'Catalog search by subject, instructor and CRN, with a collapsible filter sidebar.',
      '"PlanAhead" schedule visualiser with semester tabs, section enrollment data and conflict detection.',
      'React, TypeScript and Vite; built with one teammate over two days.',
    ],
    tags: ['React', 'TypeScript', 'Vite', 'Gemini'],
  },
  {
    slug: 'net-protocol',
    name: 'Custom Network Protocol',
    repo: null,
    year: '2025',
    status: 'archived',
    desc: 'A stateful application-layer protocol for real-time, bidirectional traffic between a multi-threaded server and distributed clients.',
    detail: [
      'Message parser and dispatcher holding per-connection state across concurrent sessions.',
      'Careful buffer handling throughout. The point of the exercise was getting the memory right.',
    ],
    tags: ['C', 'Networking', 'Concurrency'],
  },
];

export const CONTACT = [
  ['GitHub', 'https://github.com/BLU36012', '@BLU36012'],
  ['Bitbucket', BITBUCKET, 'sml3/cse216_sp26_team_11'],
  ['Email', 'mailto:rw578091@gmail.com', 'rw578091@gmail.com'],
  ['School', 'mailto:ryw229@lehigh.edu', 'ryw229@lehigh.edu'],
  ['Based in', null, 'Bethlehem, PA'],
];

export const NOTES = [
  {
    date: '2026-12-01',
    text: 'Accuracy was the wrong target the whole time. Predicting "endangered" for all 2,384 rows scores 0.793 and identifies zero threatened species. Switched model selection to F1 on the minority class and the ranking of the three models changed immediately.',
  },
  {
    date: '2026-11-20',
    text: 'Moved the lease rules out of the Java client and into database triggers. The application got shorter and the invariant got stronger: there is now no code path, including a direct SQL session, that can sign a lease for an apartment nobody ever visited.',
  },
  {
    date: '2026-09-24',
    text: 'Ten functions in x86-64 assembly. The ones that took longest were not the algorithms. They were the calling convention and remembering which registers the callee owes back.',
  },
];

/* ---- the tree the terminal walks -------------------------------- */

const projectsTxt = () =>
  PROJECTS.map((p) => `${p.slug.padEnd(18)} ${p.year}  ${p.status.padEnd(11)} ${p.desc}`).join('\n');

const aboutTxt = () =>
  [ABOUT.lede, '', ...ABOUT.body, '', ...ABOUT.rows.map(([k, v]) => `${(k + ':').padEnd(12)} ${v}`)].join('\n');

const experienceTxt = () =>
  EXPERIENCE.map((r) =>
    [`${r.role} at ${r.org}, ${r.where}`, `  ${r.when}`, ...r.bullets.map((b) => `  - ${b}`)].join('\n')
  ).join('\n\n');

const educationTxt = () =>
  [
    `${EDUCATION.school}, ${EDUCATION.where}`,
    EDUCATION.degree,
    `${EDUCATION.when}   GPA ${EDUCATION.gpa}`,
    '',
    `Honors:  ${EDUCATION.honors.join(', ')}`,
    `Courses: ${EDUCATION.courses.join(', ')}`,
    '',
    'Activities',
    ...ACTIVITIES.map(([k, v]) => `  ${k}: ${v}`),
  ].join('\n');

const notesTxt = () =>
  NOTES.map((n) => `[${n.date}]\n${n.text}`).join('\n\n');

const contactTxt = () =>
  CONTACT.map(([k, , v]) => `${(k + ':').padEnd(11)} ${v}`).join('\n');

export const TREE = {
  home: {
    ryan: {
      'about.txt': aboutTxt,
      'education.txt': educationTxt,
      'experience.txt': experienceTxt,
      'contact.txt': contactTxt,
      'readme.md': () =>
        [
          '# Radiel-OS',
          '',
          "Ryan Wang's portfolio, wearing a desktop environment.",
          '',
          '  - no framework, no build step',
          '  - everything renders from scripts/fs.js',
          '  - `help` lists the commands',
          '',
          'If the intro gets tiring: it only plays once per session.',
          'Replay it from the start menu, or run `reboot`.',
        ].join('\n'),
      projects: {
        'index.txt': projectsTxt,
        ...Object.fromEntries(
          PROJECTS.map((p) => [
            `${p.slug}.txt`,
            () => [
              `${p.name} (${p.year}): ${p.status}`,
              '',
              p.desc,
              ...(p.detail?.length ? ['', ...p.detail.map((d) => `  - ${d}`)] : []),
              '',
              `tags: ${p.tags.join(', ')}`,
              p.repo ? `repo: ${p.repo}` : 'repo: not public',
            ].join('\n'),
          ])
        ),
      },
      notes: {
        'index.txt': notesTxt,
        ...Object.fromEntries(
          NOTES.map((n) => [`${n.date}.txt`, () => `[${n.date}]\n\n${n.text}`])
        ),
      },
    },
  },
  etc: {
    'motd': () => 'Welcome to Radiel-OS. Nothing here phones home.',
    'theme.conf': () =>
      [
        '# active theme is stored in localStorage under radiel.theme',
        'themes = aurora, ember, slate',
        'change with: theme <name>',
      ].join('\n'),
  },
  bin: {
    rsh: () => '(binary)',
  },
};

/* ---- path helpers ------------------------------------------------ */

const HOME = ['home', 'ryan'];
const HOME_PATH = '/' + HOME.join('/');

export function resolvePath(cwd, input) {
  const abs = input.startsWith('/') || input.startsWith('~');
  let parts;

  if (input.startsWith('~')) {
    parts = [...HOME, ...input.slice(1).split('/')];
  } else if (abs) {
    parts = input.split('/');
  } else {
    parts = [...cwd, ...input.split('/')];
  }

  const out = [];
  for (const p of parts) {
    if (!p || p === '.') continue;
    if (p === '..') out.pop();
    else out.push(p);
  }
  return out;
}

export function nodeAt(parts) {
  let node = TREE;
  for (const p of parts) {
    if (node === null || typeof node !== 'object') return undefined;
    node = node[p];
    if (node === undefined) return undefined;
  }
  return node;
}

export const isDir = (node) => node !== null && typeof node === 'object';

export function readFile(node) {
  if (typeof node === 'function') return node();
  if (typeof node === 'string') return node;
  return null;
}

export const pathString = (parts) => {
  const s = '/' + parts.join('/');
  return s.startsWith(HOME_PATH) ? '~' + s.slice(HOME_PATH.length) : s;
};

export { HOME };
