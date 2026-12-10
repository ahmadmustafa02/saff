# Saff on Google Play: what to fill in

Copy these into the Play Console. Everything here matches the app and the privacy policy as of 6 December 2026.

## Links

| Field | Value |
| --- | --- |
| Privacy policy | https://saff.expo.app/legal/privacy |
| Terms of use | https://saff.expo.app/legal/terms |
| Delete account page (Data safety → "Delete account URL") | https://saff.expo.app/legal/delete |
| Support email | thesaffapp@gmail.com |
| Package name | com.saffapp.android |

## Store listing

**App name** (30 max): `Saff: Pray Together`

**Short description** (80 max):
`Pray on time with friends. Scan your mat, keep streaks, grow a garden together.`

**Full description:**

```
Saff helps you pray all five prayers on time, together with your friends.

When you pray, scan your prayer mat. Your saff (your circle of friends) sees that you prayed, and you see them. No leaderboards, no showing off: just a gentle push to stand in line together.

• Prayer times for your city, with reminders before each prayer ends
• Scan your mat to mark a prayer. The photo is checked on your phone and never uploaded
• Streaks with each friend. Pray all five together and your shared garden grows
• Missed a prayer? Make it up (qada) and your day still counts
• Nudge a friend who hasn't prayed yet
• Ask your saff for dua, and make dua for theirs
• Hadith of the day, Qibla compass, and a weekly saff recap to share
• Groups for family, friends or your masjid, with group chat
• Quran khatam groups: share the 30 juz between you
• Fajr alarm that wakes you up properly
• Tasbih after prayer
• Excused mode that pauses your streaks privately
• A home screen widget showing today's prayers

Meet Noor, the little lantern who cheers you on.

Your prayers are between you and Allah. Saff only helps you keep them, and keep each other.
```

**Category:** Lifestyle (Religion isn't a Play category; Lifestyle is where most prayer apps sit).
**Tags:** Religion, Lifestyle.

**Graphics you need to make:**
- App icon: 512 × 512 PNG
- Feature graphic: 1024 × 500 PNG/JPG
- Phone screenshots: 2 to 8, 1080 × 1920 or similar (9:16). Suggested: Today, a scan, the "sent" screen, Your saff, a garden, chat, the widget.

## App content

**Privacy policy:** the link above.

**App access:** "All or some functionality is restricted". Give the reviewers a ready test account:
- Email + password of an account you've already set up (username chosen, setup finished).
- Note for reviewers: "Sign in with email. To mark a prayer, tap Scan your mat and point the camera at any prayer mat or rug. A friend account (@...) is already added."

**Ads:** No, the app has no ads.

**Content rating questionnaire:** Category "Social or communication" (users can message each other).
- Violence, sexual content, profanity, drugs, gambling: No.
- Users can interact or exchange content: **Yes** (chat between friends).
- Shares user location with other users: **No** (only the city name they type or pick appears on their profile).
- Digital purchases: No.
Expected rating: Teen / PEGI 12 because of user chat.

**Target audience:** 13–15, 16–17 and 18+. Not "under 13". The app is not designed for children, so answer "No" to "appeals to children".

**News app:** No.
**COVID-19 contact tracing:** No.
**Data safety:** see below.
**Government app:** No.
**Financial features:** None.
**Health:** No health features.

## Data safety

**Does the app collect or share user data?** Yes, it collects data. It does **not** share data with third parties (service providers acting for you, like Supabase and Expo, don't count as sharing).

**Is all data encrypted in transit?** Yes.
**Can users ask for their data to be deleted?** Yes (in the app under You → Delete account, and via the delete page).

Data types collected, all **required** unless noted, all **not shared**, all **processed only for app functionality and account management**:

| Category | Data type | Notes |
| --- | --- | --- |
| Location | Approximate location | Only the city name on the profile. Exact location stays on the phone. |
| Personal info | Name | Display name |
| Personal info | Email address | Sign-in |
| Personal info | User IDs | @username, account ID |
| Personal info | Other info | Brother/sister (optional) |
| Personal info | Political or religious beliefs | Your prayer log shows you pray. Declaring it is the safe choice. |
| Messages | Other in-app messages | Chat between friends and groups |
| App activity | Other user-generated content | Groups, khatams, nudges, dua requests |
| App activity | Other actions | Times you sent each prayer, made-up prayers, streak pauses (dates only) |
| Device or other IDs | Device or other IDs | Push notification token |

**Not collected:** photos (checked on the phone and deleted), precise location, contacts, health, financial info, audio, files, calendar, web history, crash logs (no crash reporting yet).

Ephemeral processing: No (data is stored).

## Permissions declarations

**Exact alarms (`USE_EXACT_ALARM`):** the Console will ask. Pick "Alarm clock" / the app's core function is an alarm:
> Saff has a Fajr alarm that the user turns on and sets themselves. It must ring at the exact time before Fajr ends, so it uses an exact alarm.

**Full-screen intent (`USE_FULL_SCREEN_INTENT`):** declare as "Alarm" too: the Fajr alarm shows a full-screen wake-up screen like a clock app.

**Camera:** used for scanning the prayer mat. The photo is checked on the device and never uploaded.

**Location (while in use):** used once to work out prayer times for your city.

## Before the first production release

1. Closed test with at least 12 testers for 14 days (needed for personal developer accounts made after Nov 2023).
2. Play Console → Setup → App integrity → copy the **App signing key SHA-1**, then in Google Cloud Console add an **Android OAuth client** with package `com.saffapp.android` and that SHA-1. Without it, Google sign-in fails in Play installs.
3. EAS → Credentials → Android → make sure an **FCM V1 service account key** is uploaded, or push notifications won't arrive in store builds.
4. Build: `npx eas-cli build --platform android --profile production` (makes the .aab), then upload it, or `npx eas-cli submit --platform android`.
5. After launch, fix JS-only bugs without a store review: `npx eas-cli update --channel production --message "what changed"`.
