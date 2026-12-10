import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  GoogleAuthProvider,
  User,
  getAuth,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import {
  Firestore,
  collection,
  deleteDoc,
  doc,
  getDoc,
  initializeFirestore,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  serverTimestamp,
  setDoc,
  updateDoc,
  getFirestore,
} from 'firebase/firestore';
import {
  AccountType,
  DepotAppState,
  HisabTransaction,
  Member,
  MemberTakaJoma,
  MonthlySalesRecord,
  OnlinePaymentConfig,
  TakaJomaStatus,
  TxType,
} from '../types/depot';

// Shared Firebase Project & Firestore Database matching the Android app exactly
const FIREBASE_CONFIG = {
  apiKey: atob('QUl6YVN5QUt2X19maGFvTmdiMFJWZUYxOVk5MHRfcWFxNklwS3gw'),
  authDomain: 'gen-lang-client-0295774042.firebaseapp.com',
  projectId: 'gen-lang-client-0295774042',
  storageBucket: 'gen-lang-client-0295774042.firebasestorage.app',
  messagingSenderId: '634436296331',
  appId: '1:634436296331:web:5f746335c0f3b1e577be8e',
};

export const FIRESTORE_DATABASE_ID =
  'ai-studio-android-netai-92aa74e2-c10a-482b-81c2-418438246a54';

const COL_TRANSACTIONS = 'transactions';
const COL_MEMBERS = 'members';
const COL_TAKA_JOMA = 'takaJoma';
const COL_MONTHLY_SALES = 'monthlySales';
const COL_APP_CONFIG = 'appConfig';

const MAX_AMOUNT = 1_000_000_000;
const ISO_DATE_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const YEAR_MONTH_RE = /^[0-9]{4}-[0-9]{2}$/;
const PBKDF2_RE = /^pbkdf2_sha256\$[0-9]+\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/;

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;

function ensureFirebase(): { app: FirebaseApp; auth: Auth; db: Firestore } {
  if (!cachedApp) {
    cachedApp = getApps().length > 0 ? getApp() : initializeApp(FIREBASE_CONFIG);
  }
  if (!cachedAuth) {
    cachedAuth = getAuth(cachedApp);
  }
  if (!cachedDb) {
    try {
      cachedDb = initializeFirestore(
        cachedApp,
        {
          experimentalAutoDetectLongPolling: true,
          localCache: persistentLocalCache({
            tabManager: persistentMultipleTabManager(),
          }),
        },
        FIRESTORE_DATABASE_ID
      );
    } catch {
      cachedDb = getFirestore(cachedApp, FIRESTORE_DATABASE_ID);
    }
  }
  return { app: cachedApp, auth: cachedAuth, db: cachedDb };
}

export function sanitizeId(rawId: string): string {
  const cleaned = String(rawId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  return cleaned || `web_${Date.now()}`;
}

function todayIsoFallback(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function clampAmount(raw: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, MAX_AMOUNT);
}

function normalizeTxType(raw: unknown): TxType {
  const v = String(raw || '').trim().toLowerCase();
  return v === 'expense' ? 'expense' : 'income';
}

function normalizeAccountType(raw: unknown): AccountType {
  const v = String(raw || '').trim().toLowerCase();
  if (v === 'bank') return 'bank';
  if (v === 'mobile_bank' || v === 'mobilebank' || v === 'mfs') return 'mobile_bank';
  return 'cash';
}

function normalizeStatus(raw: unknown): TakaJomaStatus {
  const v = String(raw || '').trim().toUpperCase();
  if (v === 'PENDING') return 'PENDING';
  if (v === 'REJECTED') return 'REJECTED';
  return 'APPROVED';
}

export function extractCloudErrorMessage(err: unknown, fallback: string): string {
  if (!err) return fallback;
  if (typeof err === 'string') return err;
  if (typeof err === 'object' && 'message' in err) {
    const msg = String((err as { message?: unknown }).message || '').trim();
    if (msg) return msg;
  }
  return fallback;
}

export function subscribeAuthUser(callback: (user: User | null) => void): () => void {
  const { auth } = ensureFirebase();
  return onAuthStateChanged(auth, callback);
}

export async function consumeGoogleRedirectResult(): Promise<{
  user: User | null;
  error?: unknown;
}> {
  const { auth } = ensureFirebase();
  try {
    const res = await getRedirectResult(auth);
    return { user: res?.user || null };
  } catch (err: unknown) {
    return { user: null, error: err };
  }
}

function isEmbeddedWebView(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.location.hostname === 'appassets.local') return true;
  if (window.location.hostname === 'localhost' && !window.location.port) return true;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  return /\bwv\b/i.test(ua);
}

