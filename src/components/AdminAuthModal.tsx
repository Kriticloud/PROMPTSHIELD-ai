import React, { useEffect, useState } from 'react';
import { AlertCircle, Loader2, Lock, ShieldCheck, X } from 'lucide-react';
import {
  claimAdminPasscodeRequest,
  fetchAdminAuthStatus,
  loginAdminPasscodeRequest,
  type AdminAuthStatus,
} from '../services/api';

interface AdminAuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: () => void;
}

export function AdminAuthModal({ open, onClose, onAuthenticated }: AdminAuthModalProps) {
  const [status, setStatus] = useState<AdminAuthStatus | null>(null);
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setPasscode('');
    setConfirmPasscode('');
    setError(null);
    setLoadingStatus(true);
    void fetchAdminAuthStatus()
      .then(setStatus)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to query admin status.'))
      .finally(() => setLoadingStatus(false));
  }, [open]);

  if (!open) return null;

  const needsClaim = status ? !status.claimed : false;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (needsClaim) {
      if (passcode.trim().length < 8) {
        setError('Passcode must be at least 8 characters.');
        return;
      }
      if (passcode !== confirmPasscode) {
        setError('Passcodes do not match.');
        return;
      }
    } else if (!passcode) {
      setError('Enter the administrative passcode.');
      return;
    }

    setSubmitting(true);
    try {
      if (needsClaim) {
        await claimAdminPasscodeRequest(passcode);
      } else {
        await loginAdminPasscodeRequest(passcode);
      }
      onAuthenticated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#071120]/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-auth-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#0B192C] text-white flex items-center justify-center">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h2 id="admin-auth-title" className="text-sm font-semibold text-[#0B192C]">
                {needsClaim ? 'Initialize Gateway Admin Access' : 'Administrative Authentication'}
              </h2>
              <p className="text-[11px] text-slate-500">
                Required for policy updates and dataset mutations
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication dialog"
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {loadingStatus ? (
            <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Checking gateway authorization status...</span>
            </div>
          ) : (
            <>
              <p className="text-xs text-slate-600 leading-relaxed">
                {needsClaim
                  ? 'No administrative passcode has been claimed yet. Create an operator passcode (minimum 8 characters) to unlock policy configuration and dataset controls.'
                  : 'Enter your gateway administrative passcode to authorize policy and dataset modifications for this session.'}
              </p>

              <div>
                <label
                  htmlFor="admin-passcode-input"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  {needsClaim ? 'New Admin Passcode' : 'Admin Passcode'}
                </label>
                <input
                  id="admin-passcode-input"
                  type="password"
                  autoComplete={needsClaim ? 'new-password' : 'current-password'}
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-[#0B192C] focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              {needsClaim && (
                <div>
                  <label
                    htmlFor="admin-passcode-confirm"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Confirm Passcode
                  </label>
                  <input
                    id="admin-passcode-confirm"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPasscode}
                    onChange={(e) => setConfirmPasscode(e.target.value)}
                    placeholder="Re-enter passcode"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-[#0B192C] focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-md border border-red-200 bg-red-50 px-3 py-2 flex items-center gap-2 text-xs text-red-800"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Verifying...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>{needsClaim ? 'Claim & Unlock' : 'Unlock Session'}</span>
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
