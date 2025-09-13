import axios from 'axios';
import { jwtDecode } from "jwt-decode";

const API = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:4001'
});

export class AuthService {
  constructor() {
    this.authStateKey = 'auth_state';
    this.deviceId = localStorage.getItem('device_id') || this.generateDeviceId();
    
    API.interceptors.request.use((config) => {
      const authState = this.getAuthState();
      if (authState?.token) {
        config.headers.Authorization = `Bearer ${authState.token}`;
      }
      config.headers['X-Device-ID'] = this.deviceId;
      return config;
    });
  }

  generateDeviceId() {
    const deviceId = 'device_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    localStorage.setItem('device_id', deviceId);
    return deviceId;
  }

  isAuthenticated() {
    const authState = this.getAuthState();
    return authState !== null && authState.token !== null;
  }

  getAuthState() {
    const state = localStorage.getItem(this.authStateKey);
    return state ? JSON.parse(state) : null;
  }

  getCurrentUser() {
    const authState = this.getAuthState();
    if (!authState || !authState.token) return null;

    try {
      const payload = JSON.parse(atob(authState.token.split('.')[1]));
      const now = Math.floor(Date.now() / 1000);

      if (payload.exp && payload.exp < now) {
        this.logout();
        return null;
      }

      return {
        userId: authState.userId,
        email: authState.email,
        username: authState.username,
        fullName: authState.fullName,
        phone: authState.phone,
        token: authState.token
      };
    } catch (err) {
      console.error('Failed to decode token:', err);
      return null;
    }
  }

  async login(email, password) {
    try {
      console.log('Attempting login for:', email);
      
      const response = await API.post('/api/auth/login', { 
        email, 
        password, 
        deviceId: this.deviceId 
      });

      console.log('Login response:', response.data);

      if (!response.data || !response.data.token) {
        throw new Error('Invalid response from server - missing token');
      }
      if (!response.data.user) {
        throw new Error('Invalid response from server - missing user data');
      }

      const { token, user } = response.data;
      console.log("User object from backend:", user);


      // 🔑 Try decoding JWT
      let decoded = {};
      try {
        decoded = jwtDecode(token);
        console.log("Decoded JWT:", decoded);
      } catch (err) {
        console.warn("Failed to decode JWT:", err);
      }

      const userId = user.userId || user.id || decoded.userId;
      console.log("Using userId:", userId);

      this.setAuthState({
  userId: user.id || user._id || decoded.userId,
  email: user.email,
  username: user.username,
  fullName: user.fullName,
  phone: user.phone,
  token,
  user,  
});

      return response.data;
    } catch (error) {
      console.error('Login failed:', error);

      if (error.response) {
        const serverError = new Error(error.response.data?.message || `Server error (${error.response.status})`);
        serverError.status = error.response.status;
        serverError.response = error.response;
        throw serverError;
      }
 
      throw error;
    }
  }

  async register(email, password, username, fullName, phone) {
    try {
      console.log('Attempting registration for:', email);
      
      const response = await API.post('/api/auth/register', {
        email,
        password,
        username,
        fullName,
        phone,
        deviceId: this.deviceId
      });

      console.log('Registration response:', response.data);

      if (!response.data || !response.data.token) {
        throw new Error('Invalid response from server - missing token');
      }
      if (!response.data.user) {
        throw new Error('Invalid response from server - missing user data');
      }

      const { token, user } = response.data;
console.log("User object from backend:", user);

      let decoded = {};
      try {
        decoded = jwtDecode(token);
      } catch {}

      const userId = user.userId || user.id || decoded.userId;
      console.log("Using userId (register):", userId);

      this.setAuthState({
        userId: user.id || user._id || decoded.userId,
        email: user.email,
        username: user.username,
        fullName: user.fullName,
        phone: user.phone,
        token
      });

      return response.data;
    } catch (error) {
      console.error('Registration failed:', error);
      
      if (error.response) {
        const serverError = new Error(error.response.data?.message || `Server error (${error.response.status})`);
        serverError.status = error.response.status;
        serverError.response = error.response;
        throw serverError;
      }
      
      throw error;
    }
  }

  setAuthState(state) {
    console.log("Saving auth state:", state);
    localStorage.setItem(this.authStateKey, JSON.stringify(state));
  }

  logout() {
    console.log('Logging out user');
    localStorage.removeItem(this.authStateKey);
  }

  getUserId() {
  const authState = this.getAuthState();
  if (!authState) return null;

  // Try all possible places userId might be stored
  const id = authState.userId || authState.user?.id || authState.user?._id || null;

  if (id && id.includes("@")) {
    console.warn("Invalid userId in auth state (email instead of ObjectId). Clearing state...");
    this.logout();
    return null;
  }
console.log("authstate userid", id)
  return id;
}


  getDeviceId() {
    return this.deviceId;
  }

  getAuthHeaders() {
    const authState = this.getAuthState();
    return authState ? {
      'Authorization': `Bearer ${authState.token}`,
      'X-Device-ID': this.deviceId
    } : {
      'X-Device-ID': this.deviceId
    };
  }
}

// Extra exports (for direct API usage if needed)
export const register = async (userData) => {
  return await axios.post(`${API.defaults.baseURL}/api/auth/register`, {
    email: userData.email,
    password: userData.password,
    username: userData.username,
    fullName: userData.fullName,
    phone: userData.phone
  });
};

export const login = async (credentials) => {
  return await axios.post(`${API.defaults.baseURL}/api/auth/login`, credentials);
};

export const authService = new AuthService();
window.authService = authService;
