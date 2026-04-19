import React, { createContext, useContext, useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from './auth-context';
import {
  DEFAULT_PERMISSIONS,
  PERMISSION_KEYS,
  type UserPermissions,
} from '@/lib/permissions';

type PermissionsContextType = {
  permissions: UserPermissions;
  loading: boolean;
};

const PermissionsContext = createContext<PermissionsContextType>({
  permissions: DEFAULT_PERMISSIONS,
  loading: true,
});

export function PermissionsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [permissions, setPermissions] = useState<UserPermissions>(DEFAULT_PERMISSIONS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || !db) {
      setPermissions(DEFAULT_PERMISSIONS);
      setLoading(false);
      return;
    }

    const unsub = onSnapshot(doc(db, 'users', user.uid), (snap) => {
      if (snap.exists()) {
        const stored = (snap.data()?.permissions ?? {}) as Partial<UserPermissions>;
        setPermissions({ ...DEFAULT_PERMISSIONS, ...stored });
      } else {
        setPermissions(DEFAULT_PERMISSIONS);
      }
      setLoading(false);
    });

    return () => unsub();
  }, [user?.uid]);

  return (
    <PermissionsContext.Provider value={{ permissions, loading }}>
      {children}
    </PermissionsContext.Provider>
  );
}

export function usePermissions() {
  return useContext(PermissionsContext);
}
