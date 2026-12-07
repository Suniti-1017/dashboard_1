# Heritage Atlas: Digital Heritage Management Dashboard

MERN application for documenting unlisted and local cultural heritage structures with photographs,
documents, 5D BIM models and AR/VR/Metaverse assets. Private, invite/approval-only, role-based.

```
heritage-dashboard/
├── server/   Express API, Mongoose models, auth, secure chunked file storage
├── client/   React (Vite) + Tailwind + Three.js + Recharts
├── Dockerfile, docker-compose.yml, Caddyfile   (production deployment, HTTPS)
```

## 1. Run locally on macOS

### Prerequisites (once)
```bash
# Homebrew: https://brew.sh
brew install node@20
brew tap mongodb/brew && brew install mongodb-community
brew services start mongodb-community        # starts MongoDB on 127.0.0.1:27017
node -v                                       # should print v20.x (or v18+)
```
If `node -v` is not 20, run `brew link --overwrite node@20`.

### Server
```bash
cd heritage-dashboard/server
cp .env.example .env
```
Open `.env` and set **JWT_ACCESS_SECRET** to a long random value:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```
Also set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` (10+ chars, upper, lower, digit). Then:
```bash
npm install
npm run seed          # creates the first Super Administrator
npm run dev           # API on http://localhost:5000
```

### Client (second terminal)
```bash
cd heritage-dashboard/client
npm install           # also copies web-ifc.wasm into public/ for the IFC viewer
npm run dev           # app on http://localhost:5173
```
Open http://localhost:5173 and sign in with the seeded admin account.

### Try the full workflow
1. Admin: **User Management → Create user** (role *Architect / Researcher*). Or sign out, use **Request access**, sign back in as admin and **Approve**.
2. Sign in as the architect → **Add New Heritage Site** → save.
3. On the site page, open **Photographs**, **BIM / 5D (n)**, **AR / VR / Metaverse**, **Documents** and upload files.
4. Click **View** on a GLB/OBJ/STL/IFC file to open it in the 3D viewer.
5. Admin: **User Management → Sites** to grant a *Viewer* access to the site. Sign in as that viewer and confirm they see only that site, read-only.
6. Admin: **Activity Logs** shows every login, upload, download, edit and deletion.

Password-reset emails: with no SMTP configured, the reset link prints in the **server terminal**.

## 2. Where each requirement lives

| Requirement | Code |
|---|---|
| JWT access token (15 min) + rotating httpOnly refresh cookie | `server/src/controllers/auth.js`, `middleware/auth.js`, `client/src/api/client.js` |
| bcrypt (cost 12), lockout after 5 failures, rate limits | `controllers/auth.js`, `middleware/rateLimit.js` |
| Approval-only registration | `User.status`, `auth.requestAccess`, `users.update` |
| Revocation (immediate) | `tokenVersion` checked on every request; role/status change or password change bumps it |
| RBAC + per-site permissions | `authorize()` in `routes/index.js`, `utils/siteAccess.js`, `Permission` model |
| Secure uploads | `controllers/uploads.js` (chunked, resumable), `services/fileVerify.js` (extension allow-list, magic bytes, executable rejection, SVG script rejection, size limits, SHA-256) |
| Files outside web root, streamed only after permission check | `services/fileService.js`, `controllers/files.js` |
| Versioning | `FileVersion` model, "new version" action |
| Audit logs | `middleware/audit.js`, `ActivityLog` model |
| Search / filter / sort | `controllers/sites.js`, `controllers/files.js` |
| 3D viewer (GLB, GLTF, OBJ, STL, FBX, DAE, IFC) | `client/src/components/ModelViewer.jsx`, `utils/ifc.js` |
| Backup / restore | `scripts/backup.sh`, `scripts/restore.sh`, Settings page |

### Preview support
| Format | Browser preview |
|---|---|
| GLB, GLTF (self-contained), OBJ, STL, FBX, DAE, IFC | Yes (Three.js / web-ifc) |
| JPG, PNG, GIF, WEBP, AVIF, SVG, TIFF, HEIC | Yes (thumbnails via sharp; HEIC converted on upload) |
| BMP | Download only if the browser cannot show it |
| PDF | Yes |
| USDZ | Download; open in AR Quick Look on iPhone/iPad/Mac |
| RVT, RFA, NWD, NWC | Proprietary: secure download. Export to IFC or GLB from Revit/Navisworks to preview |

glTF files that reference external `.bin`/texture files will not render in the viewer; export as **GLB** or embedded glTF.

## 3. Deploy to production (HTTPS)

### Option A (recommended): one small VPS with Docker + Caddy
Works on any Ubuntu server (DigitalOcean, Hetzner, AWS Lightsail, etc.; 2 GB RAM is enough to start).

1. **Server and domain.** Create an Ubuntu 22.04/24.04 server. Point a DNS **A record** for your domain (e.g. `heritage.example.com`) to its IP address.
2. **Install Docker:**
   ```bash
   curl -fsSL https://get.docker.com | sudo sh
   sudo usermod -aG docker $USER   # log out and back in
   sudo ufw allow OpenSSH && sudo ufw allow 80 && sudo ufw allow 443 && sudo ufw enable
   ```
