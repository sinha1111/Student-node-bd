---
name: Express API response format (Student Notes BD)
description: The exact response shapes for the Express API used by the Expo app — important because it differs from the old PHP API.
---

# Express API Response Format

## Auth endpoints

- `POST /api/login` → `{ token: string, user: { id, name, email, role, points } }` — no `success` field
- `POST /api/register` → `{ token: string, user: { id, name, email, role, points } }` — auto-login included
- `PATCH /api/update_profile` → returns updated user object `{ id, name, email, role, points }` directly

**Why:** Switched from PHP backend (which returned `{ success: true, data: ... }`) to Express (which returns data directly with HTTP status codes). AuthContext and NotesContext were updated to match.

## Notes endpoints
- `GET /api/get_notes` → `{ notes: Note[] }` — no pagination, filter via query params
- `POST /api/upload_note` → multipart FormData with Bearer JWT, returns `{ note: Note }`
- `POST /api/admin_notes` → `{ id: number, action: "approve"|"reject" }` body (not `note_id`)
- `GET /api/admin_notes` → `{ notes: Note[] }` — pending notes only

## File serving
Uploaded PDFs stored at `artifacts/api-server/uploads/`, served at `/api/files/:filename`.
