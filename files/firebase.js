// ============================================================
//  firebase.js — Firebase Config + Leaderboard API
//  Replace the config object below with YOUR Firebase project values.
//  See README_FIREBASE_SETUP.md for step-by-step instructions.
// ============================================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  getDocs,
  collection,
  query,
  orderBy,
  limit,
  updateDoc,
  increment,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// ─── REPLACE THIS BLOCK WITH YOUR FIREBASE CONFIG ───────────
const firebaseConfig = {
  apiKey:            "YOUR_API_KEY",
  authDomain:        "YOUR_PROJECT_ID.firebaseapp.com",
  projectId:         "YOUR_PROJECT_ID",
  storageBucket:     "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId:             "YOUR_APP_ID"
};
// ────────────────────────────────────────────────────────────

let app, db;
let firebaseReady = false;

try {
  app = initializeApp(firebaseConfig);
  db  = getFirestore(app);
  firebaseReady = true;
  console.log("[Firebase] Connected ✓");
} catch (e) {
  console.warn("[Firebase] Not configured — leaderboard disabled.", e.message);
}

// ─── Player document structure ───────────────────────────────
// /players/{username}  →  { username, avatar, points, updatedAt }

/**
 * Create or update a player record.
 * @param {string} username
 * @param {string} avatar   — emoji character
 * @param {number} points
 */
export async function savePlayer(username, avatar, points) {
  if (!firebaseReady) return;
  try {
    const ref = doc(db, "players", username);
    await setDoc(ref, {
      username,
      avatar,
      points,
      updatedAt: serverTimestamp()
    }, { merge: true });
  } catch (e) {
    console.error("[Firebase] savePlayer:", e);
  }
}

/**
 * Increment a player's points by delta (can be called frequently;
 * batches via updateDoc for efficiency).
 */
export async function addPoints(username, avatar, delta) {
  if (!firebaseReady) return;
  try {
    const ref = doc(db, "players", username);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, { username, avatar, points: delta, updatedAt: serverTimestamp() });
    } else {
      await updateDoc(ref, { points: increment(delta), updatedAt: serverTimestamp() });
    }
  } catch (e) {
    console.error("[Firebase] addPoints:", e);
  }
}

/**
 * Fetch top N players sorted by points descending.
 * Returns array of { username, avatar, points }
 */
export async function getTopPlayers(n = 20) {
  if (!firebaseReady) return [];
  try {
    const q = query(
      collection(db, "players"),
      orderBy("points", "desc"),
      limit(n)
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => d.data());
  } catch (e) {
    console.error("[Firebase] getTopPlayers:", e);
    return [];
  }
}

/**
 * Get a single player's data.
 */
export async function getPlayer(username) {
  if (!firebaseReady) return null;
  try {
    const snap = await getDoc(doc(db, "players", username));
    return snap.exists() ? snap.data() : null;
  } catch (e) {
    console.error("[Firebase] getPlayer:", e);
    return null;
  }
}

export { firebaseReady };
