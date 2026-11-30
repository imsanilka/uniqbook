# Part 6 local setup

## Trusted roles and teams

Create the following documents in the Firestore Emulator (or have the project administrator provision them in the project):

- `profiles/{ADMIN_AUTH_UID}`: `{ "role": "admin" }`
- `teams/{TEAM_ID}`: `{ "name": "IT Support Team", "active": true }`

Create one team document for each real team. The team ID is the value written to `requests/{requestId}.assignedTeamId`. Do not let a client write `profiles`, `teams`, `requestOwners`, or request status fields.

## Emulator environment

Add these variables to the existing root `.env.local` without deleting the Firebase app settings already there. Use the Mac's LAN IP instead of `127.0.0.1` when testing from a physical phone:

```dotenv
EXPO_PUBLIC_FIREBASE_AUTH_EMULATOR_URL=http://127.0.0.1:9099
EXPO_PUBLIC_FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
EXPO_PUBLIC_FIREBASE_FUNCTIONS_EMULATOR_HOST=127.0.0.1:5001
```

In `functions/.env.local`, use a local dry-run setting:

```dotenv
EMAIL_DELIVERY_DRY_RUN=true
RESEND_FROM_EMAIL=notifications@example.invalid
```

In `functions/.secret.local`, put a dummy placeholder only if the emulator asks for the secret:

```dotenv
RESEND_API_KEY=local-dry-run-placeholder
```

The dry-run mode defaults to true, does not call Resend and does not send an email. The apply script creates safe local defaults only when those files do not already exist. Keep both local files out of Git. Do not paste API keys into chat or commit them.

## Build and local checks

```bash
cd functions
npm test
cd ..
npx tsc --noEmit
npm run lint
firebase emulators:start --only auth,firestore,functions,eventarc
```

Open a second terminal for Expo after the emulators are ready. Use emulator test accounts and synthetic request content. The Functions deployment has not been performed.

## Email provider activation

Actual email delivery requires a verified sender address/domain at Resend, the real `RESEND_API_KEY` secret, a correct `RESEND_FROM_EMAIL`, and an explicit `EMAIL_DELIVERY_DRY_RUN=false` setting. Do not enable real sending until the project owner approves it and a dedicated test recipient is configured.
