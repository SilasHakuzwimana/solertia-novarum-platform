import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';

interface OTPVerificationProps {
  email: string;
  otpTimer: number;
  canResendOTP: boolean;
  loading: boolean;
  error: string;
  onVerify: (otp: string) => Promise<void>;
  onResend: () => Promise<void>;
  onBack: () => void;
}

export const OTPVerification: React.FC<OTPVerificationProps> = ({
  email,
  otpTimer,
  canResendOTP,
  loading,
  error,
  onVerify,
  onResend,
  onBack,
}) => {
  const [otpCode, setOtpCode] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onVerify(otpCode);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-white/80 mb-1">
          Enter OTP Code
        </label>
        <input
          type="text"
          value={otpCode}
          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          className="w-full px-4 py-3 bg-white/5 border border-white/25 rounded-lg text-white text-center text-2xl font-mono tracking-widest focus:outline-none focus:border-azure transition-colors"
          placeholder="000000"
          maxLength={6}
          required
        />
        <p className="text-xs text-white/80 mt-2 text-center">
          OTP sent to {email}
        </p>
      </div>

      <div className="flex items-center justify-between text-xs text-white/80">
        <span>
          {Math.floor(otpTimer / 60)}:{String(otpTimer % 60).padStart(2, '0')} remaining
        </span>
        {canResendOTP ? (
          <button
            type="button"
            onClick={onResend}
            className="text-azure hover:text-azure font-medium"
          >
            Resend OTP
          </button>
        ) : (
          <span>Resend available in {otpTimer}s</span>
        )}
      </div>

      {error && (
        <div className="bg-red-500/20 border border-red-500/50 text-red-200 px-4 py-3 rounded-lg text-sm flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={loading || otpCode.length !== 6}
        className="w-full bg-linear-to-r from-brand to-brand hover:from-teal-500 hover:to-brand text-white font-bold py-3 px-6 rounded-lg transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {loading ? "Verifying..." : "Verify OTP"}
      </button>

      <button
        type="button"
        onClick={onBack}
        className="w-full text-sm text-white/80 hover:text-white/80 transition-colors"
      >
        ← Back to Login
      </button>
    </form>
  );
};
