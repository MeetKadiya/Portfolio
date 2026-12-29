// Single source of truth for site content.
// Edit this file to update copy, links, skills, projects, and experience.

export const profile = {
  name: 'Meet Kadiya',
  roles: [
    'Cyber Security Enthusiast',
    'Ethical Hacker',
    'AWS & Cloud Architecture',
    'Docker & DevOps',
    'AI / ML Engineer',
    'Full-Stack Developer',
    'Problem Solver',
  ],
  tagline: 'Building secure cloud architectures, intelligent AI/ML systems, and robust full-stack software.',
  phone: '+91 8200518250',
  email: 'meetkadiya121@gmail.com',
  github: 'https://github.com/MeetKadiya/',
  githubUsername: 'MeetKadiya',
  linkedin: 'https://www.linkedin.com/in/meetkadiya/',
  resumeUrl: '/resume.pdf',
  location: 'India',
};

export const about = {
  summary: [
    "I'm a software developer and security enthusiast focused on cybersecurity, ethical hacking, cloud infrastructure, and AI/ML. I build systems that are performant, scalable, and secure by design.",
    "My work spans containerized cloud deployments with AWS and Docker, building intelligent multi-agent AI systems, conducting web security audits and vulnerability reconnaissance, and crafting responsive full-stack applications with clean architecture.",
  ],
  highlights: [
    { label: 'Primary Focus', value: 'Cybersecurity, Cloud & AI/ML' },
    { label: 'Cloud & DevOps', value: 'AWS, Docker, Linux, CI/CD' },
    { label: 'Security', value: 'Ethical Hacking, OWASP, Recon' },
    { label: 'AI & Data', value: 'LLMs, LangGraph, RAG, Python' },
    { label: 'Currently', value: 'Open to new opportunities' },
    { label: 'Based in', value: 'India' },
  ],
};

export const skills = [
  {
    category: 'Cybersecurity & Ethical Hacking',
    items: [
      'Ethical Hacking',
      'Penetration Testing',
      'Web App Security',
      'OWASP Top 10',
      'Vulnerability Assessment',
      'Reconnaissance',
      'DNS & SSL/TLS Auditing',
      'Burp Suite',
      'Network Security',
    ],
  },
  {
    category: 'Cloud & DevOps',
    items: [
      'AWS (EC2, S3, IAM)',
      'Docker',
      'Containerization',
      'Linux / Bash Scripting',
      'CI/CD Pipelines',
      'Git & GitHub Actions',
      'Cloud Deployment',
    ],
  },
  {
    category: 'AI / ML & Data',
    items: [
      'AI / ML Engineering',
      'LLM Integration',
      'LangGraph & LangChain',
      'RAG Architecture',
      'Multi-Agent Systems',
      'Python',
      'Pandas',
      'Tree-sitter AST',
    ],
  },
  {
    category: 'Full-Stack Development',
    items: [
      'FastAPI',
      'Flask',
      'Node.js',
      'React',
      'TypeScript / JavaScript',
      'Tailwind CSS',
      'PostgreSQL',
      'REST APIs',
    ],
  },
];

