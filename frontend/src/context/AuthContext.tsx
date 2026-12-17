import React, { createContext, useContext, useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import type { User } from "../types";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithOtp: (email: string, otp: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("playschool_token");
    if (!token) {
      setLoading(false);
      return;
    }
    apiRequest<User>("/auth/me")
      .then((me) => setUser(me))
      .catch(() => localStorage.removeItem("playschool_token"))
      .finally(() => setLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
    const res = await apiRequest<{ access_token: string; user: User }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    localStorage.setItem("playschool_token", res.access_token);
    setUser(res.user);
  };

  const loginWithOtp = async (email: string, otp: string) => {
    const res = await apiRequest<{ access_token: string; user: User }>("/auth/otp/verify-login", {
      method: "POST",
      body: JSON.stringify({ email, otp }),
    });
    localStorage.setItem("playschool_token", res.access_token);
    setUser(res.user);
  };

  const logout = () => {
    localStorage.removeItem("playschool_token");
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, loginWithOtp, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
