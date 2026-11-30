## MODIFIED Requirements

### Requirement: Model management

On the first start of the voice feature, the app SHALL download the model files (Vosk language model, ~45 MB, plus WebAssembly binaries) from its own app host, show the progress and cache the files so that they are available offline afterwards. The download happens only on explicit user request. Separately from this, the executable ASR code (the `vosk-browser` bundle) SHALL only be loaded when the voice feature is enabled or a session with enabled voice starts; a mere opening of the setup with voice disabled MUST not request this code. After the first load, the code SHALL come from the service worker precache like the other app assets, so that recognition starts in airplane mode without a network. Loading the code MUST not delay the TTS announcement at session start.

#### Scenario: First model download

- **WHEN** the user enables the voice feature for the first time and consents to the download
- **THEN** the app downloads the model files with visible progress and reports readiness afterwards

#### Scenario: Model is cached

- **WHEN** the user uses the voice feature again after a successful download
- **THEN** recognition is ready without a new download

#### Scenario: Setup without voice loads no ASR code

- **WHEN** the app is opened with voice input disabled
- **THEN** the `vosk-browser` bundle is not requested

#### Scenario: ASR code comes from the precache

- **WHEN** the installed PWA starts a session with enabled voice in airplane mode
- **THEN** the ASR code loads from the service worker precache and recognition starts without a network
