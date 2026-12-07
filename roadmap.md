# Cooking app

## Capacitor packaging
- [x] Configure the production script to generate a static SPA shell and package only client assets at dist/index.html; retain a separate hosted build.
- [x] Test build-mode isolation, root entry-point packaging, and exclusion of temporary server output.

- [x] Replace Lovable sign-in with Firebase email/password and Google accounts.
- [x] Implement owner-only profiles, cooking progress, meal estimates, timers, and settings in Firestore with cross-device subscriptions.
- [x] Move timer subscriptions and delivery code to Firebase-backed storage.
- [x] Activate and verify Firebase sign-in and cross-device readback with private Firestore rules.
- [ ] Activate Firebase background delivery — timer indexes require Firebase index-management permission.
- [x] Add a persistent header theme toggle and full charcoal dark theme.

- [x] Build ingredient and equipment input with meal discovery.
- [x] Add cooking-time advice and a working timer.
- [x] Connect online recipe research and verify both flows.

- [x] Rename the app to Pantry to Plate.

- [x] Add meal camera/upload and AI calorie estimates.
- [x] Add persistent timer, permission requests, and audible alerts.
- [ ] Verify closed-app timer delivery after the required timer indexes are deployed.
- [x] Verify photo estimation and timer alerts.

## Profile and leveling
- [x] Add visible email signup, verification guidance, resend, and account refresh; verify real signup, unverified safety, and mobile fit.
- [x] Build profile dashboard, saved dishes, XP rewards, milestone badges, and level notices.
- [x] Publish private Firebase gamification rules and verify real-account rewards/readback, duplicate protection, mobile dark mode, and protected Owner rendering.
- [x] Implement automatic Owner activation for the designated verified Firebase account.
- [ ] Assign verified Owner account — designated email is not registered; automatic activation requires sign-up and email verification.
