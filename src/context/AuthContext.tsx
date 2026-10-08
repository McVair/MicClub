import React, { createContext, useContext, useState, useEffect } from 'react';
import { Participant } from '@/types';
import { EventService } from '@/services/firebase/firebase';

export type UserRole = 'guest' | 'participant' | 'admin';

export interface AuthUser {
  role: UserRole;
  name: string;
  email: string;
  whatsapp?: string;
  participantId?: string;
  avatar?: string;
  micclubPts?: number;
}

interface AuthContextType {
  user: AuthUser | null;
  role: UserRole;
  isLoggedIn: boolean;
  isAdmin: boolean;
  isParticipant: boolean;
  isLoginModalOpen: boolean;
  openLoginModal: () => void;
  closeLoginModal: () => void;
  loginAsParticipant: (nameOrEmail: string, optionalEmail?: string) => Promise<boolean>;
  loginAsAdmin: (password: string) => Promise<boolean>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const STORAGE_KEY = 'micclub_auth_user_v2';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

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
    if (user?.role === 'participant' && user.email) {
      const unsub = EventService.onParticipantsChange('event1', (allParts) => {
        const found = Object.values(allParts).find(p => 
          p.email && p.email.toLowerCase() === user.email.toLowerCase()
        );
        if (found) {
          const updatedUser: AuthUser = {
            ...user,
            name: found.name || user.name,
            micclubPts: found.micclubPts ?? user.micclubPts ?? 0,
            whatsapp: found.whatsapp || user.whatsapp,
            participantId: found.id || user.participantId
          };
          setUser(updatedUser);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedUser));
        }
      });
      return () => unsub();
    }
  }, [user?.email, user?.role]);

  const openLoginModal = () => setIsLoginModalOpen(true);
  const closeLoginModal = () => setIsLoginModalOpen(false);

  // Iniciar sesión como participante
  const loginAsParticipant = async (nameOrEmail: string, optionalEmail?: string): Promise<boolean> => {
    const cleanSearch = nameOrEmail.trim().toLowerCase();
    const cleanEmail = optionalEmail?.trim().toLowerCase() || cleanSearch;

    return new Promise((resolve) => {
      // Intentar buscar en Firebase participants
      const unsub = EventService.onParticipantsChange('event1', (allParts) => {
        unsub(); // Desuscribir para una sola búsqueda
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
            email: match.email || cleanEmail,
            whatsapp: match.whatsapp || '',
            participantId: match.id,
            micclubPts: match.micclubPts ?? 0
          };
        } else {
          // Si no existe aún en Firebase, permitir ingreso como nuevo participante
          const inferredName = nameOrEmail.includes('@') ? nameOrEmail.split('@')[0] : nameOrEmail;
          newUser = {
            role: 'participant',
            name: inferredName,
            email: cleanEmail.includes('@') ? cleanEmail : `${inferredName.toLowerCase()}@micclub.live`,
            micclubPts: 0
          };
        }

        setUser(newUser);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(newUser));
        localStorage.setItem('micclub_user_email', newUser.email);
        setIsLoginModalOpen(false);
        resolve(true);
      });
    });
  };

  // Iniciar sesión como administrador
  const loginAsAdmin = async (password: string): Promise<boolean> => {
    // Clave de seguridad admin: 3984 (o configurada)
    if (password.trim() === '3984' || password.trim() === 'admin3984') {
      const adminUser: AuthUser = {
        role: 'admin',
        name: 'Administrador Mic Club',
        email: 'admin@micclub.live'
      };
      setUser(adminUser);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(adminUser));
      setIsLoginModalOpen(false);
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
        openLoginModal,
        closeLoginModal,
        loginAsParticipant,
        loginAsAdmin,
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
