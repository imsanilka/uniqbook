# UniQbook project instructions

## Project scope

- UniQbook is a mobile student support and information app for SE303.3-MAD.
- Use Expo, React Native, TypeScript, Expo Router, Firebase Authentication and Cloud Firestore. Use Firebase Cloud Functions for authoritative ticket operations and email delivery.
- Read docs/ARCHITECTURE.md before changing shared routes, data models, function interfaces or access rules. When changing those contracts, update the document in the same change.
- Work on the issue and feature branch specified by the contributor. Preserve existing routes and other contributors' changes. Leave repository visibility, deployments, Git commits and pushes to the contributor unless explicitly requested.

## Code structure

- Use the route directory provided by the installed Expo Router template. Keep route files focused on navigation and rendering. Place feature behavior in src/features, reusable UI in src/components and Firebase initialization in src/lib.
- Keep business rules and Firebase calls outside screen components. Put authorization checks in the backend for every protected action. Treat UI role checks as navigation and display logic.
- Use the shared request status and role types. Add loading, empty, error and success states for asynchronous features. Validate user inputs and guard against repeated submissions.

## Data and access

- New sign-ups start with the student role. Privileged roles and team membership are assigned by an authorized administrator through a trusted server operation. Derive user identity from Firebase Authentication.
- Students can read only their own requests. Staff can access requests assigned to their department. Club officers can access enquiries assigned to their club and manage its content. Admins can oversee the whole system.
- Hide the identity of anonymous submissions from staff and club officers. Keep ownership data server-only. Keep emails, credentials and service accounts out of tickets, fixtures, logs and Git.
- Run authorization checks inside Cloud Functions. Deny direct client access to private ticket, ownership and mail collections. Use Firebase emulators and synthetic records for development tests.

## Verification and collaboration

- Use npm and commit package-lock.json when dependencies change. Keep local credentials in ignored files and use example configuration for team setup.
- Run the repository lint and TypeScript checks. Open the changed flow on a device or simulator where possible. For access changes, test permitted users and at least one user who should be denied.
- Report the changed files, verification actually performed and any tests still pending. For each PR, include its issue, a short summary and steps a reviewer can repeat. Record your own work under your own GitHub identity.
