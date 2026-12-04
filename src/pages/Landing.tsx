import { useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  ArrowRight,
  Bell,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  GitCompareArrows,
  LayoutGrid,
  Mic,
  MessageSquare,
  PenLine,
  Printer,
  Repeat,
  Share2,
  ShieldCheck,
  Smartphone,
  Trees,
  WifiOff,
} from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useSession } from '../lib/session';
import { Button, ButtonLink, ErrorNote, Logo, toast } from '../components/ui';
import { cn } from '../lib/utils';
import type { User } from '../../shared/types';
import { SHEETS_PER_TREE } from '../../shared/types';

export default function Landing() {
  const { user, demoMode, setUser } = useSession();
  const nav = useNavigate();
  const [demoBusy, setDemoBusy] = useState<string | null>(null);

  const tryDemo = async (role: 'lecturer' | 'student') => {
    setDemoBusy(role);
    try {
      const r = await api.post<{ user: User }>('/auth/login', { email: `${role}@demo.eduflow.africa`, password: 'demo1234' });
      setUser(r.user);
      nav(role === 'lecturer' ? '/review' : '/app');
    } catch (e) {
      toast(errorMessage(e), 'error');
    } finally {
      setDemoBusy(null);
    }
  };

  return (
    <div className="overflow-x-clip bg-paper">
      {/* ------------------------------------------------ Nav */}
      <header className="sticky top-0 z-40 border-b border-line/70 bg-paper/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link to="/"><Logo /></Link>
          <nav className="hidden items-center gap-7 text-[14px] text-ink-soft md:flex">
            <a href="#how" className="hover:text-ink">How it works</a>
            <a href="#features" className="hover:text-ink">Features</a>
            <a href="#savings" className="hover:text-ink">Savings</a>
            <a href="#departments" className="hover:text-ink">For departments</a>
          </nav>
          <div className="flex items-center gap-2">
            {user ? (
              <ButtonLink to="/app" size="sm">Open EduFlow <ArrowRight className="size-3.5" /></ButtonLink>
            ) : (
              <>
                <ButtonLink to="/login" variant="ghost" size="sm">Sign in</ButtonLink>
                <ButtonLink to="/signup" size="sm" className="hidden sm:inline-flex">Get started free</ButtonLink>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ------------------------------------------------ Hero */}
      <section className="relative">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_70%_20%,rgba(31,135,99,0.10),transparent_70%)]" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 pt-14 pb-20 lg:grid-cols-[1.05fr_1fr] lg:pt-20 lg:pb-28">
          <div className="animate-rise">
            <span className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white px-3 py-1 text-[13px] font-medium text-brand-800">
              <Trees className="size-3.5" /> Paperless supervision for African universities
            </span>
            <h1 className="mt-6 font-display text-[44px] leading-[1.02] font-semibold tracking-tight text-ink sm:text-[60px] lg:text-[68px]">
              The red pen,
              <br />
              without the{' '}
              <span className="relative inline-block whitespace-nowrap">
                paper.
                <svg className="absolute -bottom-1.5 left-0 w-full" viewBox="0 0 200 16" preserveAspectRatio="none" aria-hidden>
                  <path d="M3 11 C 50 5, 120 3, 197 8" fill="none" stroke="#dc2626" strokeWidth="4" strokeLinecap="round" className="animate-draw" style={{ strokeDasharray: 220, ['--len' as string]: 220 }} />
                </svg>
              </span>
            </h1>
            <p className="mt-7 max-w-xl text-[18px] leading-relaxed text-ink-soft">
              Students submit their chapters as PDFs. Lecturers mark them on screen with pen, comments and voice notes. Corrections come back the same day, and nobody prints the same pages twice.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <ButtonLink to="/signup?role=lecturer" size="lg">
                I'm a lecturer: create a class <ArrowRight className="size-4" />
              </ButtonLink>
              <ButtonLink to="/signup?role=student" size="lg" variant="secondary">
                I'm a student: start a project
              </ButtonLink>
            </div>
            {demoMode && (
              <div className="mt-6 flex flex-wrap items-center gap-2 text-[14px] text-ink-soft">
                <span className="mr-1">No sign-up needed to look around:</span>
                {(['lecturer', 'student'] as const).map((r) => (
                  <button
                    key={r}
                    onClick={() => tryDemo(r)}
                    disabled={!!demoBusy}
                    className="inline-flex items-center gap-1 rounded-full border border-brand-200 bg-white px-3 py-1 font-medium text-brand-800 transition hover:border-brand-400 hover:bg-brand-50"
                  >
                    {demoBusy === r ? 'Opening…' : `${r === 'lecturer' ? 'Lecturer' : 'Student'} demo`} <ArrowRight className="size-3.5" />
                  </button>
                ))}
              </div>
            )}
          </div>
          <HeroDocument />
        </div>
      </section>

      {/* ------------------------------------------------ Problem */}
      <section className="border-y border-line bg-white">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <div className="grid gap-12 lg:grid-cols-[1fr_1.2fr] lg:items-center">
            <div>
              <p className="eyebrow">The print–correct–reprint loop</p>
              <h2 className="mt-3 font-display text-4xl leading-tight font-semibold tracking-tight">Every correction costs a student another full printout.</h2>
              <p className="mt-5 text-[17px] leading-relaxed text-ink-soft">
                A final year project goes through proposal, five chapters and a final draft, and most chapters come back at least once. Each round means printing and binding again, a trip to the business centre, then waiting for the lecturer to find time with a stack of paper.
              </p>
            </div>
            <ol className="grid gap-3 sm:grid-cols-2">
              {[
                { icon: Printer, t: 'Print and bind', d: 'Paid for again on every draft.' },
                { icon: Repeat, t: 'Submit by hand', d: 'Travel, queues, a desk piled with copies.' },
                { icon: PenLine, t: 'Wait for corrections', d: 'Copies get lost, comments are hard to read.' },
                { icon: Printer, t: 'Print it all again', d: 'Even if only one page changed.' },
              ].map((s, i) => (
                <li key={s.t} className="relative rounded-2xl border border-line bg-paper p-5">
                  <span className="absolute top-4 right-4 font-display text-3xl font-semibold text-line">{i + 1}</span>
                  <s.icon className="size-5 text-pen" />
                  <p className="mt-3 font-medium">{s.t}</p>
                  <p className="mt-1 text-sm text-ink-soft">{s.d}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ How it works: both flows */}
      <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-24">
        <div className="max-w-2xl">
          <p className="eyebrow">How it works</p>
          <h2 className="mt-3 font-display text-4xl leading-tight font-semibold tracking-tight">Either side can start it.</h2>
          <p className="mt-4 text-[17px] text-ink-soft">A lecturer can open a class and bring students in. A student can open a project and bring their supervisor in. Both end in the same place: work reviewed on screen, with nothing printed.</p>
        </div>
        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          <FlowCard
            tone="brand"
            who="Lecturer-led"
            title="Create a class, invite your students"
            steps={[
              ['Create a class or supervision group', 'Chapter milestones and deadlines are set up for you.'],
              ['Invite students', 'Paste their emails, or share one link or code on WhatsApp.'],
              ['Mark on screen', 'Pen, highlighter, pinned comments and voice notes on the actual pages.'],
              ['Approve or return', 'Students see the feedback straight away and resubmit only what changed.'],
            ]}
            cta={<ButtonLink to="/signup?role=lecturer">Create a class <ArrowRight className="size-4" /></ButtonLink>}
          />
          <FlowCard
            tone="amber"
            who="Student-led"
            title="Start your project, bring your lecturer in"
            steps={[
              ['Create a project workspace', 'For your final year project, thesis, paper or group work.'],
              ['Invite your supervisor', 'Send an email invitation, or a link they can open on their phone.'],
              ['Submit each chapter', 'Upload a PDF, or photograph handwritten pages. We turn them into one PDF.'],
              ['Fix and resubmit', 'Tick off each comment as you fix it, so your lecturer can check it quickly.'],
            ]}
            cta={<ButtonLink to="/signup?role=student" variant="dark">Start a project <ArrowRight className="size-4" /></ButtonLink>}
          />
        </div>
      </section>

      {/* ------------------------------------------------ Features */}
      <section id="features" className="scroll-mt-16 bg-brand-950 text-white">
        <div className="mx-auto max-w-6xl px-5 py-24">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold tracking-[0.14em] text-brand-300 uppercase">Everything a marked copy did, and more</p>
            <h2 className="mt-3 font-display text-4xl leading-tight font-semibold tracking-tight">Built for how supervision actually works.</h2>
          </div>
          <div className="mt-12 grid gap-px overflow-hidden rounded-3xl bg-white/10 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="bg-brand-950 p-7">
                <f.icon className="size-5 text-brand-300" />
                <h3 className="mt-4 text-[17px] font-semibold">{f.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-white/65">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ Savings calculator */}
      <SavingsCalculator />

      {/* ------------------------------------------------ Departments + pilot form */}
      <section id="departments" className="scroll-mt-16 border-t border-line bg-white">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-24 lg:grid-cols-2">
          <div>
            <p className="eyebrow">For departments and faculties</p>
            <h2 className="mt-3 font-display text-4xl leading-tight font-semibold tracking-tight">See every project's progress, without asking for a single printout.</h2>
            <ul className="mt-8 space-y-5">
              {[
                [LayoutGrid, 'Progress at a glance', 'One grid shows every student and chapter: submitted, in review, returned or approved.'],
                [GitCompareArrows, 'A full record', 'Every version, comment and decision is kept with a date. Useful for moderation, appeals and accreditation.'],
                [ShieldCheck, 'Your data stays yours', 'Run EduFlow on your own server. Files never pass through third-party storage.'],
                [Smartphone, 'Nothing to install', 'Works in any modern browser, can be installed on a phone, and keeps working on 3G.'],
              ].map(([Icon, t, d]) => {
                const I = Icon as typeof LayoutGrid;
                return (
                  <li key={t as string} className="flex gap-4">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><I className="size-5" /></span>
                    <span>
                      <span className="block font-medium">{t as string}</span>
                      <span className="mt-0.5 block text-[15px] text-ink-soft">{d as string}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
          <PilotForm />
        </div>
      </section>

      {/* ------------------------------------------------ Pricing */}
      <section className="mx-auto max-w-6xl px-5 py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow">Pricing</p>
          <h2 className="mt-3 font-display text-4xl font-semibold tracking-tight">Cheaper than one printout.</h2>
          <p className="mt-4 text-[17px] text-ink-soft">Students and lecturers can use EduFlow free. Departments that want a rollout with support can run a pilot first.</p>
        </div>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          <PriceCard name="Students" price="Free" note="Always" items={['Join any class by link or code', 'Create your own project workspaces', 'Unlimited submissions and versions', 'Photos to PDF, citation helper']} cta={<ButtonLink to="/signup?role=student" variant="secondary" className="w-full">Sign up as a student</ButtonLink>} />
          <PriceCard featured name="Lecturers" price="Free" note="For individual supervisors" items={['Unlimited classes and students', 'Pen, highlighter, comments, voice notes', 'Revision checklist and version history', 'Progress grid and review queue']} cta={<ButtonLink to="/signup?role=lecturer" className="w-full">Sign up as a lecturer</ButtonLink>} />
          <PriceCard name="Departments" price="Pilot" note="One semester, then decide" items={['Onboarding for staff and students', 'Hosted on your own infrastructure', 'Cohort-wide impact and turnaround reports', 'Priority support']} cta={<a href="#departments" className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-line bg-white text-sm font-medium hover:bg-paper-deep/60">Request a pilot</a>} />
        </div>
      </section>

      {/* ------------------------------------------------ FAQ */}
      <section className="border-t border-line bg-white">
        <div className="mx-auto max-w-3xl px-5 py-24">
          <h2 className="text-center font-display text-4xl font-semibold tracking-tight">Questions</h2>
          <div className="mt-10 divide-y divide-line border-y border-line">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[17px] font-medium">
                  {q}
                  <ChevronDown className="size-5 shrink-0 text-ink-soft transition group-open:rotate-180" />
                </summary>
                <p className="mt-3 text-[15.5px] leading-relaxed text-ink-soft">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ Final CTA */}
      <section className="mx-auto max-w-6xl px-5 py-20">
        <div className="relative overflow-hidden rounded-[2rem] bg-brand-800 px-8 py-14 text-center text-white sm:px-16">
          <div className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-brand-600/40 blur-3xl" />
          <h2 className="relative font-display text-4xl leading-tight font-semibold tracking-tight sm:text-5xl">Stop paying to print the same chapter twice.</h2>
          <p className="relative mx-auto mt-4 max-w-xl text-[17px] text-white/75">Set up a class or project in under two minutes. Invite people with a link.</p>
          <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <ButtonLink to="/signup?role=lecturer" size="lg" className="bg-white text-brand-900 hover:bg-brand-50">I'm a lecturer</ButtonLink>
            <ButtonLink to="/signup?role=student" size="lg" className="bg-brand-900 text-white hover:bg-brand-950">I'm a student</ButtonLink>
          </div>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 text-sm text-ink-soft sm:flex-row">
          <Logo />
          <p>Submit, mark, revise and approve, without printing.</p>
          <div className="flex gap-5">
            <Link to="/login" className="hover:text-ink">Sign in</Link>
            <a href="#departments" className="hover:text-ink">Contact</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

const FEATURES = [
  { icon: PenLine, title: 'Mark on the page', body: 'Red pen, highlighter and eraser on the real PDF. Works with a mouse, a stylus or a finger.' },
  { icon: MessageSquare, title: 'Pinned comments', body: 'Drop a numbered comment exactly where it matters. Students can reply, so questions get answered on the page.' },
  { icon: Mic, title: 'Voice notes', body: 'Some feedback is faster to say than write. Record it in the browser and it plays back for the student.' },
  { icon: GitCompareArrows, title: 'Revision checklist', body: 'Students tick off each comment as they fix it. On the next version you see what was addressed, not a fresh pile of paper.' },
  { icon: WifiOff, title: 'Works on a weak connection', body: 'Marking is saved on the device first and syncs when the network returns. PDFs are compressed for slow connections.' },
  { icon: Camera, title: 'Phone photos to PDF', body: 'Handwritten work? Snap the pages and EduFlow builds one clean, compressed PDF before upload.' },
  { icon: Bell, title: 'Deadlines and alerts', body: 'Milestones with due dates, late flags, and notifications whenever something is submitted, returned or replied to.' },
  { icon: Download, title: 'Annotated PDF download', body: "Download the marked copy with every stroke and comment plus a feedback summary. It's the record a paper copy used to be." },
  { icon: Trees, title: 'An impact meter', body: 'Sheets, money and trees saved, worked out from real page counts at your local print prices.' },
];

const FAQ: [string, string][] = [
  ['Do students need to buy anything?', 'No. EduFlow runs in the browser on any phone or laptop. Students upload a PDF (or photos of their pages) instead of paying for printing and binding on every draft.'],
  ['What if the internet is poor?', 'Pages are compressed before upload, and a lecturer\'s marks are saved on the device first and sent once there is signal. The app can be installed on a phone so it opens even when the connection is unstable.'],
  ['What file types can be submitted?', 'PDF, or photos (JPG/PNG) that EduFlow turns into a single PDF. From Word or Google Docs, use File → Download or Save As → PDF.'],
  ['Can a student invite their own supervisor?', 'Yes. A student can create a project workspace and invite a lecturer by email or link. Once the lecturer accepts, they review exactly as they would in their own class.'],
  ['Can lecturers still give a grade?', 'Yes. Every review can carry an optional score out of 100 alongside the decision (approve or request changes), written feedback, marks on the page and voice notes.'],
  ['Who can see a student\'s work?', 'In a class, only the student and the lecturers in that class. In a student-led project, the project members. Feedback stays hidden from the student until the lecturer returns it.'],
];

function FlowCard({ who, title, steps, cta, tone }: { who: string; title: string; steps: [string, string][]; cta: ReactNode; tone: 'brand' | 'amber' }) {
  return (
    <div className="card flex flex-col p-7 sm:p-9">
      <span className={cn('w-fit rounded-full px-2.5 py-1 text-[12px] font-semibold', tone === 'brand' ? 'bg-brand-50 text-brand-800' : 'bg-amber-50 text-amber-800')}>{who}</span>
      <h3 className="mt-4 font-display text-2xl font-semibold tracking-tight">{title}</h3>
      <ol className="mt-6 flex-1 space-y-5">
        {steps.map(([t, d], i) => (
          <li key={t} className="flex gap-4">
            <span className={cn('flex size-7 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold', tone === 'brand' ? 'bg-brand-700 text-white' : 'bg-amber-500 text-white')}>{i + 1}</span>
            <span>
              <span className="block font-medium">{t}</span>
              <span className="block text-[15px] text-ink-soft">{d}</span>
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-8">{cta}</div>
    </div>
  );
}

function PriceCard({ name, price, note, items, cta, featured }: { name: string; price: string; note: string; items: string[]; cta: ReactNode; featured?: boolean }) {
  return (
    <div className={cn('card flex flex-col p-7', featured && 'ring-2 ring-brand-600')}>
      <p className="font-medium">{name}</p>
      <p className="mt-3 font-display text-4xl font-semibold">{price}</p>
      <p className="text-sm text-ink-soft">{note}</p>
      <ul className="mt-6 flex-1 space-y-2.5 text-[15px]">
        {items.map((i) => (
          <li key={i} className="flex gap-2.5">
            <Check className="mt-0.5 size-4 shrink-0 text-brand-600" />
            {i}
          </li>
        ))}
      </ul>
      <div className="mt-7">{cta}</div>
    </div>
  );
}

// ---------------------------------------------------------------- Hero visual: a marked-up page

function HeroDocument() {
  return (
    <div className="relative mx-auto w-full max-w-[480px] animate-rise [animation-delay:150ms]" aria-hidden>
      <div className="absolute -inset-6 -z-10 rotate-3 rounded-[2rem] bg-paper-deep" />
      <div className="relative rounded-2xl border border-line bg-white p-7 shadow-[0_30px_60px_-20px_rgba(20,32,27,0.25)] sm:p-9">
        <div className="mb-5 flex items-center justify-between text-[11px] text-ink-soft">
          <span className="font-medium">chapter_1_v2.pdf</span>
          <span>Page 2 of 14</span>
        </div>
        <p className="font-serif text-[15px] font-bold">1.2 Statement of the Problem</p>
        <div className="relative mt-3 space-y-[9px] font-serif text-[12.5px] leading-[1.55] text-stone-700">
          <p>
            Many institutions continue to rely on manual processes that are slow, expensive and difficult to audit.{' '}
            <mark className="rounded-sm bg-amber-200/70 px-0.5 text-stone-800">Stakeholders consistently reported that existing approaches are fragmented</mark> and dependent on a small number of individuals.
          </p>
          <p>The primary aim of this work is to design and evaluate an approach that is affordable and reliable under intermittent connectivity.</p>
          <p>Previous studies have examined related problems in East Africa and South Asia, but few account for local cost constraints.</p>
          <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 400 200" preserveAspectRatio="none">
            <path d="M8 118 C 60 121, 150 116, 262 119" fill="none" stroke="#dc2626" strokeWidth="2.2" strokeLinecap="round" className="animate-draw [animation-delay:700ms]" style={{ strokeDasharray: 300, ['--len' as string]: 300 }} />
            <path d="M300 104 C 345 92, 395 112, 384 132 C 372 152, 300 150, 292 128 C 288 115, 300 106, 318 103" fill="none" stroke="#dc2626" strokeWidth="2.2" strokeLinecap="round" className="animate-draw [animation-delay:1.2s]" style={{ strokeDasharray: 320, ['--len' as string]: 320 }} />
          </svg>
        </div>
        <div className="absolute top-[118px] -right-4 flex size-7 items-center justify-center rounded-full bg-pen text-[12px] font-bold text-white shadow-lg ring-4 ring-white sm:-right-5">1</div>
      </div>

      <div className="absolute -bottom-8 -left-4 w-[250px] rounded-2xl border border-line bg-white p-3.5 shadow-xl sm:-left-10">
        <div className="flex items-start gap-2.5">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-pen text-[12px] font-bold text-white">1</span>
          <div>
            <p className="text-[12.5px] leading-snug text-ink">Who reported this? Cite your fieldwork here.</p>
            <p className="mt-1.5 flex items-center gap-1 text-[11.5px] font-medium text-brand-700"><CheckCircle2 className="size-3.5" /> Student marked as fixed in v2</p>
          </div>
        </div>
      </div>

      <div className="absolute -top-5 right-6 flex items-center gap-2.5 rounded-full border border-line bg-white py-1.5 pr-4 pl-1.5 shadow-lg">
        <span className="flex size-7 items-center justify-center rounded-full bg-brand-700 text-white"><Mic className="size-3.5" /></span>
        <span className="flex h-4 items-end gap-[3px]">
          {[6, 12, 8, 15, 10, 5, 13, 9, 14, 7, 11].map((h, i) => (
            <span key={i} className="w-[3px] rounded-full bg-brand-500" style={{ height: h }} />
          ))}
        </span>
        <span className="text-[12px] font-medium text-ink-soft">0:42</span>
      </div>

      <div className="absolute right-2 -bottom-12 hidden rotate-[-6deg] rounded-xl border-2 border-brand-600 bg-white/90 px-4 py-2 text-brand-700 shadow-md sm:block">
        <p className="text-[10px] font-semibold tracking-[0.2em] uppercase">Approved</p>
        <p className="font-display text-lg leading-tight font-semibold">0 pages printed</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Savings calculator

const CURRENCIES = [
  { symbol: '₦', label: 'Naira (₦)', perPage: 50, binding: 300 },
  { symbol: 'GH₵', label: 'Cedi (GH₵)', perPage: 0.5, binding: 5 },
  { symbol: 'KSh', label: 'Shilling (KSh)', perPage: 5, binding: 50 },
  { symbol: 'R', label: 'Rand (R)', perPage: 1.5, binding: 25 },
  { symbol: '$', label: 'US dollar ($)', perPage: 0.1, binding: 2 },
];

function Slider({ label, value, onChange, min, max, step = 1, suffix }: { label: string; value: number; onChange: (n: number) => void; min: number; max: number; step?: number; suffix?: string }) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between text-[14px]">
        <span className="text-ink-soft">{label}</span>
        <span className="font-semibold tabular-nums">
          {value.toLocaleString()}
          {suffix}
        </span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-2 w-full accent-brand-700" />
    </label>
  );
}

function SavingsCalculator() {
  const [students, setStudents] = useState(60);
  const [pages, setPages] = useState(25);
  const [milestones, setMilestones] = useState(7);
  const [rounds, setRounds] = useState(2);
  const [cur, setCur] = useState(0);
  const [perPage, setPerPage] = useState(CURRENCIES[0].perPage);
  const [binding, setBinding] = useState(CURRENCIES[0].binding);

  const r = useMemo(() => {
    const submissions = students * milestones * rounds;
    const sheets = submissions * pages;
    const money = sheets * perPage + submissions * binding;
    return { submissions, sheets, money, perStudent: money / Math.max(1, students), trees: sheets / SHEETS_PER_TREE, reams: sheets / 500 };
  }, [students, pages, milestones, rounds, perPage, binding]);
  const c = CURRENCIES[cur].symbol;
  const fmt = (n: number) => `${c}${Math.round(n).toLocaleString()}`;

  return (
    <section id="savings" className="mx-auto max-w-6xl scroll-mt-16 px-5 py-24">
      <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:items-start">
        <div>
          <p className="eyebrow">Savings calculator</p>
          <h2 className="mt-3 font-display text-4xl leading-tight font-semibold tracking-tight">What does paper cost your class?</h2>
          <p className="mt-4 text-[17px] text-ink-soft">Move the sliders to match your department. Every draft that goes through EduFlow is a printout nobody pays for.</p>
          <div className="mt-8 space-y-6">
            <Slider label="Students" value={students} onChange={setStudents} min={5} max={500} step={5} />
            <Slider label="Pages per submission" value={pages} onChange={setPages} min={5} max={120} />
            <Slider label="Milestones per student" value={milestones} onChange={setMilestones} min={1} max={12} />
            <Slider label="Versions per milestone (incl. first)" value={rounds} onChange={setRounds} min={1} max={5} />
            <div className="grid grid-cols-3 gap-3">
              <label className="col-span-3 sm:col-span-1">
                <span className="text-[14px] text-ink-soft">Currency</span>
                <select
                  className="field mt-1.5"
                  value={cur}
                  onChange={(e) => {
                    const i = Number(e.target.value);
                    setCur(i);
                    setPerPage(CURRENCIES[i].perPage);
                    setBinding(CURRENCIES[i].binding);
                  }}
                >
                  {CURRENCIES.map((x, i) => (
                    <option key={x.symbol} value={i}>{x.label}</option>
                  ))}
                </select>
              </label>
              <label>
                <span className="text-[14px] text-ink-soft">Per page</span>
                <input type="number" min={0} step="any" className="field mt-1.5" value={perPage} onChange={(e) => setPerPage(Math.max(0, Number(e.target.value)))} />
              </label>
              <label>
                <span className="text-[14px] text-ink-soft">Binding</span>
                <input type="number" min={0} step="any" className="field mt-1.5" value={binding} onChange={(e) => setBinding(Math.max(0, Number(e.target.value)))} />
              </label>
            </div>
          </div>
        </div>
        <div className="rounded-[2rem] bg-ink p-8 text-white sm:p-10 lg:sticky lg:top-24">
          <p className="text-sm text-white/60">Each academic year, your students would save</p>
          <p className="mt-2 font-display text-[52px] leading-none font-semibold tracking-tight text-brand-300 tabular-nums sm:text-6xl">{fmt(r.money)}</p>
          <p className="mt-3 text-[15px] text-white/70">That's <span className="font-semibold text-white">{fmt(r.perStudent)}</span> per student.</p>
          <div className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-white/10">
            {[
              [r.sheets.toLocaleString(), 'sheets of paper not printed'],
              [r.submissions.toLocaleString(), 'trips to the print shop avoided'],
              [Math.round(r.reams).toLocaleString(), 'reams of A4'],
              [r.trees < 1 ? r.trees.toFixed(2) : r.trees.toFixed(1), 'trees left standing'],
            ].map(([v, l]) => (
              <div key={l} className="bg-ink p-5">
                <p className="text-2xl font-semibold tabular-nums">{v}</p>
                <p className="mt-1 text-[13px] text-white/60">{l}</p>
              </div>
            ))}
          </div>
          <p className="mt-6 text-[12.5px] leading-relaxed text-white/45">
            Estimate: students × milestones × versions × pages, at your print and binding prices. One tree ≈ {SHEETS_PER_TREE.toLocaleString()} sheets. Inside EduFlow, the impact meter tracks your real numbers.
          </p>
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- Pilot request

function PilotForm() {
  const [form, setForm] = useState({ name: '', email: '', institution: '', role: '', students: '', message: '' });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  if (done) {
    return (
      <div className="card flex flex-col items-center justify-center p-10 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-brand-50 text-brand-700"><Share2 className="size-5" /></span>
        <h3 className="mt-4 font-display text-2xl font-semibold">Thanks, request received.</h3>
        <p className="mt-2 max-w-sm text-ink-soft">We'll reach out about a pilot for {form.institution}. In the meantime, you can create a class and start right away. It's free.</p>
        <ButtonLink to="/signup?role=lecturer" className="mt-6">Create a class now</ButtonLink>
      </div>
    );
  }

  return (
    <form
      className="card space-y-4 p-7 sm:p-8"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError('');
        try {
          await api.post('/leads', { ...form, students: form.students ? Number(form.students) : undefined });
          setDone(true);
        } catch (err) {
          setError(errorMessage(err));
        } finally {
          setBusy(false);
        }
      }}
    >
      <h3 className="font-display text-2xl font-semibold">Request a department pilot</h3>
      <p className="-mt-2 text-sm text-ink-soft">One semester with onboarding support. We'll help you measure the savings.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="p-name">Your name</label>
          <input id="p-name" className="field" required value={form.name} onChange={set('name')} />
        </div>
        <div>
          <label className="label" htmlFor="p-email">Work email</label>
          <input id="p-email" type="email" className="field" required value={form.email} onChange={set('email')} />
        </div>
        <div>
          <label className="label" htmlFor="p-inst">Institution and department</label>
          <input id="p-inst" className="field" required value={form.institution} onChange={set('institution')} />
        </div>
        <div>
          <label className="label" htmlFor="p-role">Your role</label>
          <input id="p-role" className="field" placeholder="e.g. HOD, Project coordinator" value={form.role} onChange={set('role')} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="p-students">Roughly how many students?</label>
          <input id="p-students" type="number" min={0} className="field" value={form.students} onChange={set('students')} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="p-msg">Anything we should know? <span className="font-normal text-ink-soft/70">(optional)</span></label>
          <textarea id="p-msg" className="field min-h-[80px]" value={form.message} onChange={set('message')} />
        </div>
      </div>
      <ErrorNote>{error}</ErrorNote>
      <Button type="submit" loading={busy} className="w-full" size="lg">Request a pilot</Button>
    </form>
  );
}