function isInsideIframe(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

export async function signInWithGoogleCloud(): Promise<User | null> {
  if (isEmbeddedWebView()) {
    throw new Error(
      'Google Sign-In is blocked inside embedded Android WebView. Open the website in Chrome browser to connect live Google Cloud Sync, or use JSON Backup.'
    );
  }
  const { auth } = ensureFirebase();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    const res = await signInWithPopup(auth, provider);
    return res.user;
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';

    if (code === 'auth/popup-blocked') {
      if (isInsideIframe()) {
        throw new Error(
          'Sign-in popup was blocked inside this embedded frame. Please allow popups or open this website in a new browser tab to sign in with Google.'
        );
      }
      await signInWithRedirect(auth, provider);
      return null;
    }

    if (code === 'auth/cancelled-popup-request') {
      throw new Error('Previous Google Sign-In popup was cancelled. Please click Sign in with Google once.');
    }

    if (code === 'auth/popup-closed-by-user') {
      throw new Error('Google Sign-In window was closed before finishing. Please try again.');
    }

    if (code === 'auth/operation-not-supported-in-this-environment') {
      throw new Error(
        'This browser context does not support Google OAuth popups. Please open the website in a standard browser tab (Chrome/Safari).'
      );
    }

    throw err;
  }
}

export async function signOutGoogleCloud(): Promise<void> {
  const { auth } = ensureFirebase();
  await signOut(auth);
}

export async function pushAllLocalStateToCloud(
  uid: string,
  state: DepotAppState
): Promise<number> {
  let syncedCount = 0;

  for (const m of state.members) {
    try {
      await writeCloudMember(uid, m);
      syncedCount++;
    } catch {
      // Skip invalid local record without stopping full sync
    }
  }

  for (const tx of state.transactions) {
    try {
      await writeCloudTransaction(uid, tx);
      syncedCount++;
    } catch {
      // Skip invalid local record
    }
  }

  for (const dep of state.memberTakaJoma) {
    try {
      await writeCloudTakaJoma(uid, dep);
      syncedCount++;
    } catch {
      // Skip invalid local record
    }
  }

  for (const rec of state.monthlySales) {
    try {
      await writeCloudMonthlySales(uid, rec);
      syncedCount++;
    } catch {
      // Skip invalid local record
    }
  }

  try {
    await writeCloudOnlinePaymentConfig(uid, state.onlinePaymentConfig);
    syncedCount++;
  } catch {
    // Non-fatal
  }

  if (state.memberAppDownloadUrl) {
    try {
      await writeCloudMemberAppLink(uid, state.memberAppDownloadUrl);
      syncedCount++;
    } catch {
      // Non-fatal
    }
  }

  return syncedCount;
}

export interface AppConfigCloudDoc {
  id: string;
  [key: string]: unknown;
}

export interface DepotCloudHandlers {
  onTransactions: (items: HisabTransaction[]) => void;
  onMembers: (items: Member[]) => void;
  onTakaJoma: (items: MemberTakaJoma[]) => void;
  onMonthlySales: (items: MonthlySalesRecord[]) => void;
  onAppConfig: (docs: AppConfigCloudDoc[]) => void;
  onError: (message: string) => void;
}

