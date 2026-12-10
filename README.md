<div align="center">

<img src=".github/readme/banner.png" alt="Saff — Pray together, grow together" width="100%" />

<br />
<br />

# Saff

### Pray all five prayers on time, side by side with your friends.

Saff (صَفّ, *"row"*) is named after the straight line Muslims stand in for prayer.<br />
It is a prayer tracker and streak app built around one idea: **we keep our salah better together.**

<br />

<img alt="Platform: Android" src="https://img.shields.io/badge/Android-first-0B7A4F?style=for-the-badge&logo=android&logoColor=white" />
<img alt="Expo SDK 58" src="https://img.shields.io/badge/Expo-SDK%2058-000020?style=for-the-badge&logo=expo&logoColor=white" />
<img alt="React Native 0.88" src="https://img.shields.io/badge/React%20Native-0.88-61DAFB?style=for-the-badge&logo=react&logoColor=black" />
<img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white" />
<img alt="Supabase" src="https://img.shields.io/badge/Supabase-Postgres-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white" />

<br />

<img alt="Status" src="https://img.shields.io/badge/status-launching%20Ramadan%202027-F2B53A?style=flat-square" />
<img alt="Ads" src="https://img.shields.io/badge/ads-none-0B7A4F?style=flat-square" />
<img alt="Prayer photos" src="https://img.shields.io/badge/prayer%20photos-never%20uploaded-0B7A4F?style=flat-square" />

<br />
<br />

