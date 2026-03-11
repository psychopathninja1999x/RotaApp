import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { getProfile } from '@/lib/profile';

type AuthContextType = {
  user: User | null;
  loading: boolean;
  /** Photo URL from the user's Firestore profile (not Firebase Auth photoURL). */
  profilePhotoUrl: string | null;
  /** Designation from the user's Firestore profile. */
  profileDesignation: string | null;
  /** Call after uploading a new avatar or changing profile info to refresh cached metadata. */
  reloadPhotoUrl: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  profilePhotoUrl: null,
  profileDesignation: null,
  reloadPhotoUrl: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [profilePhotoUrl, setProfilePhotoUrl] = useState<string | null>(null);
  const [profileDesignation, setProfileDesignation] = useState<string | null>(null);

  const loadPhotoUrl = useCallback(async (uid: string) => {
    try {
      const profile = await getProfile(uid);
      setProfilePhotoUrl(profile?.photoUrl || null);
      setProfileDesignation(profile?.designation || null);
    } catch {
      setProfilePhotoUrl(null);
      setProfileDesignation(null);
    }
  }, []);

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setLoading(false);
      if (firebaseUser) {
        void loadPhotoUrl(firebaseUser.uid);
      } else {
        setProfilePhotoUrl(null);
        setProfileDesignation(null);
      }
    });
    return unsubscribe;
  }, [loadPhotoUrl]);

  const reloadPhotoUrl = useCallback(async () => {
    if (user) await loadPhotoUrl(user.uid);
  }, [user, loadPhotoUrl]);

  return (
    <AuthContext.Provider
      value={{ user, loading, profilePhotoUrl, profileDesignation, reloadPhotoUrl }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
