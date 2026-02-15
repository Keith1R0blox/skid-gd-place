import fs from "fs"
import path from "path"
import { fileURLToPath } from "url"
import { gzipSync } from "zlib"
import { database } from "./init.js"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const repoRoot = path.resolve(__dirname, "..")

function chunkKeyToXY(chunkKey) {
    const [x, y] = chunkKey.split(",").map((v) => parseInt(v, 10))
    return { x: Number.isFinite(x) ? x : 0, y: Number.isFinite(y) ? y : 0 }
}

function objectStringToXY(obj) {
    // format: id;x;y;rotation;flip;scale;z;mainHex;mainBlend;mainOpacity;detailHex;detailBlend;detailOpacity
    const parts = String(obj).split(";")
    return {
        x: parseFloat(parts[1] || "0"),
        y: parseFloat(parts[2] || "0"),
    }
}

async function main() {
    const chunksSnap = await database.ref("/chunks").get()
    const chunks = chunksSnap.val() || {}

    const chunkEntries = Object.entries(chunks).sort((a, b) => {
        const aa = chunkKeyToXY(a[0])
        const bb = chunkKeyToXY(b[0])
        if (aa.x !== bb.x) return aa.x - bb.x
        return aa.y - bb.y
    })

    const objectEntries = []
    for (const [chunkKey, objects] of chunkEntries) {
        for (const [objKey, objString] of Object.entries(objects || {})) {
            objectEntries.push({
                chunk: chunkKey,
                key: objKey,
                object: String(objString),
            })
        }
    }

    objectEntries.sort((a, b) => {
        const aa = objectStringToXY(a.object)
        const bb = objectStringToXY(b.object)
        if (aa.x !== bb.x) return aa.x - bb.x
        return aa.y - bb.y
    })

    const rawObjectStrings = objectEntries.map((e) => e.object)
    const rawText = rawObjectStrings.join("\n")
    const encoded = gzipSync(Buffer.from(rawText, "utf8")).toString("base64")

    fs.writeFileSync(
        path.resolve(repoRoot, "src", "chunks.json"),
        JSON.stringify(chunks, null, 2)
    )
    fs.writeFileSync(path.resolve(repoRoot, "scripts", "objects.raw.txt"), rawText)
    fs.writeFileSync(
        path.resolve(repoRoot, "scripts", "objects.gdplace.b64.gz.txt"),
        encoded
    )
    fs.writeFileSync(
        path.resolve(repoRoot, "scripts", "objects.indexed.json"),
        JSON.stringify(objectEntries, null, 2)
    )

    console.log(`Saved ${objectEntries.length} objects from ${chunkEntries.length} chunks.`)
    console.log("Updated: src/chunks.json")
    console.log("Wrote: scripts/objects.raw.txt")
    console.log("Wrote: scripts/objects.gdplace.b64.gz.txt")
    console.log("Wrote: scripts/objects.indexed.json")
}

main()
    .catch((err) => {
        console.error(err)
        process.exit(1)
    })
    .finally(() => process.exit())
