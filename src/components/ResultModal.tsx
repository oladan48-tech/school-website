import { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ref, get } from 'firebase/database';
import { acadevDb } from '../acadevFirebaseConfig';

/* =====================================================================
   Types
   ===================================================================== */
interface ResultModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface StudentProfile {
  id: string;
  name: string;
  className: string;
  parentName: string;
  amountPayable: number;
  profileImageUrl: string;
}

interface StudentResult {
  id: string;
  subject: string;
  testType: string;
  correctAnswers: number;
  examScore: number;
  caScore: number;
  examScoreValue: number;
  assessmentMaxScore: number;
  examMaxScore: number;
  term: string;
  session: string;
  testTitle: string;
  totalScore?: number;
  grade?: string;
}

interface Announcement {
  id: string;
  title: string;
  description: string;
  date: number;
  createdByName?: string;
  link?: string | null;
  type: 'announcement' | 'resource' | string;
  targetClass?: string | null;
}

interface Library {
  id: string;
  shareCode?: string;
  uploadedAt?: number;
  uploadedByName?: string;
  _summary?: {
    classes?: string[];
    subjects?: string[];
    terms?: string[];
    noteCount?: number;
  };
  curriculum?: any;
  notes?: Record<string, any>;
}

interface Topic {
  topicId: string;
  title: string;
  week?: number;
  order?: number;
  subtopics: any[];
}

type TabKey = 'overview' | 'results' | 'notices' | 'notes';
type NoticeFilter = 'all' | 'announcement' | 'resource' | 'mine';

/* =====================================================================
   Helpers
   ===================================================================== */
const getGradeFromScore = (score: number): string => {
  if (score >= 80) return 'A';
  if (score >= 70) return 'B';
  if (score >= 60) return 'C';
  if (score >= 50) return 'D';
  if (score >= 40) return 'E';
  return 'F';
};

const getGradeColor = (grade: string): string => {
  if (!grade || grade === 'Pending') return '#f59e0b';
  switch (grade.toUpperCase()) {
    case 'A': return '#10b981';
    case 'B': return '#3b82f6';
    case 'C': return '#f59e0b';
    case 'D': return '#ef4444';
    case 'E':
    case 'F': return '#dc2626';
    default: return '#6b7280';
  }
};

const getComment = (avg: number): string => {
  if (avg >= 85) return 'Outstanding performance. Keep soaring higher.';
  if (avg >= 75) return 'Very good performance. Keep pushing.';
  if (avg >= 65) return 'Good effort. There is room for improvement.';
  if (avg >= 50) return 'Fair performance. Work harder next term.';
  if (avg >= 40) return 'Below average. Needs serious improvement.';
  return 'Poor performance. Immediate attention required.';
};

const norm = (s?: string | null) => (s || '').trim().toLowerCase();

const esc = (s: unknown) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const formatDate = (ts?: number) =>
  ts
    ? new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
    : '';

