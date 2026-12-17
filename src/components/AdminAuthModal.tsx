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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-auth-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md ps-card border border-[#d4af6a]/30 rounded-xl shadow-[0_24px_60px_rgba(0,0,0,0.9)] overflow-hidden text-zinc-100">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#d4af6a]/20 bg-[#0d0f13]/90">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#1d2028] border border-[#d4af6a]/40 text-[#e5c787] flex items-center justify-center">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h2 id="admin-auth-title" className="text-sm font-semibold text-[#f5e2ba]">
                {needsClaim ? 'Initialize Gateway Admin' : 'Administrator Authorization'}
              </h2>
              <p className="text-xs text-zinc-400">
                Required for policy updates and dataset mutations
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication dialog"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#1e212a] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {loadingStatus ? (
            <div className="py-6 flex items-center justify-center gap-2 text-xs text-zinc-400">
              <Loader2 className="w-4 h-4 animate-spin text-[#e5c787]" />
              <span>Checking gateway authorization status...</span>
            </div>
          ) : (
            <>
              <p className="text-xs text-zinc-300 leading-relaxed">
                {needsClaim
                  ? 'No administrative passcode has been claimed yet. Create an operator passcode (minimum 8 characters) to unlock policy configuration and dataset controls.'
                  : 'Enter your gateway administrative passcode to authorize policy and dataset modifications for this session.'}
              </p>

              <div>
                <label
                  htmlFor="admin-passcode-input"
                  className="block text-xs font-medium text-zinc-300 mb-1.5"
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
                  className="w-full rounded-lg border border-[#323642] bg-[#090a0d] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[#d4af6a]/70 focus:ring-2 focus:ring-[#d4af6a]/20"
                />
              </div>

              {needsClaim && (
                <div>
                  <label
                    htmlFor="admin-passcode-confirm"
                    className="block text-xs font-medium text-zinc-300 mb-1.5"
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
                    className="w-full rounded-lg border border-[#323642] bg-[#090a0d] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[#d4af6a]/70 focus:ring-2 focus:ring-[#d4af6a]/20"
                  />
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-500/35 bg-red-500/12 px-3 py-2 flex items-center gap-2 text-xs text-red-200"
                >
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="ps-btn-secondary px-4 py-2 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="ps-btn-primary px-4 py-2 text-xs disabled:opacity-60"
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
