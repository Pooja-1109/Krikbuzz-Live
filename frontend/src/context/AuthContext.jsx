import { createContext, useContext, useEffect, useState } from "react";
import { fetchCurrentUser, loginUser, signupUser } from "../services/api.js";

const TOKEN_STORAGE_KEY = "krikbuzz_token";

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => {
    try {
      return localStorage.getItem(TOKEN_STORAGE_KEY) || null;
    } catch {
      return null;
    }
  });
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(token));

  function persistToken(nextToken) {
    setToken(nextToken);
    try {
      if (nextToken) {
        localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
      } else {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }

  useEffect(() => {
    if (!token) {
      setUser(null);
      setLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    setLoading(true);

    fetchCurrentUser(token, controller.signal)
      .then((data) => {
        setUser(data.user);
      })
      .catch((err) => {
        if (err.name === "AbortError") return;
        if (err.status === 401) {
          persistToken(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [token]);

  async function login(credentials) {
    const data = await loginUser(credentials);
    persistToken(data.token);
    setUser(data.user);
    return data.user;
  }

  async function signup(details) {
    const data = await signupUser(details);
    persistToken(data.token);
    setUser(data.user);
    return data.user;
  }

  function logout() {
    persistToken(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{ user, token, loading, login, signup, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }
  return ctx;
}
