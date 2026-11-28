import { Router, type Request } from "express";
import { db } from "@workspace/db";
import { favoritesTable, notesTable, usersTable } from "@workspace/db/schema";
import { eq, and } from "drizzle-orm";
import { requireAuth } from "../middlewares/requireAuth.js";
import { publicFileUrl } from "../lib/file-url.js";

const router = Router();

function formatDate(d: Date): string {
  return d.toISOString().split("T")[0]!;
}

function noteToApi(n: typeof notesTable.$inferSelect, req: Request) {
  return {
    id:            n.id,
    title:         n.title,
    description:   n.description,
    content:      n.content ?? "",
    class:         n.class,
    subject:       n.subject,
    file_url:      publicFileUrl(n.fileUrl, req),
    uploader_id:   n.uploaderId,
    uploader_name: n.uploaderName,
    status:        n.status,
    created_at:    formatDate(n.createdAt),
  };
}

// GET /api/favorites
router.get("/favorites", requireAuth, async (req, res) => {
  const rows = await db
    .select({ note: notesTable })
    .from(favoritesTable)
    .innerJoin(notesTable, eq(favoritesTable.noteId, notesTable.id))
    .where(eq(favoritesTable.userId, req.jwtUser!.id));

  res.json({ favorites: rows.map((r) => noteToApi(r.note, req)) });
});

// POST /api/favorites  { note_id }
router.post("/favorites", requireAuth, async (req, res) => {
  const noteId = Number(req.body.note_id);
  if (!noteId) { res.status(400).json({ error: "note_id required" }); return; }

  await db.insert(favoritesTable).values({ userId: req.jwtUser!.id, noteId }).onConflictDoNothing();
  res.status(201).json({ success: true });
});

// DELETE /api/favorites/:noteId
router.delete("/favorites/:noteId", requireAuth, async (req, res) => {
  const noteId = Number(req.params["noteId"]);
  if (!noteId) { res.status(400).json({ error: "noteId required" }); return; }

  await db.delete(favoritesTable).where(
    and(eq(favoritesTable.userId, req.jwtUser!.id), eq(favoritesTable.noteId, noteId))
  );
  res.json({ success: true });
});

// GET /api/leaderboard
router.get("/leaderboard", async (_req, res) => {
  const users = await db
    .select({ id: usersTable.id, name: usersTable.name, points: usersTable.points })
    .from(usersTable);

  const allNotes = await db
    .select({ uploaderId: notesTable.uploaderId })
    .from(notesTable)
    .where(eq(notesTable.status, "approved"));

  const countMap: Record<number, number> = {};
  for (const n of allNotes) {
    countMap[n.uploaderId] = (countMap[n.uploaderId] ?? 0) + 1;
  }

  const entries = users
    .filter((u) => (countMap[u.id] ?? 0) > 0)
    .sort((a, b) => b.points - a.points)
    .map((u, i) => ({
      rank:          i + 1,
      userId:        u.id,
      name:          u.name,
      points:        u.points,
      approvedNotes: countMap[u.id] ?? 0,
    }));

  res.json({ leaderboard: entries });
});

export default router;
