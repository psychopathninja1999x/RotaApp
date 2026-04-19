import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';

export type UserPermissions = {
  canViewCommunity: boolean;
  canViewClubDues: boolean;
  canViewFinance: boolean;
  canViewCalendar: boolean;
  canViewSettings: boolean;
  canViewRBAC: boolean;
  canCreateMember: boolean;
  canViewMembers: boolean;
  canViewMemberDirectory: boolean;
  canPostProject: boolean;
};

export const PERMISSION_LABELS: Record<keyof UserPermissions, string> = {
  canViewCommunity: 'Community',
  canViewClubDues: 'Club Dues',
  canViewFinance: 'Finance',
  canViewCalendar: 'Calendar of Activities',
  canViewSettings: 'Settings',
  canViewRBAC: 'RBAC Management',
  canCreateMember: 'Create New Member',
  canViewMembers: 'View Members',
  canViewMemberDirectory: 'Members Directory',
  canPostProject: 'Post Project',
};

export const PERMISSION_KEYS = Object.keys(PERMISSION_LABELS) as (keyof UserPermissions)[];

export const DEFAULT_PERMISSIONS: UserPermissions = {
  canViewCommunity: true,
  canViewClubDues: true,
  canViewFinance: true,
  canViewCalendar: true,
  canViewSettings: true,
  canViewRBAC: true,
  canCreateMember: true,
  canViewMembers: true,
  canViewMemberDirectory: true,
  canPostProject: true,
};

/** Load permissions for a user. Falls back to defaults for any missing keys. */
export async function getUserPermissions(uid: string): Promise<UserPermissions> {
  if (!db) return { ...DEFAULT_PERMISSIONS };
  const snap = await getDoc(doc(db, 'users', uid));
  if (!snap.exists()) return { ...DEFAULT_PERMISSIONS };
  const data = snap.data();
  const stored = (data?.permissions ?? {}) as Partial<UserPermissions>;
  return { ...DEFAULT_PERMISSIONS, ...stored };
}

/** Persist the full permissions map for a user (merged into their profile doc). */
export async function setUserPermissions(
  uid: string,
  permissions: UserPermissions,
): Promise<void> {
  if (!db) return;
  await setDoc(
    doc(db, 'users', uid),
    { permissions, updatedAt: serverTimestamp() },
    { merge: true },
  );
}
