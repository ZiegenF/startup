 'I love web programming'
# CS 260 Notes

This file represents what I have learned about web programming.

- [My startup](https://startup.cs260.click)
- [My simon](https://simon.cs260.click)

## Helpful links

- [Course instruction](https://github.com/webprogramming260)
- [Canvas](https://byu.instructure.com)
- [MDN](https://developer.mozilla.org)

## AWS

Interesting things I have learned about AWS

## HTML

Interesting things I have learned about HTML

## React

Interesting things I have learned about React

## React Phase 1 (Simon)

- Vite: `npm run dev` runs the app locally, `npm run build` makes the `dist` folder for deploying.
- React apps have one `index.html`. `index.jsx` loads `App` from `src/app.jsx`.
- `app.jsx` holds the header, footer, and router. Each page is its own component in `src/<page>/<page>.jsx`.
- Router: `NavLink to="play"` must match `Route path="/play"`.
- Porting a page: copy the `<main>` from the old HTML, change `class` to `className`, add `/>` to `img` and `input`, move the CSS into the component folder and import it.
- State: `const [x, setX] = React.useState(start)`. Calling `setX` redraws the page.
- My server is Amazon Linux, so deploy scripts need `ec2-user` instead of `ubuntu`.
## Startup DB (MongoDB)

- Put the Atlas credentials in `service/dbConfig.json` (`hostname`, `userName`, `password`) and add it to `.gitignore` so it never goes to GitHub. `deployService.sh` copies `service/*.json`, so it still gets deployed.
- Connection string: `mongodb+srv://${userName}:${password}@${hostname}`. The database and collections are created automatically the first time you insert into them.
- Keep all the Mongo code in one file (`database.js`) and export simple functions like `getUser`, `addPet`, and `getEntries`. Then `index.js` just calls `await DB.something()`.
- Every DB call is async, so the endpoints and the `verifyAuth` middleware need `async` and `await`. Express 5 catches errors thrown in async handlers.
- `insertOne` adds an `_id` to the object you pass it. Insert a copy (`{ ...pet }`) or use `{ projection: { _id: 0 } }` on finds so `_id` isn't sent to the frontend.
- Use `$set` to update just one field (like the token) and `$unset` to remove it on logout.
- Ping the DB on startup (`db.command({ ping: 1 })`) so a bad password or an Atlas IP allowlist problem shows up right away instead of on the first request.
- Atlas blocks unknown IPs. Add your home IP and the EC2 server's IP under Network Access.

## Startup WebSocket

- `npm install ws` in `service/`. `new WebSocketServer({ server: httpService })` uses the same port as Express, so `app.listen` has to be saved in a variable and passed to `peerProxy`.
- In development, Vite needs a second proxy entry for `/ws` with `ws: true`, or the browser can't reach the WebSocket on port 4000.
- The frontend picks `ws://` or `wss://` based on `window.location.protocol`. In production Caddy already handles HTTPS, so it's `wss://startup.ziegencs260.click/ws`.
- The browser sends cookies with the WebSocket upgrade request, so the server can read the auth token from `req.headers.cookie` and close the socket (code 1008) if the user isn't logged in.
- The server pushes messages when the REST endpoints save something (POST /api/entries, POST /api/pets), not when the client sends them, so people can't post fake activity.
- Skip the user who caused the event, since their own dashboard already shows "You logged...".
- Ping/pong every 10 seconds drops dead connections. The client reconnects 3 seconds after a close.
- Close the socket in the `useEffect` cleanup so leaving the dashboard doesn't leave connections open.

## Demo Day: owner + vet features

- One shared WebSocket (`src/liveSocket.js`) for the whole app. Pages call `live.subscribe(fn)` in a `useEffect` and return the unsubscribe function as the cleanup.
- The server tags each socket with the user's email, role, and clinic when it connects, so it can send to one user (`sendToUser`) or to one clinic's vets (`sendToClinic`).
- Send small "something changed" messages (`visits-changed`) and let the page reload from the REST endpoint, instead of sending whole records over the socket.
- Mongo lets a visit hold its vaccinations and prescriptions as arrays, where IS 302's Postgres version needed separate tables.
- `GET /api/auth/me` lets the app restore the login after a refresh, since the cookie is httpOnly and JavaScript can't read it.
- The EC2 server runs on UTC, so dates like "vaccine given on" use `toLocaleDateString('en-CA', { timeZone: 'America/Denver' })`.
