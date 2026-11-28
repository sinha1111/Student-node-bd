import { Router } from "express";
import bcrypt from "bcryptjs";
import multer from "multer";
import path from "path";
import fs from "fs";
import { z } from "zod";
import { db } from "@workspace/db";
import { usersTable, notesTable, favoritesTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { signToken } from "../lib/auth.js";
import { requireAuth } from "../middlewares/requireAuth.js";

const router = Router();

const UPLOADS_DIR = path.join(process.cwd(), "uploads");
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const avatarUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
    filename: (req, file, cb) => {
      const userId = (req as any).jwtUser?.id ?? "user";
      const extension = file.mimetype === "image/png" ? ".png"
        : file.mimetype === "image/webp" ? ".webp"
        : file.mimetype === "image/gif" ? ".gif"
        : ".jpg";
      cb(null, `avatar_${userId}_${Date.now()}${extension}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only JPG, PNG, WEBP, or GIF images are allowed"));
    }
  },
});

const RegisterBody = z.object({
  name:     z.string().min(1).max(100),
  email:    z.string().email(),
  password: z.string().min(6).max(100),
});

const LoginBody = z.object({
  email:    z.string().email(),
  password: z.string().min(1),
});

const UpdateProfileBody = z.object({
  name:            z.string().min(1).max(100).optional(),
  currentPassword: z.string().optional(),
  newPassword:     z.string().min(6).max(100).optional(),
});

// POST /api/register
router.post("/register", async (req, res) => {
  const parsed = RegisterBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input" }); return; }
  const { name, email, password } = parsed.data;

  const existing = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);
  if (existing.length > 0) { res.status(409).json({ error: "Email already registered" }); return; }

  const passwordHash = await bcrypt.hash(password, 12);
  const [user] = await db.insert(usersTable).values({ name, email, passwordHash, role: "user" }).returning();

  const token = signToken({ id: user.id, email: user.email, role: user.role });
  res.status(201).json({
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role, points: user.points, avatarUrl: user.avatarUrl },
  });
});

// POST /api/login
router.post("/login", async (req, res) => {
  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input" }); return; }
  const { email, password } = parsed.data;

  const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);
  if (!user) { res.status(401).json({ error: "Invalid email or password" }); return; }

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok)  { res.status(401).json({ error: "Invalid email or password" }); return; }

  const token = signToken({ id: user.id, email: user.email, role: user.role });
  res.json({
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role, points: user.points, avatarUrl: user.avatarUrl },
  });
});

// GET /api/me
router.get("/me", requireAuth, async (req, res) => {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.jwtUser!.id)).limit(1);
  if (!user) { res.status(404).json({ error: "User not found" }); return; }
  res.json({ id: user.id, name: user.name, email: user.email, role: user.role, points: user.points, avatarUrl: user.avatarUrl });
});

// POST /api/upload_avatar — authenticated profile picture upload
router.post("/upload_avatar", requireAuth, async (req, res) => {
  try {
    await new Promise<void>((resolve, reject) => {
      avatarUpload.single("avatar")(req, res, (error) => {
        if (error) reject(error);
        else resolve();
      });
    });
  } catch (error: any) {
    res.status(400).json({ error: error?.message || "Profile picture upload failed" });
    return;
  }

  const file = (req as any).file as { filename?: string } | undefined;
  if (!file?.filename) {
    res.status(400).json({ error: "Please choose a profile picture" });
    return;
  }

  const host = req.headers["x-forwarded-host"] ?? req.headers["host"] ?? "";
  const proto = req.headers["x-forwarded-proto"] ?? "https";
  const avatarUrl = `${proto}://${host}/api/files/${file.filename}`;
  const [updated] = await db
    .update(usersTable)
    .set({ avatarUrl })
    .where(eq(usersTable.id, req.jwtUser!.id))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json({ avatarUrl: updated.avatarUrl });
});

// PATCH /api/update_profile
router.patch("/update_profile", requireAuth, async (req, res) => {
  const parsed = UpdateProfileBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input" }); return; }
  const { name, currentPassword, newPassword } = parsed.data;

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.jwtUser!.id)).limit(1);
  if (!user) { res.status(404).json({ error: "User not found" }); return; }

  const updates: Partial<typeof usersTable.$inferInsert> = {};

  if (name) updates.name = name;

  if (currentPassword && newPassword) {
    const ok = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!ok) { res.status(401).json({ error: "Current password is incorrect" }); return; }
    updates.passwordHash = await bcrypt.hash(newPassword, 12);
  }

  if (Object.keys(updates).length === 0) { res.status(400).json({ error: "Nothing to update" }); return; }

  const [updated] = await db.update(usersTable).set(updates).where(eq(usersTable.id, user.id)).returning();
  res.json({ id: updated.id, name: updated.name, email: updated.email, role: updated.role, points: updated.points, avatarUrl: updated.avatarUrl });
});

// DELETE /api/delete_account  { password }
router.delete("/delete_account", requireAuth, async (req, res) => {
  const { password } = req.body as { password?: string };
  if (!password) { res.status(400).json({ error: "Password required" }); return; }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.jwtUser!.id)).limit(1);
  if (!user) { res.status(404).json({ error: "User not found" }); return; }

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) { res.status(401).json({ error: "Incorrect password" }); return; }

  // Delete favorites, notes, then user
  await db.delete(favoritesTable).where(eq(favoritesTable.userId, user.id));
  await db.delete(notesTable).where(eq(notesTable.uploaderId, user.id));
  await db.delete(usersTable).where(eq(usersTable.id, user.id));

  res.json({ success: true });
});

export default router;
