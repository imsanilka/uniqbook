import { doc, getDocFromServer } from 'firebase/firestore';
import { createContext, useContext, useEffect, useState } from 'react';

import { verifyAdminRole } from '@/features/admin/admin-service';
import { fetchStaffQueue } from '@/features/staff/staff-api';
import type { UserRole } from '@/features/staff/types';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase';

import { useAuthSession } from './session';

const landings = { student: '/', staff: '/staff-queue', admin: '/admin' } as const;

export const LandingContext = createContext<{
  role: UserRole;
  takeDestination: () => string | null;
}>({ role: 'student', takeDestination: () => null });

export function useLanding() {
  const { role, takeDestination } = useContext(LandingContext);
  return { destination: landings[role], takeDestination };
}

function routeRole(path: string) {
  if (/^\/admin(?:\/|$)/.test(path)) return 'admin';
  if (/^\/staff-queue(?:\/|$)/.test(path)) return 'staff';
  return null;
}

export function mayResumePath(path: string, role: UserRole) {
  const requiredRole = routeRole(path);
  return !requiredRole || role === requiredRole;
}

export function isProtectedPath(path: string) {
  return /^\/(?:admin|staff-queue|my-requests)(?:\/[^/]+)?$/.test(path)
    || /^\/(?:submit-request|knowledge-base|clubs-events|notifications|explore)$/.test(path);
}

async function verifyRole(uid: string): Promise<UserRole> {
  const profile = await getDocFromServer(doc(getFirebaseDb(), 'profiles', uid));
  const role = profile.data()?.role;

  if (role === 'admin') {
    if (!(await verifyAdminRole())) throw new Error('Administrator access could not be verified.');
    return 'admin';
  }

  if (role === 'staff') {
    // The existing callable checks the current profile, team ID and active team.
    await fetchStaffQueue();
    return 'staff';
  }

  return 'student';
}

export function useVerifiedRole(attempt: number) {
  const session = useAuthSession();
  const user = session.status === 'ready' ? session.user : null;
  const [verification, setVerification] = useState<{
    session: typeof session;
    attempt: number;
    role: UserRole | null;
  } | null>(null);

  useEffect(() => {
    if (!user) return;
    let current = true;
    const auth = getFirebaseAuth();

    function finish(role: UserRole | null) {
      if (current && auth.currentUser === user) {
        setVerification({ session, attempt, role });
      }
    }

    void verifyRole(user.uid).then(finish, () => finish(null));
    return () => { current = false; };
  }, [session, user, attempt]);

  // Results belong to one login, even if the same account signs in again.
  return verification?.session === session && verification.attempt === attempt
    ? verification
    : null;
}
