import { Router } from "express";
import { timingSafeEqual } from "node:crypto";
import { db } from "@workspace/db";
import { usersTable, notesTable, favoritesTable } from "@workspace/db/schema";
import { desc, eq, sql } from "drizzle-orm";

const router = Router();

// Constant-time comparison so the dashboard key cannot be guessed via timing.
function keyMatches(given: string, expected: string): boolean {
  const a = Buffer.from(String(given));
  const b = Buffer.from(String(expected));
  return a.length === b.length && timingSafeEqual(a, b);
}

function checkKey(req: any, res: any): boolean {
  const key    = (req.query["key"] as string) ?? (req.body?.key as string) ?? "";
  const envKey = process.env["DASHBOARD_KEY"] ?? "";
  if (!envKey || !keyMatches(key, envKey)) {
    res.status(401).json({ error: "Invalid dashboard key" });
    return false;
  }
  return true;
}

// ── API actions (AJAX) ─────────────────────────────────────────────────────

// DELETE /api/dashboard/note/:id
router.delete("/dashboard/note/:id", async (req, res) => {
  if (!checkKey(req, res)) return;
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  await db.delete(notesTable).where(eq(notesTable.id, id));
  res.json({ ok: true });
});

// PATCH /api/dashboard/user/:id/role
router.patch("/dashboard/user/:id/role", async (req, res) => {
  if (!checkKey(req, res)) return;
  const id   = parseInt(req.params.id);
  const role = req.body?.role as string;
  if (isNaN(id) || !["admin", "user"].includes(role)) {
    res.status(400).json({ error: "Invalid params" }); return;
  }
  await db.update(usersTable).set({ role } as any).where(eq(usersTable.id, id));
  res.json({ ok: true });
});

// DELETE /api/dashboard/user/:id
router.delete("/dashboard/user/:id", async (req, res) => {
  if (!checkKey(req, res)) return;
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  await db.delete(favoritesTable).where(eq(favoritesTable.userId, id));
  await db.delete(notesTable).where(eq(notesTable.uploaderId, id));
  await db.delete(usersTable).where(eq(usersTable.id, id));
  res.json({ ok: true });
});

// ── Dashboard HTML page ────────────────────────────────────────────────────

