# Offline verification: voice input in airplane mode

## Prerequisites

- iPhone with Safari
- App is installed / added to the home screen as a PWA
- The speech model was loaded in advance (settings → activate "Sprachmodell laden" and wait until the status shows "Bereit")
- The device is switched to airplane mode before the test

## Procedure

1. **Load the model in advance:**
   - Open the app → settings → switch on "Sprachmodell laden"
   - Wait until the status shows "Bereit"
   - If desired: check the network tab – model files are downloaded from `huggingface.co` and the `ort-wasm-*.wasm`

2. **Activate airplane mode:**
   - Switch the iPhone to airplane mode
   - Make sure WLAN and cellular are off

3. **Start the session:**
   - Choose "Session starten" in the app
   - Choose a club with a range (e.g. 60–110)

4. **Enter three distances by voice:**
   - Tap "Spracheingabe" in the result step
   - Speak a distance (e.g. "dreiundsiebzig")
   - After auto-stop or another tap the app waits for recognition
   - Check the recognized value in the confirmation view
   - Tap "Bestätigen"
   - Repeat the process for two more distances

5. **Check the result:**
   - End the session
   - All three shots must appear in the statistics with the recognized distances

## Expected network activity

- During step 4 and 5 **no** network request may appear in the Safari developer tools network tab.
- Audio does not leave the device – recognition runs locally in the browser.

## Acceptance criteria

- [ ] All three spoken distances are recognized correctly or lie within the confirmation routine and can be corrected
- [ ] All three shots are stored after confirmation
- [ ] The network tab stays empty during voice input
- [ ] The app shows no "Offline" error that blocks the flow
