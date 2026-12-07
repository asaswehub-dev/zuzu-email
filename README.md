# Zuzu Email

Zuzu Email is a zero-dependency email demo with a Node.js JSON backend and a responsive browser frontend.

## Run locally

Requirements: Node.js 18 or newer.

```bash
npm start
```

Open http://localhost:3000

To use a custom port:

```bash
PORT=8080 npm start
```

## Features

- Inbox, sent, drafts, starred, and trash folders
- Compose, reply, edit drafts, star, delete, restore, search, and theme switching
- Messages persist in `data.json`
- Sending to `you@zuzu.mail` creates an inbox copy
- REST API for mail records

## API

- `GET /api/mails`
- `POST /api/mails`
- `PATCH /api/mails/:id`
- `DELETE /api/mails/:id`

Example:

```bash
curl -X POST http://localhost:3000/api/mails \
  -H 'Content-Type: application/json' \
  -d '{"f":"sent","n":"You","e":"you@zuzu.mail","to":"friend@example.com","s":"Hello","b":"Hi there!","time":0,"read":true,"starred":false}'
```
