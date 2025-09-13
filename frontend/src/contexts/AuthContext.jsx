// frontend/src/contexts/AuthContext.jsx
import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { getDeviceId } from '../lib/db';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);   
  const deviceId = getDeviceId();

  // 🔄 Restore auth state from localStorage when app reloads
  useEffect(() => {
    const stored = localStorage.getItem('auth_state');
    if (stored) {
      const parsed = JSON.parse(stored);
      setUser(parsed.user);
      setIsAuthenticated(true);
      console.log("Restored user from localStorage:", parsed.user);
    }
  }, []);

  const login = useCallback(async (credentials) => {
    try {
      const response = await fetch('http://localhost:4001/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Device-ID': deviceId
        },
        body: JSON.stringify(credentials)
      });
      
      if (response.ok) {
        const data = await response.json();

        setUser(data.user); 
        setIsAuthenticated(true);

        localStorage.setItem('auth_state', JSON.stringify({
          token: data.token,
          user: data.user
        }));

        console.log("Stored user in AuthContext:", data.user);

        return true;
      }
      return false;
    } catch (error) {
      console.error('Login failed:', error);
      return false;
    }
  }, [deviceId]);

  const logout = useCallback(() => {
    setUser(null);
    setIsAuthenticated(false);
    localStorage.removeItem('auth_state');
  }, []);

  const value = {
    isAuthenticated,
    user,
    login,
    logout,
    getUserId: () => user?.id || user?._id || user?.userId || null,
    getDeviceId: () => deviceId
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
