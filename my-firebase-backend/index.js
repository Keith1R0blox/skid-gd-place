// my-firebase-backend/index.js

// --- 1. Node.js Module Imports ---
const express = require('express');
const cors = require('cors');
const admin = require('firebase-admin');

// --- 2. Firebase Admin SDK Initialization ---
// VERIFY: Make sure serviceAccountKey.json is for collab-c8f88
const serviceAccount = require('./serviceAccountKey.json');
// VERIFY: Make sure this databaseURL is EXACTLY "https://collab-c8f88-default-rtdb.asia-southeast1.firebasedatabase.app"
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL: "REPLACE DATABASE URL HERE"
});
const db = admin.database();

// --- 3. Express App Initialization ---
const app = express(); // <--- This must come before any app.use() or app.post()!
const port = 3000; // Your chosen port

// --- 4. Express Middleware Setup ---
app.use(cors({ origin: '*' })); // Adjust origin for production!
app.use(express.json()); // Essential for parsing JSON request bodies

// --- 5. Global Data/Utility Functions (needed by multiple endpoints) ---
// You will need to copy objects.json into your my-firebase-backend directory
const objects = require('./objects.json'); // Ensure objects.json is copied here

const CHUNK_SIZE = { x: 20 * 30, y: 20 * 30 }; // Define or import
const SONG_LENGTH = 250; // Define or import
const LEVEL_BOUNDS = { // Define or import
    start: { x: 0, y: 0 },
    end: { x: 30 * Math.round(SONG_LENGTH * 10.3761348898), y: 30 * 80 },
};

let idMapping = {};
for (let i in objects) {
    idMapping[objects[i].id] = i;
}
const getObjSettings = (id) => objects[idMapping[id]];


// --- 6. API Endpoints ---

// --- Endpoint: /initUserWithUsername ---
app.post('/initUserWithUsername', async (req, res) => {
    const { uid, username } = req.body;

    console.log(`[Backend] Received request for username: ${username}, UID: ${uid}`);

    if (!uid || !username) {
        return res.status(400).json({ error: 'UID and username are required.' });
    }

    if (!username.match(/^[A-Za-z0-9_-]{3,16}$/)) {
        return res.status(400).json({ error: "Username is invalid (3-16 alphanumeric, hyphens, underscores allowed)." });
    }

    try {
        const usernameLowerCase = username.toLowerCase(); // Standardize case for database lookup
        const usernameRefPath = `/userName/${usernameLowerCase}`;
        const usernameRef = db.ref(usernameRefPath);

        console.log(`[Backend] Checking database path: ${usernameRefPath}`);

        const usernameSnapshot = await usernameRef.once('value');

        if (usernameSnapshot.exists()) {
            const existing = usernameSnapshot.val();
            if (existing?.uid !== uid) {
                console.log(`[Backend] Username "${username}" found in DB.`);
                return res.status(409).json({ error: "Username already taken." });
            }

            // Username already belongs to this uid, make sure userData exists.
            const existingUserData = await db.ref(`/userData/${uid}`).once('value');
            if (!existingUserData.exists()) {
                const userProperties = {
                    username: username,
                    lastPlaced: 0,
                    lastDeleted: 0,
                    placeTimer: null,
                    deleteTimer: null,
                };
                await db.ref(`/userData/${uid}`).set(userProperties);
            }
            return res.status(200).json((await db.ref(`/userData/${uid}`).once('value')).val());
        }
        console.log(`[Backend] Username "${username}" is NOT taken. Proceeding to create.`);

        const userProperties = {
            username: username,
            lastPlaced: 0,
            lastDeleted: 0,
            placeTimer: null, // These will be used for specific user cooldowns
            deleteTimer: null,
        };

        await db.ref(`/userData/${uid}`).set(userProperties);
        await usernameRef.set({ uid: uid }); // Use the lowercased username
        await db.ref("/userCount").transaction((currentCount) => (currentCount || 0) + 1);

        console.log(`[Backend] Successfully created user "${username}" and updated DB.`);
        return res.status(200).json(userProperties);

    } catch (error) {
        console.error("[Backend] Error in /initUserWithUsername endpoint:", error);
        return res.status(500).json({ error: 'Internal server error.' });
    }
});


