# Offline Android review

A fresh reviewer checked the complete branch against the offline design, implementation plan, existing desktop behavior and Impeccable Android guidance.

Material corrections:

- Capture dataset and listing identity before any queued price operation. Reject stale responses and stop further stale provider requests.
- Require fresh quotation acknowledgement after a listing or quotation change.
- Share desktop allocation calculations, including negative cash and incomplete groups.
- Reject primitive JSON document roots so selected files cannot invoke internal recovery actions.
- Keep provider deadlines active until response bodies finish.
- Preserve selected record collection and search state when an editor closes. Show financial row-error details.
- Use Android-compatible copying sorts. Preserve financial rules and ordering.
- Show average cost in EUR per unit or nominal unit. Show the saved quote's own quotation convention and date.
- Apply the intended native canvas, search color and theme error role. Format displayed average cost without changing stored precision.
- Declare the native-check entry flag as an input to Gradle's bundle task.

Focused regression checks cover the financial, validation, runtime and request corrections. The full Node/API suite passes 247 tests. Desktop build and 98 browser tests pass. Native results are in [native-results.txt](native-results.txt).

Final Impeccable verdict: **Ship at emulator scope**. The reviewer inspected recaptured light/dark screens and font scale 1.3. The canvas, rounded average-cost unit, saved-price percentage/date and search tint were all resolved.

The physical Pixel 8 Pro on Android 17, live provider credentials/service, hardware gestures and performance remain outside this verified scope. See the owner checklist in [the Android guide](../android-offline.md).
