// src/components/UserMenu.jsx
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { authService } from "../services/AuthService";

export default function UserMenu({ userProfile, setUserProfile }) {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const getUserInitials = () => {
    if (!userProfile) return null;

    if (userProfile.fullName) {
      const parts = userProfile.fullName.trim().split(" ");
      return parts.length > 1
        ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
        : parts[0][0].toUpperCase();
    }

    if (userProfile.username) {
      return userProfile.username[0].toUpperCase();
    }

    if (userProfile.email) {
      return userProfile.email[0].toUpperCase();
    }

    return null;
  };

  // Modern outline user icon
  const UserIcon = () => (
    <svg 
      width="20" 
      height="20" 
      viewBox="0 0 24 24" 
      fill="none" 
      xmlns="http://www.w3.org/2000/svg"
    >
      <path 
        d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" 
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round" 
        strokeLinejoin="round"
      />
    </svg>
  );

  const handleClick = () => {
    if (userProfile) {
      setMenuOpen((prev) => !prev);
    } else {
      navigate("/login");
    }
  };

  const handleLogout = () => {
    authService.logout();
    setUserProfile(null);
    setMenuOpen(false);
    navigate("/");
  };

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuOpen && !event.target.closest(".user-menu")) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [menuOpen]);

  return (
    <div className="user-menu" style={{ position: "absolute", bottom: "16px", left: "16px" }}>
      {/* Profile button */}
      <button
        onClick={handleClick}
        style={{
          width: "42px",
          height: "42px",
          borderRadius: "50%",
          background: "linear-gradient(135deg, #374151, #4b5563)", // 👈 fixed grey background always
          border: "1px solid rgba(255,255,255,0.15)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
          color: "#fff",
          fontWeight: 700,
          fontSize: "16px",
          transition: "all 0.2s ease",
          boxShadow: "0 4px 12px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.05)",
          position: "relative",
          overflow: "hidden",
          fontFamily: "system-ui, -apple-system, sans-serif",
        }}
      >
        {userProfile && getUserInitials() ? (
          <span 
            style={{ 
              position: "relative", 
              zIndex: 1, 
              textShadow: "0 1px 2px rgba(0,0,0,0.3)",
              lineHeight: 1 
            }}
          >
            {getUserInitials()}
          </span>
        ) : (
          <div style={{ position: "relative", zIndex: 1 }}>
            <UserIcon />
          </div>
        )}
        
        {/* Subtle glow effect */}
        <div
          style={{
            position: "absolute",
            top: "-50%",
            left: "-50%",
            width: "200%",
            height: "200%",
            background: "radial-gradient(circle, rgba(255,255,255,0.08) 0%, transparent 70%)",
            pointerEvents: "none",
            zIndex: 0,
          }}
        />
      </button>

      {/* Dropdown menu */}
      {userProfile && menuOpen && (
        <div
          style={{
            position: "absolute",
            bottom: "55px",
            left: "0",
            background: "rgba(17, 24, 39, 0.95)",
            backdropFilter: "blur(16px)",
            border: "1px solid rgba(255,255,255,0.1)",
            borderRadius: "12px",
            boxShadow: "0 8px 32px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.05)",
            minWidth: "220px",
            zIndex: 10000,
            overflow: "hidden",
            animation: "fadeInUp 0.2s ease-out",
          }}
        >
          <style>
            {`
              @keyframes fadeInUp {
                from { opacity: 0; transform: translateY(8px); }
                to { opacity: 1; transform: translateY(0); }
              }
              .menu-item:hover {
                background: rgba(255,255,255,0.08);
              }
            `}
          </style>

          {/* User Info */}
          <div
            style={{
              padding: "16px 18px",
              borderBottom: "1px solid rgba(255,255,255,0.08)",
              background: "rgba(255,255,255,0.02)",
            }}
          >
            <div 
              style={{ 
                fontWeight: "600", 
                fontSize: "14px",
                color: "#f9fafb",
                marginBottom: "2px"
              }}
            >
              {userProfile.fullName || userProfile.username || "User"}
            </div>
            <div 
              style={{ 
                fontSize: "12px", 
                color: "#9ca3af"
              }}
            >
              {userProfile.email || ""}
            </div>
          </div>

          {/* Menu Items */}
          <div style={{ padding: "12px" }}>
            <button
              onClick={handleLogout}
              className="menu-item"
              style={{
                width: "100%",
                textAlign: "left",
                padding: "12px 16px",
                background: "transparent",
                border: "none",
                cursor: "pointer",
                fontSize: "14px",
                color: "#ef4444",
                fontWeight: "500",
                display: "flex",
                alignItems: "center",
                gap: "12px",
                borderRadius: "10px",
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path 
                  d="M8.9 7.56C9.21 3.96 11.06 2.49 15.11 2.49H15.24C19.71 2.49 21.5 4.28 21.5 8.75V15.27C21.5 19.74 19.71 21.53 15.24 21.53H15.11C11.09 21.53 9.24 20.08 8.91 16.54M15 12H3.62M5.85 8.65L2.5 12L5.85 15.35" 
                  stroke="currentColor" 
                  strokeWidth="1.5" 
                  strokeLinecap="round" 
                  strokeLinejoin="round"
                />
              </svg>
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