[**Features**](#-features) &nbsp;·&nbsp;
[**Screenshots**](#-screenshots) &nbsp;·&nbsp;
[**Privacy**](#-privacy-by-design) &nbsp;·&nbsp;
[**Tech stack**](#-tech-stack) &nbsp;·&nbsp;
[**Run it locally**](#-getting-started)

</div>

<br />

<table>
  <tr>
    <td><img src=".github/readme/store/1-today.jpg" alt="Today: prayer times and your streak" /></td>
    <td><img src=".github/readme/store/2-sent.jpg" alt="Scan your mat when you pray" /></td>
    <td><img src=".github/readme/store/3-saff.jpg" alt="Your saff: see who has prayed" /></td>
    <td><img src=".github/readme/store/4-gardens.jpg" alt="Every prayer plants a flower" /></td>
  </tr>
  <tr>
    <td><img src=".github/readme/store/5-dua.jpg" alt="Ask your saff for dua" /></td>
    <td><img src=".github/readme/store/6-group.jpg" alt="Groups for family and friends" /></td>
    <td><img src=".github/readme/store/7-wrapped.jpg" alt="Your year in prayers" /></td>
    <td><img src=".github/readme/store/8-qada.jpg" alt="Make up missed prayers" /></td>
  </tr>
</table>

---

## 🏮 Meet Noor

<img src=".github/readme/noor.png" alt="Noor, the Saff lantern" width="190" align="right" />

**Noor** is the little lantern who lives in Saff. Noor waves hello in the morning, cheers when you send a prayer, worries a little when Asr is about to end, and falls asleep under the stars after Isha.

Most prayer apps are tools. Saff is meant to feel like a friend standing next to you in the row: warm, gentle, never preachy, and never showing off. No leaderboards. No public counts. Just your people, praying together.

> *"And establish prayer for My remembrance."* — Surah Ta-Ha 20:14

<br clear="right" />

---

## ✨ Features

<table>
  <tr>
    <td width="50%"><img src=".github/readme/features/streaks.jpg" alt="Prayer streaks with friends" /></td>
    <td width="50%">
      <h3>🔥 Prayer streaks, with a friend</h3>
      <p>Every friendship in Saff has its own streak. Pray on time on the same day and it grows. Miss one and there's a grace rule, so one slip doesn't wipe out months of effort.</p>
      <p>Like a Snap streak, but for salah.</p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <h3>📸 Scan your mat to mark a prayer</h3>
      <p>When you pray, point your camera at your prayer mat. A small <b>MobileNet</b> model runs <b>on your phone</b>, checks it's a mat, and the photo is deleted straight away. Nothing is uploaded. Your saff only sees <i>the time</i> you prayed.</p>
      <p>It raises the effort to fake it, without ever turning worship into surveillance.</p>
    </td>
    <td width="50%"><img src=".github/readme/screens/07-scan-found.jpg" alt="Prayer mat found" width="49%" /> <img src=".github/readme/screens/08-sent.jpg" alt="Asr sent" width="49%" /></td>
  </tr>
  <tr>
    <td width="50%"><img src=".github/readme/features/gardens.jpg" alt="Shared gardens" /></td>
    <td width="50%">
      <h3>🌸 A garden that grows with you</h3>
      <p>Every prayer plants a flower. Every full day you and a friend both pray, your shared tree grows: <b>Seed → Sprout → Sapling → Tree → Bloom → Garden</b>.</p>
      <p>The garden is a living, animated scene drawn with Skia: it sways in the wind, changes with the time of day, and even has a winter.</p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <h3>👨‍👩‍👧 Groups for family & friends</h3>
      <p>Make a saff for your family, uni friends or masjid. One group streak, one group garden, and it only grows on days <b>everyone</b> prays. Join with a 6-letter code or a QR.</p>
      <p>Group chat included, with a filter that keeps things kind.</p>
    </td>
    <td width="50%"><img src=".github/readme/features/groups.jpg" alt="Group streaks" /></td>
  </tr>
  <tr>
    <td width="50%"><img src=".github/readme/features/nudges.jpg" alt="Nudge a friend" /></td>
    <td width="50%">
      <h3>🔔 Nudge them when they haven't prayed</h3>
      <p>See who in your saff has prayed and who hasn't yet. One tap sends a gentle push: <i>"Isha is ending soon"</i>, <i>"Let's pray Isha together"</i>, <i>"Pray for me too"</i>.</p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <h3>⏰ A Fajr alarm you can't snooze</h3>
      <p>A native Android alarm (custom Kotlin Expo module) with a full-screen wake-up screen. It rings until you scan your prayer mat. Swipe it away and it rings again.</p>
    </td>
    <td width="50%"><img src=".github/readme/features/fajr-alarm.jpg" alt="Fajr alarm" /></td>
  </tr>
  <tr>
    <td width="50%"><img src=".github/readme/features/qada.jpg" alt="Qada tracker" /></td>
    <td width="50%">
      <h3>🌱 Make up missed prayers (Qada)</h3>
      <p>Years of missed prayers can feel too heavy to start. Saff works out an estimate with you, then breaks it into a small daily goal and counts every one you make up.</p>
      <p><b>Kept only on your phone.</b> Not even your saff sees it.</p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <h3>🤲 Ask your saff for dua</h3>
      <p>Share a dua request with your friends: an exam, a sick relative, a driving test. They tap <b>"I made dua"</b>, and you see who prayed for you. Mark it answered when it is.</p>
    </td>
    <td width="50%"><img src=".github/readme/features/dua.jpg" alt="Dua requests" /></td>
  </tr>
  <tr>
    <td width="50%"><img src=".github/readme/features/reminders.jpg" alt="Reminders" /></td>
    <td width="50%">
      <h3>🕌 Accurate times & gentle reminders</h3>
      <p>Prayer times for your city via <code>adhan</code>, with the calculation method and madhab (Hanafi / Shafi'i) suggested for where you live. Reminders when a prayer opens and before it ends, plus a hadith of the day.</p>
    </td>
  </tr>
</table>

### And a lot more

| | | |
| --- | --- | --- |
| 📿 **Tasbih after prayer** — 33 · 33 · 33 + 1, as in Sahih Muslim | 🧭 **Qibla compass** from your location | 📊 **Weekly saff recap** to share |
| 🎁 **Your Year / Ramadan in Saff** — a story to look back on | 🌙 **Ramadan mode** — suhoor, iftar & Laylatul Qadr reminders | 🌸 **Excused mode** — pauses streaks privately (haid, nifas) |
| 🏅 **Keepsakes & milestones** — first sprout, one week, a full year | 💬 **1:1 & group chat** with your saff | 🧑‍🎨 **Custom avatars** — topi, beard, glasses, colours |
| 📱 **Home-screen widget** with today's prayers | 🔗 **Invites** by WhatsApp, QR code or `saff://invite/CODE` | ⚡ **Over-the-air updates** with EAS Update |

---

## 📱 Screenshots

<div align="center">
<img src=".github/readme/screens/25-welcome.jpg" width="19%" alt="Welcome" />
<img src=".github/readme/screens/01-today-night.jpg" width="19%" alt="Today at Isha" />
<img src=".github/readme/screens/35-hadith.jpg" width="19%" alt="Hadith of the day" />
<img src=".github/readme/screens/18-tasbih.jpg" width="19%" alt="Tasbih" />
<img src=".github/readme/screens/16-qibla.jpg" width="19%" alt="Qibla" />
</div>

<details>
<summary><b>See more screens</b></summary>
<br />
<div align="center">
<img src=".github/readme/screens/10-chat-maryam.jpg" width="19%" alt="Chat" />
<img src=".github/readme/screens/12-group.jpg" width="19%" alt="Group" />
<img src=".github/readme/screens/17-recap.jpg" width="19%" alt="Weekly recap" />
<img src=".github/readme/screens/20-wrapped.jpg" width="19%" alt="Year in Saff" />
<img src=".github/readme/screens/21-alarm.jpg" width="19%" alt="Fajr alarm" />
<br /><br />
<img src=".github/readme/screens/19-excused.jpg" width="19%" alt="Excused mode" />
<img src=".github/readme/screens/23-avatar.jpg" width="19%" alt="Avatar maker" />
<img src=".github/readme/screens/24-milestone.jpg" width="19%" alt="Milestone" />
<img src=".github/readme/screens/29-onboarding-prayer.jpg" width="19%" alt="Prayer times setup" />
<img src=".github/readme/screens/30-onboarding-reminders.jpg" width="19%" alt="Reminders setup" />
</div>
</details>

---

## 🔒 Privacy by design

Your prayers are between you and Allah. Saff only helps you keep them.

| What | Where it lives |
| --- | --- |
| 📷 Prayer-mat photos | Checked **on the device** by a TFLite model, then deleted. **Never uploaded.** |
| 📍 Exact location | Stays on the phone. Only the city name you pick appears on your profile. |
| 🌱 Qada (make-up) numbers | Local only. Never sent to the server. |
| 🌸 Excused-mode reason | Local only. Friends just see "Paused". |
| 🕐 Prayer log | Only the *time* you prayed, shared with the friends you added. |
| 🚫 Ads, trackers, leaderboards | None. |

Accounts can be deleted from inside the app (**You → Delete account**). Full policy: [Privacy](https://saff.expo.app/legal/privacy) · [Terms](https://saff.expo.app/legal/terms) · [Delete account](https://saff.expo.app/legal/delete).

---

## 🛠 Tech stack

| Layer | Tools |
| --- | --- |
| **App** | [Expo SDK 58](https://expo.dev), React Native 0.88, React 19, TypeScript, [Expo Router](https://docs.expo.dev/router/introduction/) (file-based routes) |
| **Motion & graphics** | Reanimated 4, Gesture Handler, [React Native Skia](https://shopify.github.io/react-native-skia/) (procedural living gardens), SVG |
| **On-device ML** | `react-native-fast-tflite` running MobileNet v1 (8-bit, 224×224) for the mat check |
| **Prayer times** | [`adhan`](https://github.com/batoulapps/adhan-js) — calculation methods, madhab, Qibla |
| **Backend** | [Supabase](https://supabase.com): Postgres, Auth (email code + Google), Row Level Security, RPCs, `pg_net` triggers for push |
| **Native** | Custom Expo module `modules/saff-alarm` (Kotlin) for the Fajr alarm, `react-native-android-widget` for the home-screen widget |
| **Device APIs** | expo-camera, expo-location, expo-notifications, expo-haptics, expo-sqlite (local store), expo-sharing, view-shot |
| **Ship** | EAS Build (development / preview / production), EAS Update (OTA), EAS Submit |

### How it fits together

```mermaid
flowchart LR
    subgraph Phone["📱 Saff on the phone"]
        UI["Expo Router screens<br/>Today · Gardens · Chat · You"]
        Cam["Camera"] --> ML["TFLite mat check<br/>(on-device)"]
        ML -->|"✓ mat found<br/>photo deleted"| UI
        Adhan["adhan<br/>prayer times"] --> UI
        Local[("SQLite<br/>settings · qada · pauses")] <--> UI
        Alarm["saff-alarm<br/>Kotlin module"] --> UI
        Widget["Home widget"] <--> UI
    end

    subgraph Cloud["☁️ Supabase"]
        Auth["Auth"]
        DB[("Postgres + RLS<br/>profiles · friendships<br/>prayer_logs · groups<br/>nudges · dua · chat")]
        Push["pg_net triggers"]
    end

    UI <-->|"prayer time only"| DB
    UI <--> Auth
    DB --> Push -->|"Expo Push / FCM"| Phone
```

---

## 🚀 Getting started

### Prerequisites

- Node.js 20+ and npm
- An [Expo account](https://expo.dev/signup) and `eas-cli`
- A [Supabase](https://supabase.com) project
- An Android phone or emulator (the camera, alarm and widget need a **development build**, not Expo Go)

### 1. Install

```bash
git clone https://github.com/ahmadmustafa02/saff.git
cd saff
npm install
```

### 2. Configure

Create `.env.local` in the project root:

```bash
EXPO_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<your-publishable-key>
```

Only public client values go here. Never put a database password or a secret key in the app.

### 3. Set up the database

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push
```

This applies every migration in [`supabase/migrations`](supabase/migrations): tables, Row Level Security policies, streak logic and RPCs.

### 4. Run

```bash
# Build a development client once (camera, alarm, widget, Skia)
npx eas-cli build --platform android --profile development

# Then start the dev server and open the app on your phone
npx expo start
```

<details>
<summary><b>Web preview for design work</b></summary>
<br />

The UI can be previewed in a browser with sample data, no account needed:

```bash
npx expo start --web
```

Then open `http://localhost:8081/?devapp&nointro`. Add `&devsent` to see some prayers already marked. The camera, alarm and widget are native-only.

</details>

### Builds & releases

| Command | What it makes |
| --- | --- |
| `npx eas-cli build -p android --profile preview` | Standalone APK for testers |
| `npx eas-cli build -p android --profile production` | Play Store `.aab` |
| `npx eas-cli update --channel production --message "..."` | Over-the-air JS update, no store review |

---

## 📂 Project structure

```
saff/
├── src/
│   ├── app/                 # Expo Router screens (every file is a route)
│   │   ├── (tabs)/          # Today · Gardens · Chat · You
│   │   ├── garden/ group/ chat/ invite/ legal/
│   │   └── snap.tsx · sent.tsx · tasbih.tsx · qibla.tsx · qada.tsx · wrapped.tsx · alarm.tsx …
│   ├── features/            # One folder per feature
│   │   ├── today/  prayer/  snap/  gardens/living/  friends/  groups/
│   │   ├── chat/  duas/  qada/  ramadan/  recap/  wrapped/  tasbih/
│   │   └── alarm/  widget/  notifications/  excused/  onboarding/ …
│   ├── components/          # Brand mark, clay UI kit, shared UI
│   ├── theme/               # Design tokens & fonts
│   └── lib/                 # Supabase client, config, formatting
├── modules/saff-alarm/      # Native Kotlin alarm module
├── supabase/migrations/     # Database schema, RLS, RPCs
├── assets/                  # Icons, clay illustrations, TFLite model
└── plugins/                 # Expo config plugins
```

---

## 🗺 Roadmap

- [x] Prayer times, reminders, streaks with friends
- [x] On-device prayer-mat scan
- [x] Living gardens, groups, chat, nudges
- [x] Qada tracker, dua requests, Fajr alarm, widget
- [x] Year / Ramadan in Saff
- [ ] Google Play launch — **Ramadan 2027** 🌙
- [ ] iOS release
- [ ] Urdu and Arabic translations
- [ ] Streak restore

---

<div align="center">

<img src=".github/readme/footer.png" width="100%" alt="Pray together. Grow together." />

<br />
<br />

**Pray together. Grow together.**

Made with ❤️ for the ummah by [@ahmadmustafa02](https://github.com/ahmadmustafa02)

📬 [thesaffapp@gmail.com](mailto:thesaffapp@gmail.com)

<sub>If Saff helps you keep even one more prayer, remember us in your dua 🤲</sub>

</div>
