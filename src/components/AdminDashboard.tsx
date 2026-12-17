import React, { useState, useEffect, useCallback } from "react";
import { Globe, Inbox as InboxIcon, LayoutDashboard, MessageSquareQuote, Package, ReceiptText } from "lucide-react";
import { DashboardHeader } from "./dashboard/DashboardHeader";
import { AuthScreen } from "./dashboard/AuthScreen";
import { Inbox } from "./dashboard/Inbox";
import { WebsiteSettings } from "./dashboard/WebsiteSettings";
import { ProductsManager } from "./dashboard/ProductsManager";
import { StoriesManager } from "./dashboard/StoriesManager";
import { OrdersManager } from "./dashboard/OrdersManager";
import { StatsCards } from "./dashboard/StatsCards";
import { AuthService } from "../api/auth.service";
import { AdminService } from "../api/admin.service";
import type { Partnership, Application, DashboardStats, Lead, LoginStep, Reply } from "../types";
import AnnouncementEditor from "./dashboard/AnnouncementEditor";

// Pulls in the PDF and Excel libraries, so it loads on demand
const ReportingPanel = React.lazy(() => import("./ReportingPanel"));

const TABS = [
  { key: "inbox" as const, label: "Inbox", icon: InboxIcon },
  { key: "overview" as const, label: "Overview and announcement", icon: LayoutDashboard },
  { key: "orders" as const, label: "Orders and licences", icon: ReceiptText },
  { key: "products" as const, label: "Products", icon: Package },
  { key: "stories" as const, label: "Client stories", icon: MessageSquareQuote },
  { key: "site" as const, label: "Website", icon: Globe },
];
const REFRESH_MS = 60_000;