export function attachDepotCloudListeners(
  uid: string,
  handlers: DepotCloudHandlers
): () => void {
  const { db } = ensureFirebase();
  const cleanUid = sanitizeId(uid);

  const unsubTx = onSnapshot(
    collection(db, 'users', cleanUid, COL_TRANSACTIONS),
    (snap) => {
      const items: HisabTransaction[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        const amount = Number(d.amount) || 0;
        if (amount <= 0) return;
        items.push({
          id: docSnap.id,
          userId: String(d.ownerScope || d.userId || 'local_rafiqul'),
          type: normalizeTxType(d.type),
          amount,
          category: String(d.category || 'Other'),
          note: String(d.note || ''),
          date: String(d.date || todayIsoFallback()),
          account: normalizeAccountType(d.account),
        });
      });
      items.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      handlers.onTransactions(items);
    },
    (err) => handlers.onError(extractCloudErrorMessage(err, 'Cloud transactions sync error.'))
  );

  const unsubMembers = onSnapshot(
    collection(db, 'users', cleanUid, COL_MEMBERS),
    (snap) => {
      const items: Member[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        const name = String(d.name || '').trim();
        if (!name) return;
        const activeFlag = d.active !== false;
        const depotVal = String(d.depot || '').trim();
        items.push({
          id: docSnap.id,
          name,
          designation: String(d.designation || ''),
          phone: String(d.phone || ''),
          depot: depotVal,
          zone: depotVal,
          code: String(d.code || ''),
          area: String(d.area || ''),
          active: activeFlag,
          isActive: activeFlag,
          createdAtMs: Number(d.clientCreatedAtMs) || Date.now(),
          passwordHash: String(d.passwordHash || ''),
          isDefaultPassword: d.defaultPassword !== false,
          email: String(d.email || ''),
          address: String(d.address || ''),
          joiningDate: String(d.joiningDate || ''),
          salesAmount: Math.max(0, Number(d.salesAmount) || 0),
          memberCategory: d.memberCategory === 'distribution' ? 'distribution' : 'sales',
        });
      });
      handlers.onMembers(items);
    },
    (err) => handlers.onError(extractCloudErrorMessage(err, 'Cloud members sync error.'))
  );

  const unsubTakaJoma = onSnapshot(
    collection(db, 'users', cleanUid, COL_TAKA_JOMA),
    (snap) => {
      const items: MemberTakaJoma[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        const name = String(d.name || '').trim();
        const amount = Number(d.amount) || 0;
        if (!name || amount <= 0) return;
        items.push({
          id: docSnap.id,
          memberId: String(d.memberId || 'admin_manual'),
          name,
          code: String(d.code || ''),
          depot: String(d.depot || ''),
          designation: String(d.designation || ''),
          area: String(d.area || ''),
          bankName: String(d.bankName || 'Cash'),
          amount,
          date: String(d.date || todayIsoFallback()),
          note: String(d.note || ''),
          slipHash: String(d.slipHash || ''),
          submittedByRole: String(d.submittedByRole || 'MEMBER'),
          createdAtMs: Number(d.clientCreatedAtMs) || Date.now(),
          approvalStatus: normalizeStatus(d.approvalStatus),
          reviewedAtMs: Number(d.reviewedAtMs) || 0,
        });
      });
      handlers.onTakaJoma(items);
    },
    (err) => handlers.onError(extractCloudErrorMessage(err, 'Cloud deposits sync error.'))
  );

  const unsubSales = onSnapshot(
    collection(db, 'users', cleanUid, COL_MONTHLY_SALES),
    (snap) => {
      const items: MonthlySalesRecord[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        const yearMonth = String(d.yearMonth || '').trim();
        const code = String(d.code || '').trim();
        const name = String(d.name || '').trim();
        if (!yearMonth || (!code && !name)) return;
        items.push({
          id: docSnap.id,
          yearMonth,
          code,
          name: name || code,
          tpSales: Math.max(0, Number(d.tpSales) || 0),
          tpPlusVat: Math.max(0, Number(d.tpPlusVat) || 0),
          createdAtMs: Number(d.clientCreatedAtMs) || Date.now(),
        });
      });
      handlers.onMonthlySales(items);
    },
    (err) => handlers.onError(extractCloudErrorMessage(err, 'Cloud sales sync error.'))
  );

  const unsubConfig = onSnapshot(
    collection(db, 'users', cleanUid, COL_APP_CONFIG),
    (snap) => {
      const docs: AppConfigCloudDoc[] = [];
      snap.forEach((docSnap) => {
        docs.push({ id: docSnap.id, ...docSnap.data() });
      });
      handlers.onAppConfig(docs);
    },
    (err) => handlers.onError(extractCloudErrorMessage(err, 'Cloud config sync error.'))
  );

  return () => {
    unsubTx();
    unsubMembers();
    unsubTakaJoma();
    unsubSales();
    unsubConfig();
  };
}

function isPermissionDeniedError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = 'code' in err ? String((err as { code?: unknown }).code || '') : '';
  return code === 'permission-denied' || code.endsWith('/permission-denied');
}

function shouldRepairLegacyDoc(
  data: Record<string, unknown> | undefined,
  cleanUid: string,
  collectionName: string,
  expectedKeys: string[]
): boolean {
  if (!data) return false;
  if (String(data.userId || '').trim() !== cleanUid) return true;
  if (!data.createdAt) return true;
  if (collectionName === COL_APP_CONFIG) {
    const existingKeys = Object.keys(data);
    if (
      existingKeys.length !== expectedKeys.length ||
      expectedKeys.some((k) => !(k in data))
    ) {
      return true;
    }
  }
  return false;
}

