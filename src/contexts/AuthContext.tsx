import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as fbSignOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import type { CityId } from '../types/data';

export interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  isVerified: boolean;
  authModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  signInGoogle: (city?: CityId) => Promise<void>;
  signInEmail: (email: string, password: string) => Promise<void>;
  signUpEmail: (email: string, password: string, displayName: string, city?: CityId) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshUserStatus: () => Promise<boolean>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const ADMIN_EMAIL = 'miuiq3@gmail.com';

async function syncUserProfileDoc(u: User, city: CityId = 'نجف') {
  if (!u.emailVerified) return;
  const userRef = doc(db, 'users', u.uid);
  const privateRef = doc(db, 'users', u.uid, 'private', 'info');
  const displayName = (u.displayName || u.email?.split('@')[0] || 'کاربر عراقیار').slice(0, 80);

  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: u.uid,
        displayName: displayName.length >= 2 ? displayName : 'کاربر عراقیار',
        city,
        role: 'member',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    if (u.email) {
      await setDoc(
        privateRef,
        {
          uid: u.uid,
          email: u.email,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  } catch (err) {
    // Non-blocking profile sync; log structured error without breaking login
    try {
      handleFirestoreError(err, OperationType.WRITE, `users/${u.uid}`);
    } catch {
      // handled
    }
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser && nextUser.emailVerified) {
        void syncUserProfileDoc(nextUser);
      }
    });
    return unsubscribe;
  }, []);

  const openAuthModal = useCallback(() => setAuthModalOpen(true), []);
  const closeAuthModal = useCallback(() => setAuthModalOpen(false), []);

  const signInGoogle = useCallback(async (city: CityId = 'نجف') => {
    const res = await signInWithPopup(auth, googleProvider);
    if (res.user) {
      await syncUserProfileDoc(res.user, city);
    }
    setAuthModalOpen(false);
  }, []);

  const signInEmail = useCallback(async (email: string, password: string) => {
    const res = await signInWithEmailAndPassword(auth, email.trim(), password);
    if (res.user && res.user.emailVerified) {
      await syncUserProfileDoc(res.user);
    }
    setAuthModalOpen(false);
  }, []);

  const signUpEmail = useCallback(
    async (email: string, password: string, displayName: string, city: CityId = 'نجف') => {
      const res = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const cleanName = displayName.trim().slice(0, 80);
      if (cleanName) {
        await updateProfile(res.user, { displayName: cleanName });
      }
      await sendEmailVerification(res.user);
      if (res.user.emailVerified) {
        await syncUserProfileDoc(res.user, city);
      }
      setUser({ ...res.user });
      setAuthModalOpen(false);
    },
    []
  );

  const resendVerificationEmail = useCallback(async () => {
    if (auth.currentUser && !auth.currentUser.emailVerified) {
      await sendEmailVerification(auth.currentUser);
    }
  }, []);

  const refreshUserStatus = useCallback(async () => {
    if (!auth.currentUser) return false;
    await reload(auth.currentUser);
    const refreshed = auth.currentUser;
    setUser(refreshed ? ({ ...refreshed } as User) : null);
    if (refreshed?.emailVerified) {
      await syncUserProfileDoc(refreshed);
      return true;
    }
    return false;
  }, []);

  const signOut = useCallback(async () => {
    await fbSignOut(auth);
  }, []);

  const isVerified = Boolean(user?.emailVerified);
  const isAdmin = Boolean(isVerified && user?.email?.toLowerCase() === ADMIN_EMAIL);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isAdmin,
        isVerified,
        authModalOpen,
        openAuthModal,
        closeAuthModal,
        signInGoogle,
        signInEmail,
        signUpEmail,
        resendVerificationEmail,
        refreshUserStatus,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
