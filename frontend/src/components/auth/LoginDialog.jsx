// src/components/auth/LoginDialog.jsx
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { authService } from "../../services/AuthService.js";
import styles from './LoginDialog.module.css';

const LoginDialog = ({ isOpen, onClose, initialMode = 'login', onSuccess }) => {
  const [mode, setMode] = useState(initialMode);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    username: '',
    fullName: '',
    phone: ''
  });
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

   useEffect(() => {
    if (isOpen) {
      setMessage('');
      setMode(initialMode);
      setFormData({
        email: '',
        password: '',
        username: '',
        fullName: '',
        phone: ''
      });
    }
  }, [isOpen, initialMode]);

  const handleChange = (e) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const switchToRegister = () => {
    setMode('register');
    setMessage('');
    setFormData({
      email: '',
      password: '',
      username: '',
      fullName: '',
      phone: ''
    });
  };

  const switchToLogin = () => {
    setMode('login');
    setMessage('');
    setFormData({
      email: '',
      password: '',
      username: '',
      fullName: '',
      phone: ''
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setMessage('');
    
    console.log('Login attempt started', { mode, email: formData.email });
    console.log('AuthService methods:', Object.keys(authService));
    
    try {
      if (mode === 'login') {
        console.log('Attempting login...');
        const userData = await authService.login(formData.email, formData.password);
console.log("🔎 Stored userId in auth state:", userData.user);
        console.log('Login successful:', userData);
        setMessage('Login successful!');
        
        // Get the user profile after successful login
        setTimeout(async () => {
          try {
            console.log('Fetching user profile...');
            
            // Try different methods to get user profile
            let profile = null;
            
            if (typeof authService.getCurrentUser === 'function') {
              console.log('Using getCurrentUser method');
              profile = await authService.getCurrentUser();
            } else if (typeof authService.getProfile === 'function') {
              console.log('Using getProfile method');
              profile = await authService.getProfile();
            } else if (typeof authService.getUser === 'function') {
              console.log('Using getUser method');
              profile = await authService.getUser();
            } else if (userData) {
              console.log('Using userData from login response');
              profile = userData;
            } else {
              console.log('No profile method found, using stored token to create profile');
              const token = localStorage.getItem('token') || sessionStorage.getItem('token');
              if (token) {
                // Create a basic profile from the login data
                profile = {
                  email: formData.email,
                  username: formData.username || formData.email.split('@')[0],
                  fullName: formData.fullName || formData.email.split('@')[0]
                };
              }
            }
            
            console.log('Profile retrieved:', profile);
            
            if (onSuccess && profile) {
              console.log('Calling onSuccess with profile');
              onSuccess(profile);
            } else {
              console.warn('No profile or onSuccess callback');
            }
            
            onClose();
          } catch (error) {
            console.error('Failed to get user profile:', error);
            console.log('Closing dialog anyway...');
            onClose();
          }
        }, 1000);
        
      } else {
        console.log('Attempting registration...');
        const result = await authService.register(
          formData.email, 
          formData.password, 
          formData.username, 
          formData.fullName, 
          formData.phone
        );
        console.log('Registration successful:', result);
        setMessage('Registration successful! Please login.');
        setTimeout(() => {
          switchToLogin();
        }, 1500);
      }
    } catch (err) {
      console.error(`${mode} error:`, err);
      console.error('Error details:', err.response?.data);
      setMessage(err.response?.data?.message || `${mode === 'login' ? 'Login' : 'Registration'} failed`);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className={styles.modalOverlay}>
      <div className={styles.modalContent}>
        <div className={styles.header}>
          <button onClick={onClose} className={styles.closeButton}>✕</button>
        </div>

        <div className={styles.content}>
          <div className={styles.title}>
            <h2>{mode === 'login' ? 'Welcome Back' : 'Create Account'}</h2>
            <p>{mode === 'login' ? 'Sign in to your account' : 'Join us today'}</p>
          </div>

          <form onSubmit={handleSubmit} className={styles.form}>
            {mode === 'register' && (
              <>
                <div className={styles.inputGroup}>
                  <label htmlFor="fullName" className={styles.label}>Full Name</label>
                  <input
                    id="fullName"
                    name="fullName"
                    type="text"
                    placeholder="Enter your full name"
                    value={formData.fullName}
                    onChange={handleChange}
                    required
                    className={styles.input}
                    minLength="2"
                    maxLength="50"
                  />
                </div>

                <div className={styles.inputGroup}>
                  <label htmlFor="username" className={styles.label}>Username</label>
                  <input
                    id="username"
                    name="username"
                    type="text"
                    placeholder="Choose a username"
                    value={formData.username}
                    onChange={handleChange}
                    required
                    className={styles.input}
                    pattern="[a-zA-Z0-9_-]+"
                    title="Username can only contain letters, numbers, underscores and hyphens"
                    minLength="3"
                    maxLength="30"
                  />
                </div>
              </>
            )}

            <div className={styles.inputGroup}>
              <label htmlFor="email" className={styles.label}>Email</label>
              <input
                id="email"
                name="email"
                type="email"
                placeholder="Enter your email"
                value={formData.email}
                onChange={handleChange}
                required
                className={styles.input}
              />
            </div>

            <div className={styles.inputGroup}>
              <label htmlFor="password" className={styles.label}>Password</label>
              <input
                id="password"
                name="password"
                type="password"
                placeholder={mode === 'login' ? 'Enter your password' : 'Create a password'}
                value={formData.password}
                onChange={handleChange}
                required
                className={styles.input}
                minLength="8"
              />
            </div>

            {mode === 'register' && (
              <div className={styles.inputGroup}>
                <label htmlFor="phone" className={styles.label}>Phone (optional)</label>
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  placeholder="Enter your phone number"
                  value={formData.phone}
                  onChange={handleChange}
                  className={styles.input}
                  pattern="[0-9]+"
                  title="Please enter only numbers"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className={styles.button}
            >
              {isLoading ? (
                <>
                  <div className={styles.spinner}></div>
                  {mode === 'login' ? 'Signing in...' : 'Creating Account...'}
                </>
              ) : (
                mode === 'login' ? 'Sign In' : 'Create Account'
              )}
            </button>
          </form>

          {/* Bottom links */}
          {mode === 'login' && (
            <div className={styles.linkContainer}>
              <p className={styles.linkText}>
                Don't have an account?{" "}
                <button type="button" className={styles.link} onClick={switchToRegister}>
                  Register
                </button>
              </p>
            </div>
          )}
          {mode === 'register' && (
            <div className={styles.linkContainer}>
              <p className={styles.linkText}>
                Already have an account?{" "}
                <button type="button" className={styles.link} onClick={switchToLogin}>
                  Login
                </button>
              </p>
            </div>
          )}

          {message && (
            <div className={`${styles.message} ${
              message.includes('successful') ? styles.messageSuccess : styles.messageError
            }`}>
              {message}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default LoginDialog;