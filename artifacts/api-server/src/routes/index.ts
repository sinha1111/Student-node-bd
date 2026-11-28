import { Router, type IRouter } from "express";
import healthRouter     from "./health.js";
import authRouter       from "./auth.js";
import notesRouter      from "./notes.js";
import favoritesRouter  from "./favorites.js";
import dashboardRouter  from "./dashboard.js";

const router: IRouter = Router();

// Root /api — browser-friendly info page
router.get("/", (_req, res) => {
  res.json({
    name: "Student Notes BD API",
    version: "1.0.0",
    status: "running",
    endpoints: [
      "POST /api/register",
      "POST /api/login",
      "GET  /api/me",
      "PATCH /api/update_profile",
      "DELETE /api/delete_account",
      "GET  /api/get_notes",
      "POST /api/upload_note",
      "GET  /api/my_notes",
      "GET  /api/favorites",
      "POST /api/favorites",
      "DELETE /api/favorites/:id",
      "GET  /api/leaderboard",
      "GET  /api/admin_notes",
      "POST /api/admin_notes",
      "GET  /api/files/:filename",
      "GET  /api/healthz",
    ],
  });
});

router.use(healthRouter);
router.use(authRouter);
router.use(notesRouter);
router.use(favoritesRouter);
router.use(dashboardRouter);

export default router;
