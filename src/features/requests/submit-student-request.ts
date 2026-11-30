import { httpsCallable } from 'firebase/functions';

import { getFirebaseFunctions } from '@/lib/firebase';

type StudentRequestInput = {
  title: string;
  description: string;
  requestType: string;
  category: string;
  anonymous: boolean;
};

export async function submitStudentRequest(input: StudentRequestInput) {
  const submit = httpsCallable<StudentRequestInput>(
    getFirebaseFunctions(),
    'submitStudentRequest',
  );
  await submit(input);
}
