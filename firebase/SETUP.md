# Firebase activation

The app uses the existing connected Firebase web project for Authentication, Firestore, and Messaging. Lovable Cloud remains only the server runtime and scheduler, not visitor accounts or saved data.

1. In Firebase Console, select the connected Pantry to Plate project.
2. Authentication → Get started → Sign-in method: enable Email/Password and Google. Add the published app domain and preview domain under Settings → Authorized domains (localhost is needed for local verification).
3. Firestore Database → Create database: choose production mode and the desired location. Enable the Cloud Firestore API if prompted.
4. Publish `firebase/firestore.rules` in Firestore → Rules. These rules limit profiles, settings, cooking progress, meal estimates, timers, and devices to their account owner. Do not use test-mode public access.
5. Deploy the supplied indexes in `firebase/firestore.indexes.json`. With Firebase CLI signed into this project: `firebase deploy --only firestore --project pantry-to-plate-532c4` from the project root. The rules and indexes are referenced by `firebase.json`.
6. For the existing once-per-minute timer delivery job, supply `FIREBASE_SERVICE_ACCOUNT_JSON` through the secure Lovable secret form. Firebase Console → Project settings → Service accounts → Generate new private key. The service account needs Firestore access (Cloud Datastore User or equivalent). Never put this JSON in application source or chat. The FCM connector remains responsible for push sending.
7. Publish after the secure secret is added. Verify sign-up, verification email, profile changes, ingredients, settings, and an active timer on a second device signed into the same Firebase account.

Existing Lovable Cloud accounts and data are not automatically transferred: Firebase accounts are a separate identity system. No old data is deleted. Guest cooking inputs can be saved when first signing into a new Firebase account; account changes reset state before reading the next account's documents. Meal photos are never stored; only notes and structured estimate results sync.

An active countdown syncs its absolute deadline. Push permission and device subscriptions are device-specific. Browser/phone settings can delay or silence notifications; delivery is checked once per minute, not guaranteed precisely at the deadline.