export const projects = [
  {
    title: 'AegisTwin',
    description:
      'Enterprise AI cyber attack digital twin and SOC platform. Features autonomous red team adversary simulation, Purdue Level 0-4 OT/ICS topology modeling in Neo4j, MITRE ATT&CK mapping, automated SOAR remediation, and a cryptographically chained Merkle audit ledger.',
    stack: ['Python', 'FastAPI', 'Next.js', 'Neo4j', 'Docker', 'Security'],
    githubUrl: 'https://github.com/MeetKadiya/AegisTwin',
    liveUrl: '',
    featured: true,
  },
  {
    title: 'ArchInsights',
    description:
      'Automated codebase architectural debt visualizer and refactoring copilot. Parses multi-language ASTs (Python, JS, TS) using Tree-sitter, computes cyclomatic complexity and Halstead metrics, constructs dependency graphs, and detects critical architectural code smells with plain-English AI refactoring blueprints.',
    stack: ['Python', 'TypeScript', 'AI / ML', 'FastAPI', 'Tree-sitter', 'React'],
    githubUrl: 'https://github.com/MeetKadiya/ArchInsights',
    liveUrl: 'https://archinsights-kiej.onrender.com/',
    featured: true,
  },
  {
    title: 'Bug Bounty Copilot',
    description:
      'An AI-powered reconnaissance assistant for authorized security researchers. Automates tedious recon workflows — subdomain enumeration, live-host probing, endpoint/secret discovery, and technology fingerprinting — with an AI analysis layer that summarizes attack surfaces and suggests high-value investigation paths.',
    stack: ['Python', 'FastAPI', 'React', 'Security', 'AI/LLM'],
    githubUrl: 'https://github.com/MeetKadiya/bugbounty-copilot',
    liveUrl: 'https://bugbounty-copilot.vercel.app',
    featured: true,
  },
  {
    title: 'One-Click Shield',
    description:
      'Next-generation unified web security configuration auditor, multi-browser threat engine, and instant auto-remediation synthesizer. Engineered for Kalpvruksh 2.0 Mini Hackathon to audit hidden SSL/TLS vulnerabilities, missing HTTP security headers, and browser configuration weaknesses.',
    stack: ['Python', 'FastAPI', 'React', 'Docker', 'Vite'],
    githubUrl: 'https://github.com/MeetKadiya/one-click-shield',
    liveUrl: 'https://one-click-shield.onrender.com/',
    featured: true,
  },
  {
    title: 'Student HelpDesk AI',
    description:
      'Cloud-based, multi-agent AI Student Help Desk built with Next.js, FastAPI, PostgreSQL, LangGraph/LangChain, and RAG. Engineered docker-first for local development and AWS-ready for production, orchestrating specialized AI agents to deliver instant, contextual academic assistance.',
    stack: ['TypeScript', 'Next.js', 'FastAPI', 'AWS', 'Docker', 'LangGraph', 'RAG'],
    githubUrl: 'https://github.com/MeetKadiya/StudentHelpdesk',
    liveUrl: 'https://frontend-nine-jade-74.vercel.app',
    featured: true,
  },
  {
    title: 'Dashify',
    description:
      'Full-stack CSV analytics dashboard: automatically detects column schemas, generates interactive charts, calculates summary statistics and correlation matrices, cleans datasets, and features an integrated AI Data Analyst answering questions about uploaded data in natural language.',
    stack: ['Python', 'FastAPI', 'React', 'Pandas', 'TypeScript'],
    githubUrl: 'https://github.com/MeetKadiya/Dashify',
    liveUrl: '',
    featured: true,
  },
  {
    title: 'Password Strength Analyzer',
    description:
      'A local-first password security analyzer, generator, and breach detection tool. Evaluates password entropy in-memory without persistent logging, featuring opt-in k-Anonymity breach verification via HaveIBeenPwned API with zero plaintext exposure.',
    stack: ['Python', 'FastAPI', 'React', 'TypeScript', 'Tailwind CSS'],
    githubUrl: 'https://github.com/MeetKadiya/password-strength-analyzer',
    liveUrl: '',
    featured: false,
  },
  {
    title: 'MonarchDomain',
    description:
      'A dual-purpose Bash recon tool for bug bounty and security workflows: enumerates subdomains via crt.sh and DNS brute force, then runs vulnerability checks (security headers, SSL, open ports). Supports resume, diffing between runs, stealth/rate-limit-aware requests, and optional httpx integration.',
    stack: ['Bash', 'Ethical Hacking', 'Recon', 'DNS', 'SSL'],
    githubUrl: 'https://github.com/MeetKadiya/MONARCHDOMAIN',
    liveUrl: '',
    featured: false,
  },
  {
    title: 'Solo Leveling System',
    description:
      'An interactive "System" UI inspired by Solo Leveling, built with React. Tracks player stats (Strength, Agility, Intelligence, Vitality), simulates daily quests for EXP, and automatically calculates level-up milestones with a Shadow Monarch-themed interface.',
    stack: ['React', 'JavaScript', 'Vite', 'Tailwind CSS'],
    githubUrl: 'https://github.com/MeetKadiya/solo-leveling-system',
    liveUrl: '',
    featured: false,
  },
  {
    title: 'Database Integration',
    description:
      'A Flask web app demonstrating end-to-end database integration — a Python backend serving HTML templates backed by a SQLite database.',
    stack: ['Python', 'Flask', 'SQLite'],
    githubUrl: 'https://github.com/MeetKadiya/Database-Integration',
    liveUrl: '',
    featured: false,
  },
  {
    title: 'Log Analysis',
    description:
      'A Python script that parses raw server log files and produces structured analysis output, useful for spotting patterns like error spikes or repeated access attempts.',
    stack: ['Python'],
    githubUrl: 'https://github.com/MeetKadiya/Log-Analysis',
    liveUrl: '',
    featured: false,
  },
  {
    title: 'Coffee',
    description:
      'A responsive coffee-shop landing page built from scratch with semantic HTML and hand-written CSS, including a dedicated stylesheet for media queries across breakpoints.',
    stack: ['HTML', 'CSS'],
    githubUrl: 'https://github.com/MeetKadiya/Coffee',
    liveUrl: '',
    featured: false,
  },
];