async function upsertCompliantDoc(
  uid: string,
  collectionName: string,
  rawDocId: string,
  updatePayload: Record<string, unknown>
): Promise<void> {
  const { db } = ensureFirebase();
  const cleanUid = sanitizeId(uid);
  const docId = sanitizeId(rawDocId);
  const docRef = doc(db, 'users', cleanUid, collectionName, docId);
  const createPayload: Record<string, unknown> = {
    userId: cleanUid,
    ...updatePayload,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  const existingSnap = await getDoc(docRef);
  if (existingSnap.exists()) {
    try {
      await updateDoc(docRef, {
        ...updatePayload,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      if (
        isPermissionDeniedError(err) &&
        shouldRepairLegacyDoc(
          existingSnap.data() as Record<string, unknown> | undefined,
          cleanUid,
          collectionName,
          Object.keys(createPayload)
        )
      ) {
        await deleteDoc(docRef);
        await setDoc(docRef, createPayload);
      } else {
        throw err;
      }
    }
  } else {
    await setDoc(docRef, createPayload);
  }
}

export async function writeCloudTransaction(
  uid: string,
  tx: HisabTransaction
): Promise<void> {
  const amount = clampAmount(tx.amount);
  if (amount <= 0) throw new Error('Invalid transaction amount.');
  const date = ISO_DATE_RE.test((tx.date || '').trim())
    ? tx.date.trim()
    : todayIsoFallback();
  const category = String(tx.category || 'Other').trim().slice(0, 60) || 'Other';
  const note = String(tx.note || '').trim().slice(0, 200);
  const ownerScope = sanitizeId(tx.userId || 'local_rafiqul');

  await upsertCompliantDoc(uid, COL_TRANSACTIONS, tx.id, {
    ownerScope,
    type: normalizeTxType(tx.type),
    amount,
    category,
    note,
    date,
    account: normalizeAccountType(tx.account),
  });
}

export async function deleteCloudTransaction(uid: string, id: string): Promise<void> {
  const { db } = ensureFirebase();
  await deleteDoc(doc(db, 'users', sanitizeId(uid), COL_TRANSACTIONS, sanitizeId(id)));
}

export async function writeCloudMember(uid: string, member: Member): Promise<void> {
  const cleanName = String(member.name || '').trim().slice(0, 100);
  if (!cleanName) throw new Error('Member name is required.');
  const rawHash = String(member.passwordHash || '').trim();
  const cleanHash = PBKDF2_RE.test(rawHash) ? rawHash : '';
  const activeFlag = member.active ?? member.isActive ?? true;
  const depotValue = String(member.depot || member.zone || '').trim().slice(0, 100);
  const categoryValue =
    member.memberCategory === 'distribution' ? 'distribution' : 'sales';

  await upsertCompliantDoc(uid, COL_MEMBERS, member.id, {
    name: cleanName,
    designation: String(member.designation || '').trim().slice(0, 100),
    phone: String(member.phone || '').trim().slice(0, 40),
    depot: depotValue,
    code: String(member.code || '').trim().slice(0, 50),
    area: String(member.area || '').trim().slice(0, 100),
    active: Boolean(activeFlag),
    clientCreatedAtMs: Math.max(0, Math.round(Number(member.createdAtMs) || Date.now())),
    passwordHash: cleanHash,
    defaultPassword: member.isDefaultPassword ?? true,
    email: String(member.email || '').trim().slice(0, 120),
    address: String(member.address || '').trim().slice(0, 250),
    joiningDate: String(member.joiningDate || '').trim().slice(0, 40),
    salesAmount: clampAmount(member.salesAmount || 0),
    memberCategory: categoryValue,
  });
}

export async function deleteCloudMember(uid: string, id: string): Promise<void> {
  const { db } = ensureFirebase();
  await deleteDoc(doc(db, 'users', sanitizeId(uid), COL_MEMBERS, sanitizeId(id)));
}

export async function writeCloudTakaJoma(
  uid: string,
  entry: MemberTakaJoma
): Promise<void> {
  const cleanName = String(entry.name || '').trim().slice(0, 100);
  const amount = clampAmount(entry.amount);
  if (!cleanName || amount <= 0) throw new Error('Invalid deposit entry.');
  const cleanMemberId = String(entry.memberId || 'admin_manual').trim().slice(0, 128) || 'admin_manual';
  const cleanRole =
    String(entry.submittedByRole || '').trim().toUpperCase() === 'ADMIN'
      ? 'ADMIN'
      : 'MEMBER';
  const cleanDate = String(entry.date || todayIsoFallback()).trim().slice(0, 40) || todayIsoFallback();

  await upsertCompliantDoc(uid, COL_TAKA_JOMA, entry.id, {
    memberId: cleanMemberId,
    name: cleanName,
    code: String(entry.code || '').trim().slice(0, 50),
    depot: String(entry.depot || '').trim().slice(0, 100),
    designation: String(entry.designation || '').trim().slice(0, 100),
    area: String(entry.area || '').trim().slice(0, 100),
    bankName: String(entry.bankName || 'Cash').trim().slice(0, 120),
    amount,
    date: cleanDate,
    note: String(entry.note || '').trim().slice(0, 300),
    slipHash: String(entry.slipHash || '').trim().slice(0, 128),
    submittedByRole: cleanRole,
    clientCreatedAtMs: Math.max(0, Math.round(Number(entry.createdAtMs) || Date.now())),
    approvalStatus: normalizeStatus(entry.approvalStatus),
    reviewedAtMs: Math.max(0, Math.round(Number(entry.reviewedAtMs) || 0)),
  });
}

export async function updateCloudTakaJomaStatus(
  uid: string,
  id: string,
  nextStatus: TakaJomaStatus
): Promise<void> {
  const { db } = ensureFirebase();
  const docRef = doc(db, 'users', sanitizeId(uid), COL_TAKA_JOMA, sanitizeId(id));
  await updateDoc(docRef, {
    approvalStatus: normalizeStatus(nextStatus),
    reviewedAtMs: Date.now(),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteCloudTakaJoma(uid: string, id: string): Promise<void> {
  const { db } = ensureFirebase();
  await deleteDoc(doc(db, 'users', sanitizeId(uid), COL_TAKA_JOMA, sanitizeId(id)));
}

export async function writeCloudMonthlySales(
  uid: string,
  record: MonthlySalesRecord
): Promise<void> {
  const cleanMonth = String(record.yearMonth || '').trim();
  const cleanCode = String(record.code || '').trim().slice(0, 50);
  const cleanName = (String(record.name || '').trim() || cleanCode).slice(0, 120);
  if (!YEAR_MONTH_RE.test(cleanMonth) || !cleanName) {
    throw new Error('Invalid sales month or member name.');
  }

  await upsertCompliantDoc(uid, COL_MONTHLY_SALES, record.id, {
    yearMonth: cleanMonth,
    code: cleanCode,
    name: cleanName,
    tpSales: clampAmount(record.tpSales),
    tpPlusVat: clampAmount(record.tpPlusVat),
    clientCreatedAtMs: Math.max(0, Math.round(Number(record.createdAtMs) || Date.now())),
  });
}

export async function deleteCloudMonthlySales(uid: string, id: string): Promise<void> {
  const { db } = ensureFirebase();
  await deleteDoc(doc(db, 'users', sanitizeId(uid), COL_MONTHLY_SALES, sanitizeId(id)));
}

export async function writeCloudOnlinePaymentConfig(
  uid: string,
  config: OnlinePaymentConfig
): Promise<void> {
  const accountsJson = JSON.stringify(config.accounts || []).slice(0, 10000);
  await upsertCompliantDoc(uid, COL_APP_CONFIG, 'online_payment', {
    onlinePaymentEnabled: Boolean(config.isOnlinePaymentEnabled),
    accountsJson,
  });
}

export async function writeCloudAdminAuth(
  uid: string,
  loginId: string,
  passwordHash: string,
  defaultPassword: boolean
): Promise<void> {
  const cleanLoginId = String(loginId || 'rangpur')
    .trim()
    .replace(/[^a-zA-Z0-9_.-]/g, '')
    .slice(0, 30);
  if (cleanLoginId.length < 3) {
    throw new Error('Login ID must be at least 3 valid characters.');
  }
  if (!PBKDF2_RE.test(passwordHash)) {
    throw new Error('Password hash must use PBKDF2-SHA256 format.');
  }
  await upsertCompliantDoc(uid, COL_APP_CONFIG, 'admin_auth', {
    loginId: cleanLoginId,
    passwordHash,
    defaultPassword: Boolean(defaultPassword),
  });
}

export async function writeCloudMemberAppLink(
  uid: string,
  downloadUrl: string
): Promise<void> {
  const cleanUrl = String(downloadUrl || '').trim().slice(0, 500);
  if (cleanUrl && !/^https?:\/\//i.test(cleanUrl)) {
    throw new Error('Download URL must start with http:// or https://');
  }
  await upsertCompliantDoc(uid, COL_APP_CONFIG, 'member_app_link', {
    downloadUrl: cleanUrl,
  });
}

