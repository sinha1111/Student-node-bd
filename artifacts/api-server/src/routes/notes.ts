import { Router, type Request } from "express";
import { z } from "zod";
import multer from "multer";
import path from "path";
import fs from "fs";
import { db } from "@workspace/db";
import { notesTable, usersTable } from "@workspace/db/schema";
import { desc, eq, sql } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/requireAuth.js";
import { publicFileUrl } from "../lib/file-url.js";

const router = Router();

// ── File Upload Storage ────────────────────────────────────────────────────────
const UPLOADS_DIR = path.join(process.cwd(), "uploads");
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename:    (_req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, "_");
    cb(null, `${Date.now()}_${safe}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20MB max
  fileFilter: (_req, file, cb) => {
    // Some mobile file pickers report an empty or generic MIME type even
    // when the selected file is a PDF. The extension is the reliable signal.
    const isPdf = file.mimetype === "application/pdf" ||
      file.mimetype === "application/octet-stream" ||
      file.originalname.toLowerCase().endsWith(".pdf");
    if (isPdf) cb(null, true);
    else cb(new Error("Only PDF files are allowed"));
  },
});

// Manual Promise wrapper — more reliable than promisify with Express 5
function runUpload(req: any, res: any): Promise<void> {
  return new Promise((resolve, reject) => {
    upload.single("file")(req, res, (err: any) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

const UploadNoteBody = z.object({
  title:       z.string().min(1).max(200),
  description: z.string().min(1).max(2000),
  content:     z.string().trim().max(50000).optional().default(""),
  class:       z.enum(["SSC", "HSC", "Admission"]),
  subject:     z.string().min(1).max(100),
  file_url:    z.string().url().optional(),
});

function formatDate(d: Date): string {
  return d.toISOString().split("T")[0]!;
}

function noteToApi(n: typeof notesTable.$inferSelect, req: Request) {
  return {
    id:            n.id,
    title:         n.title,
    description:   n.description,
    content:       n.content ?? "",
    class:         n.class,
    subject:       n.subject,
    file_url:      publicFileUrl(n.fileUrl, req),
    uploader_id:   n.uploaderId,
    uploader_name: n.uploaderName,
    status:        n.status,
    created_at:    formatDate(n.createdAt),
  };
}

// GET /api/get_notes — approved notes with optional filters
router.get("/get_notes", async (req, res) => {
  const { class: cls, subject, search } = req.query as Record<string, string | undefined>;

  let rows = await db
    .select().from(notesTable)
    .where(eq(notesTable.status, "approved"))
    .orderBy(desc(notesTable.createdAt));

  if (cls)    rows = rows.filter((n) => n.class === cls);
  if (subject) rows = rows.filter((n) => n.subject.toLowerCase() === subject.toLowerCase());
  if (search) {
    const q = search.toLowerCase();
    rows = rows.filter((n) =>
      n.title.toLowerCase().includes(q) ||
      n.description.toLowerCase().includes(q) ||
      (n.content ?? "").toLowerCase().includes(q) ||
      n.subject.toLowerCase().includes(q)
    );
  }

  res.json({ notes: rows.map((note) => noteToApi(note, req)) });
});

// GET /api/admin_notes — pending notes (admin only)
router.get("/admin_notes", requireAdmin, async (req, res) => {
  const rows = await db
    .select().from(notesTable)
    .where(eq(notesTable.status, "pending"))
    .orderBy(desc(notesTable.createdAt));
  res.json({ notes: rows.map((note) => noteToApi(note, req)) });
});

// GET /api/my_notes — current user's uploads
router.get("/my_notes", requireAuth, async (req, res) => {
  const rows = await db
    .select().from(notesTable)
    .where(eq(notesTable.uploaderId, req.jwtUser!.id))
    .orderBy(desc(notesTable.createdAt));
  res.json({ notes: rows.map((note) => noteToApi(note, req)) });
});

// DELETE /api/notes/:id — note owner or admin can remove a note
router.delete("/notes/:id", requireAuth, async (req, res) => {
  const id = Number(req.params["id"]);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid note id" });
    return;
  }

  const [note] = await db.select().from(notesTable).where(eq(notesTable.id, id)).limit(1);
  if (!note) {
    res.status(404).json({ error: "Note not found" });
    return;
  }
  if (note.uploaderId !== req.jwtUser!.id && req.jwtUser!.role !== "admin") {
    res.status(403).json({ error: "You can only delete your own notes" });
    return;
  }

  await db.delete(notesTable).where(eq(notesTable.id, id));
  res.json({ success: true });
});

// POST /api/upload_note — creates a text note; legacy PDF uploads remain supported
router.post("/upload_note", requireAuth, async (req, res) => {
  // Parse multipart with promisified multer (Express 5 compatible)
  try {
    if (req.is("multipart/form-data")) {
      await runUpload(req, res);
    }
  } catch (err: any) {
    res.status(400).json({ error: err.message ?? "File upload error" });
    return;
  }

  const parsed = UploadNoteBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input", details: parsed.error.flatten() }); return; }
  const hasText = parsed.data.content.trim().length >= 10;
  const hasAttachment = Boolean(req.file || parsed.data.file_url);
  if (!hasText && !hasAttachment) {
    res.status(400).json({ error: "Please write at least 10 characters in your note" });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.jwtUser!.id)).limit(1);
  if (!user) { res.status(404).json({ error: "User not found" }); return; }

  // A text note does not need a file. Keep file_url empty for the mobile flow.
  let fileUrl = parsed.data.file_url ?? "";
  if (req.file) {
    const host   = req.headers["x-forwarded-host"] ?? req.headers["host"] ?? "";
    const proto  = req.headers["x-forwarded-proto"] ?? "https";
    fileUrl = `${proto}://${host}/api/files/${req.file.filename}`;
  }
  // Auto-approve: note is published immediately without admin review
  const [note] = await db.insert(notesTable).values({
    title:        parsed.data.title,
    description:  parsed.data.description,
    content:      parsed.data.content,
    class:        parsed.data.class,
    subject:      parsed.data.subject,
    fileUrl,
    uploaderId:   user.id,
    uploaderName: user.name,
    status:       "approved",
  }).returning();

  // Award 10 points immediately on upload
  await db
    .update(usersTable)
    .set({ points: sql`${usersTable.points} + 10` })
    .where(eq(usersTable.id, user.id));

  res.status(201).json({ note: noteToApi(note, req) });
});

// POST /api/admin_notes — approve or reject a note
router.post("/admin_notes", requireAdmin, async (req, res) => {
  const { id, action } = req.body as { id: number; action: "approve" | "reject" };
  if (!id || !["approve", "reject"].includes(action)) {
    res.status(400).json({ error: "id and action (approve|reject) required" });
    return;
  }

  const newStatus = action === "approve" ? "approved" : "rejected";
  const [note] = await db
    .update(notesTable).set({ status: newStatus })
    .where(eq(notesTable.id, id)).returning();

  if (!note) { res.status(404).json({ error: "Note not found" }); return; }

  // Award 10 points to uploader when approved
  if (action === "approve") {
    await db
      .update(usersTable)
      .set({ points: sql`${usersTable.points} + 10` })
      .where(eq(usersTable.id, note.uploaderId));
  }

  res.json({ note: noteToApi(note, req) });
});

// DELETE /api/admin_notes/:id
router.delete("/admin_notes/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params["id"]);
  if (!id) { res.status(400).json({ error: "id required" }); return; }
  await db.delete(notesTable).where(eq(notesTable.id, id));
  res.json({ success: true });
});

export default router;