const AdminDashboard: React.FC = () => {
  // ==============================================
  // AUTH STATE
  // ==============================================
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [auth, setAuth] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ==============================================
  // DASHBOARD DATA
  // ==============================================
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [partnerships, setPartnerships] = useState<Partnership[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [replies, setReplies] = useState<Reply[]>([]);

  // ==============================================
  // UI STATE
  // ==============================================
  const [activeTab, setActiveTab] = useState<(typeof TABS)[number]["key"]>("inbox");
  const [showReporting, setShowReporting] = useState(false);

  // ==============================================
  // LOGIN STATE
  // ==============================================
  const [loginStep, setLoginStep] = useState<LoginStep>("login");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginError, setLoginError] = useState("");
  const [otpError, setOtpError] = useState("");
  const [resetError, setResetError] = useState("");
  const [loginToken, setLoginToken] = useState("");
  const [email, setEmail] = useState("");
  const [otpTimer, setOtpTimer] = useState(600);
  const [canResendOTP, setCanResendOTP] = useState(false);
  const [resetSuccess, setResetSuccess] = useState(false);
  const [resetToken, setResetToken] = useState<string>("");
  const [resetEmail, setResetEmail] = useState<string>("");

  // ==============================================
  // LIFECYCLE EFFECTS
  // ==============================================

  // The session is in a cookie that scripts cannot read, so the server says who is signed in
  useEffect(() => {
    localStorage.removeItem("adminAuth"); // left by earlier versions
    void checkAuth();
  }, []);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const emailParam = urlParams.get("email");
    if (emailParam) {
      setLoginEmail(emailParam);
      setLoginError("");
    }
  }, []);

  // OTP Timer
  useEffect(() => {
    if (loginStep === "otp" && otpTimer > 0) {
      const timer = setInterval(() => {
        setOtpTimer((prev) => {
          if (prev <= 1) {
            setCanResendOTP(true);
            clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [loginStep, otpTimer]);

  // ==============================================
  // AUTH HANDLERS
  // ==============================================

  const checkAuth = async () => {
    try {
      const response = await AuthService.checkSession();
      if (
response.status === 200 && response.data?.success
      ) {
        setAuth({ user: response.data.user });
        setIsAuthenticated(true);
        await fetchDashboardData();
      } else {
        setAuth(null);
        setIsAuthenticated(false);
      }
    } catch (error) {
      console.error("Auth check failed:", error);
      setAuth(null);
      setIsAuthenticated(false);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (email: string, password: string) => {
    setLoginError("");
    setLoading(true);
    try {
      const response = await AuthService.login(email, password);

      if (response.status === 200 && response.data?.success) {
        setLoginStep("otp");
        setLoginToken(response.data.loginToken);
        setEmail(response.data.email);
        setOtpTimer(response.data.expiresIn || 600);
        setCanResendOTP(false);
      } else if (
        response.status === 403 &&
        response.data?.requiresVerification
      ) {
        // Account not verified - redirect to verification
        setLoginError(
          response.data?.error ||
            "Account not verified. Please verify your email.",
        );
        setTimeout(() => {
          window.location.href = `/verify-email?email=${encodeURIComponent(email)}`;
        }, 2000);
      } else {
        setLoginError(response.data?.error || "Invalid credentials");
      }
    } catch (error) {
      setLoginError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async (otp: string) => {
    setOtpError("");
    setLoading(true);
    try {
      const response = await AuthService.verifyOTP(email, otp, loginToken);
      if (response.status === 200 && response.data?.success) {
        const authData = {
          user: response.data.user,
        };
        setAuth(authData);
        setIsAuthenticated(true);
        setLoginStep("login");
        await fetchDashboardData();
      } else {
        setOtpError(response.data?.error || "Invalid OTP");
      }
    } catch (error) {
      setOtpError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleResendOTP = async () => {
    setLoading(true);
    setOtpError("");
    try {
      const response = await AuthService.resendOTP(email, loginToken);
      if (response.status === 200 && response.data?.success) {
        setLoginToken(response.data.loginToken);
        setOtpTimer(response.data.expiresIn || 600);
        setCanResendOTP(false);
      } else {
        setOtpError(response.data?.error || "Failed to resend OTP");
      }
    } catch (error) {
      setOtpError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (email: string) => {
    setResetError("");
    setLoading(true);
    try {
      const response = await AuthService.forgotPassword(email);

      if (response.status === 200 && response.data?.success) {
        const resetToken = response.data.resetToken;
        const resetEmail = response.data.email;
        const expiresIn = response.data.expiresIn || 600;

        localStorage.setItem("resetToken", resetToken);
        localStorage.setItem("resetEmail", resetEmail);
        localStorage.setItem(
          "resetExpires",
          String(Date.now() + expiresIn * 1000),
        );
        localStorage.setItem("lastResetEmail", email);

        setResetToken(resetToken);
        setResetEmail(resetEmail);

        setLoginStep("reset-password");
        setEmail(email);
        setResetSuccess(false);
        setResetError("");
      } else {
        setResetError(response.data?.error || "Failed to send reset email");
        throw new Error(response.error || "Failed to send reset email");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (
    otp: string,
    newPassword: string,
    confirmPassword: string,
  ) => {
    setResetError("");
    setLoading(true);

    if (newPassword !== confirmPassword) {
      setResetError("Passwords do not match");
      setLoading(false);
      return;
    }

    if (newPassword.length < 8) {
      setResetError("Password must be at least 8 characters");
      setLoading(false);
      return;
    }

    try {
      const resetToken = localStorage.getItem("resetToken");
      const resetEmail = localStorage.getItem("resetEmail");
      
      if (!resetToken || !resetEmail) {
        setResetError("Reset session expired. Please request a new reset.");
        setLoading(false);
        setLoginStep("forgot-password");
        return;
      }

      const response = await AuthService.resetPassword(
        resetEmail,
        otp,
        resetToken,
        newPassword,
        confirmPassword,
      );

      if (response.status === 200 && response.data?.success) {
        setResetSuccess(true);

        localStorage.removeItem("resetToken");
        localStorage.removeItem("resetEmail");
        localStorage.removeItem("resetExpires");

        setTimeout(() => {
          setLoginStep("login");
          setResetSuccess(false);
          setEmail("");
        }, 3000);
      } else {
        setResetError(response.data?.error || "Failed to reset password");
      }
    } catch (error: any) {
      console.error("❌ AdminDashboard - Reset password error:", error);
      setResetError(
        error.response?.data?.error || "Network error. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    if (auth) {
      try {
        await AuthService.logout();
      } catch (error) {
        console.error("Logout error:", error);
      }
    }
    localStorage.removeItem("resetToken");
    localStorage.removeItem("resetEmail");
    localStorage.removeItem("resetExpires");
    setAuth(null);
    setIsAuthenticated(false);
    setStats(null);
    setPartnerships([]);
    setApplications([]);
    setLeads([]);
    setReplies([]);
    setLoginStep("login");
  };

  const handleBackToLogin = () => {
    setLoginStep("login");
    setLoginError("");
    setOtpError("");
    setResetError("");
    setResetSuccess(false);
    localStorage.removeItem("resetToken");
    localStorage.removeItem("resetEmail");
    localStorage.removeItem("resetExpires");
  };

  const handleGoToForgotPassword = () => {
    setLoginStep("forgot-password");
    setResetError("");
  };

  // ==============================================
  // DASHBOARD DATA HANDLERS
  // ==============================================

  const fetchDashboardData = async () => {
    try {
      const [statsRes, partnershipsRes, applicationsRes, leadsRes, repliesRes] = await Promise.all([
        AdminService.getStats(),
        AdminService.getPartnerships(),
        AdminService.getApplications(),
        AdminService.getLeads(),
        AdminService.getReplies(),
      ]);

      const results = [statsRes, partnershipsRes, applicationsRes, leadsRes, repliesRes];
      if (results.some((r) => r.status === 401)) {
        setAuth(null);
        setIsAuthenticated(false);
        setLoginError("Your session has expired. Please sign in again.");
        return;
      }
      setError(
        results.every((r) => r.status === 200)
          ? null
          : "Some data could not be loaded. Use refresh to try again.",
      );
      if (leadsRes.data?.success) setLeads(leadsRes.data.data);
      if (repliesRes.data?.success) setReplies(repliesRes.data.data);

      if (statsRes.status === 200 && statsRes.data?.success) {
        setStats(statsRes.data.data);
      }
      if (partnershipsRes.status === 200 && partnershipsRes.data?.success) {
        setPartnerships(partnershipsRes.data.data);
      }
      if (applicationsRes.status === 200 && applicationsRes.data?.success) {
        setApplications(applicationsRes.data.data);
      }
    } catch (error) {
      console.error("Failed to fetch dashboard data:", error);
      setError("Failed to load dashboard data");
    }
  };

  const refreshData = async () => {
    if (auth) {
      setLoading(true);
      await fetchDashboardData();
      setLoading(false);
    }
  };

  // New enquiries appear by themselves while the dashboard is open and visible
  useEffect(() => {
    if (!isAuthenticated || !auth) return;
    const timer = setInterval(() => {
      if (!document.hidden) void fetchDashboardData();
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [isAuthenticated, auth]);

  // ==============================================
  // RENDER - AUTH SCREEN (Not Authenticated)
  // ==============================================

  if (!isAuthenticated) {
    return (
      <AuthScreen
        step={loginStep}
        loading={loading}
        loginError={loginError}
        loginEmail={loginEmail}
        otpError={otpError}
        resetError={resetError}
        email={email}
        otpTimer={otpTimer}
        canResendOTP={canResendOTP}
        resetSuccess={resetSuccess}
        onLogin={handleLogin}
        onVerifyOTP={handleVerifyOTP}
        onResendOTP={handleResendOTP}
        onForgotPassword={handleForgotPassword}
        onResetPassword={handleResetPassword}
        onBackToLogin={handleBackToLogin}
        onGoToForgotPassword={handleGoToForgotPassword}
              />
    );
  }

  // ==============================================
  // RENDER - DASHBOARD (Authenticated)
  // ==============================================

  return (
    <div className="min-h-screen bg-mist text-ink">
      <DashboardHeader
        username={auth?.user?.email || auth?.user?.username || "Admin"}
        onRefresh={refreshData}
        onLogout={handleLogout}
        onReports={() => setShowReporting(true)}
        loading={loading}
      />

      <main className="mx-auto max-w-[90rem] px-4 py-5 sm:px-6">
        <nav aria-label="Dashboard" className="mb-4 flex gap-5 overflow-x-auto border-b border-line">
          {TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              aria-current={activeTab === key ? "page" : undefined}
              className="inline-flex min-h-12 shrink-0 items-center gap-2 border-b-3 border-transparent font-semibold text-body hover:text-ink aria-[current=page]:border-spark aria-[current=page]:text-ink"
            >
              <Icon className="size-5" aria-hidden="true" />
              {label}
            </button>
          ))}
        </nav>

        {error && (
          <p role="alert" className="mb-4 rounded-lg bg-red-50 p-4 font-semibold text-red-800">
            {error}
          </p>
        )}

        {activeTab === "inbox" ? (
          <Inbox
            partnerships={partnerships}
            applications={applications}
            leads={leads}
            replies={replies}
            reload={() => fetchDashboardData()}
          />
        ) : activeTab === "site" ? (
          <WebsiteSettings />
        ) : activeTab === "orders" ? (
          <OrdersManager />
        ) : activeTab === "products" ? (
          <ProductsManager />
        ) : activeTab === "stories" ? (
          <StoriesManager />
        ) : (
          <div className="space-y-6">
            {stats && <StatsCards stats={stats} />}
            <AnnouncementEditor onUpdate={refreshData} />
          </div>
        )}
      </main>

      {/* ============================================== */}
      {/* REPORTING PANEL */}
      {/* ============================================== */}
      {showReporting && (
        <React.Suspense fallback={null}>
        <ReportingPanel
          data={{ partnerships, applications }}
          onClose={() => setShowReporting(false)}
          onRefresh={refreshData}
          isLoading={loading}
          adminEmail={auth?.user?.email || ""}
        />
        </React.Suspense>
      )}
    </div>
  );
};

export default AdminDashboard;
