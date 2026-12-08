import React, { useState } from 'react';
import { CheckCircle2, Database, Monitor, ShieldCheck, Smartphone } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthLoginGateProps {
  selectedPhoneMode: boolean;
  onSelectMode: (phoneMode: boolean) => void;
}

export function AuthLoginGate({ selectedPhoneMode, onSelectMode }: AuthLoginGateProps) {
  const { signInCloud } = useApp();
  const [signingIn, setSigningIn] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setSigningIn(true);
    try {
      await signInCloud();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not complete Google Sign-In. Please allow popups and try again.'
      );
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F8] dark:bg-[#0B1120] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden">
        {/* Brand Top Header */}
        <div className="bg-[#0052CC] text-white px-6 py-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-white/15 backdrop-blur-xs font-display font-bold text-lg flex items-center justify-center">
                IS
              </div>
              <div>
                <h1 className="text-lg font-bold leading-tight">IIFL Samasta Finance</h1>
                <p className="text-xs text-blue-100 mt-0.5">
                  Web Dashboard &amp; Mobile Field App
                </p>
              </div>
            </div>
            <PWAInstallButton compact />
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Staff Sign In Required
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Sign in with your Google account to open the Web Dashboard or Mobile Phone App and save all branches, customers, payments, and visits permanently in the cloud database.
            </p>
          </div>

          {/* Choose Web or Mobile App before signing in */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Choose where to open after login
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onSelectMode(false)}
                className={`p-3 rounded-xl border text-left transition-all ${
                  !selectedPhoneMode
                    ? 'border-[#0052CC] bg-blue-50/70 dark:bg-blue-950/40'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Monitor
                  className={`w-5 h-5 mb-1.5 ${
                    !selectedPhoneMode ? 'text-[#0052CC] dark:text-blue-400' : 'text-slate-400'
                  }`}
                />
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  Web Dashboard
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  For HO, ZH, SH, BM &amp; CM
                </div>
              </button>

              <button
                type="button"
                onClick={() => onSelectMode(true)}
                className={`p-3 rounded-xl border text-left transition-all ${
                  selectedPhoneMode
                    ? 'border-[#0052CC] bg-blue-50/70 dark:bg-blue-950/40'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Smartphone
                  className={`w-5 h-5 mb-1.5 ${
                    selectedPhoneMode ? 'text-[#0052CC] dark:text-blue-400' : 'text-slate-400'
                  }`}
                />
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  Mobile Phone App
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  For Field Officers (RO/CO)
                </div>
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 p-3 text-xs text-[#DE350B] dark:text-red-300">
              {errorMsg}
            </div>
          )}

          {/* Real Firebase Google Sign-In Button */}
          <button
            type="button"
            disabled={signingIn}
            onClick={handleGoogleSignIn}
            className="w-full py-3.5 px-4 rounded-xl bg-[#0052CC] hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2.5 shadow-sm transition-colors"
          >
            <svg className="w-4 h-4 bg-white rounded-full p-0.5 shrink-0" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            <span>
              {signingIn
                ? 'Signing in...'
                : `Sign in with Google (${selectedPhoneMode ? 'Mobile App' : 'Web Dashboard'})`}
            </span>
          </button>

          {/* Simple plain-English assurance bullets */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 text-[11px] text-slate-600 dark:text-slate-400">
            <div className="flex items-center gap-2">
              <Database className="w-3.5 h-3.5 text-[#36B37E] shrink-0" />
              <span>Branches, customers, payments &amp; visits save permanently in Firebase</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0052CC] shrink-0" />
              <span>Protected with Google Login &amp; verified role security rules</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#36B37E] shrink-0" />
              <span>Same login works seamlessly across Web Dashboard and Phone App</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
