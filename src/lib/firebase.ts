import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, type Firestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyCn3G9x20xeQjdHoImaekYZl-xavNq_oH0',
  authDomain: 'my-period-d2e81.firebaseapp.com',
  projectId: 'my-period-d2e81',
  storageBucket: 'my-period-d2e81.firebasestorage.app',
  messagingSenderId: '128319941956',
  appId: '1:128319941956:web:032cc7e8536fc15f65bb11',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

let firestore: Firestore;
try {
  firestore = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
} catch {
  firestore = initializeFirestore(app, {});
}
export const db = firestore;