// --- Endpoint: /deleteObject ---
app.post('/deleteObject', async (req, res) => {
    const { authUid, objId, chunkId } = req.body;
    const auth = { uid: authUid };

    if (!auth.uid) {
        return res.status(401).json({ error: "User is not authenticated." });
    }
    const uid = auth.uid;

    if (!objId || !chunkId) {
        return res.status(400).json({ error: "Object ID and Chunk ID must be provided." });
    }

    try {
        const [editorStateSnap, userDataSnap, bannedSnap] = await Promise.all([
            db.ref("editorState").once('value'),
            db.ref(`/userData/${uid}`).once('value'),
            db.ref(`/bannedUsers/${uid}`).once('value'),
        ]);

        const editorState = editorStateSnap.val();
        const userData = userDataSnap.val();
        const banned = bannedSnap.val();

        if (editorState.canEdit === false) {
            return res.status(403).json({ error: "Event finished." });
        }
        if (banned === true) {
            return res.status(403).json({ error: "User banned." });
        }
        if (editorState.eventStart * 1000 > Date.now() && !userData?.admin) {
            return res.status(403).json({ error: "Cannot delete before event start." });
        }

        let deleteTimer = editorState.deleteTimer || 5;
        if (userData?.deleteTimer !== undefined && userData.deleteTimer !== null) {
            deleteTimer = userData.deleteTimer;
        }

        const now = Date.now();
        if (userData.lastDeleted && now - userData.lastDeleted < (deleteTimer * 1000)) {
            const remainingTime = Math.ceil((deleteTimer * 1000 - (now - userData.lastDeleted)) / 1000);
            return res.status(429).json({ error: `Please wait ${remainingTime} seconds before deleting another object.` });
        }

        const objectRef = db.ref(`/chunks/${chunkId}/${objId}`);
        const objectSnap = await objectRef.once('value');

        if (!objectSnap.exists()) {
            return res.status(404).json({ error: "Object not found in chunk." });
        }

        await objectRef.remove();

        await db.ref(`/userData/${uid}/lastDeleted`).set(now);

        await db.ref(`/userPlaced/${objId}`).remove();

        await db.ref(`/history`).push({
            key: objId,
            chunk: chunkId,
            timeStamp: now,
            deletedBy: userData.username,
        });

        await db.ref(`/objectCount/${chunkId}`).transaction((count) => {
            return Math.max(0, (count || 1) - 1); // Ensure count doesn't go negative
        });

        return res.status(200).json({ success: true, message: "Object deleted successfully." });

    } catch (error) {
        console.error("[Backend] Error in /deleteObject endpoint:", error);
        return res.status(500).json({ error: 'Internal server error.' });
    }
});


// --- Endpoint: /placeObject ---
app.post('/placeObject', async (req, res) => {
    const { authUid, objectData } = req.body;
    const auth = { uid: authUid };

    if (!auth.uid) {
        return res.status(401).json({ error: "User is not authenticated." });
    }
    const uid = auth.uid;

    if (!objectData) {
        return res.status(400).json({ error: "Object data is required." });
    }

    try {
        const objectProps = objectData.split(";");
        if (objectProps.length !== 13) {
            return res.status(400).json({ error: `Invalid object data format. Expected 13 properties, got ${objectProps.length}.` });
        }
        
        const objectId = parseInt(objectProps[0]);
        if (isNaN(objectId) || !getObjSettings(objectId)) {
            return res.status(400).json({ error: "Invalid object ID." });
        }
        
        const objX = parseFloat(objectProps[1]);
        const objY = parseFloat(objectProps[2]);
        if (objX < LEVEL_BOUNDS.start.x || objX > LEVEL_BOUNDS.end.x ||
            objY < LEVEL_BOUNDS.start.y || objY > LEVEL_BOUNDS.end.y) {
            return res.status(400).json({ error: "Object position out of bounds." });
        }

        const [editorStateSnap, userDataSnap, bannedSnap] = await Promise.all([
            db.ref("editorState").once('value'),
            db.ref(`/userData/${uid}`).once('value'),
            db.ref(`/bannedUsers/${uid}`).once('value'),
        ]);

        const editorState = editorStateSnap.val();
        const userData = userDataSnap.val();
        const banned = bannedSnap.val();

        if (editorState.canEdit === false) {
            return res.status(403).json({ error: "Event finished." });
        }
        if (banned === true) {
            return res.status(403).json({ error: "User banned." });
        }
        if (editorState.eventStart * 1000 > Date.now() && !userData?.admin) {
            return res.status(403).json({ error: "Cannot place before event start." });
        }

        let placeTimer = editorState.placeTimer || 5;
        if (userData?.placeTimer !== undefined && userData.placeTimer !== null) {
            placeTimer = userData.placeTimer;
        }

        const now = Date.now();
        if (userData.lastPlaced && now - userData.lastPlaced < (placeTimer * 1000)) {
            const remainingTime = Math.ceil((placeTimer * 1000 - (now - userData.lastPlaced)) / 1000);
            return res.status(429).json({ error: `Please wait ${remainingTime} seconds before placing another object.` });
        }

        const chunkX = Math.floor(objX / CHUNK_SIZE.x);
        const chunkY = Math.floor(objY / CHUNK_SIZE.y);
        const chunkId = `${chunkX},${chunkY}`;

        const newObjectRef = db.ref(`/chunks/${chunkId}`).push();
        await newObjectRef.set(objectData);

        await db.ref(`/userData/${uid}/lastPlaced`).set(now);
        await db.ref(`/userPlaced/${newObjectRef.key}`).set(userData.username);
        await db.ref(`/objectCount/${chunkId}`).transaction((count) => (count || 0) + 1);

        console.log(`[Backend] User ${userData.username} placed object ${objectId} in chunk ${chunkId}.`);
        return res.status(200).json({ success: true, key: newObjectRef.key, chunkId: chunkId });

    } catch (error) {
        console.error("[Backend] Error in /placeObject endpoint:", error);
        return res.status(500).json({ error: 'Internal server error.' });
    }
});


// --- 7. Start the Server ---
app.listen(port, () => {
  console.log(`Local Firebase Backend listening at http://localhost:${port}`);
});
