import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, KeyRound, MailCheck, LogOut } from 'lucide-react';
import { useAuth, mapAuthError } from '../authentication/AuthContext';
import { useToast } from '../components/common/Toast';

export function SettingsPage() {
  const { user, resetPassword, resendVerificationEmail, refreshEmailVerification, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [resetBusy, setResetBusy] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState(false);

  async function handlePasswordReset() {
    if (!user?.email) return;
    setResetBusy(true);
    try {
      await resetPassword(user.email);
      showToast(`Password reset email sent to ${user.email}.`, 'success');
    } catch (err) {
      showToast(mapAuthError(err), 'error');
    } finally {
      setResetBusy(false);
    }
  }

  async function handleSendVerification() {
    setVerifyBusy(true);
    try {
      await resendVerificationEmail();
      showToast('Verification link sent to your email address.', 'success');
    } catch (err) {
      showToast(mapAuthError(err), 'error');
    } finally {
      setVerifyBusy(false);
    }
  }

  async function handleCheckVerification() {
    setVerifyBusy(true);
    try {
      const verified = await refreshEmailVerification();
      showToast(verified ? 'Email verified.' : 'Email is not verified yet.', verified ? 'success' : 'info');
    } catch (err) {
      showToast(mapAuthError(err), 'error');
    } finally {
      setVerifyBusy(false);
    }
  }

  async function handleSignOut() {
    await logout();
    navigate('/login');
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">Settings</h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage your account security, email verification, and session preferences.
        </p>
      </div>

      {/* Email Verification */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <MailCheck className="h-5 w-5 text-indigo-600 mt-0.5 shrink-0" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Email Verification</h2>
            <p className="mt-0.5 text-xs text-slate-600">
              {user?.email} — {user?.emailVerified ? 'Verified' : 'Pending verification'}
            </p>
          </div>
        </div>
        {!user?.emailVerified && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={verifyBusy}
              onClick={() => void handleSendVerification()}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Send Link
            </button>
            <button
              type="button"
              disabled={verifyBusy}
              onClick={() => void handleCheckVerification()}
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              Refresh Status
            </button>
          </div>
        )}
      </div>

      {/* Password Reset */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <KeyRound className="h-5 w-5 text-indigo-600 mt-0.5 shrink-0" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Password Management</h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Receive a secure Firebase Authentication link to set or reset your password.
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={resetBusy || !user?.email}
          onClick={() => void handlePasswordReset()}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          {resetBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Send Reset Email
        </button>
      </div>

      {/* Session Sign Out */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <LogOut className="h-5 w-5 text-rose-600 mt-0.5 shrink-0" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Sign Out</h2>
            <p className="mt-0.5 text-xs text-slate-600">
              End your current StudyMate AI session on this browser.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handleSignOut()}
          className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-medium text-white hover:bg-rose-700 transition-colors whitespace-nowrap shrink-0"
        >
          Logout
        </button>
      </div>
    </div>
  );
}
