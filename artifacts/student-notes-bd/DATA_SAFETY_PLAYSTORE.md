# Google Play Store — Data Safety Form
## Student Notes BD

এই ডকুমেন্টটি Google Play Console → App Content → Data Safety সেকশন পূরণ করতে ব্যবহার করুন।

---

## ১. অ্যাপে ব্যবহৃত সকল Library / SDK

| Library | সংস্করণ | কাজ | ডেটা সংগ্রহ করে? |
|---|---|---|---|
| **expo** | ~54.0.27 | App framework | না |
| **expo-router** | ~6.0.17 | Screen navigation | না |
| **expo-document-picker** | ^14.0.8 | PDF ফাইল সিলেক্ট করা | না (শুধু file URI দেয়) |
| **expo-haptics** | ~15.0.8 | Vibration feedback | না |
| **expo-font** | ~14.0.10 | Custom font লোড | না |
| **expo-splash-screen** | ~31.0.12 | Splash screen | না |
| **expo-linear-gradient** | ~15.0.8 | UI gradient | না |
| **expo-web-browser** | ~15.0.10 | External link খোলা | না |
| **expo-linking** | ~8.0.10 | Deep link handling | না |
| **expo-image** | ~3.0.11 | Image দেখানো | না |
| **expo-constants** | ~18.0.11 | App config পড়া | না |
| **@react-native-async-storage/async-storage** | 2.2.0 | **Device এ ডেটা সংরক্ষণ** | হ্যাঁ (নিচে দেখুন) |
| **@tanstack/react-query** | latest | API data fetching | না |
| **react-native-gesture-handler** | ~2.28.0 | Touch gesture | না |
| **react-native-reanimated** | ~4.1.1 | Animation | না |
| **react-native-safe-area-context** | ~5.6.0 | Safe area layout | না |
| **react-native-screens** | ~4.16.0 | Navigation screens | না |
| **react-native-keyboard-controller** | 1.18.5 | Keyboard handling | না |
| **@expo-google-fonts/inter** | ^0.4.0 | Inter font | না |
| **zod** | latest | Form validation | না |
| **react-native-svg** | 15.12.1 | SVG graphics | না |

> **তৃতীয় পক্ষ Analytics/Tracking:** কোনো তৃতীয় পক্ষের analytics (Firebase, Amplitude, Mixpanel ইত্যাদি) ব্যবহার করা হয় **না**।
> **Advertising SDK:** কোনো বিজ্ঞাপন SDK ব্যবহার করা হয় **না**।

---

## ২. অ্যাপ কী কী ডেটা সংগ্রহ করে

### ব্যবহারকারীর দেওয়া তথ্য (User-provided)

| ডেটা | কী জন্য | ঐচ্ছিক? |
|---|---|---|
| **পুরো নাম** | Profile দেখানো, Note এ uploader নাম | বাধ্যতামূলক |
| **ইমেইল ঠিকানা** | Login / account সনাক্ত করা | বাধ্যতামূলক |
| **পাসওয়ার্ড** | Account নিরাপত্তা (encrypted সংরক্ষিত) | বাধ্যতামূলক |
| **আপলোড করা PDF** | Note শেয়ার করা | ঐচ্ছিক |
| **Note শিরোনাম ও বিবরণ** | Note মেটাডেটা | আপলোডের সময় বাধ্যতামূলক |

### অ্যাপ নিজে সংরক্ষিত তথ্য (App-generated)

| ডেটা | কী জন্য |
|---|---|
| **Favorites তালিকা** | সংরক্ষিত notes মনে রাখা |
| **Upload ইতিহাস** | My Uploads দেখানো |
| **পয়েন্ট** | Leaderboard র‍্যাংকিং |
| **Session token** | লগইন অবস্থা মনে রাখা |

---

## ৩. ডেটা কোথায় সংরক্ষিত হয়

### Demo Mode (EXPO_PUBLIC_API_URL সেট না থাকলে)
সমস্ত ডেটা **ব্যবহারকারীর নিজের ডিভাইসে** AsyncStorage এ সংরক্ষিত হয়:

