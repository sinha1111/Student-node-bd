---
name: Mobile PDF URLs
description: Keep uploaded note PDF links usable from physical phones and deployed builds.
---

# Mobile PDF URLs

Uploaded note records may outlive the environment that created them. Never return a stored `localhost`, loopback, or relative file URL directly to a mobile client; resolve legacy values against the public host of the current API request.

**Why:** `localhost` on a phone points to the phone itself, not the API server, so a valid PDF appears to be impossible to open.

**How to apply:** Normalize legacy file URLs in API responses and use an in-app browser fallback in the mobile PDF action. Verify the public URL responds with `200` and `application/pdf`.