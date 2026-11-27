# Connectors

## Current: YouTube Music, stream by link (no setup)

Nothing to configure in Google Cloud or Firebase. No sign-in, no OAuth, no API key, and the default build never calls `googleapis.com`.

- The user pastes a YouTube or YouTube Music link: `youtube.com/watch?v=`, `youtu.be/`, `music.youtube.com/watch?v=`, `/shorts/`, `/embed/`, or a playlist (`list=...`, including `music.youtube.com/playlist?list=`). Parsing is in `app/src/connectors/link.ts` (tested in `__selftest.ts`).
- Playback uses only YouTube's official IFrame Player API (`https://www.youtube.com/iframe_api`). The player is always visible (at least 200x200 CSS px), no audio is extracted, and each track has a "Watch on YouTube" link.
- Playlists play with `loadPlaylist({ list, listType: 'playlist' })`. They must be **public or unlisted**; private playlists and "Liked songs" cannot be embedded. Track titles come from `player.getVideoData()` as tracks play, thumbnails from `i.ytimg.com` (plain images).
- Saved links, recent tracks and titles live in `localStorage` key `sonaq-connectors`. Lyrics for the Sing page are in `sonaq-yt-lyrics-<videoId>`. Nothing is sent to Firebase.
- Some videos disable embedding (player errors 101/150). The UI then points to "Watch on YouTube".

## Optional later upgrade: sync my own playlists (OAuth)

Not built. Only needed to list a user's private playlists and liked songs (it would sit behind a `VITE_YT_OAUTH=1` build flag, off by default). Steps when you want it:

1. Google Cloud console, project `sonaq-e3c8d`: APIs and Services, Library, enable **YouTube Data API v3**.
2. OAuth consent screen: add the scope `https://www.googleapis.com/auth/youtube.readonly` (a sensitive scope). While the app is unverified, add every tester under **Test users** (limit 100).
3. Verification for public use needs a privacy policy URL, an authorized homepage on a verified domain, and a short demo video of the scope in use.
4. Android: the OAuth client for the app package with its SHA-1 is already registered (same one used for Google sign-in).
5. Client code: web `GoogleAuthProvider.addScope(...)` with `linkWithPopup` / `reauthenticateWithPopup` and `credentialFromResult(...).accessToken`; Android `FirebaseAuthentication.signInWithGoogle({ scopes: [...] })`. Keep the token in memory and `sessionStorage` only (about 1 hour), never in Firestore, and prompt to reconnect on HTTP 401.

Quota (default 10,000 units per day): `playlists.list` 1 unit, `playlistItems.list` 1 unit per page of 50, `videos.list` 1 unit per 50 ids, `search.list` 100 units (avoid). Loading 20 playlists with 200 tracks each costs about 20 + 80 + 80 = 180 units, so roughly 50 full syncs per day for the whole project.
