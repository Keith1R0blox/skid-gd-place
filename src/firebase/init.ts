import { initializeApp } from "firebase/app"
import { getDatabase, ref, onValue } from "firebase/database"
import { getAuth } from "firebase/auth"
import { getAnalytics } from "firebase/analytics"

import { getFunctions, httpsCallable } from "firebase/functions"

const firebaseConfig = {
(INSERT FIREBASECONFIG HERE)
}

export const app = initializeApp(firebaseConfig)
export const database = getDatabase(app)
export const auth = getAuth(app)
const functions = getFunctions(app)

const callablePlaceObject = httpsCallable(functions, "placeObject")
const callableDeleteObject = httpsCallable(functions, "deleteObject")
export const sendMessage = httpsCallable(functions, "sendMessage")
export const verifyCode = httpsCallable(functions, "verifyCode")
const callableInitUserWithUsername = httpsCallable(
    functions,
    "initUserWithUsername"
)
export const newView = httpsCallable(functions, "newView")
export const userViewing = httpsCallable(functions, "userViewing")

const backendBaseURL =
    import.meta.env.VITE_BACKEND_URL || "http://localhost:3000"

type CallableLikeResult<T = any> = { data: T }

async function postBackend<T = any>(
    path: string,
    payload: Record<string, any>
): Promise<CallableLikeResult<T>> {
    const res = await fetch(`${backendBaseURL}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    })

    let json: any = {}
    try {
        json = await res.json()
    } catch {
        json = {}
    }

    if (!res.ok) {
        throw new Error(json?.error || `HTTP ${res.status}`)
    }
    return { data: json }
}

export const placeObject = async (
    data: Record<string, any>
): Promise<CallableLikeResult> => {
    try {
        return (await callablePlaceObject(data)) as CallableLikeResult
    } catch {
        return postBackend("/placeObject", {
            authUid: auth.currentUser?.uid,
            objectData: data?.text,
        })
    }
}

export const deleteObject = async (
    data: Record<string, any>
): Promise<CallableLikeResult> => {
    try {
        return (await callableDeleteObject(data)) as CallableLikeResult
    } catch {
        return postBackend("/deleteObject", {
            authUid: auth.currentUser?.uid,
            objId: data?.objId,
            chunkId: data?.chunkId,
        })
    }
}

export const initUserWithUsername = async (
    data: Record<string, any>
): Promise<CallableLikeResult> => {
    try {
        return (await callableInitUserWithUsername(data)) as CallableLikeResult
    } catch {
        return postBackend("/initUserWithUsername", data)
    }
}
