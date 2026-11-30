const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { randomUUID } = require('node:crypto');
const requireFunctions = require('node:module').createRequire(require.resolve('../functions/package.json'));
const { initializeApp, deleteApp } = requireFunctions('firebase-admin/app');
const { getAuth } = requireFunctions('firebase-admin/auth');
const { getFirestore, Timestamp } = requireFunctions('firebase-admin/firestore');
const clientApp = require('firebase/app');
const clientAuth = require('firebase/auth');
const clientDb = require('firebase/firestore');
const clientFunctions = require('firebase/functions');

const projectId = 'demo-uniqbook';
const host = '127.0.0.1';
const ports = { auth: 9199, firestore: 8187, functions: 5101 };
const roles = {
  'student-a': { role: 'student' },
  'student-b': { role: 'student' },
  'it-staff': { role: 'staff', teamId: 'demo-it' },
  'facilities-staff': { role: 'staff', teamId: 'demo-facilities' },
  admin: { role: 'admin' },
};
const email = (name) => `${name}@uniqbook.example.invalid`;
const uid = (name) => `uniqbook-demo-${name}`;

async function hubJson(path) {
  const response = await fetch(`http://${host}:4401${path}`, { redirect: 'error', signal: AbortSignal.timeout(3000) });
  if (!response.ok) throw new Error('Demo emulator hub is unavailable.');
  return response.json();
}

async function verifyEmulators() {
  const locator = JSON.parse(await readFile(join(tmpdir(), `hub-${projectId}.json`), 'utf8'));
  const [hub, emulators] = await Promise.all([hubJson('/'), hubJson('/emulators')]);
  assert.equal(hub.pid, locator.pid);
  assert.ok(locator.origins.includes(`http://${host}:4401`));
  for (const [name, port] of Object.entries(ports)) {
    assert.equal(emulators[name]?.port, port);
    assert.ok([host, '0.0.0.0'].includes(emulators[name]?.host));
  }
  process.env.FIREBASE_AUTH_EMULATOR_HOST = `${host}:${ports.auth}`;
  process.env.FIRESTORE_EMULATOR_HOST = `${host}:${ports.firestore}`;
  process.env.METADATA_SERVER_DETECTION = 'none';
}

async function seed(auth, db, password) {
  for (const name of Object.keys(roles)) {
    const user = await auth.getUser(uid(name)).catch((error) => {
      if (error.code === 'auth/user-not-found') return null;
      throw error;
    });
    if (user) assert.equal(user.email, email(name));
    else await auth.createUser({ uid: uid(name), email: email(name), password });
  }

  const records = {
    'teams/demo-it': { name: 'IT Support', type: 'department', active: true },
    'teams/demo-facilities': { name: 'Facilities Support', type: 'department', active: true },
    'categories/demo-it': { label: 'IT Support', active: true, destinationTeamId: 'demo-it' },
    'categories/demo-facilities': { label: 'Facilities', active: true, destinationTeamId: 'demo-facilities' },
    'articles/demo-lms-upload': {
      title: 'What should I check before uploading coursework?',
      content: 'Check the assignment file type and size limits. Keep a local copy and record the time of any upload error.',
      category: 'IT Support', type: 'Verified', status: 'published', approvedBy: uid('admin'),
    },
    'articles/demo-room-report': {
      title: 'How do I report a classroom issue?',
      content: 'Choose Facilities and include the fictional building, room number, and a short description of the issue.',
      category: 'Facilities', type: 'Verified', status: 'published', approvedBy: uid('admin'),
    },
    'clubs/demo-makers': {
      name: 'Maple Grove Makers Club', description: 'A fictional group for beginner electronics and craft projects.',
      category: 'Technology', status: 'published',
    },
    'clubs/demo-reading': {
      name: 'Lantern Reading Circle', description: 'A fictional student book discussion group.',
      category: 'Arts', status: 'published',
    },
    'events/demo-workshop': {
      title: 'Paper circuits workshop', description: 'Build a paper circuit with the fictional Makers Club.',
      date: Timestamp.fromDate(new Date('2030-04-12T09:00:00Z')), location: 'Maple Grove Studio',
      clubID: 'demo-makers', category: 'Technology', status: 'published',
    },
    'events/demo-reading': {
      title: 'Short-story discussion', description: 'Bring a short story to discuss with the fictional Reading Circle.',
      date: Timestamp.fromDate(new Date('2030-04-15T09:00:00Z')), location: 'Lantern Study Hall',
      clubID: 'demo-reading', category: 'Arts', status: 'published',
    },
  };
  for (const [name, profile] of Object.entries(roles)) records[`profiles/${uid(name)}`] = profile;
  for (const [path, record] of Object.entries(records)) {
    await db.doc(path).create(record).catch((error) => {
      if (error.code !== 6) throw error; // ALREADY_EXISTS
    });
  }
}

