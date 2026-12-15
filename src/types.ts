export interface Partnership {
  id: number;
  company_name: string;
  contact_name: string;
  email: string;
  phone?: string | null;
  locale?: string;
  timeline?: string | null;
  project_scope: string;
  budget_range: string;
  selected_services: string[];
  created_at: string;
  status?: string;
  notes?: string;
}

export interface Application {
  id: number;
  full_name: string;
  email: string;
  phone?: string | null;
  locale?: string;
  placement?: string | null;
  track_id: string;
  education_level: string;
  institution: string;
  experience_level: string;
  statement: string;
  created_at: string;
  status?: string;
  notes?: string;
}

export interface Lead {
  id: number;
  kind: "contact" | "product" | "career";
  product: string | null;
  full_name: string;
  email: string;
  phone: string | null;
  locale?: string;
  organization: string | null;
  role: string | null;
  subject: string | null;
  message: string | null;
  link?: string | null;
  created_at: string;
  status?: string;
  notes?: string;
}

export interface DashboardStats {
  pending: number;
  total: {
    leads: number;
    partnerships: number;
    applications: number;
  };
  today: {
    leads: number;
    partnerships: number;
    applications: number;
  };
  recent: {
    partnerships: Partnership[];
    applications: Application[];
  };
}

/** An email sent from the dashboard inbox. */
export interface Reply {
  id: number;
  resource: "partnerships" | "applications" | "leads" | null;
  record_id: number | null;
  to_email: string;
  subject: string;
  body: string;
  sent_by: string | null;
  created_at: string;
}

export type LoginStep =
  | "login"
  | "otp"
  | "forgot-password"
  | "reset-password"
  | "verify-email";

export interface AuthScreenProps {
  step: LoginStep;
  loading: boolean;
  loginError: string;
  otpError: string;
  resetError: string;
  email: string;
  loginEmail: string;
  otpTimer: number;
  canResendOTP: boolean;
  resetSuccess: boolean;
  onLogin: (email: string, password: string) => Promise<void>;
  onVerifyOTP: (otp: string) => Promise<void>;
  onResendOTP: () => Promise<void>;
  onForgotPassword: (email: string) => Promise<void>;
  onResetPassword: (
    otp: string,
    newPassword: string,
    confirmPassword: string,
  ) => Promise<void>;
  onBackToLogin: () => void;
  onGoToForgotPassword: () => void;
}

export interface LoginFormProps {
  onLogin: (email: string, password: string) => Promise<void>;
  onForgotPassword: () => void;
  loading: boolean;
  error: string;
  initialEmail?: string;
}

export interface ForgotPasswordProps {
  loading: boolean;
  error: string;
  onReset: (email: string) => Promise<void>;
  onBack: () => void;
}

export interface ResetPasswordProps {
  loading: boolean;
  error: string;
  success: boolean;
  onReset: (
    otp: string,
    newPassword: string,
    confirmPassword: string,
  ) => Promise<void>;
  onBack: () => void;
}
