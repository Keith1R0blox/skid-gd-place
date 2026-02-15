import "./global.css"
import App from "./App.svelte"

if (
    window.location.protocol === "http:" &&
    window.location.hostname !== "localhost" &&
    window.location.hostname !== "127.0.0.1"
) {
    window.location.replace(
        `https://${window.location.host}${window.location.pathname}${window.location.search}${window.location.hash}`
    )
}

const app = new App({
    target: document.getElementById("app"),
})

export default app
