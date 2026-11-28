---
name: Cross-platform confirmations
description: Keep confirmation and error dialogs functional in Expo web previews as well as native apps.
---

# Cross-platform confirmations

React Native `Alert.alert` is not a reliable dialog on web. Use `window.confirm` / `window.alert` for web and `Alert.alert` for native platforms when an action needs confirmation or visible feedback.

**Why:** A delete action that relied only on `Alert.alert` appeared inert in the Replit web preview, although its API endpoint and native flow worked.

**How to apply:** For destructive actions and important errors in Expo screens, route dialogs through a platform-aware helper rather than calling `Alert.alert` directly.