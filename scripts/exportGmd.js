import fs from "fs"
import path from "path"
import { fileURLToPath } from "url"
import { gzipSync } from "zlib"
import { database } from "./init.js"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const repoRoot = path.resolve(__dirname, "..")

function parsePlacedObject(objString) {
    const [
        id,
        x,
        y,
        rotation,
        flip,
        scale,
        zOrder,
        mainHex,
        mainBlend,
        mainOpacity,
        detailHex,
        detailBlend,
        detailOpacity,
    ] = String(objString).split(";")

    return {
        id: parseInt(id || "1", 10),
        x: parseFloat(x || "0"),
        y: parseFloat(y || "0"),
        rotation: parseFloat(rotation || "0"),
        flip: flip === "1",
        scale: parseFloat(scale || "1"),
        zOrder: parseInt(zOrder || "0", 10),
        mainHex: mainHex || "ffffff",
        mainBlend: mainBlend === "1",
        mainOpacity: parseFloat(mainOpacity || "1"),
        detailHex: detailHex || "ffffff",
        detailBlend: detailBlend === "1",
        detailOpacity: parseFloat(detailOpacity || "1"),
    }
}

function gdObjectEntry(o) {
    // Minimal GD object keys commonly recognized by object importers:
    // 1=id, 2=x, 3=y, 4=flipX, 6=rotation, 32=scale
    // We intentionally keep it minimal for best importer compatibility.
    const parts = [
        "1",
        String(o.id),
        "2",
        String(o.x),
        "3",
        String(o.y),
        "6",
        String(Math.round(o.rotation)),
        "32",
        String(o.scale),
    ]

    if (o.flip) {
        parts.push("4", "1")
    }

    return `${parts.join(",")};`
}

function gdSaveEncode(levelString) {
    const gz = gzipSync(Buffer.from(levelString, "utf8"))
    return gz.toString("base64").replace(/\//g, "_").replace(/\+/g, "-")
}

async function main() {
    const chunksSnap = await database.ref("/chunks").get()
    const chunks = chunksSnap.val() || {}

    const objs = []
    for (const [chunkKey, chunkObjects] of Object.entries(chunks)) {
        for (const [objKey, raw] of Object.entries(chunkObjects || {})) {
            const parsed = parsePlacedObject(raw)
            objs.push({
                chunk: chunkKey,
                key: objKey,
                ...parsed,
            })
        }
    }

    objs.sort((a, b) => {
        if (a.x !== b.x) return a.x - b.x
        if (a.y !== b.y) return a.y - b.y
        return a.zOrder - b.zOrder
    })

    const levelString = objs.map(gdObjectEntry).join("")
    const encoded = gdSaveEncode(levelString)

    const rawOut = path.resolve(repoRoot, "scripts", "gd_import_objects.gmd")
    const encodedOut = path.resolve(
        repoRoot,
        "scripts",
        "gd_import_objects.encoded.txt"
    )
    const debugOut = path.resolve(repoRoot, "scripts", "gd_import_debug.json")

    fs.writeFileSync(rawOut, levelString)
    fs.writeFileSync(encodedOut, encoded)
    fs.writeFileSync(debugOut, JSON.stringify(objs, null, 2))

    console.log(`Exported ${objs.length} objects.`)
    console.log(`Raw GD object string: ${rawOut}`)
    console.log(`GD-save encoded string: ${encodedOut}`)
    console.log(`Debug parsed object list: ${debugOut}`)
}

main()
    .catch((err) => {
        console.error(err)
        process.exit(1)
    })
    .finally(() => process.exit())
