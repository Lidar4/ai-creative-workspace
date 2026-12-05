# AI Creative Workspace

A mobile-first, local-only creative chat workspace built with React, TypeScript, Vite, and Capacitor. It has original Studio branding and a quiet, minimal chat interface for collecting ideas.

## Features

- Create, search, reopen, rename, and delete chats; history groups into Today, Yesterday, and Previous Chats.
- Create, open, rename, and delete projects; chats can be associated with a project.
- Light, dark, and system themes; Enter-to-send preference; saved language preference; clear-history and clear-data controls.
- Image, video, PDF, and text/document selection with previews and removal before sending.
- Chat history, projects, and preferences persist in this browser's local storage.
- Responsive mobile drawer and a Capacitor Android app shell with Android back-button handling.

**Important:** This version is a frontend demo. Assistant replies are sample text and are labeled as demo responses. There is no AI API, API key, server, account, authentication, or remote database. Attachment filenames and metadata are kept with local chat history; the underlying file contents are not uploaded or persisted in the chat.

## Develop

```sh
npm ci
npm run dev
```

Production build:

```sh
npm run build
```

## Android APK

The checked-in Android project can be refreshed with `npm run android:sync`. With Java 21, Android SDK, and Android licenses installed, build the installable debug APK using:

```sh
cd android && ./gradlew assembleDebug
```

Every push to `main` also runs the GitHub Actions workflow `Build and publish Android APK`. Once that workflow completes, its installable debug-signed APK is attached to a GitHub Release. The output is named `AI-Creative-Workspace-android-debug.apk`. It is suitable for personal testing, not for production distribution through an app store.
