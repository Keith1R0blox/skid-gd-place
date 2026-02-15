const admin = require("firebase-admin")
const serviceAccount = require("./googleCredentials.json")

admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: "REPLACE DATABASEURL HERE",
})

const database = admin.database()

async function resetAllUserCooldowns() {
    const snap = await database.ref("/userData").once("value")
    const users = snap.val() || {}
    const updates = {}

    for (const uid of Object.keys(users)) {
        updates[`/userData/${uid}/lastPlaced`] = 0
        updates[`/userData/${uid}/lastDeleted`] = 0
    }

    if (Object.keys(updates).length > 0) {
        await database.ref("/").update(updates)
    }
}

async function resetEvent() {
    console.log("Starting event reset...")
    try {
        const nowMs = Date.now()
        const countdownToStartMinutes = Number(process.argv[2] || 1)
        const eventDurationMinutes = Number(process.argv[3] || 1)
        const placeTimerSeconds = Number(process.argv[4] || 5)
        const deleteTimerSeconds = Number(process.argv[5] || 5)

        const eventStartMs = nowMs + countdownToStartMinutes * 60 * 1000
        const eventEndMs = eventStartMs + eventDurationMinutes * 60 * 1000

        const eventStartSeconds = Math.floor(eventStartMs / 1000)
        const eventEndSeconds = Math.floor(eventEndMs / 1000)

        await database.ref("/editorState").update({
            canEdit: true,
            eventStart: eventStartSeconds,
            eventEnd: eventEndSeconds,
            eventEnded: false,
            placeTimer: placeTimerSeconds,
            deleteTimer: deleteTimerSeconds,
        })

        await database.ref("/eventEnded").set(false)
        await database.ref("/countingDown").set(true)

        await resetAllUserCooldowns()

        console.log("Event reset complete.")
        console.log("Event starts at:", new Date(eventStartMs).toISOString())
        console.log("Event ends at:", new Date(eventEndMs).toISOString())
    } catch (error) {
        console.error("Error during event reset:", error)
        process.exitCode = 1
    } finally {
        process.exit()
    }
}

resetEvent()
