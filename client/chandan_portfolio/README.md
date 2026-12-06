# Chandan Mishra Portfolio

React + Vite portfolio with an Express/SQLite backend for owner-managed media and contact messages.

## Requirements

- Node.js 20.19+ (Node 22+ recommended)
- npm

## Local setup

1. Install packages:

   ```sh
   npm install
   ```

2. Copy `.env.example` to `.env` and set a unique `ADMIN_PASSWORD` with at least 12 characters.

3. Start the API server in one terminal:

   ```sh
   npm run server
   ```

4. Start Vite in another terminal:

   ```sh
   npm run dev
   ```

Open the Vite URL shown in the terminal. Vite proxies `/api` and `/uploads` to the backend on port 3001.
To customize the resume or manage photos/videos, open the Gallery section and choose **Owner sign in**.

## Backend features

- SQLite database at `server/data/portfolio.sqlite`
- Owner-only sign-in for editing/publishing resume details and managing gallery media
- Public, read-only media gallery; verified images and videos are saved under `uploads/`
- Contact form messages are saved privately and can be reviewed/deleted after owner sign-in
- Rate limits on login and contact form, same-origin checks, secure HTTP-only session cookies, and media type/size validation

Uploads are shared through the deployed site. Do not put `.env`, the SQLite database, or the `uploads/` directory in source control. For production, use HTTPS, set a strong `ADMIN_PASSWORD`, and set `TRUST_PROXY=1` only when running behind a trusted reverse proxy.

## Production

```sh
npm run build
npm start
```

The Express server serves the built frontend and API on the same origin. Keep `server/data/` and `uploads/` on persistent storage when deploying; ephemeral hosting filesystems will lose them on restart or redeploy.
