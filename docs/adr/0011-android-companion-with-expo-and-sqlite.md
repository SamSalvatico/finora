# Android companion with Expo and SQLite

Build the personal Android companion with React Native, Expo, and TypeScript, using local SQLite for offline reads and edits. Share financial rules with the desktop application while providing a separate mobile interface; this avoids maintaining those rules across Kotlin and TypeScript while accepting the cost of a separate UI instead of reusing web screens through Capacitor.

The initial target is a manually installed app on one Pixel 8 Pro. Price fetching runs directly on the phone with device-local provider credentials, independently of the desktop server. Preserve JSON backup compatibility without requiring JSON as primary storage.
