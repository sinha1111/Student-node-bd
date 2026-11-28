# Workspace

## Overview

npm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: npm workspaces
- **Node.js version**: 24
- **Package manager**: npm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Key Commands

- `npm run typecheck` — full typecheck across all packages
- `npm run build` — typecheck + build all packages
- `npm run codegen --workspace @workspace/api-spec` — regenerate API hooks and Zod schemas from OpenAPI spec
- `npm run push --workspace @workspace/db` — push DB schema changes (dev only)
- `npm run dev --workspace @workspace/api-server` — run API server locally

## Run on Replit

- Install the locked npm workspace dependencies with `npm ci`.
- The **Student Notes BD** and **API Server** artifact workflows run the Expo app and Express API. Start/restart both in the workspace preview. The API is available at `/api` and its health endpoint is `/api/healthz`.
- The API requires the provisioned PostgreSQL `DATABASE_URL`, plus a `SESSION_SECRET` of at least 32 characters. Initialize a fresh development database with `npm run push --workspace @workspace/db`. Do not run the schema push against production.
- The Expo development command sets `EXPO_PUBLIC_API_URL` to the current Replit development domain's `/api` route so native devices can reach the API. For a published mobile build, configure `EXPO_PUBLIC_API_URL` to the published API origin plus `/api` before building; the development domain is not a production address.

See the workspace guidance for monorepo structure, TypeScript setup, and package details.

## Artifacts

### Student Notes BD (`artifacts/student-notes-bd`)
- **Type**: Expo (React Native) mobile app
- **Purpose**: Student notes sharing platform for Bangladesh (SSC, HSC, Admission)
- **Features**:
  - Login & Registration screens
  - Home screen with search bar and class/subject filters (SSC, HSC, Admission)
  - Note cards with title, description, subject badge, uploader name
  - Note detail screen with PDF open/download via Linking
  - Favorites/save notes feature (AsyncStorage)
  - Upload notes screen with PDF picker (expo-document-picker)
  - Admin approval panel
  - Profile screen with user info and logout
- **Colors**: Green-teal palette (`#006A4E` primary) — Bangladesh flag inspired
- **State**: AuthContext + NotesContext with AsyncStorage persistence
- **Backend**: PHP REST API files in `backend/` folder (deployable to any PHP/MySQL host)
- **Database SQL**: `backend/database.sql` — MySQL schema for users, notes, favorites tables

### PHP Backend (Reference files — not running in Replit)
Located in `artifacts/student-notes-bd/backend/`:
- `database.sql` — Full MySQL schema with seed data
- `config.php` — DB connection, JWT-like auth, helper functions
- `api/register.php` — POST user registration
- `api/login.php` — POST login with token response
- `api/get_notes.php` — GET notes with class/subject/search filters
- `api/upload_note.php` — POST multipart form upload with auth
- `api/favorites.php` — GET/POST/DELETE favorites with auth
- `api/admin_notes.php` — GET/POST admin approval (admin role required)
