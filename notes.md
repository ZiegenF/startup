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
