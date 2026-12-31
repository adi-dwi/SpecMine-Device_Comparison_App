import { useEffect, useState } from "react";
import { AuthContext } from "./AuthContextObject";
import {
  getCurrentUser,
  loginUser as loginRequest,
  logoutUser as logoutRequest,
  confirmCode as confirmCodeRequest,
  confirmRegistration as confirmRegistrationRequest,
  registerUser as registerRequest,
  updateProfile as updateProfileRequest,
  changePassword as changePasswordRequest,
} from "../Api/authApi";

const clearLegacySession = () => {
  try {
    window.localStorage.removeItem("auth_session");
  } catch {
    // The session cookie remains usable when browser storage is unavailable.
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") {
      setIsLoading(false);
      return undefined;
    }

    let isMounted = true;
    clearLegacySession();

    const syncUser = async () => {
      try {
        const data = await getCurrentUser();
        if (isMounted) setUser(data.user);
      } catch {
        if (isMounted) setUser(null);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    syncUser();
    return () => {
      isMounted = false;
    };
  }, []);

  const login = async (payload) => {
    const data = await loginRequest(payload);
    setUser(data.user);
    return { user: data.user };
  };

  const register = async (payload) => {
    const data = await registerRequest(payload);
    if (data.user) setUser(data.user);
    return data;
  };

  const confirmRegistration = async (payload) => {
    const data = await confirmRegistrationRequest(payload);
    setUser(data.user);
  };

  const confirmEmail = async (payload) => {
    const data = await confirmCodeRequest(payload);
    setUser(data.user);
  };

  const logout = async () => {
    try {
      await logoutRequest();
    } catch (error) {
      // A 401 means the session had already ended. After any other failure it is
      // still active, so the visitor must not be told they are signed out.
      if (error.status !== 401) throw error;
    }
    setUser(null);
  };

  const updateProfile = async (payload) => {
    const data = await updateProfileRequest(payload);
    setUser(data.user);
    return data;
  };

  const changePassword = async (payload) => {
    await changePasswordRequest(payload);
    setUser(null);
    return {};
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        login,
        register,
        confirmRegistration,
        confirmEmail,
        logout,
        updateProfile,
        changePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
