import { createContext, useContext, useReducer, useEffect } from 'react';
import api from '../utils/api';

const AuthContext = createContext();

const initialState = {
  user: null,
  isAuthenticated: false,
  loading: true,
};

function authReducer(state, action) {
  switch (action.type) {
    case 'LOGIN':
      return { ...state, user: action.payload, isAuthenticated: true, loading: false };
    case 'LOGOUT':
      return { ...state, user: null, isAuthenticated: false, loading: false };
    case 'UPDATE_PROFILE':
      return { ...state, user: { ...state.user, ...action.payload } };
    case 'SET_LOADING':
      return { ...state, loading: action.payload };
    default:
      return state;
  }
}

export function AuthProvider({ children }) {
  const [state, dispatch] = useReducer(authReducer, initialState);

  // On mount, validate saved token with backend
  useEffect(() => {
    const token = localStorage.getItem('zesty_token');
    if (token) {
      api.getMe()
        .then(data => {
          localStorage.setItem('zesty_user', JSON.stringify(data.user));
          dispatch({ type: 'LOGIN', payload: data.user });
        })
        .catch(() => {
          // Token expired or invalid
          api.removeToken();
          localStorage.removeItem('zesty_user');
          dispatch({ type: 'SET_LOADING', payload: false });
        });
    } else {
      // No token means user is not authenticated; clear stale user cache.
      localStorage.removeItem('zesty_user');
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, []);

  // Listen for auth:expired events (from the API client)
  useEffect(() => {
    const handleExpired = () => {
      localStorage.removeItem('zesty_user');
      dispatch({ type: 'LOGOUT' });
    };
    window.addEventListener('auth:expired', handleExpired);
    return () => window.removeEventListener('auth:expired', handleExpired);
  }, []);

  const login = async (email, password) => {
    try {
      await api.login(email, password);
      const me = await api.getMe();
      localStorage.setItem('zesty_user', JSON.stringify(me.user));
      dispatch({ type: 'LOGIN', payload: me.user });
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  const register = async (name, email, password, accountType = 'customer') => {
    try {
      await api.register(name, email, password, accountType);
      const me = await api.getMe();
      localStorage.setItem('zesty_user', JSON.stringify(me.user));
      dispatch({ type: 'LOGIN', payload: me.user });
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  const logout = () => {
    api.removeToken();
    localStorage.removeItem('zesty_user');
    dispatch({ type: 'LOGOUT' });
  };

  const updateProfile = async (updates) => {
    try {
      const data = await api.updateProfile(updates);
      const updatedUser = data.user;
      localStorage.setItem('zesty_user', JSON.stringify(updatedUser));
      dispatch({ type: 'UPDATE_PROFILE', payload: updatedUser });
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  const refreshUser = async () => {
    const token = localStorage.getItem('zesty_token');
    if (!token) return;
    try {
      const data = await api.getMe();
      localStorage.setItem('zesty_user', JSON.stringify(data.user));
      dispatch({ type: 'LOGIN', payload: data.user });
    } catch {
      api.removeToken();
      localStorage.removeItem('zesty_user');
      dispatch({ type: 'LOGOUT' });
    }
  };

  return (
    <AuthContext.Provider value={{ ...state, login, register, logout, updateProfile, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