export const games = [
  {
    id: 'the-last-human',
    title: 'THE LAST HUMAN',
    tagline: 'Survive the night. Outsmart the machines. Humanity depends on you.',
    description:
      'A post-apocalyptic HTML5 2D survival-strategy game built with Phaser 3, procedural Canvas 2D art, and Web Audio API generative soundscapes. Scavenge a ruined 2400×1800 city by day, craft weapons and grid-based shelter defenses, and defend your core at night against evolving NEXUS robot waves and multi-pattern bosses.',
    genre: '2D Survival Strategy',
    year: '2026',
    playUrl: '/games/the-last-human/index.html?nosdk',
    fastPlayUrl: '/games/the-last-human/index.html?nosdk&fast=1',
    coverUrl: '/games/the-last-human/media/cover.png',
    previewVideoUrl: '/games/the-last-human/media/preview.mp4',
    stack: ['HTML5', 'Phaser 3', 'Canvas 2D', 'Web Audio API', 'JavaScript', 'LocalStorage'],
    modes: ['Story Mode (30 Nights)', 'Endless Nightmare', '5 Challenge Scenarios'],
    controls: [
      { key: 'WASD / Arrows', action: 'Move' },
      { key: 'SHIFT', action: 'Sprint' },
      { key: 'Click / SPACE', action: 'Attack / Fire' },
      { key: 'E', action: 'Search / Workbench' },
      { key: 'R', action: 'Reload / Rotate' },
      { key: 'B / I', action: 'Build / Inventory' },
      { key: '1 – 6', action: 'Switch Weapons' },
      { key: 'ESC', action: 'Pause Menu' },
    ],
    featured: true,
  },
  {
    id: 'shadow-clone-master',
    title: 'Shadow Clone Master',
    tagline: 'Record your blade combo. Summon shadow clones. Conquer the abyss.',
    description:
      'A real-time 3D dark-fantasy action RPG built with Three.js and WebGL. Record your own movement and sword combos, summon glowing shadow clones that replay and coordinate with your strikes, choose from 5 combat specializations, master 16 upgradeable weapons, and battle 8 dungeon enemy types plus 6 boss encounters across progressive waves.',
    genre: '3D Action RPG',
    year: '2026',
    playUrl: '/games/shadow-clone-master/index.html',
    coverUrl: '/games/shadow-clone-master/media/cover.png',
    stack: ['HTML5', 'Three.js', 'WebGL', 'JavaScript', 'Vite', '3D Action'],
    modes: ['5 Combat Specializations', '3 Difficulty Modifiers', '6 Boss Encounters'],
    controls: [
      { key: 'WASD / Arrows', action: 'Move' },
      { key: 'Mouse / LMB / J', action: 'Aim & Basic Combo' },
      { key: 'RMB / SPACE', action: 'Heavy / Air Strike' },
      { key: 'SHIFT', action: 'Shadow Dash' },
      { key: 'Q', action: 'Record / Summon Clone' },
      { key: 'C / E', action: 'Clone Order / Ability' },
      { key: 'T / R', action: 'Transform / Ultimate' },
      { key: 'P / ESC', action: 'Pause / Resume' },
    ],
    featured: true,
  },
];

export const experience = [
  {
    role: 'Android Development Intern',
    org: 'Acmegrade',
    period: 'Mar 2024 — May 2024',
    points: [
      'Built a fully responsive medical app in Android Studio using Java and XML.',
      'Designed the login/register flow, swipe intro screens, and 5 core fragments (Home, Favorites, Chat, Notifications, Profile) with logout.',
      'Implemented user authentication with Firebase.',
    ],
  },
  {
    role: 'Certified Software Programmer',
    org: 'IANT, Ahmedabad',
    period: 'Nov 2023 — Nov 2024',
    points: [
      'Completed a certification covering HTML, CSS, JavaScript, Bootstrap, Python (Django, Flask, NumPy), PHP, and Laravel.',
      'Built web pages with HTML5, CSS3, JavaScript, PHP, and MySQL.',
      'Designed and managed relational databases using Python and MySQL.',
    ],
  },
  
];