async function smoke(db, password) {
  clientDb.setLogLevel('silent');
  const app = clientApp.initializeApp({ projectId, apiKey: 'demo-api-key', appId: 'demo-app-id' });
  const auth = clientAuth.getAuth(app);
  const firestore = clientDb.getFirestore(app);
  const functions = clientFunctions.getFunctions(app);
  clientAuth.connectAuthEmulator(auth, `http://${host}:${ports.auth}`, { disableWarnings: true });
  clientDb.connectFirestoreEmulator(firestore, host, ports.firestore);
  clientFunctions.connectFunctionsEmulator(functions, host, ports.functions);
  const signIn = (name) => clientAuth.signInWithEmailAndPassword(auth, email(name), password);
  const invoke = async (name, data = {}) => (await clientFunctions.httpsCallable(functions, name)(data)).data;
  const read = (path) => clientDb.getDocFromServer(clientDb.doc(firestore, path));

  try {
    // Shared run tokens distinguish this pair from tickets in previous smoke runs.
    const run = randomUUID().replaceAll('-', '').match(/.{8}/g).join(' ');
    const submit = (title, description) => invoke('submitStudentRequest', {
      title, description: `${description} ${run}`, category: 'IT Support',
      requestType: 'Report Issue', anonymous: true, assignedTeamId: 'demo-facilities',
    });
    await signIn('student-a');
    const { requestId: first } = await submit('LMS upload failure', 'Course file upload shows timeout');
    assert.equal((await invoke('getMyRequest', { requestId: first })).request.status, 'Assigned');
    for (const path of ['articles/demo-lms-upload', 'clubs/demo-makers', 'events/demo-workshop']) {
      assert.ok((await read(path)).exists());
    }
    for (const path of [`requests/${first}`, `requestOwners/${first}`, 'teams/demo-it', 'categories/demo-it']) {
      await assert.rejects(read(path), { code: 'permission-denied' });
    }
    await assert.rejects(clientDb.setDoc(clientDb.doc(firestore, `profiles/${uid('student-a')}`), { role: 'admin' }),
      { code: 'permission-denied' });
    await assert.rejects(invoke('getAdminDashboard'), { code: 'functions/permission-denied' });

    await signIn('student-b');
    await assert.rejects(invoke('getMyRequest', { requestId: first }), { code: 'functions/not-found' });
    const { requestId: second } = await submit('LMS upload timeout', 'Course file upload shows error');
    const requests = await Promise.all([first, second].map(async (id) => (await db.doc(`requests/${id}`).get()).data()));
    assert.ok(requests.every((request) => request.assignedTeamId === 'demo-it' &&
      request.status === 'Assigned' && !('userId' in request)));
    const groupId = requests[0].similarGroupId;
    assert.ok(groupId && requests[1].similarGroupId === groupId);
    await assert.rejects(read(`issueGroups/${groupId}`), { code: 'permission-denied' });

    await signIn('it-staff');
    const staffRequest = await invoke('getStaffRequest', { requestId: first });
    assert.equal(staffRequest.assignedTeamId, 'demo-it');
    assert.ok(!('userId' in staffRequest) && !('ownerUid' in staffRequest));
    await signIn('facilities-staff');
    await assert.rejects(invoke('getStaffRequest', { requestId: first }), { code: 'functions/permission-denied' });
    await signIn('admin');
    const dashboard = await invoke('getAdminDashboard');
    assert.equal((await db.doc(`issueGroups/${groupId}`).get()).get('requestCount'), 2);
    const group = dashboard.issueGroups.find((item) => item.id === groupId);
    if (group) assert.deepEqual(group, { id: groupId, category: 'IT Support', requestCount: 2 });
    else assert.equal(dashboard.issueGroups.length, 10);
    await assert.rejects(read(`issueGroups/${groupId}`), { code: 'permission-denied' });

    for (const id of [first, second]) {
      const deadline = Date.now() + 20000;
      let deliveredDryRun = false;
      do {
        const outbox = await db.collection('mailOutbox').where('requestId', '==', id).get();
        deliveredDryRun = outbox.size === 1 && outbox.docs[0].get('deliveryState') === 'dry-run' &&
          outbox.docs[0].get('sentAt') === null;
        if (deliveredDryRun) await assert.rejects(read(outbox.docs[0].ref.path), { code: 'permission-denied' });
        if (!deliveredDryRun) await new Promise((resolve) => setTimeout(resolve, 300));
      } while (!deliveredDryRun && Date.now() < deadline);
      assert.ok(deliveredDryRun, 'Expected the local email worker to record dry-run.');
    }
  } finally {
    await clientApp.deleteApp(app);
  }
}

async function main() {
  const mode = process.argv[2];
  const password = process.env.UNIQBOOK_DEMO_PASSWORD;
  if (!['seed', 'smoke'].includes(mode) || !password || password.length < 8) {
    throw new Error('Choose seed or smoke and set UNIQBOOK_DEMO_PASSWORD to at least eight characters.');
  }
  await verifyEmulators();
  const app = initializeApp({ projectId });
  try {
    if (mode === 'seed') await seed(getAuth(app), getFirestore(app), password);
    else await smoke(getFirestore(app), password);
  } finally {
    await deleteApp(app);
  }
  console.log(mode === 'seed' ? 'Demo accounts and content are ready.' :
    'Local Auth, Firestore rules, authenticated callables, routing, grouping, and email dry-run passed.');
}

main().catch((error) => {
  // Firebase and assertion errors can contain request data. Keep output to a safe diagnostic.
  const code = error.code;
  console.error('Demo command failed' + (typeof code === 'string' && /^[\w/-]+$/.test(code) ? ` (${code})` : '') +
    '. Check emulator readiness, the selected command, and the demo password.');
  process.exitCode = 1;
});
