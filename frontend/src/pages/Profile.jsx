import { useState } from 'react';
import api, { errMsg } from '../api/client';
import PageHeader from '../components/PageHeader';
import FormError, { fieldErr } from '../components/FormError';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ROLE_LABELS } from '../utils/format';

export default function Profile() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ name: user.name, email: user.email, phone: user.phone || '' });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [pwErrors, setPwErrors] = useState({});
  const [error, setError] = useState('');
  const [pwError, setPwError] = useState('');
  const [busy, setBusy] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);

  const saveProfile = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.name.trim()) errs.name = 'Enter your name';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = 'Enter a valid email address';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true); setError('');
    try { const r = await api.put('/auth/profile', form); setUser(r.data.user); toast.success('Profile updated'); }
    catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!pw.currentPassword) errs.currentPassword = 'Enter your current password';
    if (pw.newPassword.length < 6) errs.newPassword = 'Use at least 6 characters';
    if (pw.confirm !== pw.newPassword) errs.confirm = 'Passwords do not match';
    setPwErrors(errs);
    if (Object.keys(errs).length) return;
    setPwBusy(true); setPwError('');
    try {
      await api.put('/auth/password', { currentPassword: pw.currentPassword, newPassword: pw.newPassword });
      toast.success('Password changed');
      setPw({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) { setPwError(errMsg(err)); } finally { setPwBusy(false); }
  };

  return (
    <>
      <PageHeader title="Profile" subtitle={`Signed in as ${ROLE_LABELS[user.role]}`} />
      <div className="row g-3">
        <div className="col-lg-6">
          <form className="panel" onSubmit={saveProfile} noValidate>
            <h2>Your details</h2>
            <FormError message={error} />
            <div className="mb-3"><label className="form-label">Name</label><input className={`form-control ${errors.name ? 'is-invalid' : ''}`} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />{fieldErr(errors, 'name')}</div>
            <div className="mb-3"><label className="form-label">Email</label><input type="email" className={`form-control ${errors.email ? 'is-invalid' : ''}`} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />{fieldErr(errors, 'email')}</div>
            <div className="mb-3"><label className="form-label">Phone</label><input className="form-control" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Save changes'}</button>
          </form>
        </div>
        <div className="col-lg-6">
          <form className="panel" onSubmit={changePassword} noValidate>
            <h2>Change password</h2>
            <FormError message={pwError} />
            {[['currentPassword', 'Current password'], ['newPassword', 'New password'], ['confirm', 'Confirm new password']].map(([k, label]) => (
              <div className="mb-3" key={k}><label className="form-label">{label}</label><input type="password" autoComplete="off" className={`form-control ${pwErrors[k] ? 'is-invalid' : ''}`} value={pw[k]} onChange={(e) => setPw({ ...pw, [k]: e.target.value })} />{fieldErr(pwErrors, k)}</div>
            ))}
            <button className="btn btn-primary" disabled={pwBusy}>{pwBusy ? 'Updating...' : 'Update password'}</button>
          </form>
        </div>
      </div>
    </>
  );
}
