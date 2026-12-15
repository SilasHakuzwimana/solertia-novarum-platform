// src/api/auth.service.ts
import apiClient from "./client";

export const AuthService = {
  async verifyEmail(email: string, otp: string): Promise<any> {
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

      return response;
    } catch (error: any) {
      console.error("Email verification error:", error);
      return {
        status: 500,
        data: {
          success: false,
          error: error.message || "Network error occurred",
        },
        error: error.message || "Network error occurred",
      };
    }
  },
  // Login - FIXED: Returns the raw response
  async login(email: string, password: string): Promise<any> {
    try {
      const response = await apiClient.fetchWithTimeout("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
        }),
      });

      // Return the FULL response object
      return response;
    } catch (error) {
      console.error("Login error:", error);
      return {
        status: 500,
        data: {
          success: false,
          error: "Network error occurred",
        },
        error: "Network error occurred",
      };
    }
  },

  // Verify OTP - FIXED: Returns the raw response
  async verifyOTP(
    email: string,
    otp: string,
    loginToken: string,
  ): Promise<any> {
    try {
      const response = await apiClient.fetchWithTimeout(
        "/api/auth/verify-otp",
        {
          method: "POST",
          body: JSON.stringify({
            email: email.trim().toLowerCase(),
            otp: otp.trim(),
            loginToken,
          }),
        },
      );

      return response;
    } catch (error: any) {
      console.error("OTP verification error:", error);
      return {
        status: 500,
        data: {
          success: false,
          error: error.message || "Network error occurred",
        },
        error: error.message || "Network error occurred",
      };
    }
  },

  // Resend OTP - FIXED: Returns the raw response
  async resendOTP(email: string, loginToken: string): Promise<any> {
    try {
      const response = await apiClient.fetchWithTimeout(
        "/api/auth/resend-otp",
        {
          method: "POST",
          body: JSON.stringify({
            email: email.trim().toLowerCase(),
            loginToken,
          }),
        },
      );
      return response;
    } catch (error: any) {
      console.error("Resend OTP error:", error);
      return {
        status: 500,
        data: {
          success: false,
          error: error.message || "Network error occurred",
        },
        error: error.message || "Network error occurred",
      };
    }
  },

  // Forgot Password
  async forgotPassword(email: string): Promise<any> {
    try {
      const response = await apiClient.fetchWithTimeout(
        "/api/auth/forgot-password",
        {
          method: "POST",
          body: JSON.stringify({
            email: email.trim().toLowerCase(),
          }),
        },
      );
      return response;
    } catch (error: any) {
      console.error("Forgot password error:", error);
      return {
        status: 500,
        data: {
          success: false,
          error: error.message || "Network error occurred",
        },
        error: error.message || "Network error occurred",
      };
    }
  },

  // Reset Password
  async resetPassword(
    email: string,
    otp: string,
    resetToken: string,
    newPassword: string,
    confirmPassword: string,
  ): Promise<any> {
    try {
      const response = await apiClient.fetchWithTimeout(
        "/api/auth/reset-password",
        {
          method: "POST",
          body: JSON.stringify({
            email: email.trim().toLowerCase(),
            otp: otp.trim(),
            resetToken,
            newPassword,
            confirmPassword,
          }),
        },
      );
      return response;
    } catch (error: any) {
      console.error("Reset password error:", error);
      return {
        status: 500,
        data: {
          success: false,
          error: error.message || "Network error occurred",
        },
        error: error.message || "Network error occurred",
      };
    }
  },

  // Logout
  async logout(): Promise<any> {
    try {
      const response = await apiClient.fetchWithTimeout("/api/auth/logout", {
        method: "POST",
      });
      return response;
    } catch (error: any) {
      console.error("Logout error:", error);
      return {
        status: 500,
        data: {
          success: false,
          error: error.message || "Network error occurred",
        },
        error: error.message || "Network error occurred",
      };
    }
  },

  // Check Session
  async checkSession(): Promise<any> {
    try {
      const response = await apiClient.fetchWithTimeout("/api/auth/check");
      return response;
    } catch (error: any) {
      console.error("Session check error:", error);
      return {
        status: 500,
        data: {
          success: false,
          error: error.message || "Network error occurred",
        },
        error: error.message || "Network error occurred",
      };
    }
  },
};

export default AuthService;
