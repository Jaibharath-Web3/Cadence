import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { Habit, HabitLog, LeaderboardEntry, UserPreferences } from '../types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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
  path: string | null,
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

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await firebaseSignOut(auth);
}

const VALID_ID_RE = /^[a-zA-Z0-9_\-]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 128);
  return VALID_ID_RE.test(cleaned) ? cleaned : `id_${Date.now()}`;
}

export async function fetchUserCloudState(userId: string): Promise<{
  preferences: UserPreferences | null;
  habits: Habit[];
  logs: HabitLog[];
}> {
  if (!VALID_ID_RE.test(userId)) {
    throw new Error('Invalid user ID.');
  }

  let preferences: UserPreferences | null = null;
  const profilePath = `users/${userId}/private/profile`;
  try {
    const snap = await getDoc(doc(db, 'users', userId, 'private', 'profile'));
    if (snap.exists()) {
      const data = snap.data();
      preferences = {
        displayName: String(data.displayName || 'Cadence Member').slice(0, 60),
        plan: data.plan === 'pro' ? 'pro' : 'free',
        themeAccent: ['emerald', 'cobalt', 'amber', 'violet', 'rose'].includes(data.themeAccent)
          ? data.themeAccent
          : 'emerald',
        darkMode: Boolean(data.darkMode),
        reminderEnabled: Boolean(data.reminderEnabled),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  const habits: Habit[] = [];
  const habitsPath = `users/${userId}/habits`;
  try {
    const q = query(
      collection(db, 'users', userId, 'habits'),
      where('ownerId', '==', userId),
      limit(100),
    );
    const snap = await getDocs(q);
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      habits.push({
        id: docSnap.id,
        name: String(d.name || '').slice(0, 80),
        category: d.category,
        cadence: d.cadence === 'weekly' ? 'weekly' : 'daily',
        targetCount: Math.max(1, Math.min(100, Number(d.targetCount) || 1)),
        unit: d.unit ? String(d.unit).slice(0, 24) : undefined,
        weeklyTargetDays: Math.max(1, Math.min(7, Number(d.weeklyTargetDays) || 7)),
        points: Math.max(5, Math.min(200, Number(d.points) || 10)),
        reminderTime: d.reminderTime && TIME_RE.test(String(d.reminderTime)) ? String(d.reminderTime) : undefined,
        archived: Boolean(d.archived),
        createdAt: d.createdAt?.toDate ? d.createdAt.toDate().toISOString() : new Date().toISOString(),
        updatedAt: d.updatedAt?.toDate ? d.updatedAt.toDate().toISOString() : new Date().toISOString(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, habitsPath);
  }

  const logs: HabitLog[] = [];
  const logsPath = `users/${userId}/logs`;
  try {
    const q = query(
      collection(db, 'users', userId, 'logs'),
      where('ownerId', '==', userId),
      limit(500),
    );
    const snap = await getDocs(q);
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      if (!DATE_RE.test(String(d.date))) return;
      logs.push({
        id: docSnap.id,
        habitId: String(d.habitId),
        date: String(d.date),
        count: Math.max(0, Math.min(100, Number(d.count) || 0)),
        completed: Boolean(d.completed),
        pointsEarned: Math.max(0, Math.min(500, Number(d.pointsEarned) || 0)),
        updatedAt: d.updatedAt?.toDate ? d.updatedAt.toDate().toISOString() : new Date().toISOString(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, logsPath);
  }

  return { preferences, habits, logs };
}

export async function saveProfileToCloud(
  user: User,
  prefs: UserPreferences,
): Promise<void> {
  const userId = user.uid;
  const profileRef = doc(db, 'users', userId, 'private', 'profile');
  const profilePath = `users/${userId}/private/profile`;
  try {
    const existing = await getDoc(profileRef);
    const cleanName = (prefs.displayName.trim() || user.displayName || 'Cadence User').slice(0, 60);
    if (existing.exists()) {
      await setDoc(
        profileRef,
        {
          ownerId: userId,
          displayName: cleanName,
          plan: prefs.plan,
          themeAccent: prefs.themeAccent,
          darkMode: prefs.darkMode,
          reminderEnabled: prefs.reminderEnabled,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    } else {
      const payload: Record<string, unknown> = {
        ownerId: userId,
        displayName: cleanName,
        plan: prefs.plan,
        themeAccent: prefs.themeAccent,
        darkMode: prefs.darkMode,
        reminderEnabled: prefs.reminderEnabled,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (user.email) {
        payload.email = user.email.slice(0, 160);
      }
      await setDoc(profileRef, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }
}

export async function saveHabitToCloud(userId: string, habit: Habit): Promise<void> {
  const hid = sanitizeId(habit.id);
  const habitRef = doc(db, 'users', userId, 'habits', hid);
  const habitPath = `users/${userId}/habits/${hid}`;
  try {
    const existing = await getDoc(habitRef);
    const base: Record<string, unknown> = {
      ownerId: userId,
      name: habit.name.trim().slice(0, 80) || 'Habit',
      category: habit.category,
      cadence: habit.cadence,
      targetCount: Math.max(1, Math.min(100, Math.round(habit.targetCount))),
      weeklyTargetDays: Math.max(1, Math.min(7, Math.round(habit.weeklyTargetDays))),
      points: Math.max(5, Math.min(200, Math.round(habit.points))),
      archived: Boolean(habit.archived),
      updatedAt: serverTimestamp(),
    };
    if (habit.unit && habit.unit.trim()) {
      base.unit = habit.unit.trim().slice(0, 24);
    }
    if (habit.reminderTime && TIME_RE.test(habit.reminderTime)) {
      base.reminderTime = habit.reminderTime;
    }

    if (existing.exists()) {
      await setDoc(habitRef, base, { merge: true });
    } else {
      await setDoc(habitRef, {
        ...base,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, habitPath);
  }
}

export async function deleteHabitFromCloud(userId: string, habitId: string): Promise<void> {
  const hid = sanitizeId(habitId);
  const habitPath = `users/${userId}/habits/${hid}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'habits', hid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, habitPath);
  }
}

export async function saveLogToCloud(userId: string, log: HabitLog): Promise<void> {
  const lid = sanitizeId(log.id);
  const hid = sanitizeId(log.habitId);
  if (!DATE_RE.test(log.date)) return;
  const logRef = doc(db, 'users', userId, 'logs', lid);
  const logPath = `users/${userId}/logs/${lid}`;
  try {
    const existing = await getDoc(logRef);
    const payload = {
      ownerId: userId,
      habitId: hid,
      date: log.date,
      count: Math.max(0, Math.min(100, Math.round(log.count))),
      completed: Boolean(log.completed),
      pointsEarned: Math.max(0, Math.min(500, Math.round(log.pointsEarned))),
      updatedAt: serverTimestamp(),
    };
    if (existing.exists()) {
      await setDoc(
        logRef,
        {
          count: payload.count,
          completed: payload.completed,
          pointsEarned: payload.pointsEarned,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    } else {
      await setDoc(logRef, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, logPath);
  }
}

export async function syncSnapshotToCloud(
  user: User,
  prefs: UserPreferences,
  habits: Habit[],
  logs: HabitLog[],
): Promise<void> {
  const userId = user.uid;
  await saveProfileToCloud(user, prefs);

  // Batch habits first so logs satisfy existsAfter()
  const habitChunks: Habit[][] = [];
  for (let i = 0; i < habits.length; i += 200) {
    habitChunks.push(habits.slice(i, i + 200));
  }
  for (const chunk of habitChunks) {
    const batch = writeBatch(db);
    for (const habit of chunk) {
      const hid = sanitizeId(habit.id);
      const ref = doc(db, 'users', userId, 'habits', hid);
      const payload: Record<string, unknown> = {
        ownerId: userId,
        name: habit.name.trim().slice(0, 80) || 'Habit',
        category: habit.category,
        cadence: habit.cadence,
        targetCount: Math.max(1, Math.min(100, Math.round(habit.targetCount))),
        weeklyTargetDays: Math.max(1, Math.min(7, Math.round(habit.weeklyTargetDays))),
        points: Math.max(5, Math.min(200, Math.round(habit.points))),
        archived: Boolean(habit.archived),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (habit.unit && habit.unit.trim()) payload.unit = habit.unit.trim().slice(0, 24);
      if (habit.reminderTime && TIME_RE.test(habit.reminderTime)) {
        payload.reminderTime = habit.reminderTime;
      }
      batch.set(ref, payload);
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${userId}/habits`);
    }
  }

  // Upload recent logs (up to 400 to stay conservative on Spark free-tier writes)
  const validHabitIds = new Set(habits.map((h) => sanitizeId(h.id)));
  const recentLogs = logs
    .filter((l) => DATE_RE.test(l.date) && validHabitIds.has(sanitizeId(l.habitId)))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 400);

  for (let i = 0; i < recentLogs.length; i += 200) {
    const chunk = recentLogs.slice(i, i + 200);
    const batch = writeBatch(db);
    for (const log of chunk) {
      const lid = sanitizeId(log.id);
      const ref = doc(db, 'users', userId, 'logs', lid);
      batch.set(ref, {
        ownerId: userId,
        habitId: sanitizeId(log.habitId),
        date: log.date,
        count: Math.max(0, Math.min(100, Math.round(log.count))),
        completed: Boolean(log.completed),
        pointsEarned: Math.max(0, Math.min(500, Math.round(log.pointsEarned))),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${userId}/logs`);
    }
  }
}

export async function publishLeaderboardEntry(
  userId: string,
  entry: Omit<LeaderboardEntry, 'ownerId' | 'updatedAt' | 'isCurrentUser'>,
): Promise<void> {
  const ref = doc(db, 'leaderboard', userId);
  const path = `leaderboard/${userId}`;
  try {
    await setDoc(ref, {
      ownerId: userId,
      displayName: (entry.displayName.trim() || 'Cadence Member').slice(0, 60),
      totalPoints: Math.max(0, Math.min(10000000, Math.round(entry.totalPoints))),
      currentStreak: Math.max(0, Math.min(36500, Math.round(entry.currentStreak))),
      bestStreak: Math.max(0, Math.min(36500, Math.round(entry.bestStreak))),
      weeklyRate: Math.max(0, Math.min(100, Math.round(entry.weeklyRate))),
      plan: entry.plan === 'pro' ? 'pro' : 'free',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchLeaderboard(currentUid?: string): Promise<LeaderboardEntry[]> {
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, path),
      where('totalPoints', '>=', 0),
      orderBy('totalPoints', 'desc'),
      limit(50),
    );
    const snap = await getDocs(q);
    const rows: LeaderboardEntry[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      rows.push({
        ownerId: String(d.ownerId || docSnap.id),
        displayName: String(d.displayName || 'Member').slice(0, 60),
        totalPoints: Number(d.totalPoints) || 0,
        currentStreak: Number(d.currentStreak) || 0,
        bestStreak: Number(d.bestStreak) || 0,
        weeklyRate: Number(d.weeklyRate) || 0,
        plan: d.plan === 'pro' ? 'pro' : 'free',
        updatedAt: d.updatedAt?.toDate ? d.updatedAt.toDate().toISOString() : new Date().toISOString(),
        isCurrentUser: Boolean(currentUid && (d.ownerId === currentUid || docSnap.id === currentUid)),
      });
    });
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
