import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { EventService } from '@/services/firebase/firebase';

export type UserRole = 'guest' | 'participant' | 'admin';

export interface AuthUser {
  role: UserRole;
  name: string;
  email: string;
  whatsapp?: string;
  participantId?: string;
  photoUrl?: string;
  avatar?: string;
  micclubPts?: number;
}

export interface LoginModalOptions {
  defaultTab?: 'participant' | 'admin';
  onSuccess?: (user: AuthUser) => void;
}

interface AuthContextType {
  user: AuthUser | null;
  role: UserRole;
  isLoggedIn: boolean;
  isAdmin: boolean;
  isParticipant: boolean;
  isLoginModalOpen: boolean;
  loginModalDefaultTab: 'participant' | 'admin';
  openLoginModal: (options?: LoginModalOptions) => void;
  closeLoginModal: () => void;
  loginAsParticipant: (nameOrEmail: string, optionalEmail?: string) => Promise<boolean>;
  loginAsAdmin: (password: string) => Promise<boolean>;
  updateUserProfile: (updates: Partial<AuthUser>) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const STORAGE_KEY = 'micclub_auth_user_v2';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [loginModalDefaultTab, setLoginModalDefaultTab] = useState<'participant' | 'admin'>('participant');
  const pendingSuccessCallbackRef = useRef<((user: AuthUser) => void) | null>(null);

  // Cargar sesión persistida
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.role) {
          setUser(parsed);
        }
      }
    } catch (e) {
      console.warn('Error al restaurar sesión previa:', e);
    }
  }, []);

  // Actualizar datos del participante en tiempo real si está logueado
  useEffect(() => {
    if (user?.role === 'participant' && (user.email || user.participantId)) {
      const unsub = EventService.onParticipantsChange('event1', (allParts) => {
        setUser(prev => {
          if (!prev || prev.role !== 'participant') return prev;
          const found = Object.values(allParts).find(p => 
            (prev.participantId && p.id === prev.participantId) ||
            (p.email && prev.email && p.email.toLowerCase() === prev.email.toLowerCase()) ||
            (p.name && prev.name && p.name.toLowerCase() === prev.name.toLowerCase())
          );
          if (!found) return prev;
          const updatedUser: AuthUser = {
            ...prev,
            name: found.name || prev.name,
            email: found.email || prev.email,
            micclubPts: found.micclubPts ?? prev.micclubPts ?? 0,
            whatsapp: found.whatsapp !== undefined ? found.whatsapp : prev.whatsapp,
            photoUrl: found.photoUrl !== undefined ? found.photoUrl : prev.photoUrl,
            participantId: found.id || prev.participantId
          };
          localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedUser));
          return updatedUser;
        });
      });
      return () => unsub();
    }
  }, [user?.email, user?.participantId, user?.role]);

  const openLoginModal = (options?: LoginModalOptions) => {
    setLoginModalDefaultTab(options?.defaultTab || 'participant');
    pendingSuccessCallbackRef.current = options?.onSuccess || null;
    setIsLoginModalOpen(true);
  };

  const closeLoginModal = () => {
    setIsLoginModalOpen(false);
    pendingSuccessCallbackRef.current = null;
  };

  const updateUserProfile = (updates: Partial<AuthUser>) => {
    setUser(prev => {
      if (!prev) return prev;
      const next = { ...prev, ...updates };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        if (next.email) {
          localStorage.setItem('micclub_user_email', next.email);
        }
      } catch (e) {}
      return next;
    });
  };

  // Iniciar sesión como participante
  const loginAsParticipant = async (nameOrEmail: string, optionalEmail?: string): Promise<boolean> => {
    const cleanSearch = nameOrEmail.trim().toLowerCase();
    const cleanEmail = optionalEmail?.trim().toLowerCase() || cleanSearch;

    return new Promise((resolve) => {
      let resolved = false;
      let unsub: (() => void) | undefined;
      unsub = EventService.onParticipantsChange('event1', (allParts) => {
        if (resolved) return;
        resolved = true;
        if (unsub) {
          unsub();
        } else {
          queueMicrotask(() => unsub?.());
        }
        const partList = Object.values(allParts);
        const match = partList.find(p => 
          (p.email && p.email.toLowerCase() === cleanSearch) ||
          (p.name && p.name.toLowerCase() === cleanSearch) ||
          (p.email && cleanEmail && p.email.toLowerCase() === cleanEmail)
        );

        let newUser: AuthUser;
        if (match) {
          newUser = {
            role: 'participant',
            name: match.name,
            email: match.email || (cleanEmail.includes('@') ? cleanEmail : `${match.id}@micclub.live`),
            whatsapp: match.whatsapp || '',
            photoUrl: match.photoUrl || '',
            participantId: match.id,
            micclubPts: match.micclubPts ?? 0
          };
        } else {
          const inferredName = nameOrEmail.includes('@') ? nameOrEmail.split('@')[0] : nameOrEmail.trim();
          newUser = {
            role: 'participant',
            name: inferredName,
            email: cleanEmail.includes('@') ? cleanEmail : `${inferredName.toLowerCase().replace(/\s+/g, '.')}@micclub.live`,
            micclubPts: 0
          };
        }

        setUser(newUser);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(newUser));
        localStorage.setItem('micclub_user_email', newUser.email);
        setIsLoginModalOpen(false);

        const cb = pendingSuccessCallbackRef.current;
        pendingSuccessCallbackRef.current = null;
        if (cb) cb(newUser);

        resolve(true);
      });
    });
  };

  // Iniciar sesión como administrador
  const loginAsAdmin = async (password: string): Promise<boolean> => {
    const clean = password.trim();
    if (clean === '3984' || clean === '1450' || clean === 'admin3984' || clean === 'admin') {
      const adminUser: AuthUser = {
        role: 'admin',
        name: 'Administrador Mic Club',
        email: 'admin@micclub.live'
      };
      setUser(adminUser);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(adminUser));
      setIsLoginModalOpen(false);

      const cb = pendingSuccessCallbackRef.current;
      pendingSuccessCallbackRef.current = null;
      if (cb) cb(adminUser);

      return true;
    }
    return false;
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem('micclub_user_email');
  };

  const role: UserRole = user?.role || 'guest';
  const isLoggedIn = !!user && user.role !== 'guest';
  const isAdmin = user?.role === 'admin';
  const isParticipant = user?.role === 'participant';

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        isLoggedIn,
        isAdmin,
        isParticipant,
        isLoginModalOpen,
        loginModalDefaultTab,
        openLoginModal,
        closeLoginModal,
        loginAsParticipant,
        loginAsAdmin,
        updateUserProfile,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
