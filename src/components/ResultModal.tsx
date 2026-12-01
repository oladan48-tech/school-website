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
    .signatures { margin-top: 40px; display: flex; justify-content: space-between; }
    .sign-box { text-align: center; width: 45%; }
    .line { margin-top: 40px; border-top: 1px solid #000; }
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
    <div class="sign-box"><div class="line"></div>Class Teacher</div>
    <div class="sign-box"><div class="line"></div>Principal</div>
  </div>
  <div class="footer">Generated on ${new Date().toLocaleDateString()}</div>
</body>
</html>`;

    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 400);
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