import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyBX9OpKXdaP9hMFoQa3nlxYLcOGcUYG6bM',
  authDomain: 'hyperion-pass.firebaseapp.com',
  projectId: 'hyperion-pass',
  storageBucket: 'hyperion-pass.firebasestorage.app',
  messagingSenderId: '127384149687',
  appId: '1:127384149687:web:0551ab8ce880060fbd3732',
  measurementId: 'G-0W0ZPBL8QR',
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

let analytics: Analytics | null = null;
isSupported()
  .then((supported) => {
    if (supported) {
      analytics = getAnalytics(app);
    }
  })
  .catch(() => {
    analytics = null;
  });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
}

export function logFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): string {
  const message = error instanceof Error ? error.message : String(error);
  const info: FirestoreErrorInfo = {
    error: message,
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(info));
  return message;
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('the client is offline')) {
      console.error('Firestore client appears offline. Verify Firebase configuration.');
      return false;
    }
    return true;
  }
}

export { app, db, analytics };