router.get("/dashboard", async (req, res) => {
  const key    = (req.query["key"] as string) ?? "";
  const envKey = process.env["DASHBOARD_KEY"] ?? "";

  if (!envKey || !keyMatches(key, envKey)) {
    res.status(401).send(`<!DOCTYPE html><html lang="bn">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Admin Dashboard — Student Notes BD</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:#f0fdf4;display:flex;align-items:center;justify-content:center;min-height:100vh}
.card{background:#fff;border:1px solid #d1fae5;border-radius:20px;padding:48px 40px;text-align:center;max-width:400px;width:90%;box-shadow:0 4px 24px rgba(0,106,78,.1)}
.lock{font-size:56px;margin-bottom:16px}
h1{font-size:22px;font-weight:800;color:#0f172a;margin-bottom:8px}
p{color:#64748b;font-size:14px;margin-bottom:24px}
input{width:100%;padding:12px 16px;border:2px solid #e2e8f0;border-radius:10px;font-size:15px;outline:none;margin-bottom:12px;transition:border .2s}
input:focus{border-color:#006A4E}
button{width:100%;padding:12px;background:#006A4E;color:#fff;border:none;border-radius:10px;font-size:15px;font-weight:700;cursor:pointer}
button:hover{background:#005a42}
</style></head>
<body>
<div class="card">
  <div class="lock">🔐</div>
  <h1>Admin Dashboard</h1>
  <p>Student Notes BD — শুধু Admin access করতে পারবে</p>
  <form onsubmit="event.preventDefault();window.location.href='?key='+document.getElementById('k').value">
    <input id="k" type="password" placeholder="Dashboard Key লিখুন..." required/>
    <button type="submit">🚀 প্রবেশ করুন</button>
  </form>
</div>
</body></html>`);
    return;
  }

  const [users, notes, favs] = await Promise.all([
    db.select().from(usersTable).orderBy(desc(usersTable.createdAt)),
    db.select().from(notesTable).orderBy(desc(notesTable.createdAt)),
    db.select().from(favoritesTable),
  ]);

  const approved = notes.filter(n => n.status === "approved").length;
  const pending  = notes.filter(n => n.status === "pending").length;
  const admins   = users.filter(u => u.role === "admin").length;
  const totalPts = users.reduce((s, u) => s + (u.points ?? 0), 0);

  const html = `<!DOCTYPE html>
<html lang="bn">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Admin Dashboard — Student Notes BD</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:#f0fdf4;color:#0f172a;min-height:100vh}
/* Header */
.topbar{background:linear-gradient(135deg,#006A4E,#00956e);color:#fff;padding:0 32px;height:64px;display:flex;align-items:center;justify-content:space-between;position:sticky;top:0;z-index:100;box-shadow:0 2px 16px rgba(0,106,78,.3)}
.topbar-left{display:flex;align-items:center;gap:12px}
.topbar h1{font-size:20px;font-weight:800;letter-spacing:-.3px}
.topbar .sub{font-size:13px;opacity:.8}
.live-dot{width:8px;height:8px;background:#4ade80;border-radius:50%;animation:pulse 1.5s infinite}
@keyframes pulse{0%,100%{opacity:1}50%{opacity:.4}}
.refresh-btn{background:rgba(255,255,255,.2);border:1px solid rgba(255,255,255,.3);color:#fff;padding:8px 16px;border-radius:8px;cursor:pointer;font-size:13px;font-weight:600}
.refresh-btn:hover{background:rgba(255,255,255,.3)}
/* Layout */
.container{max-width:1200px;margin:0 auto;padding:28px 24px}
/* Stats */
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:16px;margin-bottom:32px}
.stat{background:#fff;border:1px solid #d1fae5;border-radius:16px;padding:20px;text-align:center;box-shadow:0 1px 8px rgba(0,106,78,.06)}
.stat .icon{font-size:28px;margin-bottom:8px}
.stat .num{font-size:30px;font-weight:800;color:#006A4E}
.stat .label{font-size:12px;color:#64748b;margin-top:4px;font-weight:600}
/* Tabs */
.tabs{display:flex;gap:4px;background:#fff;border:1px solid #d1fae5;border-radius:12px;padding:4px;margin-bottom:20px;width:fit-content}
.tab{padding:8px 20px;border-radius:8px;cursor:pointer;font-size:14px;font-weight:600;color:#64748b;transition:.2s;border:none;background:none}
.tab.active{background:#006A4E;color:#fff}
/* Panels */
.panel{display:none}.panel.active{display:block}
/* Table */
.table-wrap{background:#fff;border:1px solid #d1fae5;border-radius:16px;overflow:hidden;box-shadow:0 1px 8px rgba(0,106,78,.06)}
table{width:100%;border-collapse:collapse}
th{background:#f0fdf4;padding:12px 16px;text-align:left;font-size:11px;font-weight:800;color:#006A4E;text-transform:uppercase;letter-spacing:.6px;border-bottom:1px solid #d1fae5}
td{padding:13px 16px;font-size:14px;border-bottom:1px solid #f1f5f9;vertical-align:middle}
tr:last-child td{border-bottom:none}
tr:hover td{background:#f8fffc}
/* Badges */
.badge{padding:3px 10px;border-radius:20px;font-size:11px;font-weight:700;display:inline-block}
.badge-admin{background:#fef9c3;color:#854d0e}
.badge-user{background:#f0fdf4;color:#166534}
.badge-approved{background:#dcfce7;color:#166534}
.badge-pending{background:#fef9c3;color:#854d0e}
.badge-rejected{background:#fee2e2;color:#991b1b}
/* Actions */
.btn{padding:6px 12px;border-radius:7px;font-size:12px;font-weight:700;cursor:pointer;border:none;transition:.15s;display:inline-flex;align-items:center;gap:4px}
.btn-del{background:#fee2e2;color:#991b1b}.btn-del:hover{background:#fecaca}
.btn-admin{background:#fef9c3;color:#854d0e}.btn-admin:hover{background:#fef08a}
.btn-user{background:#f0fdf4;color:#166534}.btn-user:hover{background:#dcfce7}
/* Search */
.search-bar{width:100%;padding:10px 16px;border:1.5px solid #d1fae5;border-radius:10px;font-size:14px;outline:none;margin-bottom:16px;transition:border .2s}
.search-bar:focus{border-color:#006A4E}
/* Empty */
.empty{text-align:center;padding:48px;color:#94a3b8;font-size:14px}
/* Toast */
#toast{position:fixed;bottom:28px;right:28px;background:#006A4E;color:#fff;padding:12px 20px;border-radius:10px;font-size:14px;font-weight:600;opacity:0;transition:opacity .3s;z-index:999;pointer-events:none}
#toast.show{opacity:1}
/* Footer */
.footer{text-align:center;padding:24px;color:#94a3b8;font-size:12px;margin-top:16px}
@media(max-width:640px){.topbar{padding:0 16px}.container{padding:16px}.stats{grid-template-columns:repeat(2,1fr)}}
</style>
</head>
<body>

<div class="topbar">
  <div class="topbar-left">
    <div class="live-dot"></div>
    <div>
      <div class="topbar h1" style="font-size:18px;font-weight:800">🎓 Student Notes BD</div>
      <div class="sub">Admin Dashboard • Live Data</div>
    </div>
  </div>
  <button class="refresh-btn" onclick="location.reload()">↻ Refresh</button>
</div>

<div class="container">

  <!-- Stats -->
  <div class="stats">
    <div class="stat">
      <div class="icon">👤</div>
      <div class="num">${users.length}</div>
      <div class="label">Total Users</div>
    </div>
    <div class="stat">
      <div class="icon">🛡️</div>
      <div class="num">${admins}</div>
      <div class="label">Admins</div>
    </div>
    <div class="stat">
      <div class="icon">📝</div>
      <div class="num">${notes.length}</div>
      <div class="label">Total Notes</div>
    </div>
    <div class="stat">
      <div class="icon">✅</div>
      <div class="num">${approved}</div>
      <div class="label">Published</div>
    </div>
    <div class="stat">
      <div class="icon">⏳</div>
      <div class="num">${pending}</div>
      <div class="label">Pending</div>
    </div>
    <div class="stat">
      <div class="icon">❤️</div>
      <div class="num">${favs.length}</div>
      <div class="label">Favorites</div>
    </div>
    <div class="stat">
      <div class="icon">⭐</div>
      <div class="num">${totalPts}</div>
      <div class="label">Total Points</div>
    </div>
  </div>

  <!-- Tabs -->
  <div class="tabs">
    <button class="tab active" onclick="switchTab('notes',this)">📝 Notes (${notes.length})</button>
    <button class="tab" onclick="switchTab('users',this)">👤 Users (${users.length})</button>
  </div>

  <!-- Notes Panel -->
  <div id="panel-notes" class="panel active">
    <input class="search-bar" placeholder="🔍 Note search করুন (title, class, subject)…" oninput="filterRows('notes-tbody',this.value,[0,1,2,3])"/>
    <div class="table-wrap">
      <table>
        <thead><tr>
          <th>ID</th><th>Title</th><th>Class</th><th>Subject</th>
          <th>Uploader</th><th>Status</th><th>Date</th><th>Action</th>
        </tr></thead>
        <tbody id="notes-tbody">
          ${notes.map(n => `
          <tr id="note-row-${n.id}" data-search="${escHtml(`${n.title} ${n.class} ${n.subject} ${n.uploaderName}`)}">
            <td style="color:#94a3b8;font-size:12px">#${n.id}</td>
            <td><strong>${escHtml(n.title)}</strong><br/><span style="color:#94a3b8;font-size:12px">${escHtml(n.description?.slice(0,60) ?? "")}…</span></td>
            <td><span class="badge" style="background:#e0f2fe;color:#0369a1">${escHtml(n.class)}</span></td>
            <td>${escHtml(n.subject)}</td>
            <td>${escHtml(n.uploaderName)}</td>
            <td><span class="badge badge-${n.status}">${n.status}</span></td>
            <td style="color:#94a3b8;font-size:12px">${new Date(n.createdAt).toLocaleDateString("en-BD",{timeZone:"Asia/Dhaka"})}</td>
            <td>
              <button class="btn btn-del" onclick="deleteNote(${n.id})">🗑️ Delete</button>
              ${safeHttpUrl(n.fileUrl) ? `<a href="${safeHttpUrl(n.fileUrl)}" target="_blank" rel="noopener noreferrer" style="margin-left:6px"><button class="btn btn-user">📄 View</button></a>` : ""}
            </td>
          </tr>`).join("") || '<tr><td colspan="8" class="empty">📝 কোনো note নেই</td></tr>'}
        </tbody>
      </table>
    </div>
  </div>

  <!-- Users Panel -->
  <div id="panel-users" class="panel">
    <input class="search-bar" placeholder="🔍 User search করুন (name, email)…" oninput="filterRows('users-tbody',this.value,[0,1])"/>
    <div class="table-wrap">
      <table>
        <thead><tr>
          <th>ID</th><th>Name</th><th>Email</th>
          <th>Role</th><th>Points</th><th>Joined</th><th>Actions</th>
        </tr></thead>
        <tbody id="users-tbody">
          ${users.map(u => `
          <tr id="user-row-${u.id}" data-search="${escHtml(`${u.name} ${u.email}`)}">
            <td style="color:#94a3b8;font-size:12px">#${u.id}</td>
            <td><strong>${escHtml(u.name)}</strong></td>
            <td style="color:#64748b">${escHtml(u.email)}</td>
            <td><span class="badge badge-${u.role}" id="role-badge-${u.id}">${u.role}</span></td>
            <td>⭐ ${u.points ?? 0}</td>
            <td style="color:#94a3b8;font-size:12px">${new Date(u.createdAt).toLocaleDateString("en-BD",{timeZone:"Asia/Dhaka"})}</td>
            <td style="display:flex;gap:6px;flex-wrap:wrap">
              ${u.role === "admin"
                ? `<button class="btn btn-user" onclick="changeRole(${u.id},'user')">👤 Make User</button>`
                : `<button class="btn btn-admin" onclick="changeRole(${u.id},'admin')">🛡️ Make Admin</button>`}
              <button class="btn btn-del" onclick="deleteUser(${u.id})">🗑️ Delete</button>
            </td>
          </tr>`).join("") || '<tr><td colspan="7" class="empty">👤 কোনো user নেই</td></tr>'}
        </tbody>
      </table>
    </div>
  </div>

  <div class="footer">Student Notes BD Admin Dashboard • Updated: ${new Date().toLocaleString("en-BD",{timeZone:"Asia/Dhaka"})}</div>
</div>

<div id="toast"></div>

<script>
const KEY = ${safeJsString(key)};

function switchTab(name, el) {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
  el.classList.add('active');
  document.getElementById('panel-' + name).classList.add('active');
}

function filterRows(tbodyId, val, cols) {
  const q = val.toLowerCase();
  document.querySelectorAll('#' + tbodyId + ' tr').forEach(row => {
    const text = (row.getAttribute('data-search') || '').toLowerCase();
    row.style.display = text.includes(q) ? '' : 'none';
  });
}

function toast(msg, ok=true) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.style.background = ok ? '#006A4E' : '#dc2626';
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3000);
}

async function deleteNote(id) {
  if (!confirm('এই note delete করবেন? এটা undo করা যাবে না।')) return;
  const r = await fetch('/api/dashboard/note/' + id + '?key=' + encodeURIComponent(KEY), { method: 'DELETE' });
  if (r.ok) {
    document.getElementById('note-row-' + id)?.remove();
    toast('✅ Note deleted');
  } else { toast('❌ Failed to delete', false); }
}

async function deleteUser(id) {
  if (!confirm('এই user-কে delete করবেন? সব notes ও favorites মুছে যাবে।')) return;
  const r = await fetch('/api/dashboard/user/' + id + '?key=' + encodeURIComponent(KEY), { method: 'DELETE' });
  if (r.ok) {
    document.getElementById('user-row-' + id)?.remove();
    toast('✅ User deleted');
  } else { toast('❌ Failed to delete', false); }
}

async function changeRole(id, role) {
  const r = await fetch('/api/dashboard/user/' + id + '/role?key=' + encodeURIComponent(KEY), {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key: KEY, role })
  });
  if (r.ok) {
    const badge = document.getElementById('role-badge-' + id);
    if (badge) {
      badge.textContent = role;
      badge.className = 'badge badge-' + role;
    }
    toast('✅ Role updated to ' + role);
    setTimeout(() => location.reload(), 1200);
  } else { toast('❌ Failed to update role', false); }
}
</script>
</body>
</html>`;

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Content-Security-Policy", "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.send(html);
});

function escHtml(s: string): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function safeJsString(value: string): string {
  return JSON.stringify(String(value ?? ""))
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function safeHttpUrl(value: string | null | undefined): string {
  try {
    const url = new URL(String(value ?? ""));
    return url.protocol === "http:" || url.protocol === "https:" ? escHtml(url.toString()) : "";
  } catch {
    return "";
  }
}

export default router;
