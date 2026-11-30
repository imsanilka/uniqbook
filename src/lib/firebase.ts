
import { getApp, getApps, initializeApp } from 'firebase/app';
import { connectAuthEmulator, type Auth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions } from 'firebase/functions';

import { initializeFirebaseAuth } from './firebase-auth';

let auth: Auth | undefined;

function getEmulatorConfig(projectId: string) {
  const demo = process.env.EXPO_PUBLIC_FIREBASE_DEMO === 'true' || projectId.startsWith('demo-');
  const authUrl = process.env.EXPO_PUBLIC_FIREBASE_AUTH_EMULATOR_URL?.trim();
  const firestoreHost = process.env.EXPO_PUBLIC_FIRESTORE_EMULATOR_HOST?.trim();
  const functionsHost = process.env.EXPO_PUBLIC_FIREBASE_FUNCTIONS_EMULATOR_HOST?.trim();

  if (demo) {
    if (!__DEV__ || !projectId.startsWith('demo-') || !authUrl || !firestoreHost || !functionsHost) {
      throw new Error('Firebase demo mode requires a demo project and all three emulator endpoints.');
    }
    const authAddress = new URL(authUrl);
    const firestore = parseEmulatorAddress(firestoreHost, 8080);
    const functions = parseEmulatorAddress(functionsHost, 5001);
    if (authAddress.protocol !== 'http:' || authAddress.username || authAddress.password ||
        authAddress.pathname !== '/' || authAddress.search || authAddress.hash ||
        authAddress.hostname !== firestore.host || authAddress.hostname !== functions.host ||
        !/^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(authAddress.hostname)) {
      throw new Error('Firebase demo emulators must use the same local host.');
    }
  }

  return { authUrl, firestoreHost, functionsHost };
}

export function getFirebaseAuth(): Auth {
  if (auth) return auth;

  const apiKey = process.env.EXPO_PUBLIC_FIREBASE_API_KEY?.trim();
  const authDomain = process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim();
  const projectId = process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  const appId = process.env.EXPO_PUBLIC_FIREBASE_APP_ID?.trim();

  if (!apiKey || !authDomain || !projectId || !appId) {
    throw new Error('Add the Firebase web app settings to .env.local and restart Expo.');
  }
  const { authUrl } = getEmulatorConfig(projectId);

  // A separate demo app keeps cached cloud Auth sessions out of the demo.
  const name = projectId.startsWith('demo-') ? projectId : '[DEFAULT]';
  const app = getApps().some((app) => app.name === name)
    ? getApp(name)
    : initializeApp({ apiKey, authDomain, projectId, appId }, name);

  const instance = initializeFirebaseAuth(app);
  if (__DEV__ && authUrl && !instance.emulatorConfig) {
    connectAuthEmulator(instance, authUrl);
  }

  auth = instance;
  return auth;
}

let firestoreEmulatorConnected = false;
let functionsEmulatorConnected = false;

function parseEmulatorAddress(value: string, defaultPort: number) {
  const [host, portText, extra] = value.split(':');
  const port = portText ? Number(portText) : defaultPort;
  if (!host || extra !== undefined || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid emulator address: ${value}`);
  }
  return { host, port };
}

export function getFirebaseDb() {
  const db = getFirestore(getFirebaseAuth().app);
  const emulatorAddress = process.env.EXPO_PUBLIC_FIRESTORE_EMULATOR_HOST?.trim();
  if (__DEV__ && emulatorAddress && !firestoreEmulatorConnected) {
    const { host, port } = parseEmulatorAddress(emulatorAddress, 8080);
    connectFirestoreEmulator(db, host, port);
    firestoreEmulatorConnected = true;
  }
  return db;
}

export function getFirebaseFunctions() {
  const functions = getFunctions(getFirebaseAuth().app);
  const emulatorAddress = process.env.EXPO_PUBLIC_FIREBASE_FUNCTIONS_EMULATOR_HOST?.trim();
  if (__DEV__ && emulatorAddress && !functionsEmulatorConnected) {
    const { host, port } = parseEmulatorAddress(emulatorAddress, 5001);
    connectFunctionsEmulator(functions, host, port);
    functionsEmulatorConnected = true;
  }
  return functions;
}
