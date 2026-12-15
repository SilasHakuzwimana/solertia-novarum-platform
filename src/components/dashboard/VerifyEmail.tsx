// src/components/VerifyEmail.tsx
import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import {
  Mail,
  CheckCircle,
  AlertCircle,
  Loader2,
  ArrowLeft,
  Shield,
} from "lucide-react";
import { apiClient } from "../../api/client";
import { useEmail } from "./useEmail";

interface VerifyEmailProps {
  onVerificationComplete?: () => void;
}

const VerifyEmail: React.FC<VerifyEmailProps> = ({
  onVerificationComplete,
}) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const address = useEmail();
  const email = address.value;
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendSuccess, setResendSuccess] = useState<string | null>(null);

  useEffect(() => {
    const emailParam = searchParams.get("email");
    if (emailParam) {
      address.set(emailParam);
    }
  }, [searchParams]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!address.check()) return;
    if (!otp) {
      setError("Enter the code from the email.");
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await apiClient.fetchWithTimeout(
        "/api/auth/verify-email",
        {
          method: "POST",
          body: JSON.stringify({
            email: email.trim().toLowerCase(),
            otp: otp.trim(),
          }),
        },
      );

      const responseData = response.data as any;

      if (response.status === 200 && responseData?.success) {
        setSuccess(
          responseData?.message ||
            "Email verified successfully! You can now login.",
        );
        setTimeout(() => {
          if (onVerificationComplete) {
            onVerificationComplete();
          }
          window.location.href = `/admin?email=${encodeURIComponent(email)}&verified=true`;
        }, 3000);
      } else if (response.status === 401) {
        setError(
          responseData?.error ||
            "Invalid or expired OTP. Please request a new one.",
        );
      } else {
        setError(
          responseData?.error || "Verification failed. Please try again.",
        );
      }
    } catch (err) {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleResendOTP = async () => {
    if (!address.check()) return;

    setResendLoading(true);
    setResendSuccess(null);
    setError(null);

    try {
      const response = await apiClient.fetchWithTimeout(
        "/api/auth/resend-verification",
        {
          method: "POST",
          body: JSON.stringify({
            email: email.trim().toLowerCase(),
          }),
        },
      );

      const responseData = response.data as any;

      if (response.status === 200 && responseData?.success) {
        setResendSuccess(
          responseData?.message || "New verification OTP sent to your email!",
        );
        setTimeout(() => setResendSuccess(null), 5000);
      } else {
        setError(responseData?.error || "Failed to resend OTP");
      }
    } catch (err) {
      setError("Network error. Please try again.");
    } finally {
      setResendLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-linear-to-br from-deep via-deep to-[#10264f] flex items-center justify-center p-4">
      <div className="bg-white/10 backdrop-blur-xl rounded-2xl p-8 max-w-md w-full border border-white/25 shadow-2xl">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-linear-to-br from-brand to-brand rounded-2xl mx-auto flex items-center justify-center mb-4">
            <Mail className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white">Verify Your Email</h1>
          <p className="text-white/80 text-sm mt-1">
            Enter the OTP sent to your email address
          </p>
        </div>

        {/* Success Message */}
        {success && (
          <div className="bg-green-500/20 border border-green-500/50 text-green-200 px-4 py-3 rounded-lg mb-6 text-sm flex items-start gap-2">
            <CheckCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">Verification Successful!</p>
              <p className="text-sm">{success}</p>
              <p className="text-xs text-green-300 mt-1">
                Redirecting to login...
              </p>
            </div>
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="bg-red-500/20 border border-red-500/50 text-red-200 px-4 py-3 rounded-lg mb-6 text-sm flex items-start gap-2">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Resend Success */}
        {resendSuccess && (
          <div className="bg-green-500/20 border border-green-500/50 text-green-200 px-4 py-3 rounded-lg mb-6 text-sm flex items-start gap-2">
            <CheckCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{resendSuccess}</span>
          </div>
        )}

        <form noValidate onSubmit={handleVerify} className="space-y-4">
          {/* Email */}
          <div>
            <label className="block text-sm font-medium text-white/80 mb-1">
              Email Address *
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-white/80" />
              <input
                {...address.field}
                aria-label="Email address"
                autoComplete="email"
                placeholder="you@example.com"
                className="w-full pl-10 pr-4 py-3 bg-white/5 border border-white/25 aria-[invalid=true]:border-red-400 rounded-lg text-white placeholder-white/60 focus:outline-none focus:border-azure transition-colors"
                required
              />
            </div>
            {address.note("text-red-200")}
          </div>

          {/* OTP */}
          <div>
            <label className="block text-sm font-medium text-white/80 mb-1">
              OTP Code *
            </label>
            <div className="relative">
              <input
                type="text"
                value={otp}
                onChange={(e) =>
                  setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="Enter 6-digit OTP"
                className="w-full pl-10 pr-4 py-3 bg-white/5 border border-white/25 rounded-lg text-white placeholder-white/60 focus:outline-none focus:border-azure transition-colors text-center text-xl tracking-widest font-mono"
                maxLength={6}
                required
              />
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <div className="w-1 h-6 bg-teal-500/30 rounded-full"></div>
              </div>
            </div>
            <p className="text-xs text-white/80 mt-1">
              Enter the 6-digit code sent to your email
            </p>
          </div>

          {/* Verify Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-linear-to-r from-brand to-brand hover:from-teal-500 hover:to-brand text-white font-bold py-3 px-6 rounded-lg transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin" />
                Verifying...
              </span>
            ) : (
              "Verify Email"
            )}
          </button>
        </form>

        {/* Resend OTP */}
        <div className="text-center mt-4">
          <button
            onClick={handleResendOTP}
            disabled={resendLoading || !email}
            className="text-sm text-white/80 hover:text-white/80 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {resendLoading ? (
              <span className="flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Sending...
              </span>
            ) : (
              "Resend OTP"
            )}
          </button>
        </div>

        {/* Back to Login Link */}
        <div className="mt-6 text-center border-t border-white/25 pt-6">
          <Link
            to="/admin"
            className="text-sm text-white/80 hover:text-white/80 transition-colors inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
};

export default VerifyEmail;
