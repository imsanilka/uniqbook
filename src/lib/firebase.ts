
import { getApp, getApps, initializeApp } from 'firebase/app';
import { connectAuthEmulator, type Auth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions } from 'firebase/functions';

import { initializeFirebaseAuth } from './firebase-auth';

let auth: Auth | undefined;

export function getFirebaseAuth(): Auth {
  if (auth) return auth;

  const apiKey = process.env.EXPO_PUBLIC_FIREBASE_API_KEY?.trim();
  const authDomain = process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim();
  const projectId = process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  const appId = process.env.EXPO_PUBLIC_FIREBASE_APP_ID?.trim();

  if (!apiKey || !authDomain || !projectId || !appId) {
    throw new Error('Add the Firebase web app settings to .env.local and restart Expo.');
  }

  const app = getApps().some(({ name }) => name === '[DEFAULT]')
    ? getApp()
    : initializeApp({ apiKey, authDomain, projectId, appId });

  const instance = initializeFirebaseAuth(app);
  const emulatorUrl = process.env.EXPO_PUBLIC_FIREBASE_AUTH_EMULATOR_URL?.trim();

  if (__DEV__ && emulatorUrl && !instance.emulatorConfig) {
    connectAuthEmulator(instance, emulatorUrl);
  }

  auth = instance;
  return auth;
}

let firestoreEmulatorConnected = false;
let functionsEmulatorConnected = false;

function parseEmulatorAddress(value: string, defaultPort: number) {
  const [host, portText] = value.split(':');
  const port = portText ? Number(portText) : defaultPort;
  if (!host || !Number.isInteger(port) || port < 1 || port > 65535) {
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
