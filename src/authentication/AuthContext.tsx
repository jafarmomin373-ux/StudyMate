import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, googleProvider } from '../firebase/config';
import {
  checkAdminDocExists,
  createUserProfile,
  getUserProfile,
  logActivity,
  touchLastLogin,
} from '../services/firestoreService';
import type { UserProfile } from '../types';

export interface RegisterInput {
  fullName: string;
  email: string;
  password: string;
  college: string;
  course: string;
  semester: string;
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isAdmin: boolean;
  isAccountDisabled: boolean;
  loginWithEmail: (email: string, password: string, rememberMe: boolean) => Promise<void>;
  registerWithEmail: (input: RegisterInput) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshEmailVerification: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function mapAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email address or password. Please check your details and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please sign in instead.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes and try again.';
    case 'auth/user-disabled':
      return 'This account has been disabled by an administrator.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in window was closed before completing authentication.';
    case 'auth/popup-blocked':
      return 'Popup was blocked by the browser. Please allow popups and try again.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Console. Enable it under Authentication > Sign-in method, or use Continue with Google.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  const resolveUserState = useCallback(async (firebaseUser: User | null) => {
    if (!firebaseUser) {
      setUser(null);
      setProfile(null);
      setIsAdmin(false);
      setLoading(false);
      return;
    }

    setUser(firebaseUser);
    try {
      // Determine trusted admin status: verified owner email OR /admins/{uid} doc
      const isOwnerAdmin =
        Boolean(firebaseUser.emailVerified) &&
        firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
      const hasAdminRecord = isOwnerAdmin ? true : await checkAdminDocExists(firebaseUser.uid);

      let existingProfile = await getUserProfile(firebaseUser.uid);
      if (!existingProfile) {
        existingProfile = await createUserProfile({
          uid: firebaseUser.uid,
          fullName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Student',
          email: firebaseUser.email || '',
          college: '',
          course: '',
          semester: '',
          role: hasAdminRecord ? 'admin' : 'user',
        });
      } else {
        void touchLastLogin(firebaseUser.uid);
      }

      setProfile(existingProfile);
      setIsAdmin(hasAdminRecord);
    } catch (err) {
      console.error('Failed to resolve user profile:', err);
      setProfile(null);
      setIsAdmin(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      void resolveUserState(firebaseUser);
    });
    return unsubscribe;
  }, [resolveUserState]);

  const loginWithEmail = useCallback(async (email: string, password: string, rememberMe: boolean) => {
    await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence);
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    void logActivity(
      cred.user.uid,
      cred.user.displayName || email.split('@')[0],
      'login',
      'Signed in to StudyMate AI'
    );
  }, []);

  const registerWithEmail = useCallback(async (input: RegisterInput) => {
    await setPersistence(auth, browserLocalPersistence);
    const cred = await createUserWithEmailAndPassword(auth, input.email.trim(), input.password);
    await updateProfile(cred.user, { displayName: input.fullName.trim() });

    // Security invariant: never allow normal registration to self-assign admin role
    const isOwnerAdmin =
      Boolean(cred.user.emailVerified) &&
      cred.user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

    const created = await createUserProfile({
      uid: cred.user.uid,
      fullName: input.fullName.trim(),
      email: input.email.trim(),
      college: input.college.trim(),
      course: input.course.trim(),
      semester: input.semester.trim(),
      role: isOwnerAdmin ? 'admin' : 'user',
    });

    setUser(cred.user);
    setProfile(created);
    setIsAdmin(isOwnerAdmin);

    void logActivity(cred.user.uid, input.fullName.trim(), 'login', 'Created a new StudyMate AI account');

    try {
      await sendEmailVerification(cred.user);
    } catch {
      // Non-blocking: user can resend verification later
    }
  }, []);

  const loginWithGoogle = useCallback(async () => {
    await setPersistence(auth, browserLocalPersistence);
    const cred = await signInWithPopup(auth, googleProvider);
    void logActivity(
      cred.user.uid,
      cred.user.displayName || cred.user.email?.split('@')[0] || 'Student',
      'login',
      'Signed in with Google'
    );
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
    setUser(null);
    setProfile(null);
    setIsAdmin(false);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) return;
    const latest = await getUserProfile(auth.currentUser.uid);
    if (latest) setProfile(latest);
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) throw new Error('No signed-in user.');
    await sendEmailVerification(auth.currentUser);
  }, []);

  const refreshEmailVerification = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await reload(auth.currentUser);
    const updatedUser = auth.currentUser;
    await updatedUser.getIdToken(true);
    await resolveUserState(updatedUser);
    return updatedUser.emailVerified;
  }, [resolveUserState]);

  const isAccountDisabled = profile?.accountStatus === 'disabled';

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        isAdmin,
        isAccountDisabled,
        loginWithEmail,
        registerWithEmail,
        loginWithGoogle,
        resetPassword,
        logout,
        refreshProfile,
        resendVerificationEmail,
        refreshEmailVerification,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
