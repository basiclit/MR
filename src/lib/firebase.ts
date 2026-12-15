import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIRESTORE_DATABASE_ID = firebaseConfig.firestoreDatabaseId;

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
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export interface ConnectionCheckResult {
  connected: boolean;
  message: string;
  checkedAt: string;
}

export async function testConnection(): Promise<ConnectionCheckResult> {
  const checkedAt = new Date().toISOString();
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return {
      connected: true,
      message: 'Connected to Cloud Firestore.',
      checkedAt,
    };
  } catch (error) {
    const raw = error instanceof Error ? error.message : String(error);
    if (raw.toLowerCase().includes('the client is offline') || raw.toLowerCase().includes('unavailable')) {
      console.error('Please check your Firebase configuration.', raw);
      return {
        connected: false,
        message: 'Unable to reach Cloud Firestore. Check your network connection or Firebase configuration.',
        checkedAt,
      };
    }
    if (raw.toLowerCase().includes('permission-denied') || raw.toLowerCase().includes('missing or insufficient permissions')) {
      // Expected response from default-deny security rule on /test/connection: confirms server reachability.
      return {
        connected: true,
        message: 'Connected to Cloud Firestore (security rules active).',
        checkedAt,
      };
    }
    return {
      connected: false,
      message: formatUserFriendlyError(error),
      checkedAt,
    };
  }
}

export function formatUserFriendlyError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);

  // Check if error is a serialized FirestoreErrorInfo JSON payload
  try {
    const parsed = JSON.parse(raw) as Partial<FirestoreErrorInfo>;
    if (parsed && typeof parsed.error === 'string') {
      return mapFirebaseMessage(parsed.error, parsed.operationType, parsed.path);
    }
  } catch {
    // Plain error string
  }

  return mapFirebaseMessage(raw);
}

function mapFirebaseMessage(
  raw: string,
  operationType?: OperationType,
  path?: string | null
): string {
  const lower = raw.toLowerCase();

  if (lower.includes('quota exceeded')) {
    return 'Firestore daily free-tier quota has been reached. Quota resets daily at midnight Pacific time.';
  }
  if (lower.includes('permission-denied') || lower.includes('missing or insufficient permissions')) {
    const target = path ? ` (${path})` : '';
    return `Unable to complete ${operationType ?? 'database'} operation${target} due to database security rule rejection (permission denied). This may be caused by organization/role permissions, record state rules, or field validation constraints.`;
  }
  if (lower.includes('the client is offline') || lower.includes('unavailable') || lower.includes('network-request-failed')) {
    return 'Network connection to the database failed. Check your internet connection and retry.';
  }
  if (lower.includes('auth/popup-closed-by-user')) {
    return 'Google sign-in popup was closed before completing authentication.';
  }
  if (lower.includes('auth/popup-blocked')) {
    return 'Sign-in popup was blocked by your browser. Allow popups for this site and try again.';
  }
  if (lower.includes('auth/unauthorized-domain')) {
    return 'This preview domain is not authorized for Firebase Google Sign-In. Add this domain under Firebase Console -> Authentication -> Authorized domains.';
  }
  if (lower.includes('auth/user-token-expired') || lower.includes('auth/id-token-expired') || lower.includes('requires-recent-login')) {
    return 'Your authentication session has expired. Please sign in again with Google.';
  }
  if (lower.includes('auth/user-disabled')) {
    return 'Your Google authentication account is disabled in Firebase Auth.';
  }
  return raw || 'An unexpected error occurred while communicating with the database.';
}
