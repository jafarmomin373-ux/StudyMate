# StudyMate AI — Admin Account Initialization & Security Guide

StudyMate AI enforces strict role-based access control (RBAC) across both React routing and Cloud Firestore security rules. Public registration **never** allows a user to select or assign themselves the `admin` role.

## 1. Enable Email/Password Sign-In in Firebase Console

Google Sign-In is provisioned automatically. To enable Email/Password registration and login:

1. Open the [Firebase Console](https://console.firebase.google.com/project/first-essence-l3zd3/authentication/providers).
2. Navigate to **Authentication → Sign-in method**.
3. Click **Email/Password**, toggle **Enable**, and click **Save**.

## 2. How Admin Access Is Verified

Admin privileges are checked in `firestore.rules` using:

1. **Bootstrapped Verified Owner**: The verified project owner email configured in `firestore.rules` (`request.auth.token.email_verified == true`).
2. **Trusted `/admins/{uid}` Registry**: Any Firebase Auth UID that has a document created inside the `/admins/{uid}` collection. Client SDK writes to `/admins` are strictly blocked (`allow create, update, delete: if false;`).

### Promoting Another Account to Admin (Firebase Console)

1. Have the user sign in once so they have a Firebase Auth UID.
2. Open **Firestore Database** for database `ai-studio-fe15401a-488e-4741-b5a1-6c646e7ca1d6`.
3. Create a document in the `admins` collection with Document ID equal to the user's exact **Firebase Auth UID**.
4. Add fields:
   - `uid` (string): same UID
   - `email` (string): user's verified email
   - `createdAt` (timestamp): current time

## 3. Assigning Custom Claims via Firebase Admin SDK (Production / Upgraded Project)

If you upgrade this project to a standard Google Cloud project with billing and IAM enabled, you can also run a trusted server-side script (outside the browser) using `firebase-admin`:

```ts
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

initializeApp({
  credential: applicationDefault(),
  projectId: 'first-essence-l3zd3',
});

async function promoteToAdmin(email: string) {
  const user = await getAuth().getUserByEmail(email);
  await getAuth().setCustomUserClaims(user.uid, { role: 'admin' });

  const db = getFirestore('ai-studio-fe15401a-488e-4741-b5a1-6c646e7ca1d6');
  await db.collection('admins').doc(user.uid).set({
    uid: user.uid,
    email: user.email,
    grantedBy: 'cli-admin-script',
    createdAt: FieldValue.serverTimestamp(),
  });
  await db.collection('users').doc(user.uid).set(
    { role: 'admin', updatedAt: FieldValue.serverTimestamp() },
    { merge: true }
  );

  console.log(`Promoted ${email} (${user.uid}) to admin.`);
}
```

Never commit service account JSON keys or expose Admin SDK credentials in frontend code.
