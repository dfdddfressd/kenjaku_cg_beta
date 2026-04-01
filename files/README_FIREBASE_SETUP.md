# 🔥 Firebase Setup — Culling Game

Follow these steps to connect your leaderboard backend. Takes ~5 minutes.

---

## Step 1: Create a Firebase Project

1. Go to https://console.firebase.google.com
2. Click **"Add project"**
3. Name it (e.g., `culling-game`) → Continue
4. Disable Google Analytics (optional) → **Create project**

---

## Step 2: Add a Web App

1. In your project dashboard, click the **`</>`** (Web) icon
2. Register app with a nickname (e.g., `culling-game-web`)
3. **Do NOT** enable Firebase Hosting (unless you want it)
4. Click **"Register app"**
5. You'll see a config block like this:

```js
const firebaseConfig = {
  apiKey: "AIzaSy...",
  authDomain: "culling-game.firebaseapp.com",
  projectId: "culling-game",
  storageBucket: "culling-game.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abc123"
};
```

6. **Copy this entire block** → paste it into `firebase.js`, replacing the placeholder config at the top of the file.

---

## Step 3: Enable Firestore Database

1. In the left sidebar → **Build → Firestore Database**
2. Click **"Create database"**
3. Choose **"Start in test mode"** (for development — allows open reads/writes)
4. Select a region (e.g., `us-east1`) → **Enable**

> ⚠️ **Production note:** Before going live, update Firestore Security Rules to prevent abuse. See Step 5.

---

## Step 4: Test the Game

1. Open `index.html` in your browser (or use Cursor's Live Preview)
2. Enter a username and click **ENTER THE COLONY**
3. Kill a few enemies, then open the **COLONY** tab
4. Your score should appear in the leaderboard

Check the Firebase Console → Firestore → `players` collection to confirm data is saving.

---

## Step 5: Security Rules (Before Going Live)

In Firebase Console → Firestore → **Rules**, paste:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /players/{username} {
      // Anyone can read the leaderboard
      allow read: always;
      // Only the owner can write their own record
      // (Upgrade: add Firebase Auth for true auth)
      allow write: if request.resource.data.username == username
                   && request.resource.data.points is number
                   && request.resource.data.points >= 0;
    }
  }
}
```

---

## File Structure

```
culling-games/
├── index.html       ← Main app shell (3 screens)
├── style.css        ← Pixel art theme
├── game.js          ← Enemy spawning, upgrades, click logic
├── firebase.js      ← Firebase config + leaderboard API
└── README_FIREBASE_SETUP.md  ← This file
```

---

## Running Locally

Because the game uses ES Modules (`type="module"`), you **must** serve it via a local server — opening `index.html` directly in a browser will fail due to CORS.

**Option A — VS Code / Cursor Live Server extension:**
- Right-click `index.html` → **"Open with Live Server"**

**Option B — Python:**
```bash
cd culling-games
python3 -m http.server 8080
# Open http://localhost:8080
```

**Option C — Node (npx):**
```bash
npx serve .
```

---

## Enemies & Points Reference

| Enemy         | Tier | Points | HP |
|---------------|------|--------|----|
| Weak Curse    | 1    | 1      | 3  |
| Special Grade | 2    | 5      | 10 |
| Cursed Spirit | 3    | 10     | 20 |

Spawn rates: Tier 1 = 60%, Tier 2 = 30%, Tier 3 = 10%

---

## Techniques (Upgrades) Reference

| Technique           | Source       | Cost    | Effect          |
|---------------------|--------------|---------|-----------------|
| Divergent Fist      | Itadori      | 30 pts  | +2/click        |
| Black Flash         | Itadori      | 80 pts  | +2/sec auto     |
| Blue                | Gojo         | 200 pts | +5/click        |
| Hollow Purple       | Gojo         | 500 pts | +8/sec auto     |
| Blood Manipulation  | Choso        | 1000 pts| +10/click       |
| Ten Shadows         | Megumi       | 2000 pts| +15/sec auto    |
| Straw Doll Tech     | Nobara       | 3500 pts| +20/click       |
| Reverse Cursed      | Geto         | 6000 pts| +30/sec auto    |
| Domain Expansion    | All          | 12000 pts| +50/click +20/sec |
