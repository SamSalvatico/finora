---
status: accepted
---

# Mobile app unlock with device credentials

Use biometric authentication with the phone's existing screen-lock credential as the fallback for mobile app unlock. Use the operating system's credential prompt instead of creating a separate four- or six-character app PIN. This avoids maintaining another credential and its recovery process, while accepting the device owner's chosen credential format.

App unlock works offline and independently of Google sign-in. Google authorization remains specific to Drive synchronization. This preserves the mobile app's existing independent access to local records.

This feature protects access through the app and hides sensitive previews. It does not add separate encryption to the local database.

Accept the phone's currently enrolled strong biometrics, including later additions. The device credential remains sufficient to unlock the app. This deliberately trusts the phone's security setup instead of maintaining a separate app identity.

When app unlock is disabled, allow screenshots and recordings while continuing to hide sensitive app-switcher previews. This preserves preview privacy without requiring verification for local access.

The agreed choices and implementation evidence are recorded in the [design](../mobile-app-unlock-design.md). The design is accepted and implemented. Physical target-device verification remains required.