| AsyncStorage Key | কী থাকে |
|---|---|
| `user` | Logged-in user এর নাম, ইমেইল, role, token (JSON) |
| `local_accounts` | সকল registered accounts এর list (নাম, ইমেইল, পাসওয়ার্ড) |
| `favorites` | Saved note ID গুলো |
| `uploaded_notes` | Approved হওয়া নোটের লিস্ট |
| `pending_notes` | Admin approval এর অপেক্ষায় থাকা নোট |
| `user_points` | প্রতিটি user এর পয়েন্ট (userId → points map) |

**সার্ভারে কোনো ডেটা যায় না।** সব কিছু ব্যবহারকারীর ফোনে থাকে।

### Production Mode (Real PHP Backend সেটআপ করলে)
আপনার PHP/MySQL সার্ভারে সংরক্ষিত হয়:
- **users টেবিল**: id, name, email, password_hash, role, created_at
- **notes টেবিল**: id, title, subject, class, description, file_path, uploader_id, status
- **favorites টেবিল**: user_id, note_id

**সার্ভার আপনার নিজের** — আপনি যে hosting এ deploy করবেন সেখানে ডেটা থাকবে।

---

## ৪. Google Play Data Safety Form — কীভাবে পূরণ করবেন

### Section: "Data collection and security"

**Q: Does your app collect or share any of the required user data types?**
→ **Yes**

**Q: Is all of the user data collected by your app encrypted in transit?**
→ **Yes** (HTTPS ব্যবহার করা হয়)

**Q: Do you provide a way for users to request that their data is deleted?**
→ **Yes** (Profile → Delete My Data অপশন আছে)

---

### Section: "Data types" — নিচেরগুলো **Yes** দিন:

| Data Type | Collected | Shared | Required/Optional | Purpose |
|---|---|---|---|---|
| **Name** | ✅ Yes | ❌ No | Required | Account functionality |
| **Email address** | ✅ Yes | ❌ No | Required | Account management |
| **Password** | ✅ Yes | ❌ No | Required | Account security |
| **User-generated content (PDF files)** | ✅ Yes | ✅ Yes (with other users) | Optional | App functionality |
| **App interactions** | ✅ Yes | ❌ No | — | Analytics (local only) |

### Section: "Data types" — নিচেরগুলো **No** দিন:

- Location ❌
- Phone number ❌
- Race/ethnicity ❌
- Health info ❌
- Financial info ❌
- SMS/Call logs ❌
- Contacts ❌
- Photos/Videos ❌
- Calendar ❌
- Device/App IDs ❌ (না পাঠানো হয়)

---

### Section: "Data usage and handling"

**Name** data:
- Purpose: **Account management**
- Ephemeral: No (stored until deletion)
- User can delete: Yes (Delete My Data)

**Email address** data:
- Purpose: **Account management**
- Ephemeral: No
- User can delete: Yes (Delete My Data)

**PDF files (User content)**:
- Purpose: **App functionality** (notes sharing)
- Shared with: Other users (after admin approval)
- Ephemeral: No
- User can delete: Yes (via admin or Delete My Data)

---

## ৫. Privacy Policy URL (Play Store এ দিন)

```
https://app-privacy-center.blogspot.com/2026/06/student-notes-bd.html
```

---

## ৬. Play Store এ দেওয়ার জন্য App Description

**Short Description (80 chars):**
```
SSC, HSC ও Admission পরীক্ষার্থীদের নোট শেয়ারিং প্ল্যাটফর্ম
```

**Full Description:**
```
Student Notes BD — বাংলাদেশের শিক্ষার্থীদের জন্য একটি community-driven নোট শেয়ারিং প্ল্যাটফর্ম।

✅ SSC, HSC ও Admission পরীক্ষার জন্য নোট ব্রাউজ করুন
✅ Physics, Chemistry, Math, Biology সহ সকল বিষয়ের নোট
✅ PDF নোট ডাউনলোড ও পড়ুন
✅ নিজের নোট আপলোড করুন এবং পয়েন্ট অর্জন করুন
✅ Top Contributors Leaderboard
✅ নোট Save করে রাখুন
✅ Admin কর্তৃক যাচাইকৃত মানসম্পন্ন নোট

প্রতিটি নোট অ্যাডমিন কর্তৃক পর্যালোচনার পর প্রকাশিত হয়, তাই আপনি সর্বদা মানসম্পন্ন শিক্ষামূলক উপকরণ পাবেন।

🇧🇩 Made for Bangladeshi Students
```
