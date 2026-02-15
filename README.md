<img align="right" src="logo.svg" alt="GD Place Logo"/>

# tutorial
replace (INSERT FIREBASECONFIG HERE) with the firebase config on init.ts
then add the info provided on .env
then replace database URL on init.js , resetevent.cjs (both on scripts folder) and index.js (my-firebase-backend folder)
then, use GDPLACE.json to import it into firebase's realtime database to edit the time and more important stuff



START THE GD SERVER USING THESE COMMANDS:

npm run dev
npm run backend


EXPORT THE LEVEL USING THESE COMMANDS:
cd scripts
npm run exportGmd

then use GDSM to encode https://github.com/artisticmclaren/GDSM

timers:

Global place cooldown: /editorState/placeTimer
Global delete cooldown: /editorState/deleteTimer
Event start (unix seconds): /editorState/eventStart
Event end (unix seconds): /editorState/eventEnd
Event lock flag: /editorState/eventEnded
Edit enabled flag: /editorState/canEdit

lastly, replace VITE_BACKEND_URL on init.ts using your backend URL and you're set! (if you want your website to be public)

