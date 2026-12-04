import { useState } from 'react';
import { useNavigate } from 'react-router';
import { BookOpen, FileText, GraduationCap, LayoutList } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useSession } from '../lib/session';
import { useWorkspaces } from '../lib/data';
import { cn } from '../lib/utils';
import { Button, ErrorNote, Modal, toast } from './ui';

const TEMPLATES = [
  { id: 'fyp', label: 'Final year project', hint: 'Proposal, Chapters 1–5, Final draft', icon: GraduationCap },
  { id: 'coursework', label: 'Coursework', hint: 'Assignments and a term paper', icon: LayoutList },
  { id: 'paper', label: 'Paper or thesis draft', hint: 'Outline, first draft, final draft', icon: FileText },
  { id: 'blank', label: 'Start empty', hint: 'Add your own milestones', icon: BookOpen },
];

export function CreateWorkspaceModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const user = useSession((s) => s.user)!;
  const reload = useWorkspaces((s) => s.load);
  const nav = useNavigate();
  const isLecturer = user.role === 'lecturer';
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [template, setTemplate] = useState(isLecturer ? 'fyp' : 'fyp');
  const [emails, setEmails] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await api.post<{ id: string; invited: string[]; skipped: { email: string }[] }>('/workspaces', {
        name,
        description,
        template,
        inviteEmails: emails,
      });
      await reload();
      toast(r.invited.length ? `Workspace created. ${r.invited.length} invitation${r.invited.length === 1 ? '' : 's'} sent.` : 'Workspace created.');
      setName('');
      setDescription('');
      setEmails('');
      onClose();
      nav(`/w/${r.id}/people?created=1`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={isLecturer ? 'New class or supervision group' : 'New project workspace'} wide>
      <form onSubmit={submit} className="space-y-5">
        <p className="text-sm text-ink-soft">
          {isLecturer
            ? 'Create a space for your students. They join with a link or code, submit each milestone as a PDF, and get your marks back on screen.'
            : 'Create a space for your work and bring your lecturer or supervisor in to assess it. You decide the milestones.'}
        </p>
        <div>
          <label className="label" htmlFor="ws-name">Name</label>
          <input
            id="ws-name"
            className="field"
            required
            minLength={2}
            maxLength={100}
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={isLecturer ? 'e.g. CSC 499: Final Year Projects 2026/27' : 'e.g. My Final Year Project: Solar Microgrids'}
          />
        </div>
        <div>
          <label className="label" htmlFor="ws-desc">Description <span className="font-normal text-ink-soft/70">(optional)</span></label>
          <input id="ws-desc" className="field" maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What is this workspace for?" />
        </div>
        <div>
          <span className="label">Milestones</span>
          <div className="grid gap-2 sm:grid-cols-2">
            {TEMPLATES.map((t) => (
              <button
                type="button"
                key={t.id}
                onClick={() => setTemplate(t.id)}
                className={cn(
                  'flex items-start gap-3 rounded-xl border p-3 text-left transition',
                  template === t.id ? 'border-brand-600 bg-brand-50 ring-4 ring-brand-500/10' : 'border-line hover:bg-paper',
                )}
              >
                <t.icon className={cn('mt-0.5 size-4 shrink-0', template === t.id ? 'text-brand-700' : 'text-ink-soft')} />
                <span>
                  <span className="block text-sm font-medium">{t.label}</span>
                  <span className="block text-[12.5px] text-ink-soft">{t.hint}</span>
                </span>
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-[12.5px] text-ink-soft">Deadlines are pre-filled. You can change them at any time.</p>
        </div>
        <div>
          <label className="label" htmlFor="ws-emails">
            {isLecturer ? 'Invite students by email' : 'Invite your lecturer or supervisor'} <span className="font-normal text-ink-soft/70">(optional)</span>
          </label>
          <textarea
            id="ws-emails"
            className="field min-h-[84px] resize-y"
            value={emails}
            onChange={(e) => setEmails(e.target.value)}
            placeholder={isLecturer ? 'Paste emails separated by commas or new lines' : 'e.g. a.okon@university.edu.ng'}
          />
          <p className="mt-1.5 text-[12.5px] text-ink-soft">You'll also get a join link and code you can share on WhatsApp.</p>
        </div>
        <ErrorNote>{error}</ErrorNote>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={busy}>Create workspace</Button>
        </div>
      </form>
    </Modal>
  );
}
