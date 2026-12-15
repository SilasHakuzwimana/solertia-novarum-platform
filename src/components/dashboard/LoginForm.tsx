import React, { useState, useEffect } from "react";
import { Eye, EyeOff, AlertTriangle, Check, Mail, Lock } from "lucide-react";
import { LoginFormProps } from "../../types";
import { useEmail } from "./useEmail";

export const LoginForm: React.FC<LoginFormProps> = ({
  onLogin,
  onForgotPassword,
  loading,
  error,
  initialEmail = "",
}) => {
  const [showPassword, setShowPassword] = useState(false);
  const email = useEmail(initialEmail);
  const [loginPassword, setLoginPassword] = useState("");
  const verified =
    new URLSearchParams(window.location.search).get("verified") === "true";

  useEffect(() => {
    if (initialEmail) email.set(initialEmail);
  }, [initialEmail]);

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (email.check()) onLogin(email.value, loginPassword);
  };

  return (
    <form noValidate onSubmit={handleLoginSubmit} className="space-y-4">
      {error && (
        <div className="bg-red-500/20 border border-red-500/50 text-red-200 px-4 py-3 rounded-lg text-sm flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* ✅ Show success message when returning from verification */}
      {verified && !error && (
        <div className="bg-green-500/20 border border-green-500/50 text-green-200 px-4 py-3 rounded-lg text-sm flex items-start gap-2">
          <Check className="w-4 h-4 shrink-0 mt-0.5" />
          <span>Email verified. Please sign in.</span>
        </div>
      )}

      <div>
        <label className="block text-sm font-medium text-white/80 mb-1">
          Email Address
        </label>
        <div className="relative">
          <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-white/80" />
          <input
            {...email.field}
            aria-label="Email address"
            autoComplete="username"
            className="w-full pl-10 pr-4 py-3 bg-white/5 border border-white/25 aria-[invalid=true]:border-red-400 rounded-lg text-white placeholder-white/60 focus:outline-none focus:border-azure transition-colors"
            placeholder="admin@solertianovarum.com"
            required
          />
        </div>
        {email.note("text-red-200")}
      </div>

      <div>
        <label className="block text-sm font-medium text-white/80 mb-1">
          Password
        </label>
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-white/80" />
          <input
            type={showPassword ? "text" : "password"}
            aria-label="Password"
            autoComplete="current-password"
            value={loginPassword}
            onChange={(e) => setLoginPassword(e.target.value)}
            className="w-full pl-10 pr-12 py-3 bg-white/5 border border-white/25 rounded-lg text-white placeholder-white/60 focus:outline-none focus:border-azure transition-colors"
            placeholder="Enter your password"
            required
          />
          <button
            type="button"
            aria-label={showPassword ? "Hide password" : "Show password"}
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-1.5 top-1/2 transform -translate-y-1/2 p-2 text-white/80 hover:text-white transition-colors"
          >
            {showPassword ? (
              <EyeOff className="w-5 h-5" />
            ) : (
              <Eye className="w-5 h-5" />
            )}
          </button>
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full bg-linear-to-r from-brand to-brand hover:from-teal-500 hover:to-brand text-white font-bold py-3 px-6 rounded-lg transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {loading ? "Logging in..." : "Login"}
      </button>

      <div className="flex justify-between items-center mt-4">
        <button
          type="button"
          onClick={onForgotPassword}
          className="text-sm text-white/80 hover:text-white/80 transition-colors"
        >
          Forgot Password?
        </button>
        <a
          href="/register"
          className="text-sm text-white/80 hover:text-white/80 transition-colors"
        >
          I have an invite code
        </a>
      </div>
    </form>
  );
};
