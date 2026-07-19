import apiClient from "./axiosClient";

export const authApi = {
  signup: (payload) => apiClient.post("/auth/signup", payload),
  login: (payload) => apiClient.post("/auth/login", payload),
  logout: (refreshToken) => apiClient.post("/auth/logout", { refresh_token: refreshToken }),
  getMe: () => apiClient.get("/auth/me"),
  verifyEmail: (token) => apiClient.post("/auth/verify-email", { token }),
  resendVerification: (email) => apiClient.post("/auth/resend-verification", { email }),
  forgotPassword: (email) => apiClient.post("/auth/forgot-password", { email }),
  resetPassword: (token, password) =>
    apiClient.post("/auth/reset-password", { token, password }),
  changePassword: (currentPassword, password) =>
    apiClient.post("/auth/change-password", { current_password: currentPassword, password }),
};

export const dashboardApi = {
  getAdminSummary: () => apiClient.get("/admin/dashboard/summary"),
  getStudentSummary: () => apiClient.get("/student/dashboard/summary"),
};
