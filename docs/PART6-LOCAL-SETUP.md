# UniQbook local demo

The demo uses the synthetic Firebase project `demo-uniqbook`. The app, Auth, Firestore, and Functions all use that ID. Run the following commands from the repository root in Bash or Zsh on macOS or Linux.

## Install and start

Use Node.js 22, npm, Java 21 or newer, and Firebase CLI 15.37.0. Install the CLI and cache the Firestore Emulator binary once if needed. These are tooling downloads. The demo itself requires no Firebase account or cloud project.

```bash
npm ci
npm --prefix functions ci
npm install -g firebase-tools@15.37.0
CI=1 firebase setup:emulators:firestore
bash scripts/start-demo-emulators.sh
```

If Firebase CLI is already installed outside `PATH`, set `UNIQBOOK_FIREBASE_BIN` to its executable for the last command. The launcher checks its ports, builds Functions, and starts Auth on `9199`, Firestore on `8187`, Functions on `5101`, Eventarc on `9399`, and the hub on `4401`. It leaves the standard ports alone. It loads the tracked Firestore rules and indexes and stages Functions in a temporary directory without reading the repo's `.env`, `.env.local`, or Firebase alias. The isolated copy explicitly enables `EMAIL_DELIVERY_DRY_RUN=true` and supplies a dummy secret so the CLI can start the email trigger without querying Secret Manager. Leave this terminal running. Stop the stack with Ctrl+C when finished. Starting a new stack starts a fresh in-memory dataset.

## Seed and verify

In a second terminal, choose a throwaway demo password of at least eight characters. Use the same password while this stack is running. The input is hidden and the password stays in this shell's environment until you unset it.

```bash
bash
read -r -s -p 'Local demo password: ' UNIQBOOK_DEMO_PASSWORD; printf '\n'
export UNIQBOOK_DEMO_PASSWORD
node scripts/demo-data.cjs seed
node scripts/demo-data.cjs smoke
FIRESTORE_EMULATOR_HOST=127.0.0.1:8187 npm --prefix functions test
unset UNIQBOOK_DEMO_PASSWORD
```

If the seed command reports that the emulator is unavailable, wait a few seconds and retry. It checks the `demo-uniqbook` hub locator and local ports before writing. Re-running it with the same password creates missing accounts and seed records and preserves existing ones. The optional smoke test adds two synthetic tickets per run. Skip it before a live presentation if you want an empty request queue. The unit and handler integration tests use separate synthetic projects in the local Firestore Emulator.

Sign into the app with the chosen local password and one of these synthetic login IDs. The reserved `.invalid` domain has no real inbox.

| Login ID | Role |
| --- | --- |
| `student-a@uniqbook.example.invalid` | Student A |
| `student-b@uniqbook.example.invalid` | Student B |
| `it-staff@uniqbook.example.invalid` | IT Support staff |
| `facilities-staff@uniqbook.example.invalid` | Facilities Support staff |
| `admin@uniqbook.example.invalid` | Administrator |

The seed includes active IT and Facilities teams, two verified fictional articles, and two fictional clubs and events. An exact `categories.label` match, such as `IT Support`, requires one active category document with `destinationTeamId` pointing to an active `teams` document. Missing, invalid, duplicate, or inactive configuration leaves the request Submitted for manual triage. Academic has no route in the seed.

## Launch the app

In a third terminal, set the host and placeholder app settings. These shell settings bypass local dotenv files, and demo mode requires a `demo-` project and all three emulator endpoints on the same local host.

```bash
export UNIQBOOK_DEMO_HOST=127.0.0.1
export EXPO_NO_DOTENV=1 EXPO_OFFLINE=1
export EXPO_PUBLIC_FIREBASE_DEMO=true
export EXPO_PUBLIC_FIREBASE_PROJECT_ID=demo-uniqbook
export EXPO_PUBLIC_FIREBASE_API_KEY=demo-api-key
export EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=localhost
export EXPO_PUBLIC_FIREBASE_APP_ID=demo-app-id
export EXPO_PUBLIC_FIREBASE_AUTH_EMULATOR_URL="http://$UNIQBOOK_DEMO_HOST:9199"
export EXPO_PUBLIC_FIRESTORE_EMULATOR_HOST="$UNIQBOOK_DEMO_HOST:8187"
export EXPO_PUBLIC_FIREBASE_FUNCTIONS_EMULATOR_HOST="$UNIQBOOK_DEMO_HOST:5101"
```

- **Expo web**. Run `npm run web -- --localhost --clear --port 8086` and open the URL shown by Expo. If an earlier Expo process owns that port, stop that preview or choose an unused port.
- **iOS Simulator**. On a Mac with a compatible simulator and Expo Go installed, run `npm run ios -- --go --localhost`.
- **Android Studio emulator**. Set `UNIQBOOK_DEMO_HOST=10.0.2.2` before exporting the three endpoint variables above, then run `npm run android -- --go` with a compatible Expo Go installed.
- **Physical phone**. On a trusted private Wi-Fi network, start the emulator stack with `UNIQBOOK_DEMO_BIND_HOST=0.0.0.0 bash scripts/start-demo-emulators.sh`. Set `UNIQBOOK_DEMO_HOST` to the computer's private LAN address before exporting the three endpoint variables above, run `npm start -- --go --lan`, and scan the QR code with a compatible Expo Go. Stop the LAN-bound stack after the demo. The LAN listener is for synthetic data on a trusted network.

Restart Expo after changing the endpoints. With `EXPO_NO_DOTENV=1`, Metro also excludes dotenv files from the development bundle so they cannot override the shell settings. If an emulator is down, the app will fail against the configured local endpoint instead of moving that service to Firebase Cloud.

## Manual demo walkthrough

1. Sign in as Student A and submit an anonymous IT Support report titled **LMS upload failure**, with description **Course file upload shows timeout**. In **My Requests**, confirm it is **Assigned** and in **Notifications**, check for the assignment notice.
2. Sign in as Student B and submit **LMS upload timeout**, with description **Course file upload shows error**, also in IT Support. Confirm each student can see only their own request. The reports score 0.75 using Jaccard similarity over unique normalized tokens. The backend searches the 30 newest open requests in the category and requires at least 0.65 and the same current team assignment.
3. Sign in as IT Support staff and confirm both reports appear in the queue with anonymous identities hidden. Sign in as Facilities Support staff and confirm the IT requests are absent.
4. Sign in as Administrator. In **Common Issue Groups**, confirm the IT Support pair has a count of 2 on a fresh demo. Open a request and check **Submitted → Assigned** in its history. Use an Academic report to demonstrate the Submitted fallback and manual assignment.
5. Sign in as a student and open **Knowledge Base** and **Clubs & Events** to confirm the seeded content appears. The HTTP smoke test also verifies that direct client reads of private requests, ownership, routing and grouping records are denied, and that the email worker records `dry-run`.

Group counts include resolved members. Resolved requests cannot anchor new matches. See [the architecture](ARCHITECTURE.md#similar-request-grouping) for the data model and privacy details.
