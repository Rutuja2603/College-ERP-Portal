import { createContext, useCallback, useEffect, useState } from "react";
import { authApi } from "../api/authApi";
import { tokenStorage } from "../api/axiosClient";

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadCurrentUser = useCallback(async () => {
    const token = tokenStorage.getAccessToken();
    if (!token) {
      setUser(null);
      setIsLoading(false);
      return;
    }
    try {
      const { data } = await authApi.getMe();
      setUser(data);
    } catch {
      tokenStorage.clear();
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCurrentUser();
  }, [loadCurrentUser]);

  const login = async (email, password) => {
    const { data } = await authApi.login({ email, password });
    tokenStorage.setTokens(data.tokens.access_token, data.tokens.refresh_token);
    setUser(data.user);
    return data.user;
  };

  const signup = async (fullName, email, password) => {
    const { data } = await authApi.signup({
      full_name: fullName,
      email,
      password,
      role: "student",
    });
    return data;
  };

  const logout = async () => {
    const refreshToken = tokenStorage.getRefreshToken();
    try {
      if (refreshToken) await authApi.logout(refreshToken);
    } catch {
      // ignore - logout should always succeed client-side
    }
    tokenStorage.clear();
    setUser(null);
  };

  const value = {
    user,
    isAuthenticated: !!user,
    isLoading,
    login,
    signup,
    logout,
    refreshUser: loadCurrentUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
