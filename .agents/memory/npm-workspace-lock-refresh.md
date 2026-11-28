---
name: Npm workspace lock refresh
description: Prevent stale npm workspace dependency versions from surviving lockfile regeneration.
---

# Npm workspace lock refresh

When changing a dependency version inside an npm workspace, remove the existing root and workspace `node_modules` trees before regenerating `package-lock.json`. Npm can reuse hidden install metadata and preserve a stale workspace package entry even when the manifest has already changed.

**Why:** A clean lockfile and a clean install must be derived from the current workspace manifests, not from the previous `node_modules/.package-lock.json`.

**How to apply:** Delete generated `node_modules` directories, recreate the root lockfile with npm, then run a clean install and verify the resolved package from the workspace context.