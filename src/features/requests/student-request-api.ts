import { httpsCallable } from 'firebase/functions';

import type { RequestStatus } from '@/features/staff/types';
import { getFirebaseFunctions } from '@/lib/firebase';

export type StudentRequest = {
  id: string;
  title: string;
  description: string;
  category: string;
  requestType: string | null;
  status: RequestStatus;
  createdAt: number | null;
};

export async function listMyRequests() {
  const list = httpsCallable<void, { requests: StudentRequest[] }>(
    getFirebaseFunctions(),
    'listMyRequests',
  );
  return (await list()).data.requests;
}

export async function getMyRequest(requestId: string) {
  const get = httpsCallable<{ requestId: string }, { request: StudentRequest }>(
    getFirebaseFunctions(),
    'getMyRequest',
  );
  return (await get({ requestId })).data.request;
}

export function isStudentRequestUnavailable(error: unknown) {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error.code === 'functions/permission-denied' || error.code === 'functions/not-found')
  );
}