const timeAgo = (ts: number) => {
  const mins = Math.floor((Date.now() - ts) / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days} day${days > 1 ? 's' : ''} ago`;
  return formatDate(ts);
};

const safeUrl = (link?: string | null): string | null => {
  if (!link) return null;
  try {
    const u = new URL(link.trim());
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : null;
  } catch {
    return null;
  }
};

const buildTopicsList = (lib: Library | null): Topic[] => {
  if (!lib) return [];
  const topics: Topic[] = [];
  const curriculum = lib.curriculum || {};
  Object.keys(curriculum).forEach((classId) => {
    Object.keys(curriculum[classId] || {}).forEach((subjectId) => {
      Object.keys(curriculum[classId][subjectId] || {}).forEach((termId) => {
        const termTopics = curriculum[classId][subjectId][termId]?.topics || {};
        Object.keys(termTopics).forEach((topicId) => {
          const meta = termTopics[topicId];
          const subtopics = (meta.subtopicIds || [])
            .map((sid: string) => lib.notes?.[sid])
            .filter(Boolean);
          topics.push({ topicId, title: meta.title, week: meta.week, order: meta.order, subtopics });
        });
      });
    });
  });
  topics.sort((a, b) => {
    const wa = a.week ?? 9999;
    const wb = b.week ?? 9999;
    if (wa !== wb) return wa - wb;
    const oa = a.order ?? 9999;
    const ob = b.order ?? 9999;
    if (oa !== ob) return oa - ob;
    return (a.title || '').localeCompare(b.title || '');
  });
  return topics;
};

const humanize = (k: string) =>
  k.replace(/([A-Z])/g, ' $1').replace(/[_-]+/g, ' ').replace(/^./, (c) => c.toUpperCase()).trim();

const HTML_TAG = /<\/?(br|p|div|span|b|i|u|strong|em|ul|ol|li|h[1-6]|sup|sub|a|img|table|tr|td|th)\b[^>]*>/gi;

const stripHtml = (s: string) =>
  s
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
    .replace(HTML_TAG, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const asText = (v: unknown): string => (v === null || v === undefined ? '' : stripHtml(String(v)));

const asArray = (v: any): any[] =>
  Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : [];

const toList = (v: any): string[] =>
  typeof v === 'string'
    ? v.trim()
      ? [asText(v)]
      : []
    : asArray(v).map(asText).filter((s) => s.trim() !== '');

const HIDDEN_KEYS = new Set([
  'id', 'title', 'order', 'week', 'topicId', 'subtopicId', 'classId', 'subjectId',
  'termId', 'createdAt', 'updatedAt', 'version', 'type',
]);
const ANSWER_KEYS = new Set(['answer', 'answers', 'correctAnswer', 'correctAnswers', 'markingScheme']);
const PLAIN_KEYS = new Set(['content', 'body', 'text', 'html', 'markdown', 'description', 'paragraph']);
const HEADING_KEYS = new Set(['heading', 'subtitle', 'name']);

function NoteValue({ value, depth = 0 }: { value: any; depth?: number }) {
  if (value === null || value === undefined || value === '') return null;

  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return <p className="whitespace-pre-wrap leading-7 text-gray-700">{stripHtml(String(value))}</p>;
  }

  if (Array.isArray(value)) {
    const primitive = value.every((v) => typeof v !== 'object' || v === null);
    if (primitive) {
      return (
        <ul className="list-disc pl-5 space-y-1.5 leading-7 text-gray-700">
          {value.map((v, i) => (
            <li key={i}>{stripHtml(String(v))}</li>
          ))}
        </ul>
      );
    }
    return (
      <div className="space-y-4">
        {value.map((v, i) => (
          <NoteValue key={i} value={v} depth={depth + 1} />
        ))}
      </div>
    );
  }

  if (typeof value === 'object') {
    if (depth > 4) return null;
    const entries = Object.entries(value).filter(
      ([k, v]) =>
        !HIDDEN_KEYS.has(k) && !ANSWER_KEYS.has(k) && v !== null && v !== undefined && v !== ''
    );
    return (
      <div className="space-y-4">
        {entries.map(([k, v]) => {
          if (HEADING_KEYS.has(k) && typeof v === 'string') {
            return (
              <h4 key={k} className="text-base font-semibold text-gray-900 pt-2">
                {stripHtml(v)}
              </h4>
            );
          }
          return (
            <section key={k}>
              {!PLAIN_KEYS.has(k) && (
                <h4 className="text-sm font-semibold text-gray-900 mb-1.5">{humanize(k)}</h4>
              )}
              <NoteValue value={v} depth={depth + 1} />
            </section>
          );
        })}
      </div>
    );
  }
  return null;
}

/* =====================================================================
   Icons
   ===================================================================== */
const ICONS = {
  home: ['M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', 'M9 22V12h6v10'],
  chart: ['M18 20V10', 'M12 20V4', 'M6 20v-6'],
  bell: ['M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9', 'M13.73 21a2 2 0 0 1-3.46 0'],
  book: [
    'M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z',
    'M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z',
  ],
  search: ['M21 21l-4.35-4.35', 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z'],
  x: ['M18 6L6 18', 'M6 6l12 12'],
  link: [
    'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71',
    'M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71',
  ],
  external: ['M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6', 'M15 3h6v6', 'M10 14L21 3'],
  printer: [
    'M6 9V2h12v7',
    'M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2',
    'M6 14h12v8H6z',
  ],
  down: ['M6 9l6 6 6-6'],
  right: ['M9 18l6-6-6-6'],
  left: ['M15 18l-6-6 6-6'],
  back: ['M19 12H5', 'M12 19l-7-7 7-7'],
  check: ['M20 6L9 17l-5-5'],
  wallet: [
    'M21 12V7H5a2 2 0 0 1 0-4h14v4',
    'M3 5v14a2 2 0 0 0 2 2h16v-5',
    'M18 12a2 2 0 0 0 0 4h4v-4z',
  ],
  cap: ['M22 10L12 5 2 10l10 5 10-5z', 'M6 12v5c3 3 9 3 12 0v-5'],
  file: [
    'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z',
    'M14 2v6h6',
    'M16 13H8',
    'M16 17H8',
    'M10 9H8',
  ],
  key: [
    'M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777z',
    'M15.5 7.5l3 3L22 7l-3-3',
  ],
  alert: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M12 8v4', 'M12 16h.01'],
  users: [
    'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2',
    'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
    'M23 21v-2a4 4 0 0 0-3-3.87',
    'M16 3.13a4 4 0 0 1 0 7.75',
  ],
  flag: ['M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z', 'M4 22v-7'],
  info: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M12 16v-4', 'M12 8h.01'],
  bulb: [
    'M9 18h6',
    'M10 22h4',
    'M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14',
  ],
  globe: [
    'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z',
    'M2 12h20',
    'M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z',
  ],
  help: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3', 'M12 17h.01'],
  lock: [
    'M19 11H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2z',
    'M7 11V7a5 5 0 0 1 10 0v4',
  ],
  tag: ['M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z', 'M7 7h.01'],
  sparkle: ['M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z', 'M19 17v4', 'M17 19h4'],
  xcircle: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M15 9l-6 6', 'M9 9l6 6'],
  checkcircle: ['M22 11.08V12a10 10 0 1 1-5.93-9.14', 'M22 4L12 14.01l-3-3'],
  clock: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M12 6v6l4 2'],
  layers: ['M12 2L2 7l10 5 10-5-10-5z', 'M2 17l10 5 10-5', 'M2 12l10 5 10-5'],
  calendar: [
    'M8 2v4',
    'M16 2v4',
    'M3 10h18',
    'M19 4H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z',
  ],
} as const;
type IconName = keyof typeof ICONS;

const Icon = ({ name, className = 'w-5 h-5' }: { name: IconName; className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    {ICONS[name].map((d) => (
      <path key={d} d={d} />
    ))}
  </svg>
);

/* =====================================================================
   Small UI pieces
   ===================================================================== */
const card = 'bg-white rounded-2xl border border-gray-200 shadow-sm';

const EmptyState = ({
  icon,
  title,
  text,
  action,
}: {
  icon: IconName;
  title: string;
  text: string;
  action?: { label: string; onClick: () => void };
}) => (
  <div className="flex flex-col items-center text-center py-14 px-6">
    <div className="w-16 h-16 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center mb-4">
      <Icon name={icon} className="w-8 h-8" />
    </div>
    <p className="font-semibold text-gray-900">{title}</p>
    <p className="text-sm text-gray-500 mt-1 max-w-sm">{text}</p>
    {action && (
      <button
        onClick={action.onClick}
        className="mt-5 px-4 py-2 rounded-xl bg-gray-900 text-white text-sm font-semibold hover:bg-gray-800 transition"
      >
        {action.label}
      </button>
    )}
  </div>
);

const Skeleton = ({ className = '' }: { className?: string }) => (
  <div className={`animate-pulse bg-gray-200 rounded-xl ${className}`} />
);

const GradePill = ({ grade }: { grade: string }) => (
  <span
    className="inline-block min-w-[2rem] px-2 py-1 rounded-md text-xs font-bold text-white text-center"
    style={{ backgroundColor: getGradeColor(grade) }}
  >
    {grade}
  </span>
);

/* =====================================================================
   e-Note viewer
   - Renders: lesson, key terms, worked examples, real-life applications,
     common misconceptions, practice questions (answers hidden), summary.
   - Learning objectives and Introduction remain hidden from students.
   ===================================================================== */
type Tone = 'blue' | 'gray' | 'indigo' | 'sky' | 'amber' | 'emerald' | 'red' | 'violet';

const TONES: Record<Tone, { icon: string; soft: string; border: string; text: string; solid: string; line: string }> = {
  blue:    { icon: 'bg-blue-100 text-blue-700',       soft: 'bg-blue-50',    border: 'border-blue-200',    text: 'text-blue-700',    solid: 'bg-blue-600',    line: 'bg-blue-200' },
  gray:    { icon: 'bg-gray-200 text-gray-800',       soft: 'bg-gray-100',   border: 'border-gray-200',    text: 'text-gray-700',    solid: 'bg-gray-800',    line: 'bg-gray-200' },
  indigo:  { icon: 'bg-indigo-100 text-indigo-700',   soft: 'bg-indigo-50',  border: 'border-indigo-200',  text: 'text-indigo-700',  solid: 'bg-indigo-600',  line: 'bg-indigo-200' },
  sky:     { icon: 'bg-sky-100 text-sky-700',         soft: 'bg-sky-50',     border: 'border-sky-200',     text: 'text-sky-800',     solid: 'bg-sky-600',     line: 'bg-sky-200' },
  amber:   { icon: 'bg-amber-100 text-amber-700',     soft: 'bg-amber-50',   border: 'border-amber-200',   text: 'text-amber-800',   solid: 'bg-amber-500',   line: 'bg-amber-200' },
  emerald: { icon: 'bg-emerald-100 text-emerald-700', soft: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-800', solid: 'bg-emerald-600', line: 'bg-emerald-200' },
  red:     { icon: 'bg-red-100 text-red-700',         soft: 'bg-red-50',     border: 'border-red-200',     text: 'text-red-800',     solid: 'bg-red-600',     line: 'bg-red-200' },
  violet:  { icon: 'bg-violet-100 text-violet-700',   soft: 'bg-violet-50',  border: 'border-violet-200',  text: 'text-violet-800',  solid: 'bg-violet-600',  line: 'bg-violet-200' },
};

function NoteSection({
  id,
  tone,
  icon,
  title,
  hint,
  children,
}: {
  id: string;
  tone: Tone;
  icon: IconName;
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  const t = TONES[tone];
  return (
    <section id={`note-sec-${id}`} className="scroll-mt-20">
      <div className="flex items-center gap-3 mb-3">
        <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${t.icon}`}>
          <Icon name={icon} className="w-[18px] h-[18px]" />
        </div>
        <div className="min-w-0">
          <h3 className="font-bold text-gray-900 leading-tight">{title}</h3>
          {hint && <p className="text-xs text-gray-500 mt-0.5">{hint}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function NoteViewer({
  note,
  crumb,
  week,
  showAnswers = false,
}: {
  note: any;
  crumb?: string;
  week?: number;
  showAnswers?: boolean;
}) {
  // Objectives and intro are still read for the "structured" check
  // but we never render them for students.
  const objectives = toList(note?.learningObjectives);
  const intro = asText(note?.introduction).trim();

  // Sections we DO show
  const lesson = asArray(note?.lesson).filter(Boolean);
  const keyTerms = asArray(note?.keyTerms).filter(Boolean);
  const examples = asArray(note?.examples).filter(Boolean);
  const applications = toList(note?.realLifeApplications);
  const misconceptions = asArray(note?.commonMisconceptions).filter(Boolean);
  const practice = asArray(note?.practiceQuestions).filter(Boolean);
  const summary = toList(note?.summary);

  const structured =
    objectives.length > 0 ||
    !!intro ||
    lesson.length > 0 ||
    keyTerms.length > 0 ||
    examples.length > 0 ||
    applications.length > 0 ||
    misconceptions.length > 0 ||
    practice.length > 0 ||
    summary.length > 0;

  // Navigation — only sections we render for students.
  const sections = useMemo(() => {
    const list: { key: string; label: string; icon: IconName }[] = [];
    if (lesson.length) list.push({ key: 'lesson', label: 'Lesson', icon: 'book' });
    if (keyTerms.length) list.push({ key: 'terms', label: 'Key terms', icon: 'tag' });
    if (examples.length) list.push({ key: 'examples', label: 'Examples', icon: 'bulb' });
    if (applications.length) list.push({ key: 'apps', label: 'In real life', icon: 'globe' });
    if (misconceptions.length) list.push({ key: 'myths', label: 'Misconceptions', icon: 'alert' });
    if (practice.length) list.push({ key: 'practice', label: 'Practice', icon: 'help' });
    if (summary.length) list.push({ key: 'summary', label: 'Summary', icon: 'sparkle' });
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    lesson.length, keyTerms.length, examples.length, applications.length,
    misconceptions.length, practice.length, summary.length,
  ]);

  const [active, setActive] = useState('');

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined' || sections.length === 0) return;
    const els = sections
      .map((s) => document.getElementById(`note-sec-${s.key}`))
      .filter(Boolean) as HTMLElement[];
    if (els.length === 0) return;
    setActive(sections[0].key);
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id.replace('note-sec-', ''));
      },
      { rootMargin: '-80px 0px -60% 0px', threshold: 0 }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [sections]);

  const jump = (key: string) => {
    setActive(key);
    document.getElementById(`note-sec-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Reading time — now includes lesson and key terms since they are visible.
  const minutes = useMemo(() => {
    const parts: string[] = [];
    lesson.forEach((s: any) => parts.push(asText(s?.heading), asText(s?.body ?? s?.content)));
    keyTerms.forEach((k: any) => parts.push(asText(k?.term), asText(k?.definition)));
    examples.forEach((e: any) => parts.push(asText(e?.problem), asText(e?.solution)));
    applications.forEach((a) => parts.push(a));
    misconceptions.forEach((m: any) => parts.push(asText(m?.misconception), asText(m?.clarification)));
    practice.forEach((p: any) => parts.push(asText(p?.question)));
    summary.forEach((s) => parts.push(s));
    const words = parts.join(' ').split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.round(words / 200));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note]);

  const weekVal = week ?? note?.week;
  const updatedRaw = asText(note?.updatedAt);
  const updatedParsed = updatedRaw ? Date.parse(updatedRaw) : NaN;
  const updatedLabel = updatedRaw ? (isNaN(updatedParsed) ? updatedRaw : formatDate(updatedParsed)) : '';

  return (
    <div>
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-gray-900 via-gray-800 to-gray-700 text-white p-5 sm:p-8">
        <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-white/5" />
        <div className="absolute -right-4 top-16 w-24 h-24 rounded-full bg-white/5" />
        <div className="relative">
          {crumb && <p className="text-sm text-gray-300">{crumb}</p>}
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1.5 leading-tight">{asText(note?.title)}</h2>
          <div className="flex flex-wrap gap-2 mt-4">
            {weekVal != null && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white/15 rounded-full px-3 py-1">
                <Icon name="layers" className="w-3.5 h-3.5" /> Week {weekVal}
              </span>
            )}
            {structured && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white/15 rounded-full px-3 py-1">
                <Icon name="clock" className="w-3.5 h-3.5" /> About {minutes} min read
              </span>
            )}
            {updatedLabel && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white/15 rounded-full px-3 py-1">
                Updated {updatedLabel}
              </span>
            )}
            {note?.version != null && note.version !== '' && (
              <span className="inline-flex items-center text-xs font-semibold bg-white/15 rounded-full px-3 py-1">
                v{String(note.version)}
              </span>
            )}
          </div>
        </div>
      </div>

      {!structured ? (
        <div className={`${card} p-5 sm:p-8 mt-5`}>
          <div className="max-w-2xl">
            <NoteValue value={note} />
          </div>
        </div>
      ) : (
        <>
          {sections.length > 1 && (
            <div className="sticky top-0 z-10 -mx-4 sm:-mx-6 px-4 sm:px-6 py-2.5 mt-3 bg-gray-50/90 backdrop-blur border-b border-gray-200">
              <div className="flex gap-2 overflow-x-auto" role="tablist" aria-label="Note sections">
                {sections.map((s) => {
                  const on = active === s.key;
                  return (
                    <button
                      key={s.key}
                      role="tab"
                      aria-selected={on}
                      onClick={() => jump(s.key)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm whitespace-nowrap font-medium transition ${
                        on
                          ? 'bg-gray-900 text-white shadow'
                          : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-100'
                      }`}
                    >
                      <Icon name={s.icon} className="w-3.5 h-3.5" />
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-9 mt-6">
            {/* Lesson */}
            {lesson.length > 0 && (
              <NoteSection
                id="lesson"
                tone="indigo"
                icon="book"
                title="Lesson"
                hint={`${lesson.length} part${lesson.length > 1 ? 's' : ''}`}
              >
                <ol className="space-y-6">
                  {lesson.map((s: any, i: number) => {
                    const heading = asText(s?.heading);
                    const body = asText(s?.body ?? s?.content ?? (typeof s === 'string' ? s : ''));
                    return (
                      <li key={i} className="relative pl-12">
                        <span className={`absolute left-0 top-0 w-8 h-8 rounded-full ${TONES.indigo.solid} text-white text-sm font-bold flex items-center justify-center`}>
                          {i + 1}
                        </span>
                        {i < lesson.length - 1 && (
                          <span className={`absolute left-4 top-9 -bottom-6 w-px ${TONES.indigo.line}`} />
                        )}
                        {heading && <h4 className="font-bold text-gray-900 text-base leading-8">{heading}</h4>}
                        <p className="text-gray-700 leading-7 whitespace-pre-wrap mt-1">{body}</p>
                      </li>
                    );
                  })}
                </ol>
              </NoteSection>
            )}

            {/* Key terms */}
            {keyTerms.length > 0 && (
              <NoteSection id="terms" tone="sky" icon="tag" title="Key terms">
                <dl className="grid sm:grid-cols-2 gap-3">
                  {keyTerms.map((k: any, i: number) => (
                    <div key={i} className={`rounded-xl border ${TONES.sky.border} ${TONES.sky.soft} p-4`}>
                      <dt className={`font-bold ${TONES.sky.text}`}>{asText(k?.term)}</dt>
                      <dd className="text-sm text-gray-700 leading-6 mt-1 whitespace-pre-wrap">{asText(k?.definition)}</dd>
                    </div>
                  ))}
                </dl>
              </NoteSection>
            )}

            {/* Worked examples */}
            {examples.length > 0 && (
              <NoteSection id="examples" tone="amber" icon="bulb" title="Worked examples">
                <div className="space-y-4">
                  {examples.map((ex: any, i: number) => (
                    <div key={i} className={`${card} overflow-hidden`}>
                      <div className={`px-4 py-2 ${TONES.amber.soft} border-b ${TONES.amber.border} text-xs font-bold ${TONES.amber.text}`}>
                        Example {i + 1}
                      </div>
                      <div className="p-4 space-y-3">
                        <div>
                          <p className="text-xs font-semibold text-gray-500 mb-1">Problem</p>
                          <p className="text-gray-900 font-medium leading-7 whitespace-pre-wrap">{asText(ex?.problem)}</p>
                        </div>
                        <div className={`rounded-xl ${TONES.emerald.soft} border ${TONES.emerald.border} p-3.5`}>
                          <p className={`text-xs font-semibold ${TONES.emerald.text} mb-1`}>Solution</p>
                          <p className="text-gray-800 leading-7 whitespace-pre-wrap">{asText(ex?.solution)}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </NoteSection>
            )}

            {/* Real-life applications */}
            {applications.length > 0 && (
              <NoteSection id="apps" tone="emerald" icon="globe" title="Real-life applications" hint="Where you will see this outside the classroom">
                <ul className="grid gap-2.5">
                  {applications.map((a, i) => (
                    <li key={i} className={`flex items-start gap-3 rounded-xl border ${TONES.emerald.border} ${TONES.emerald.soft} p-3.5`}>
                      <span className={`mt-0.5 ${TONES.emerald.text} flex-shrink-0`}>
                        <Icon name="checkcircle" className="w-5 h-5" />
                      </span>
                      <span className="text-sm leading-6 text-gray-800">{a}</span>
                    </li>
                  ))}
                </ul>
              </NoteSection>
            )}

            {/* Common misconceptions */}
            {misconceptions.length > 0 && (
              <NoteSection id="myths" tone="red" icon="alert" title="Common misconceptions" hint="Mistakes to watch out for">
                <div className="space-y-3">
                  {misconceptions.map((m: any, i: number) => (
                    <div key={i} className={`${card} overflow-hidden`}>
                      <div className={`flex items-start gap-3 p-3.5 ${TONES.red.soft}`}>
                        <span className={`mt-0.5 ${TONES.red.text} flex-shrink-0`}>
                          <Icon name="xcircle" className="w-5 h-5" />
                        </span>
                        <div>
                          <p className={`text-xs font-semibold ${TONES.red.text}`}>Common mistake</p>
                          <p className="text-sm text-gray-800 leading-6 mt-0.5">{asText(m?.misconception)}</p>
                        </div>
                      </div>
                      <div className={`flex items-start gap-3 p-3.5 ${TONES.emerald.soft} border-t ${TONES.emerald.border}`}>
                        <span className={`mt-0.5 ${TONES.emerald.text} flex-shrink-0`}>
                          <Icon name="checkcircle" className="w-5 h-5" />
                        </span>
                        <div>
                          <p className={`text-xs font-semibold ${TONES.emerald.text}`}>The correct idea</p>
                          <p className="text-sm text-gray-800 leading-6 mt-0.5">{asText(m?.clarification)}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </NoteSection>
            )}

            {/* Practice questions (answers still hidden) */}
            {practice.length > 0 && (
              <NoteSection
                id="practice"
                tone="violet"
                icon="help"
                title="Practice questions"
                hint={showAnswers ? 'Answers are shown' : 'Answers are hidden so you can try first'}
              >
                <ol className="space-y-3">
                  {practice.map((p: any, i: number) => (
                    <li key={i} className={`${card} p-4`}>
                      <div className="flex items-start gap-3">
                        <span className={`w-7 h-7 rounded-lg ${TONES.violet.solid} text-white text-sm font-bold flex items-center justify-center flex-shrink-0`}>
                          {i + 1}
                        </span>
                        <p className="text-gray-900 font-medium leading-7 whitespace-pre-wrap">{asText(p?.question)}</p>
                      </div>
                      {showAnswers ? (
                        <div className={`mt-3 ml-10 rounded-xl ${TONES.violet.soft} border ${TONES.violet.border} p-3`}>
                          <p className={`text-xs font-semibold ${TONES.violet.text} mb-0.5`}>Answer</p>
                          <p className="text-sm text-gray-800 leading-6 whitespace-pre-wrap">{asText(p?.answer)}</p>
                        </div>
                      ) : (
                        <div className="mt-3 ml-10 flex items-start gap-2.5 rounded-xl border border-dashed border-gray-300 bg-gray-50 p-3 text-gray-500">
                          <Icon name="lock" className="w-4 h-4 mt-0.5 flex-shrink-0" />
                          <p className="text-xs leading-5">
                            Answer hidden. Try it yourself first, then ask your teacher to check your work.
                          </p>
                        </div>
                      )}
                    </li>
                  ))}
                </ol>
              </NoteSection>
            )}

            {/* Summary */}
            {summary.length > 0 && (
              <section id="note-sec-summary" className="scroll-mt-20">
                <div className="rounded-3xl bg-gray-900 text-white p-5 sm:p-7">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
                      <Icon name="sparkle" className="w-[18px] h-[18px]" />
                    </div>
                    <h3 className="font-bold text-lg">Key takeaways</h3>
                  </div>
                  <ul className="space-y-3">
                    {summary.map((s, i) => (
                      <li key={i} className="flex items-start gap-3">
                        <span className="mt-1 w-5 h-5 rounded-full bg-emerald-400 text-gray-900 flex items-center justify-center flex-shrink-0">
                          <Icon name="check" className="w-3 h-3" />
                        </span>
                        <span className="text-gray-100 leading-7">{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            )}
          </div>
        </>
      )}
    </div>
  );
}

/* =====================================================================
   Attendance pill
   ===================================================================== */
function AttendancePill({
  loading,
  present,
}: {
  loading: boolean;
  present: boolean | null;
}) {
  if (loading) {
    return (
      <div className={`${card} p-3 flex items-center gap-2.5`}>
        <span className="w-2.5 h-2.5 rounded-full bg-gray-300 animate-pulse" />
        <span className="text-sm text-gray-500">Checking today's attendance…</span>
      </div>
    );
  }

  if (present === null) {
    return (
      <div className={`${card} p-3 flex items-center gap-2.5`}>
        <span className="w-2.5 h-2.5 rounded-full bg-gray-400" />
        <span className="text-sm text-gray-500">No attendance record for today</span>
      </div>
    );
  }

  return (
    <div className={`${card} p-3 flex items-center gap-2.5`}>
      <span className={`w-2.5 h-2.5 rounded-full ${present ? 'bg-emerald-500' : 'bg-red-500'}`} />
      <span className={`text-sm font-semibold ${present ? 'text-emerald-600' : 'text-red-600'}`}>
        {present ? '✓ In School today' : '✗ Not in School today'}
      </span>
    </div>
  );
}

/* =====================================================================
   Tab: Overview
   ===================================================================== */
function OverviewTab(p: {
  student: StudentProfile;
  schoolName: string;
  paymentCount: number;
  totals: { count: number; avg: number };
  selectedResults: StudentResult[];
  selectedGroupKey: string | null;
  notices: Announcement[];
  unreadCount: number;
  seenAt: number;
  goTab: (t: TabKey) => void;
  exportPDF: () => void;
  onReset: () => void;
  onClose: () => void;
  todayAttendance: boolean | null;
  loadingTodayAttendance: boolean;
}) {
  const owing = p.student.amountPayable > 0;
  const [session, term] = (p.selectedGroupKey || '').split('||');
  const scored = p.selectedResults.filter((r) => (r.totalScore || 0) > 0);

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <AttendancePill loading={p.loadingTodayAttendance} present={p.todayAttendance} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className={`${card} p-4 col-span-2 lg:col-span-1`}>
          <div className="flex items-center justify-between text-gray-500">
            <span className="text-sm font-medium">School fees</span>
            <Icon name="wallet" className="w-5 h-5" />
          </div>
          <p className="text-2xl font-extrabold text-gray-900 mt-2">
            ₦{p.student.amountPayable.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <span
            className={`inline-block mt-2 text-xs font-semibold px-2 py-1 rounded-md ${
              owing ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
            }`}
          >
            {owing ? 'Outstanding' : 'Fully paid'}
          </span>
          {p.paymentCount > 0 && (
            <p className="text-xs text-gray-400 mt-2">
              {p.paymentCount} payment{p.paymentCount > 1 ? 's' : ''} on record
            </p>
          )}
        </div>

        <button onClick={() => p.goTab('results')} className={`${card} p-4 text-left hover:border-gray-300 transition`}>
          <div className="flex items-center justify-between text-gray-500">
            <span className="text-sm font-medium">Average</span>
            <Icon name="chart" />
          </div>
          <p className="text-2xl font-extrabold text-gray-900 mt-2">
            {p.totals.avg > 0 ? `${p.totals.avg.toFixed(1)}%` : 'N/A'}
          </p>
          <p className="text-xs text-gray-400 mt-2">
            {p.totals.count > 0 ? `Grade ${getGradeFromScore(p.totals.avg)}` : 'No completed subjects yet'}
          </p>
        </button>

        <button onClick={() => p.goTab('notices')} className={`${card} p-4 text-left hover:border-gray-300 transition`}>
          <div className="flex items-center justify-between text-gray-500">
            <span className="text-sm font-medium">Notices</span>
            <Icon name="bell" />
          </div>
          <p className="text-2xl font-extrabold text-gray-900 mt-2">{p.notices.length}</p>
          <p className="text-xs mt-2">
            {p.unreadCount > 0 ? (
              <span className="font-semibold text-red-600">{p.unreadCount} new</span>
            ) : (
              <span className="text-gray-400">You're up to date</span>
            )}
          </p>
        </button>

        <button onClick={() => p.goTab('notes')} className={`${card} p-4 text-left hover:border-gray-300 transition`}>
          <div className="flex items-center justify-between text-gray-500">
            <span className="text-sm font-medium">e-Notes</span>
            <Icon name="book" />
          </div>
          <p className="text-base font-bold text-gray-900 mt-2">Study library</p>
          <p className="text-xs text-gray-400 mt-2">Notes shared with {p.student.className}</p>
        </button>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <div className={`${card} p-5`}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-gray-900">Performance</h3>
              {term && (
                <p className="text-xs text-gray-500 mt-0.5">
                  {term}, {session}
                </p>
              )}
            </div>
            <button
              onClick={() => p.goTab('results')}
              className="text-sm font-semibold text-gray-700 hover:text-gray-900 inline-flex items-center gap-1"
            >
              Full report <Icon name="right" className="w-4 h-4" />
            </button>
          </div>

          {scored.length === 0 ? (
            <p className="text-sm text-gray-500 py-6 text-center">
              Scores will appear here once CA and exam results are approved.
            </p>
          ) : (
            <div className="space-y-3">
              {scored.slice(0, 6).map((r, i) => (
                <div key={`${r.id}-${i}`}>
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="font-medium text-gray-700 truncate pr-2">{r.subject}</span>
                    <span className="font-semibold text-gray-900">{r.totalScore}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
                    <motion.div
                      className="h-full rounded-full"
                      style={{ backgroundColor: getGradeColor(r.grade || 'Pending') }}
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(100, r.totalScore || 0)}%` }}
                      transition={{ duration: 0.6, delay: i * 0.05 }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className={`${card} p-5`}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-gray-900">Latest from the school</h3>
            <button
              onClick={() => p.goTab('notices')}
              className="text-sm font-semibold text-gray-700 hover:text-gray-900 inline-flex items-center gap-1"
            >
              All notices <Icon name="right" className="w-4 h-4" />
            </button>
          </div>

          {p.notices.length === 0 ? (
            <p className="text-sm text-gray-500 py-6 text-center">No announcements yet.</p>
          ) : (
            <ul className="space-y-3">
              {p.notices.slice(0, 3).map((n) => (
                <li key={n.id}>
                  <button
                    onClick={() => p.goTab('notices')}
                    className="w-full text-left p-3 rounded-xl bg-gray-50 hover:bg-gray-100 transition"
                  >
                    <div className="flex items-center gap-2">
                      {n.date > p.seenAt && <span className="w-2 h-2 rounded-full bg-red-500 flex-shrink-0" />}
                      <p className="font-semibold text-sm text-gray-900 truncate">{n.title}</p>
                    </div>
                    <p className="text-xs text-gray-500 mt-1 truncate">{n.description}</p>
                    <p className="text-[11px] text-gray-400 mt-1">{timeAgo(n.date)}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className={`${card} p-5 flex flex-col sm:flex-row sm:items-center gap-4 justify-between`}>
        <div className="text-sm text-gray-600 space-y-0.5">
          <p>
            <span className="text-gray-400">Parent:</span> <span className="font-medium text-gray-800">{p.student.parentName}</span>
          </p>
          <p>
            <span className="text-gray-400">School:</span> <span className="font-medium text-gray-800">{p.schoolName}</span>
          </p>
          <p>
            <span className="text-gray-400">Student ID:</span> <span className="font-medium text-gray-800">{p.student.id}</span>
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={p.exportPDF}
            disabled={p.selectedResults.length === 0}
            className="px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-sm font-semibold transition disabled:opacity-50 inline-flex items-center gap-2"
          >
            <Icon name="printer" className="w-4 h-4" /> Print report
          </button>
          <button
            onClick={p.onReset}
            className="px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-sm font-semibold transition"
          >
            Check another code
          </button>
          <button
            onClick={p.onClose}
            className="px-4 py-2.5 rounded-xl bg-gray-900 hover:bg-gray-800 text-white text-sm font-semibold transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
   Tab: Results
   ===================================================================== */
function ResultsTab(p: {
  groupKeys: string[];
  selectedGroupKey: string | null;
  setSelectedGroupKey: (k: string) => void;
  selectedResults: StudentResult[];
  totals: { count: number; avg: number };
  exportPDF: () => void;
}) {
  if (p.groupKeys.length === 0) {
    return (
      <EmptyState
        icon="chart"
        title="No results yet"
        text="Approved CA and exam results will show up here as soon as the school publishes them."
      />
    );
  }

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1" role="tablist" aria-label="Terms">
          {p.groupKeys.map((key) => {
            const [session, term] = key.split('||');
            const active = key === p.selectedGroupKey;
            return (
              <button
                key={key}
                role="tab"
                aria-selected={active}
                onClick={() => p.setSelectedGroupKey(key)}
                className={`px-4 py-2 rounded-full text-sm whitespace-nowrap font-medium transition ${
                  active ? 'bg-gray-900 text-white shadow' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-100'
                }`}
              >
                {term}, {session}
              </button>
            );
          })}
        </div>
        <button
          onClick={p.exportPDF}
          disabled={p.selectedResults.length === 0}
          className="text-sm px-3 py-2 bg-white border border-gray-200 hover:bg-gray-100 text-gray-800 rounded-xl font-medium transition disabled:opacity-50 inline-flex items-center gap-2"
        >
          <Icon name="printer" className="w-4 h-4" /> Export PDF
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Subjects', value: String(p.selectedResults.length) },
          { label: 'Completed', value: String(p.totals.count) },
          { label: 'Average', value: p.totals.avg > 0 ? `${p.totals.avg.toFixed(1)}%` : 'N/A' },
          { label: 'Overall grade', value: p.totals.count > 0 ? getGradeFromScore(p.totals.avg) : '-' },
        ].map((t) => (
          <div key={t.label} className={`${card} p-4 text-center`}>
            <p className="text-xs text-gray-500">{t.label}</p>
            <p className="text-2xl font-extrabold text-gray-900 mt-1">{t.value}</p>
          </div>
        ))}
      </div>

      <div className={`${card} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                <th className="text-left p-3 font-semibold">Subject</th>
                <th className="p-3 font-semibold">CA</th>
                <th className="p-3 font-semibold">Exam</th>
                <th className="p-3 font-semibold w-40">Total</th>
                <th className="p-3 font-semibold">Grade</th>
              </tr>
            </thead>
            <tbody>
              {p.selectedResults.map((r, idx) => (
                <tr key={`${r.id}-${idx}`} className="border-t border-gray-100">
                  <td className="p-3 font-medium text-gray-800">{r.subject}</td>
                  <td className="p-3 text-center text-gray-600">{r.caScore > 0 ? r.caScore : '-'}</td>
                  <td className="p-3 text-center text-gray-600">{r.examScoreValue > 0 ? r.examScoreValue : '-'}</td>
                  <td className="p-3">
                    <div className="flex items-center gap-2 justify-center">
                      <span className="font-semibold text-gray-900 w-10 text-right">{r.totalScore}%</span>
                      <div className="h-1.5 w-16 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, r.totalScore || 0)}%`,
                            backgroundColor: getGradeColor(r.grade || 'Pending'),
                          }}
                        />
                      </div>
                    </div>
                  </td>
                  <td className="p-3 text-center">
                    <GradePill grade={r.grade || 'Pending'} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {p.totals.count > 0 && (
        <div className={`${card} p-5`}>
          <p className="text-sm font-semibold text-gray-900">Teacher's comment</p>
          <p className="text-sm text-gray-600 mt-1">{getComment(p.totals.avg)}</p>
        </div>
      )}
      <p className="text-xs text-gray-400">
        A grade is shown once both the CA and the exam score for a subject are available.
      </p>
    </div>
  );
}

/* =====================================================================
   Tab: Notices
   ===================================================================== */
function NoticesTab(p: {
  items: Announcement[];
  total: number;
  failed: boolean;
  counts: Record<NoticeFilter, number>;
  filter: NoticeFilter;
  setFilter: (f: NoticeFilter) => void;
  query: string;
  setQuery: (q: string) => void;
  expanded: Record<string, boolean>;
  toggle: (id: string) => void;
  seenAt: number;
  className: string;
}) {
  const filters: { key: NoticeFilter; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'announcement', label: 'Announcements' },
    { key: 'resource', label: 'Resources' },
    { key: 'mine', label: `For ${p.className}` },
  ];

  return (
    <div className="p-4 sm:p-6 space-y-4">
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
          <Icon name="search" className="w-4 h-4" />
        </span>
        <input
          value={p.query}
          onChange={(e) => p.setQuery(e.target.value)}
          placeholder="Search notices"
          className="w-full pl-9 pr-9 py-2.5 rounded-xl border border-gray-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-gray-400"
        />
        {p.query && (
          <button
            onClick={() => p.setQuery('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
            aria-label="Clear search"
          >
            <Icon name="x" className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {filters.map((f) => {
          const active = p.filter === f.key;
          return (
            <button
              key={f.key}
              onClick={() => p.setFilter(f.key)}
              className={`px-3.5 py-1.5 rounded-full text-sm whitespace-nowrap font-medium transition ${
                active ? 'bg-gray-900 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-100'
              }`}
            >
              {f.label} <span className={active ? 'text-gray-300' : 'text-gray-400'}>{p.counts[f.key]}</span>
            </button>
          );
        })}
      </div>

      {p.failed ? (
        <EmptyState
          icon="alert"
          title="Couldn't load notices"
          text="Something went wrong while loading school announcements. Close this window and check the code again."
        />
      ) : p.total === 0 ? (
        <EmptyState
          icon="bell"
          title="No announcements yet"
          text="When the school posts a notice for everyone or for your child's class, it will appear here."
        />
      ) : p.items.length === 0 ? (
        <EmptyState
          icon="search"
          title="No matches"
          text="Try a different word or switch the filter."
          action={{ label: 'Clear filters', onClick: () => { p.setQuery(''); p.setFilter('all'); } }}
        />
      ) : (
        <ul className="space-y-3">
          {p.items.map((n) => {
            const isNew = n.date > p.seenAt;
            const isResource = n.type === 'resource';
            const url = safeUrl(n.link);
            const long = n.description.length > 180;
            const open = !!p.expanded[n.id];
            return (
              <motion.li
                key={n.id}
                layout
                className={`${card} p-4 sm:p-5 ${isNew ? 'border-l-4 border-l-gray-900' : ''}`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                      isResource ? 'bg-sky-100 text-sky-700' : 'bg-gray-100 text-gray-700'
                    }`}
                  >
                    <Icon name={isResource ? 'link' : 'bell'} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-semibold text-gray-900">{n.title}</h4>
                      {isNew && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700">New</span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500 mt-1">
                      <span>{timeAgo(n.date)}</span>
                      <span className="inline-flex items-center gap-1">
                        <Icon name={n.targetClass ? 'cap' : 'users'} className="w-3.5 h-3.5" />
                        {n.targetClass ? n.targetClass : 'All classes'}
                      </span>
                      {isResource && <span className="font-medium text-sky-700">Resource</span>}
                      {n.createdByName && <span>Posted by {n.createdByName}</span>}
                    </div>

                    <p className="text-sm text-gray-700 mt-3 whitespace-pre-wrap leading-6">
                      {long && !open ? `${n.description.slice(0, 180).trimEnd()}...` : n.description}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 mt-3">
                      {long && (
                        <button
                          onClick={() => p.toggle(n.id)}
                          className="text-sm font-semibold text-gray-700 hover:text-gray-900"
                        >
                          {open ? 'Show less' : 'Read more'}
                        </button>
                      )}
                      {url && (
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gray-900 text-white text-sm font-semibold hover:bg-gray-800 transition"
                        >
                          Open resource <Icon name="external" className="w-4 h-4" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </motion.li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* =====================================================================
   Tab: e-Notes
   ===================================================================== */
function NotesTab(p: {
  loading: boolean;
  error: string;
  retry: () => void;
  libraries: Library[];
  code: string;
  setCode: (v: string) => void;
  findByCode: () => void;
  codeMsg: string;
  openedLib: Library | null;
  setOpenedLibId: (id: string | null) => void;
  topics: Topic[];
  topicQuery: string;
  setTopicQuery: (v: string) => void;
  openTopicId: string | null;
  setOpenTopicId: (id: string | null) => void;
  reader: { topicId: string; idx: number } | null;
  setReader: (r: { topicId: string; idx: number } | null) => void;
}) {
  if (p.openedLib && p.reader) {
    const topic = p.topics.find((t) => t.topicId === p.reader!.topicId);
    const note = topic?.subtopics[p.reader.idx];
    if (topic && note) {
      const count = topic.subtopics.length;
      const crumb = `${(p.openedLib._summary?.subjects || []).join(', ') || 'e-Notes'}, ${topic.title}`;
      return (
        <div className="p-4 sm:p-6">
          <button
            onClick={() => p.setReader(null)}
            className="inline-flex items-center gap-2 text-sm font-semibold text-gray-700 hover:text-gray-900 mb-4"
          >
            <Icon name="back" className="w-4 h-4" /> Back to topics
          </button>

          <NoteViewer key={note.id || `${topic.topicId}-${p.reader.idx}`} note={note} crumb={crumb} week={topic.week} />

          <div className="flex items-center justify-between gap-3 mt-8">
            <button
              onClick={() => p.setReader({ topicId: topic.topicId, idx: p.reader!.idx - 1 })}
              disabled={p.reader.idx === 0}
              className="px-4 py-2.5 rounded-xl bg-white border border-gray-200 text-sm font-semibold text-gray-800 hover:bg-gray-100 disabled:opacity-40 inline-flex items-center gap-1"
            >
              <Icon name="left" className="w-4 h-4" /> Previous
            </button>
            <span className="text-xs text-gray-500">
              {p.reader.idx + 1} of {count}
            </span>
            <button
              onClick={() => p.setReader({ topicId: topic.topicId, idx: p.reader!.idx + 1 })}
              disabled={p.reader.idx >= count - 1}
              className="px-4 py-2.5 rounded-xl bg-gray-900 text-white text-sm font-semibold hover:bg-gray-800 disabled:opacity-40 inline-flex items-center gap-1"
            >
              Next <Icon name="right" className="w-4 h-4" />
            </button>
          </div>
        </div>
      );
    }
  }

  if (p.openedLib) {
    const q = norm(p.topicQuery);
    const topics = q
      ? p.topics.filter(
          (t) =>
            norm(t.title).includes(q) || t.subtopics.some((s: any) => norm(s.title).includes(q))
        )
      : p.topics;

    return (
      <div className="p-4 sm:p-6 space-y-4">
        <button
          onClick={() => p.setOpenedLibId(null)}
          className="inline-flex items-center gap-2 text-sm font-semibold text-gray-700 hover:text-gray-900"
        >
          <Icon name="back" className="w-4 h-4" /> All libraries
        </button>

        <div className="rounded-2xl bg-gray-900 text-white p-5">
          <h3 className="text-lg font-bold">
            {(p.openedLib._summary?.subjects || []).join(', ') || 'Library'}
          </h3>
          <p className="text-sm text-gray-300 mt-1">
            {(p.openedLib._summary?.terms || []).join(', ')}
            {p.openedLib._summary?.noteCount ? `, ${p.openedLib._summary.noteCount} notes` : ''}
          </p>
        </div>

        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
            <Icon name="search" className="w-4 h-4" />
          </span>
          <input
            value={p.topicQuery}
            onChange={(e) => p.setTopicQuery(e.target.value)}
            placeholder="Search topics and notes"
            className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-gray-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-gray-400"
          />
        </div>

        {topics.length === 0 ? (
          <EmptyState icon="search" title="Nothing found" text="No topic or note matches your search." />
        ) : (
          <div className="space-y-3">
            {topics.map((t) => {
              const open = p.openTopicId === t.topicId || (!!q && true);
              return (
                <div key={t.topicId} className={`${card} overflow-hidden`}>
                  <button
                    onClick={() => p.setOpenTopicId(p.openTopicId === t.topicId ? null : t.topicId)}
                    className="w-full flex items-center gap-3 p-4 text-left hover:bg-gray-50 transition"
                    aria-expanded={open}
                  >
                    {t.week != null && (
                      <span className="text-xs font-bold px-2 py-1 rounded-md bg-gray-100 text-gray-700 flex-shrink-0">
                        Week {t.week}
                      </span>
                    )}
                    <span className="flex-1 font-semibold text-gray-900 text-sm">{t.title}</span>
                    <span className="text-xs text-gray-400">{t.subtopics.length}</span>
                    <motion.span animate={{ rotate: open ? 180 : 0 }} className="text-gray-400">
                      <Icon name="down" className="w-5 h-5" />
                    </motion.span>
                  </button>

                  <AnimatePresence initial={false}>
                    {open && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <ul className="border-t border-gray-100 bg-gray-50 p-2">
                          {t.subtopics.map((st: any, i: number) => (
                            <li key={st.id || i}>
                              <button
                                onClick={() => p.setReader({ topicId: t.topicId, idx: i })}
                                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left hover:bg-white transition"
                              >
                                <span className="text-gray-400">
                                  <Icon name="file" className="w-4 h-4" />
                                </span>
                                <span className="flex-1 text-sm text-gray-800">{st.title}</span>
                                <span className="text-gray-300">
                                  <Icon name="right" className="w-4 h-4" />
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 space-y-4">
      <div className={`${card} p-4`}>
        <p className="text-sm font-semibold text-gray-900">Have a library code?</p>
        <p className="text-xs text-gray-500 mt-0.5">Teachers can share a 6-character code for a specific library.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            p.findByCode();
          }}
          className="flex gap-2 mt-3"
        >
          <div className="relative flex-1">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
              <Icon name="key" className="w-4 h-4" />
            </span>
            <input
              value={p.code}
              onChange={(e) => p.setCode(e.target.value)}
              placeholder="e.g. MATH7X"
              maxLength={12}
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-gray-200 text-sm uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-gray-400"
            />
          </div>
          <button
            type="submit"
            disabled={!p.code.trim()}
            className="px-5 rounded-xl bg-gray-900 text-white text-sm font-semibold hover:bg-gray-800 disabled:opacity-40 transition"
          >
            Find
          </button>
        </form>
        {p.codeMsg && <p className="text-xs text-red-600 mt-2">{p.codeMsg}</p>}
      </div>

      {p.loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : p.error ? (
        <EmptyState
          icon="alert"
          title="Couldn't load e-Notes"
          text={p.error}
          action={{ label: 'Try again', onClick: p.retry }}
        />
      ) : p.libraries.length === 0 ? (
        <EmptyState
          icon="book"
          title="No e-Notes yet"
          text="The school hasn't shared any e-Notes with this class. If a teacher gave you a code, enter it above."
        />
      ) : (
        <>
          <p className="text-sm text-gray-500">Shared with this class</p>
          <div className="grid sm:grid-cols-2 gap-3">
            {p.libraries.map((lib) => (
              <button
                key={lib.id}
                onClick={() => p.setOpenedLibId(lib.id)}
                className={`${card} p-4 text-left hover:border-gray-300 hover:shadow transition flex items-start gap-3`}
              >
                <div className="w-11 h-11 rounded-xl bg-gray-100 text-gray-700 flex items-center justify-center flex-shrink-0">
                  <Icon name="book" className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-gray-900 truncate">
                    {(lib._summary?.subjects || []).join(', ') || 'Subject'}
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5 truncate">
                    {(lib._summary?.classes || []).join(', ') || 'All classes'}
                    {(lib._summary?.terms || []).length ? `, ${(lib._summary?.terms || []).join(', ')}` : ''}
                  </p>
                  <p className="text-xs text-gray-400 mt-2">
                    {lib._summary?.noteCount || 0} notes, added {formatDate(lib.uploadedAt)}
                  </p>
                </div>
                <span className="text-gray-300 self-center">
                  <Icon name="right" />
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* =====================================================================
   Main component
   ===================================================================== */
export default function ResultModal({ isOpen, onClose }: ResultModalProps) {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [schoolId, setSchoolId] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [results, setResults] = useState<StudentResult[]>([]);
  const [paymentCount, setPaymentCount] = useState(0);
  const [selectedGroupKey, setSelectedGroupKey] = useState<string | null>(null);

  const [todayAttendance, setTodayAttendance] = useState<boolean | null>(null);
  const [loadingTodayAttendance, setLoadingTodayAttendance] = useState(false);

  const [tab, setTab] = useState<TabKey>('overview');
  const bodyRef = useRef<HTMLDivElement>(null);

  const [allNotices, setAllNotices] = useState<Announcement[]>([]);
  const [noticesFailed, setNoticesFailed] = useState(false);
  const [seenAt, setSeenAt] = useState(0);
  const [noticesVisited, setNoticesVisited] = useState(false);
  const [noticeFilter, setNoticeFilter] = useState<NoticeFilter>('all');
  const [noticeQuery, setNoticeQuery] = useState('');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const [libraries, setLibraries] = useState<Library[]>([]);
  const [libLoading, setLibLoading] = useState(false);
  const [libLoaded, setLibLoaded] = useState(false);
  const [libError, setLibError] = useState('');
  const [libCode, setLibCode] = useState('');
  const [libCodeMsg, setLibCodeMsg] = useState('');
  const [openedLibId, setOpenedLibId] = useState<string | null>(null);
  const [topicQuery, setTopicQuery] = useState('');
  const [openTopicId, setOpenTopicId] = useState<string | null>(null);
  const [reader, setReader] = useState<{ topicId: string; idx: number } | null>(null);

  const resetLookup = () => {
    setStudent(null);
    setResults([]);
    setPaymentCount(0);
    setSelectedGroupKey(null);
    setTodayAttendance(null);
    setLoadingTodayAttendance(false);
    setAllNotices([]);
    setNoticesFailed(false);
    setNoticesVisited(false);
    setNoticeFilter('all');
    setNoticeQuery('');
    setExpanded({});
    setLibraries([]);
    setLibLoaded(false);
    setLibLoading(false);
    setLibError('');
    setLibCode('');
    setLibCodeMsg('');
    setOpenedLibId(null);
    setTopicQuery('');
    setOpenTopicId(null);
    setReader(null);
    setTab('overview');
  };

  useEffect(() => {
    if (!isOpen) {
      setCode('');
      setError('');
      resetLookup();
    }
  }, [isOpen]);

  useEffect(() => {
    document.body.style.overflow = isOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [tab, reader, openedLibId]);

  /* ---------- Attendance helpers ---------- */
  const fetchClassId = async (className: string, sId: string): Promise<string | null> => {
    try {
      const classesRef = ref(acadevDb, 'classes');
      const snap = await get(classesRef);
      if (!snap.exists()) return null;
      const classes = snap.val();
      for (const [id, data] of Object.entries(classes)) {
        const cd = data as any;
        if (cd.name === className && cd.schoolId === sId) return id;
      }
      return null;
    } catch (e) {
      console.error('fetchClassId error', e);
      return null;
    }
  };

  const fetchTodayAttendance = async (studentId: string, classId: string, sId: string) => {
    setLoadingTodayAttendance(true);
    try {
      const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD (UTC), matches dashboard
      const attRef = ref(acadevDb, `attendance/${sId}/${classId}/${today}`);
      const snap = await get(attRef);
      if (snap.exists()) {
        const data = snap.val();
        const present = data[studentId] === true;
        setTodayAttendance(present);
      } else {
        setTodayAttendance(null);
      }
    } catch (e) {
      console.error('fetchTodayAttendance error', e);
      setTodayAttendance(null);
    } finally {
      setLoadingTodayAttendance(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) return;

    setLoading(true);
    setError('');
    resetLookup();

    try {
      const codeSnap = await get(ref(acadevDb, `accessCodes/${cleanCode}`));
      if (!codeSnap.exists()) {
        setError('Invalid PAC code. Please check and try again.');
        setLoading(false);
        return;
      }

      const codeData = codeSnap.val();

      if (codeData.expiresAt && codeData.expiresAt < Date.now()) {
        setError('This PAC code has expired. Please contact the school.');
        setLoading(false);
        return;
      }

      const studentId = codeData.studentId;
      const sId = codeData.schoolId;

      if (!studentId || !sId) {
        setError('The access code is missing student or school info.');
        setLoading(false);
        return;
      }

      let noticesError = false;
      const [studentSnap, schoolSnap, annSnap] = await Promise.all([
        get(ref(acadevDb, `students/${studentId}`)),
        get(ref(acadevDb, `schools/${sId}`)),
        get(ref(acadevDb, 'announcements')).catch(() => {
          noticesError = true;
          return null;
        }),
      ]);

      const studentData = studentSnap.exists() ? studentSnap.val() : {};
      const schoolData = schoolSnap.exists() ? schoolSnap.val() : {};

      const fetchedResults: StudentResult[] = [];
      const resultsSnap = await get(ref(acadevDb, `resultsByStudent/${studentId}`));
      if (resultsSnap.exists()) {
        const ids = Object.keys(resultsSnap.val());
        const snaps = await Promise.all(ids.map((id) => get(ref(acadevDb, `results/${id}`))));
        snaps.forEach((rSnap, i) => {
          const id = ids[i];
          if (!rSnap.exists()) return;
          const data = rSnap.val();
          if (data.status === 'pending') return;
          if (data.schoolId && data.schoolId !== sId) return;

          const correctAnswers = data.correctAnswers;
          let caScore = 0;
          let examScore = 0;

          if (typeof correctAnswers === 'object' && correctAnswers !== null) {
            caScore = correctAnswers?.CA || 0;
            examScore = correctAnswers?.Exam || 0;
          } else if (data.testType === 'assessment') {
            caScore = correctAnswers || 0;
          } else if (data.testType === 'exam') {
            examScore = correctAnswers || 0;
          } else {
            caScore = correctAnswers || 0;
          }

          fetchedResults.push({
            id,
            subject: data.subject || 'Unknown',
            testType: data.testType || 'assessment',
            correctAnswers: caScore,
            examScore: examScore,
            caScore: caScore,
            examScoreValue: examScore,
            assessmentMaxScore: data.assessmentMaxScore ?? 40,
            examMaxScore: data.examMaxScore ?? 60,
            term: data.term || 'Term 1',
            session: data.session || 'Unknown',
            testTitle: data.testTitle || '',
          });
        });
      }

      let pCount = 0;
      const paymentsSnap = await get(ref(acadevDb, 'payments'));
      if (paymentsSnap.exists()) {
        paymentsSnap.forEach((c) => {
          const p = c.val();
          if (p.studentId === studentId && (!p.schoolId || p.schoolId === sId)) {
            pCount++;
          }
        });
      }

      const notices: Announcement[] = [];
      if (annSnap && annSnap.exists()) {
        annSnap.forEach((c) => {
          const a = c.val();
          if (a && a.schoolId === sId) {
            notices.push({
              id: c.key as string,
              title: a.title || 'Untitled',
              description: a.description || '',
              date: Number(a.date) || 0,
              createdByName: a.createdByName,
              link: a.link || null,
              type: a.type || (a.link ? 'resource' : 'announcement'),
              targetClass: a.targetClass || null,
            });
          }
        });
        notices.sort((a, b) => b.date - a.date);
      }

      let seen = 0;
      try {
        seen = Number(localStorage.getItem(`pac_notice_seen_${studentId}`) || 0);
      } catch {
        /* storage unavailable */
      }

      setStudent({
        id: studentId,
        name: studentData.name || 'Student',
        className: studentData.className || '-',
        parentName: codeData.parentName || studentData.parentName || '-',
        amountPayable: Number(studentData.amountPayable || 0),
        profileImageUrl: studentData.profileImageUrl || '',
      });
      setSchoolId(sId);
      setSchoolName(schoolData.schoolName || sId);
      setResults(fetchedResults);
      setPaymentCount(pCount);
      setAllNotices(notices);
      setNoticesFailed(noticesError);
      setSeenAt(seen);

      // ---------- Fetch attendance for today ----------
      const className = studentData.className || '';
      if (className) {
        setLoadingTodayAttendance(true);
        const cid = await fetchClassId(className, sId);
        if (cid) {
          await fetchTodayAttendance(studentId, cid, sId);
        } else {
          console.warn('No matching class found for', className, 'in school', sId);
          setTodayAttendance(null);
          setLoadingTodayAttendance(false);
        }
      } else {
        setTodayAttendance(null);
        setLoadingTodayAttendance(false);
      }
    } catch (err) {
      console.error(err);
      setError('Failed to load result. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const groupedResults = useMemo(() => {
    const groups: Record<string, Record<string, StudentResult>> = {};
    for (const r of results) {
      const subjectLower = (r.subject || '').toLowerCase();
      const titleLower = (r.testTitle || '').toLowerCase();
      if (subjectLower.includes('iq') || titleLower.includes('iq')) continue;

      const session = r.session || 'Unknown';
      const term = r.term || 'Term 1';
      const key = `${session}||${term}`;
      const subject = r.subject || 'Unknown';

      if (!groups[key]) groups[key] = {};
      if (!groups[key][subject]) {
        groups[key][subject] = { ...r, caScore: 0, examScoreValue: 0, totalScore: 0, grade: 'Pending' };
      }

      const existing = groups[key][subject];
      if (r.testType === 'assessment' && (r.correctAnswers || 0) > 0) {
        existing.caScore = r.correctAnswers;
      }
      if (r.testType === 'exam' && (r.examScore || 0) > 0) {
        existing.examScoreValue = r.examScore;
      }

      const assessMax = existing.assessmentMaxScore || 40;
      const examMax = existing.examMaxScore || 60;
      const caPct = assessMax > 0 ? Math.round((existing.caScore / assessMax) * 40) : 0;
      const examPct = examMax > 0 ? Math.round((existing.examScoreValue / examMax) * 60) : 0;
      existing.totalScore = caPct + examPct;

      if (existing.caScore > 0 && existing.examScoreValue > 0) {
        existing.grade = getGradeFromScore(existing.totalScore);
      }
    }

    const final: Record<string, StudentResult[]> = {};
    Object.keys(groups).forEach((k) => {
      final[k] = Object.values(groups[k]).sort((a, b) => (a.subject || '').localeCompare(b.subject || ''));
    });
    return final;
  }, [results]);

  const groupKeys = useMemo(() => Object.keys(groupedResults).sort((a, b) => b.localeCompare(a)), [groupedResults]);

  useEffect(() => {
    if (groupKeys.length > 0) {
      setSelectedGroupKey((prev) => prev || groupKeys[0]);
    }
  }, [groupKeys]);

  const selectedResults = selectedGroupKey ? groupedResults[selectedGroupKey] || [] : [];

  const totals = useMemo(() => {
    const valid = selectedResults.filter((r) => (r.caScore || 0) > 0 && (r.examScoreValue || 0) > 0);
    if (valid.length === 0) return { count: 0, avg: 0 };
    const sum = valid.reduce((s, r) => s + (r.totalScore || 0), 0);
    return { count: valid.length, avg: sum / valid.length };
  }, [selectedResults]);

  const classKey = norm(student?.className);

  const visibleNotices = useMemo(
    () => allNotices.filter((a) => !a.targetClass || norm(a.targetClass) === classKey),
    [allNotices, classKey]
  );

  const noticeCounts = useMemo<Record<NoticeFilter, number>>(
    () => ({
      all: visibleNotices.length,
      announcement: visibleNotices.filter((a) => a.type !== 'resource').length,
      resource: visibleNotices.filter((a) => a.type === 'resource').length,
      mine: visibleNotices.filter((a) => !!a.targetClass).length,
    }),
    [visibleNotices]
  );

  const filteredNotices = useMemo(() => {
    const q = norm(noticeQuery);
    return visibleNotices.filter((a) => {
      if (noticeFilter === 'announcement' && a.type === 'resource') return false;
      if (noticeFilter === 'resource' && a.type !== 'resource') return false;
      if (noticeFilter === 'mine' && !a.targetClass) return false;
      if (!q) return true;
      return norm(a.title).includes(q) || norm(a.description).includes(q);
    });
  }, [visibleNotices, noticeFilter, noticeQuery]);

  const unreadCount = visibleNotices.filter((a) => a.date > seenAt).length;

  useEffect(() => {
    if (tab === 'notices' && student && !noticesVisited) {
      setNoticesVisited(true);
      try {
        localStorage.setItem(`pac_notice_seen_${student.id}`, String(Date.now()));
      } catch {
        /* storage unavailable */
      }
    }
  }, [tab, student, noticesVisited]);

  const loadLibraries = async () => {
    if (!schoolId) return;
    setLibLoading(true);
    setLibError('');
    try {
      const snap = await get(ref(acadevDb, `eNotes/${schoolId}/libraries`));
      const list: Library[] = [];
      if (snap.exists()) {
        snap.forEach((child) => {
          list.push({ id: child.key as string, ...child.val() });
        });
      }
      list.sort((a, b) => (b.uploadedAt || 0) - (a.uploadedAt || 0));
      setLibraries(list);
      setLibLoaded(true);
    } catch (err) {
      console.error(err);
      setLibError('We could not load the e-Notes library right now. Please try again.');
    } finally {
      setLibLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'notes' && student && !libLoaded && !libLoading && !libError) {
      loadLibraries();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, student, libLoaded, libLoading, libError]);

  const classLibraries = useMemo(
    () =>
      libraries.filter((lib) => {
        const names = lib._summary?.classes || [];
        return names.length === 0 || names.some((n) => norm(n) === classKey);
      }),
    [libraries, classKey]
  );

  const openedLib = useMemo(() => libraries.find((l) => l.id === openedLibId) || null, [libraries, openedLibId]);
  const topics = useMemo(() => buildTopicsList(openedLib), [openedLib]);

  const findByCode = () => {
    const c = libCode.trim().toUpperCase();
    if (!c) return;
    const found = libraries.find((l) => (l.shareCode || '').toUpperCase() === c);
    if (found) {
      setOpenedLibId(found.id);
      setLibCode('');
      setLibCodeMsg('');
      setTopicQuery('');
      setOpenTopicId(null);
      setReader(null);
    } else {
      setLibCodeMsg('No library matches this code.');
    }
  };

    const exportPDF = () => {
    if (!student || !selectedGroupKey) return;
    const [session, term] = selectedGroupKey.split('||');

    // 1. PASTE YOUR FULL BASE64 STRING HERE
    // Make sure it starts with data:image/jpeg;base64, and ends with the last character of the string.
    const STAMP_IMAGE_BASE64 = "data:image/png;base64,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"; 
    
    const PRINCIPAL_SIGNATURE_BASE64 = ""; 

    // 2. Safe check: Just verify it exists and is longer than a few characters
    const hasStamp = STAMP_IMAGE_BASE64 && STAMP_IMAGE_BASE64.length > 100;
    const hasSignature = PRINCIPAL_SIGNATURE_BASE64 && PRINCIPAL_SIGNATURE_BASE64.length > 100;

    const html = `
<html>
<head>
  <title>Report Card - ${esc(student.name)}</title>
  <style>
    body { font-family: Helvetica, Arial, sans-serif; padding: 30px; color: #1f2937; }
    .header { text-align: center; margin-bottom: 15px; }
    .school-name { font-size: 26px; font-weight: bold; color: #111827; }
    .report-title { font-size: 15px; font-weight: 600; margin-top: 4px; }
    .student-box { margin-top: 15px; padding: 12px; background: #f3f4f6; border-radius: 10px; }
    .detail-row { display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; margin-top: 15px; }
    th { background: #1f2937; color: white; padding: 8px; font-size: 12px; }
    td { padding: 8px; font-size: 12px; text-align: center; border-bottom: 1px solid #ddd; }
    .subject { text-align: left; }
    .summary { margin-top: 20px; display: flex; justify-content: space-between; text-align: center; }
    .summary-box { flex: 1; }
    .summary-title { font-size: 11px; color: #6b7280; }
    .summary-value { font-size: 18px; font-weight: bold; }
    .comments { margin-top: 20px; padding: 10px; background: #f9fafb; border-radius: 8px; font-size: 13px; }
    
    /* ─── Signatures & Stamp Layout ─── */
    .signatures { margin-top: 50px; display: flex; justify-content: space-between; gap: 20px; }
    
    .sign-box { 
      text-align: center; 
      width: 45%; 
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
    }

    .line { 
      border-top: 1px solid #000; 
      margin-bottom: 5px;
      width: 100%;
    }

    .title {
      font-size: 12px;
      font-weight: bold;
      color: #374151;
    }

    /* Reserves exact space for the stamp */
    .stamp-container {
      height: 80px;
      position: relative;
      display: flex;
      justify-content: center;
      align-items: flex-end;
      margin-bottom: 5px;
    }

    .stamp-img {
      max-height: 80px;
      max-width: 150px;
      /* Blends white background into the paper */
      mix-blend-mode: multiply; 
      opacity: 0.9;
    }

    .placeholder-box {
      border: 1px dashed #9ca3af;
      color: #9ca3af;
      font-size: 10px;
      padding: 15px;
      border-radius: 4px;
      width: 100%;
      margin-bottom: 5px;
    }

    .footer { margin-top: 30px; text-align: center; font-size: 10px; color: #999; }
  </style>
</head>
<body>
  <div class="header">
    <div class="school-name">${esc(schoolName || student.id)}</div>
    <div class="report-title">Academic Report Card</div>
  </div>
  <div class="student-box">
    <div class="detail-row"><strong>Name:</strong> ${esc(student.name)}</div>
    <div class="detail-row"><strong>ID:</strong> ${esc(student.id)}</div>
    <div class="detail-row"><strong>Class:</strong> ${esc(student.className)}</div>
    <div class="detail-row"><strong>Session:</strong> ${esc(session)}</div>
    <div class="detail-row"><strong>Term:</strong> ${esc(term)}</div>
  </div>
  <table>
    <thead><tr><th>Subject</th><th>CA</th><th>Exam</th><th>Total</th><th>Grade</th></tr></thead>
    <tbody>
      ${selectedResults
        .map(
          (r) => `
        <tr>
          <td class="subject">${esc(r.subject)}</td>
          <td>${r.caScore || 0}</td>
          <td>${r.examScoreValue || 0}</td>
          <td>${r.totalScore || 0}%</td>
          <td>${esc(r.grade || 'Pending')}</td>
        </tr>`
        )
        .join('')}
    </tbody>
  </table>
  <div class="summary">
    <div class="summary-box"><div class="summary-title">Subjects</div><div class="summary-value">${selectedResults.length}</div></div>
    <div class="summary-box"><div class="summary-title">Average</div><div class="summary-value">${totals.avg.toFixed(1)}%</div></div>
    <div class="summary-box"><div class="summary-title">Overall Grade</div><div class="summary-value">${getGradeFromScore(totals.avg)}</div></div>
  </div>
  <div class="comments">
    <strong>Teacher's Comment:</strong><br/>${getComment(totals.avg)}
    <br/><br/>
    <strong>Principal's Comment:</strong><br/>
    ${totals.avg >= 70 ? 'The student has shown commendable performance.' : 'The student needs more dedication and support.'}
  </div>
  
  <div class="signatures">
    <!-- Left Side: Class Teacher -->
    <div class="sign-box">
      <div class="stamp-container"></div>
      <div class="line"></div>
      <div class="title">Class Teacher</div>
    </div>

    <!-- Right Side: Principal & Stamp -->
    <div class="sign-box">
      <div class="stamp-container">
        ${hasStamp 
          ? `<img src="${STAMP_IMAGE_BASE64}" class="stamp-img" />` 
          : `<div class="placeholder-box">School Stamp</div>`}
      </div>
      <div class="line"></div>
      <div class="title">Principal</div>
    </div>
  </div>
  
  <div class="footer">Generated on ${new Date().toLocaleDateString()}</div>
</body>
</html>`;

    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(html);
    win.document.close();
    win.focus();
    
    // Increased to 1000ms to ensure the base64 image fully decodes before print
    setTimeout(() => win.print(), 1000);
  };

  const tabs: { key: TabKey; label: string; icon: IconName; badge?: number }[] = [
    { key: 'overview', label: 'Overview', icon: 'home' },
    { key: 'results', label: 'Results', icon: 'chart' },
    { key: 'notices', label: 'Notices', icon: 'bell', badge: noticesVisited ? 0 : unreadCount },
    { key: 'notes', label: 'e-Notes', icon: 'book' },
  ];

  const initial = student?.name?.charAt(0).toUpperCase() || '?';

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] bg-gray-900/70 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Parent portal"
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 40 }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            className="bg-gray-50 w-full sm:max-w-4xl h-[100dvh] sm:h-[90vh] sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gray-900 text-white px-4 sm:px-6 py-4 flex items-center gap-3 flex-shrink-0">
              {student ? (
                <>
                  {student.profileImageUrl ? (
                    <img
                      src={student.profileImageUrl}
                      alt=""
                      className="w-12 h-12 rounded-full object-cover bg-gray-700 flex-shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-white/15 flex items-center justify-center text-xl font-bold flex-shrink-0">
                      {initial}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-lg truncate">{student.name}</p>
                    <p className="text-sm text-gray-300 truncate">
                      {student.className}, {schoolName}
                    </p>
                  </div>
                </>
              ) : (
                <div className="flex-1">
                  <h2 className="text-lg font-bold">Parent portal</h2>
                  <p className="text-sm text-gray-300">Results, fees, notices and study notes</p>
                </div>
              )}
              <button
                onClick={onClose}
                className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center transition flex-shrink-0"
                aria-label="Close"
              >
                <Icon name="x" />
              </button>
            </div>

            {student && (
              <div className="bg-white border-b border-gray-200 flex-shrink-0">
                <div className="flex overflow-x-auto px-2 sm:px-4" role="tablist" aria-label="Sections">
                  {tabs.map((t) => {
                    const active = tab === t.key;
                    return (
                      <button
                        key={t.key}
                        role="tab"
                        aria-selected={active}
                        onClick={() => setTab(t.key)}
                        className={`relative flex items-center gap-2 px-4 py-3.5 text-sm font-semibold whitespace-nowrap transition ${
                          active ? 'text-gray-900' : 'text-gray-500 hover:text-gray-800'
                        }`}
                      >
                        <Icon name={t.icon} className="w-[18px] h-[18px]" />
                        {t.label}
                        {!!t.badge && t.badge > 0 && (
                          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                            {t.badge > 9 ? '9+' : t.badge}
                          </span>
                        )}
                        {active && (
                          <motion.span
                            layoutId="tab-underline"
                            className="absolute left-3 right-3 -bottom-px h-0.5 bg-gray-900 rounded-full"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div ref={bodyRef} className="flex-1 overflow-y-auto">
              {!student ? (
                <div className="max-w-md mx-auto p-6 sm:p-8">
                  <div className="w-14 h-14 rounded-2xl bg-gray-900 text-white flex items-center justify-center">
                    <Icon name="key" className="w-7 h-7" />
                  </div>
                  <h3 className="text-2xl font-bold text-gray-900 mt-5">Enter your access code</h3>
                  <p className="text-gray-600 text-sm mt-2">
                    Type the Parent Access Code (PAC) the school gave you. We'll find the right student automatically.
                  </p>

                  <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                    <div>
                      <label htmlFor="pac" className="block text-sm font-medium text-gray-700 mb-1.5">
                        PAC code
                      </label>
                      <input
                        id="pac"
                        type="text"
                        value={code}
                        onChange={(e) => setCode(e.target.value)}
                        placeholder="Enter here"
                        required
                        autoFocus
                        autoComplete="off"
                        className="w-full px-4 py-3.5 border border-gray-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-gray-900 uppercase tracking-widest font-semibold text-lg"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-3.5 bg-gray-900 text-white font-bold rounded-xl shadow hover:bg-gray-800 transition disabled:opacity-60 inline-flex items-center justify-center gap-2"
                    >
                      {loading && (
                        <span className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                      )}
                      {loading ? 'Checking...' : 'Open portal'}
                    </button>
                    {error && (
                      <div role="alert" className="bg-red-50 text-red-700 p-3 rounded-xl text-sm flex gap-2 items-start">
                        <Icon name="alert" className="w-5 h-5 flex-shrink-0" />
                        <span>{error}</span>
                      </div>
                    )}
                  </form>

                  <ul className="mt-8 grid grid-cols-2 gap-3 text-sm text-gray-600">
                    {[
                      { i: 'chart', t: 'Term results' },
                      { i: 'wallet', t: 'Fees and payments' },
                      { i: 'bell', t: 'School notices' },
                      { i: 'book', t: 'Class e-Notes' },
                    ].map((f) => (
                      <li key={f.t} className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-3 py-2.5">
                        <span className="text-gray-500">
                          <Icon name={f.i as IconName} className="w-4 h-4" />
                        </span>
                        {f.t}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <AnimatePresence mode="wait">
                  <motion.div
                    key={tab}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.18 }}
                  >
                    {tab === 'overview' && (
                      <OverviewTab
                        student={student}
                        schoolName={schoolName}
                        paymentCount={paymentCount}
                        totals={totals}
                        selectedResults={selectedResults}
                        selectedGroupKey={selectedGroupKey}
                        notices={visibleNotices}
                        unreadCount={unreadCount}
                        seenAt={seenAt}
                        goTab={setTab}
                        exportPDF={exportPDF}
                        onReset={() => {
                          resetLookup();
                          setCode('');
                          setError('');
                        }}
                        onClose={onClose}
                        todayAttendance={todayAttendance}
                        loadingTodayAttendance={loadingTodayAttendance}
                      />
                    )}

                    {tab === 'results' && (
                      <ResultsTab
                        groupKeys={groupKeys}
                        selectedGroupKey={selectedGroupKey}
                        setSelectedGroupKey={setSelectedGroupKey}
                        selectedResults={selectedResults}
                        totals={totals}
                        exportPDF={exportPDF}
                      />
                    )}

                    {tab === 'notices' && (
                      <NoticesTab
                        items={filteredNotices}
                        total={visibleNotices.length}
                        failed={noticesFailed}
                        counts={noticeCounts}
                        filter={noticeFilter}
                        setFilter={setNoticeFilter}
                        query={noticeQuery}
                        setQuery={setNoticeQuery}
                        expanded={expanded}
                        toggle={(id) => setExpanded((e) => ({ ...e, [id]: !e[id] }))}
                        seenAt={seenAt}
                        className={student.className}
                      />
                    )}

                    {tab === 'notes' && (
                      <NotesTab
                        loading={libLoading}
                        error={libError}
                        retry={() => {
                          setLibError('');
                          setLibLoaded(false);
                        }}
                        libraries={classLibraries}
                        code={libCode}
                        setCode={(v) => {
                          setLibCode(v);
                          setLibCodeMsg('');
                        }}
                        findByCode={findByCode}
                        codeMsg={libCodeMsg}
                        openedLib={openedLib}
                        setOpenedLibId={(id) => {
                          setOpenedLibId(id);
                          setTopicQuery('');
                          setOpenTopicId(null);
                          setReader(null);
                        }}
                        topics={topics}
                        topicQuery={topicQuery}
                        setTopicQuery={setTopicQuery}
                        openTopicId={openTopicId}
                        setOpenTopicId={setOpenTopicId}
                        reader={reader}
                        setReader={setReader}
                      />
                    )}
                  </motion.div>
                </AnimatePresence>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}