3. **Copy the project** to the server (`git clone ...` or `scp -r heritage-dashboard user@server:~`).
4. **Configure:**
   ```bash
   cd heritage-dashboard
   cp .env.example .env
   nano .env     # set DOMAIN, JWT_ACCESS_SECRET, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD
   ```
5. **Start:**
   ```bash
   docker compose up -d --build
   docker compose exec app node scripts/seed.js      # first admin (run once)
   docker compose logs -f app                        # watch logs
   ```
6. Visit `https://your-domain`. Caddy obtains and renews the Let's Encrypt certificate automatically.
7. **Remove the admin password from `.env`** after seeding, and change it in Settings.

**Update later:** `git pull && docker compose up -d --build`.

**Backups with Docker (run from the project folder, e.g. nightly via `crontab -e`):**
```bash
mkdir -p backups/$(date +%F)
docker compose exec -T mongo mongodump --archive --gzip > backups/$(date +%F)/db.archive.gz
docker run --rm -v heritage-dashboard_storage_data:/s -v "$PWD/backups/$(date +%F)":/b alpine tar -czf /b/files.tar.gz -C /s files
```
Copy `backups/` off the server (another machine or object storage). Restore:
```bash
docker compose exec -T mongo mongorestore --archive --gzip --drop < backups/DATE/db.archive.gz
docker run --rm -v heritage-dashboard_storage_data:/s -v "$PWD/backups/DATE":/b alpine tar -xzf /b/files.tar.gz -C /s
```
(The volume name is `<folder-name>_storage_data`; check with `docker volume ls`.) The in-app **Create backup** button needs `mongodump` inside the app container, so with Docker use the commands above.

### Option B: platform hosting (Render, Railway, Fly.io) + MongoDB Atlas free tier
- Create a free **MongoDB Atlas** cluster and use its connection string as `MONGO_URI`.
- Deploy this repo using the `Dockerfile`. Set env vars: `NODE_ENV=production`, `JWT_ACCESS_SECRET`, `MONGO_URI`, `CLIENT_URL=https://<your-app-url>`, `SERVE_CLIENT=true`, `TRUST_PROXY=1`, `STORAGE_DIR=/data/storage`.
- **Attach a persistent disk/volume mounted at `/data/storage`.** Without it, uploaded files vanish on every deploy. Free tiers without persistent disks are not suitable.
- Run the seed once from the platform's shell: `node scripts/seed.js`.

### Option C: bare server with Nginx + PM2
```bash
# on Ubuntu: install Node 20, MongoDB, nginx, certbot
cd client && npm install && npm run build
cd ../server && npm install --omit=dev
# server/.env: NODE_ENV=production, SERVE_CLIENT=true, TRUST_PROXY=1, CLIENT_URL=https://your-domain
sudo npm i -g pm2 && pm2 start src/server.js --name heritage && pm2 save && pm2 startup
```
Nginx site (`/etc/nginx/sites-available/heritage`), then `sudo certbot --nginx -d your-domain`:
```nginx
server {
  server_name your-domain;
  client_max_body_size 20m;          # chunks are 5 MB
  location / { proxy_pass http://127.0.0.1:5000; proxy_set_header Host $host;
               proxy_set_header X-Forwarded-For $remote_addr; proxy_set_header X-Forwarded-Proto $scheme;
               proxy_request_buffering off; proxy_read_timeout 600s; }
}
```

## 4. Production hardening checklist
- [ ] HTTPS only (Caddy/Certbot); `NODE_ENV=production` (secure cookies).
- [ ] Long random `JWT_ACCESS_SECRET`; never commit `.env`.
- [ ] MongoDB not exposed publicly (compose keeps it on the internal network). For Atlas, restrict IP access. Enable MongoDB authentication if you run it on a shared network.
- [ ] Change the seeded admin password; delete the seed password from `.env`.
- [ ] Scheduled, off-server backups, and test a restore.
- [ ] Keep dependencies updated (`npm audit`, rebuild the image regularly).
- [ ] Optional: scan uploads with ClamAV (not included). The built-in checks verify type, size and reject executables, but are not antivirus.
- [ ] Configure SMTP so password reset works for real users.

## 5. Limits and notes
- Max sizes: images 100 MB, BIM and AR/VR 2 GB, documents 500 MB (`server/src/config/fileKinds.js`).
- In-browser 3D preview is capped at 200 MB per file; larger files download only.
- File storage is local disk behind `services/fileService.js`. To move to S3/MinIO, replace the functions in that file and the stream calls in `controllers/files.js` and `controllers/uploads.js`.
- Refresh tokens last 7 days; access tokens 15 minutes.

## 6. Troubleshooting
| Symptom | Fix |
|---|---|
| `Missing required environment variable` | Create `server/.env` from `.env.example` and fill it in |
| `MongoDB connection failed` | `brew services start mongodb-community` |
| Blank page / network errors in dev | Server must run on port 5000; client proxies `/api` to it |
| `bcrypt` or `sharp` install errors | Use Node 20 LTS; delete `node_modules` and `npm install` again |
| IFC preview says it cannot load | Check `client/public/web-ifc.wasm` exists (re-run `npm install` in `client/`) |
| Upload fails with "does not match a valid .xyz file" | The file content does not match its extension; re-export the file |
| Sign-in loops back to login in production | `CLIENT_URL` must equal the exact https URL; `TRUST_PROXY=1` behind a proxy |
