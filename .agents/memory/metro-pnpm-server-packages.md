---
name: Expo Metro + server packages
description: How to prevent Metro Bundler crashing when server-only packages (e.g. multer) are installed in a workspace.
---

# Expo Metro crashes when server packages create temp dirs

## The Rule
When a server-only npm package (e.g. `multer`) is installed anywhere in the workspace, Metro Bundler can try to watch its temp directories, which may not exist at startup, causing `ENOENT: no such file or directory, watch` crashes.

**Why:** Metro scans workspace dependency trees recursively, while packages such as Multer create temporary directories at runtime that Metro may try to pre-watch.

**How to apply:** Add the package to Metro's `blockList` in `artifacts/<expo-app>/metro.config.js`:

```js
config.resolver.blockList = [
  /[/\\]node_modules[/\\]multer[/\\]/,
];
```
