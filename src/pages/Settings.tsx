import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { LogOut } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useSession } from '../lib/session';
import { Button, ErrorNote, PageHeader, toast } from '../components/ui';
import type { User } from '../../shared/types';

export default function Settings() {
  const { user, setUser, logout } = useSession();
  const nav = useNavigate();
  const loc = useLocation();
  const [p, setP] = useState({ name: user!.name, institution: user!.institution, department: user!.department, matricNo: user!.matricNo });
  const [money, setMoney] = useState({ currency: user!.currency, costPerPage: String(user!.costPerPage), bindingCost: String(user!.bindingCost) });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<{ k: string; m: string } | null>(null);

  useEffect(() => {
    if (loc.hash) document.querySelector(loc.hash)?.scrollIntoView({ behavior: 'smooth' });
  }, [loc.hash]);

  const save = async (k: string, body: object, ok: string) => {
    setBusy(k);
    setError(null);
    try {
      const r = await api.patch<{ user: User }>('/me', body);
      setUser(r.user);
      toast(ok);
    } catch (e) {
      setError({ k, m: errorMessage(e) });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="max-w-2xl">
      <PageHeader title="Settings" />
      <div className="space-y-6">
        <form
          className="card space-y-4 p-6"
          onSubmit={(e) => {
            e.preventDefault();
            save('profile', p, 'Profile saved');
          }}
        >
          <h2 className="font-display text-lg font-semibold">Profile</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label" htmlFor="s-name">Full name</label>
              <input id="s-name" className="field" value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="s-inst">Institution</label>
              <input id="s-inst" className="field" value={p.institution} onChange={(e) => setP({ ...p, institution: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="s-dept">Department</label>
              <input id="s-dept" className="field" value={p.department} onChange={(e) => setP({ ...p, department: e.target.value })} />
            </div>
            {user!.role === 'student' && (
              <div>
                <label className="label" htmlFor="s-matric">Matric / registration number</label>
                <input id="s-matric" className="field" value={p.matricNo} onChange={(e) => setP({ ...p, matricNo: e.target.value })} />
              </div>
            )}
            <div>
              <label className="label">Email</label>
              <input className="field" value={user!.email} disabled />
            </div>
          </div>
          {error?.k === 'profile' && <ErrorNote>{error.m}</ErrorNote>}
          <Button type="submit" loading={busy === 'profile'}>Save profile</Button>
        </form>

        <form
          id="printing"
          className="card scroll-mt-24 space-y-4 p-6"
          onSubmit={(e) => {
            e.preventDefault();
            save('money', { currency: money.currency, costPerPage: Number(money.costPerPage), bindingCost: Number(money.bindingCost) }, 'Print prices updated');
          }}
        >
          <div>
            <h2 className="font-display text-lg font-semibold">Local print prices</h2>
            <p className="mt-1 text-sm text-ink-soft">Your impact meter uses these to work out what going paperless saves. Use what the nearest business centre charges.</p>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="label" htmlFor="s-cur">Currency symbol</label>
              <input id="s-cur" className="field" maxLength={6} value={money.currency} onChange={(e) => setMoney({ ...money, currency: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="s-ppp">Per page</label>
              <input id="s-ppp" type="number" min={0} step="any" className="field" value={money.costPerPage} onChange={(e) => setMoney({ ...money, costPerPage: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="s-bind">Binding per copy</label>
              <input id="s-bind" type="number" min={0} step="any" className="field" value={money.bindingCost} onChange={(e) => setMoney({ ...money, bindingCost: e.target.value })} />
            </div>
          </div>
          {error?.k === 'money' && <ErrorNote>{error.m}</ErrorNote>}
          <Button type="submit" loading={busy === 'money'}>Save prices</Button>
        </form>

        <form
          className="card space-y-4 p-6"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy('pw');
            setError(null);
            try {
              await api.post('/me/password', pw);
              setPw({ currentPassword: '', newPassword: '' });
              toast('Password changed');
            } catch (err) {
              setError({ k: 'pw', m: errorMessage(err) });
            } finally {
              setBusy(null);
            }
          }}
        >
          <h2 className="font-display text-lg font-semibold">Password</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="s-cpw">Current password</label>
              <input id="s-cpw" type="password" autoComplete="current-password" className="field" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="s-npw">New password</label>
              <input id="s-npw" type="password" autoComplete="new-password" minLength={8} className="field" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
            </div>
          </div>
          {error?.k === 'pw' && <ErrorNote>{error.m}</ErrorNote>}
          <Button type="submit" variant="secondary" loading={busy === 'pw'} disabled={!pw.currentPassword || pw.newPassword.length < 8}>Change password</Button>
        </form>

        <Button
          variant="danger"
          onClick={async () => {
            await logout();
            nav('/');
          }}
        >
          <LogOut className="size-4" /> Sign out
        </Button>
      </div>
    </div>
  );
}
