# Derma AI — Standalone Mobile App (React Native / Expo)

Educational skin health analysis mobile app built with **React Native (Expo + TypeScript)** and a **Clean Medical Light** theme.

**Zero changes to the website required.** This standalone app connects **directly** to the unmodified [meha182006/skindetective](https://github.com/meha182006/skindetective) Flask website & database using its existing routes and session cookies:

| Feature | Unmodified Website Endpoint Used |
|---|---|
| Connection test | `GET /api/search?q=mel` |
| Sign up & Sign in | `POST /signup`, `POST /login` (JSON mode, session cookie) |
| Sign out | `GET /logout` |
| Guided scan + AI + Grad-CAM + Quality | `POST /detect` (rich JSON response) |
| Dashboard KPIs, Weekly & Class Charts | `GET /api/stats/user` |
| Live sync (new/deleted scans from website) | Foreground polling of `GET /api/stats/user` every 5s (paused in background) |
| Scan history & Compare | `GET /history` (HTML table parsed cleanly) |
| Saved analysis report | `GET /result/<id>` |
| Original image & Grad-CAM heatmap | `GET /analysis/image/<id>`, `GET /analysis/gradcam/<id>` |
| Delete scan | `POST /history/delete/<id>` |
| Profile & Feedback | `GET/POST /profile`, `POST /feedback` |

> **Educational Demonstration Only:** Derma AI does **not** provide a medical diagnosis. Always consult a qualified dermatologist for any skin concern.

## How to Run on Your Android Phone

1. **Run the friend's website normally** (either locally with `python run_server.py` or wherever it is deployed online).
2. **Start Derma AI:**
   ```powershell
   cd C:\Users\sudee\.gemini\antigravity\scratch\derma-ai
   npx expo start
   ```
3. **Scan the QR code** with **Expo Go** on Android.
4. On the **Derma AI** login screen, tap **Configure** and enter the website URL (for example `http://<PC-IP>:5000` on the same Wi-Fi, or `https://...` if hosted online), then tap **Test Connection → Save & Apply**.
5. Log in with the **exact same email & password** as the website — all scans, charts, and deletions stay synced automatically!

## Building a Downloadable Android APK

An `eas.json` with a `preview` APK profile is included:

```powershell
cd C:\Users\sudee\.gemini\antigravity\scratch\derma-ai
npx eas-cli login
npx eas-cli build --platform android --profile preview
```

> **Note:** Remember to update the website's `app.run(...)` host to `0.0.0.0` (or deploy it online) if connecting from a physical phone over Wi-Fi/internet.
