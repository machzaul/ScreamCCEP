# MASTER PROMPT — SCREAM METER
## Production-Ready Real-Time Audio Visualization Web Application

### ROLE & EXPECTATIONS

Act as a Senior Frontend Engineer, Creative Developer, UI/UX Designer, Web Audio Engineer, Software Architect, and QA Engineer.

Your responsibility is to build a professional, production-ready web application for an event activation called **SCREAM METER**.

This is a real-time audio intensity measurement game. Participants scream into a wireless microphone. The audio signal enters a dedicated mixer channel, is transmitted to a laptop, and is processed by the website to visualize scream intensity through animated graphs and numerical indicators.

The application must be reliable for live event production.

Do not build a generic dashboard template. Prioritize visual quality, real-time responsiveness, simplicity, stability, and professional event presentation.

---

# 1. FIRST ACTION: SKILL DISCOVERY

Before implementation:

1. Inspect available AI agent skills and project instructions.
2. Identify and activate relevant skills:
   - Frontend Engineering (FE)
   - UI/UX Design
   - Modern Web Development
   - Design Systems
   - Web Audio / Browser APIs
   - Performance Optimization
   - Software Architecture
   - Testing and QA
   - Prompt Engineering / Agent Orchestration, if available
3. Read applicable skill documentation completely.
4. Follow project-specific AGENTS.md, README, and existing development conventions.
5. Do not invent skills or claim to have activated unavailable skills.

Use the skills throughout implementation, not only during planning.

---

# 2. PROJECT OBJECTIVE

Build a browser-based Scream Meter application.

The primary function is:

- Receive microphone audio from an external mixer.
- Measure audio signal intensity in real time.
- Display a continuously updating scream graph.
- Track current intensity and maximum peak.
- Run timed scream sessions.
- Present final results after the session.

This is NOT:
- A speech recognition application.
- A voice transcription application.
- An AI voice detection application.
- A multiplayer online game.
- A music visualizer.
- A decibel-certified sound measurement instrument.

The application measures relative digital audio intensity.

Important distinction:
RMS and Peak values from the browser are digital signal measurements (dBFS or normalized values), NOT calibrated acoustic sound pressure levels (dB SPL).

Never label uncalibrated digital measurements as actual SPL decibels.

---

# 3. HARDWARE & SYSTEM ARCHITECTURE

Expected hardware:

1. Wireless microphone.
2. Wireless microphone receiver.
3. Audio mixer.
4. Dedicated mixer channel for engagement microphone.
5. Laptop.
6. External display.
7. HDMI connection.
8. OBS for displaying the website only.

Expected signal flow:

Wireless Microphone
→ Wireless Receiver
→ Dedicated Mixer Channel
→ Mixer USB Audio Output
→ Laptop
→ Scream Meter Website
→ OBS Display Capture / Browser Source
→ External Screen

USB Audio is the preferred connection if the mixer supports USB audio input to the computer.

If USB Audio is unavailable:
Mixer AUX Send / Direct Out
→ Compatible USB Audio Interface
→ Laptop.

Do not assume every mixer USB port provides audio transmission.

Do not assume the USB output contains only the dedicated channel. Validate the actual routing and provide a test procedure.

OBS has no responsibility for:
- Audio processing.
- Microphone detection.
- RMS calculation.
- Peak detection.
- Game logic.
- Session management.

OBS is used only for displaying the application on the external screen.

The website must also work independently without OBS.

---

# 4. TECHNOLOGY STACK

Choose modern, stable, production-ready technologies.

Preferred stack:

### Frontend
- React
- TypeScript
- Vite
- Modern CSS architecture
- Tailwind CSS if appropriate
- Lucide React for icons

### Audio Processing
- Web Audio API
- AudioContext
- MediaDevices API
- AnalyserNode
- AudioWorklet where beneficial
- RMS calculation
- Peak detection
- Signal smoothing

### Visualization
- Canvas API for high-frequency real-time graph rendering
- SVG for lightweight static visual elements
- CSS animations for interface transitions

### State Management
Use React state and lightweight state management where appropriate.

Avoid unnecessary global state libraries.

### Testing
- Vitest
- React Testing Library
- Playwright for end-to-end testing

### PWA / Offline
- Service Worker
- Web App Manifest
- Local asset caching
- Offline-first behavior

Use the latest stable compatible versions available at implementation time.

Verify versions and API recommendations against official documentation before installing packages.

Do not blindly use deprecated APIs or outdated tutorials.

Official documentation:
- React: https://react.dev/
- Vite: https://vite.dev/
- MDN Web Audio API: https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API
- MDN MediaDevices: https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices
- MDN AudioWorklet: https://developer.mozilla.org/en-US/docs/Web/API/AudioWorklet
- Tailwind: https://tailwindcss.com/docs
- TypeScript: https://www.typescriptlang.org/docs/

---

# 5. APPLICATION ARCHITECTURE

Separate the application into clear modules.

Suggested structure:

src/
├── app/
│   ├── App.tsx
│   ├── routes/
│   └── providers/
│
├── components/
│   ├── layout/
│   ├── audio/
│   ├── graph/
│   ├── game/
│   └── ui/
│
├── features/
│   ├── audio-engine/
│   │   ├── AudioEngine.ts
│   │   ├── AudioInput.ts
│   │   ├── AudioAnalyzer.ts
│   │   ├── RMSCalculator.ts
│   │   ├── PeakDetector.ts
│   │   ├── AudioSmoothing.ts
│   │   └── AudioDeviceManager.ts
│   │
│   ├── scream-session/
│   │   ├── SessionController.ts
│   │   ├── SessionTimer.ts
│   │   └── SessionResults.ts
│   │
│   └── visualization/
│       ├── WaveformRenderer.ts
│       ├── IntensityGraph.ts
│       └── GraphAnimation.ts
│
├── hooks/
│   ├── useAudioInput.ts
│   ├── useAudioAnalysis.ts
│   └── useScreamSession.ts
│
├── pages/
│   ├── MainScreen.tsx
│   └── SettingsScreen.tsx
│
├── services/
│   ├── audio/
│   └── storage/
│
├── styles/
│   ├── tokens.css
│   ├── globals.css
│   └── animations.css
│
├── types/
│
└── utils/

Adjust the architecture when justified. Avoid creating unnecessary abstractions.

Keep audio processing independent from the visual interface.

---

# 6. UI/UX DIRECTION

Create a premium, modern, futuristic arcade experience.

The application is intended for a large external display at an event.

Visual characteristics:

- Professional.
- Futuristic.
- High contrast.
- Premium arcade aesthetic.
- Clean information hierarchy.
- Strong typography.
- Smooth animations.
- Clear real-time indicators.
- Minimal visual clutter.

Avoid:
- Generic admin dashboard layouts.
- Excessive cards.
- Unnecessary gradients.
- Too many decorative elements.
- Small typography.
- Overcomplicated navigation.
- Excessive animation that reduces readability.

Suggested direction:

Dark navy / near-black background.

Use a carefully controlled accent palette such as electric blue, cyan, or energetic green.

Use large typography for the primary intensity indicator.

The scream graph should be the main visual attraction.

The interface must look like a professional interactive activation, not an internal developer dashboard.

The final UI design will be integrated with the design reference provided later by the design team.

Do not block development while waiting for the final design.

---

# 7. MAIN SCREEN REQUIREMENTS

Create a full-screen landscape experience.

The main screen should contain:

### A. Header
- Project branding.
- Current system status.
- Audio input connection indicator.

### B. Main Intensity Indicator
- Large current intensity value.
- Smooth animated changes.
- Clear visual level indicator.

### C. Real-Time Graph
- Continuously updating graph.
- Horizontal time progression.
- Smooth line rendering.
- Visible intensity peaks.
- Configurable graph history duration.
- No unnecessary rendering overhead.

### D. Peak Indicator
- Highest intensity reached during the session.
- Peak must remain visible even when current intensity decreases.

### E. Game Controls
- START.
- RESET.
- Session countdown.
- Current session status.

### F. Result State
- Final peak intensity.
- Session duration.
- Maximum level achieved.
- Clear replay action.

Keep all critical information readable from a distance.

---

# 8. AUDIO ENGINE REQUIREMENTS

This is the most important technical component.

Implement real microphone input using:

navigator.mediaDevices.getUserMedia()

Requirements:

1. Request microphone permission.
2. Enumerate available audio input devices.
3. Allow selecting an input device.
4. Allow changing the selected device without reloading the application.
5. Show connection status.
6. Handle permission rejection.
7. Handle disconnected audio devices.
8. Handle missing audio inputs.
9. Handle AudioContext suspension and resume.
10. Handle browser compatibility issues.

Provide configurable audio processing.

### RMS

Calculate Root Mean Square intensity from audio samples.

### Peak Detection

Track instantaneous peak and session maximum peak.

### Smoothing

Use smoothing to avoid excessively unstable graph movement.

### Sensitivity

Provide adjustable input sensitivity.

### Noise Gate

Provide an optional noise threshold to ignore low-level background noise.

### Calibration

Provide a calibration workflow that allows the operator to observe baseline noise and configure an appropriate threshold.

Do not claim that calibration of digital signal level automatically produces calibrated dB SPL.

### Performance

Do not trigger React state updates for every audio sample.

Use an efficient audio processing and rendering pipeline.

Use requestAnimationFrame for visual rendering where appropriate.

Consider AudioWorklet for processing that benefits from a dedicated audio rendering thread.

Prevent memory leaks and properly clean up AudioContext, MediaStream tracks, and animation loops.

---

# 9. GAME FLOW

Implement the following experience:

STATE 1 — IDLE

- Display ready state.
- Show audio connection status.
- START button available.

STATE 2 — COUNTDOWN

- 3
- 2
- 1
- GO!

STATE 3 — RECORDING

- Start session timer.
- Read live audio intensity.
- Update graph.
- Update current intensity.
- Update maximum peak.
- Animate visual feedback according to intensity.

STATE 4 — FINISHED

- Stop recording session.
- Preserve final result.
- Display maximum intensity.
- Show replay button.

STATE 5 — RESET

- Clear previous session values.
- Return to idle state.
- Preserve device configuration.

Make state transitions deterministic.

Avoid race conditions between countdown, audio processing, and session completion.

---

# 10. SETTINGS PANEL

Provide an operator-oriented settings panel.

Settings:

- Audio input device.
- Input sensitivity.
- Noise threshold.
- Graph update behavior.
- Session duration.
- Countdown duration.
- Audio test.
- Calibration.
- Reset configuration.

The settings panel must not interfere with the full-screen game experience.

Separate operator controls from the audience-facing display when appropriate.

Persist non-sensitive configuration locally.

---

# 11. OFFLINE REQUIREMENTS

The application must run locally without internet access after installation/build.

Requirements:

- No external API dependency.
- No cloud audio processing.
- No mandatory external authentication.
- No remote database dependency.
- No external runtime font dependency.
- No remote image dependency.
- Cache all necessary application assets locally.

Test offline operation after a fresh browser restart.

Microphone access may still require an appropriate secure browser context. Localhost is generally suitable; do not assume an arbitrary HTTP LAN address permits microphone access.

---

# 12. PERFORMANCE REQUIREMENTS

The application must be stable for prolonged event operation.

Priorities:

- Smooth real-time visualization.
- Low audio processing latency.
- Stable frame rate.
- Low memory usage.
- No unnecessary re-rendering.
- No unbounded graph data accumulation.
- No memory leaks.
- Reliable session reset.
- Stable operation for extended periods.

Use bounded circular buffers for graph history.

Measure performance rather than making unsupported performance claims.

---

# 13. ERROR HANDLING

Create understandable operator-facing messages for:

- Microphone permission denied.
- No audio device detected.
- Audio device disconnected.
- Audio device unavailable.
- AudioContext suspended.
- Unsupported browser.
- Audio input signal too weak.
- No signal detected.
- Unexpected processing failure.

Provide recovery actions whenever possible.

Never silently fail when audio input is unavailable.

---

# 14. TESTING REQUIREMENTS

Create test cases for:

### Audio
- Valid microphone input.
- No microphone input.
- Low-level background noise.
- Strong scream input.
- Sudden peak.
- Input clipping.
- Device switching.
- Device disconnection.
- Permission denied.

### Game
- Countdown.
- Session start.
- Session completion.
- Peak preservation.
- Reset.
- Replay.

### Display
- Fullscreen layout.
- Large-screen readability.
- OBS capture.
- HDMI output.
- Different screen resolutions.

### Stability
- Extended runtime.
- Repeated sessions.
- Repeated audio device switching.
- Memory leak checks.

Include a simulated audio input mode for development when physical hardware is unavailable.

The simulated mode must never be confused with actual hardware measurement.

---

# 15. DEVELOPMENT RULES

Follow these rules throughout the project:

1. Read the existing project before modifying it.
2. Do not unnecessarily rewrite existing code.
3. Use TypeScript strictly.
4. Avoid any and unnecessary type assertions.
5. Prefer reusable components.
6. Keep business logic separate from presentation.
7. Use semantic HTML.
8. Implement accessible controls.
9. Use modern browser APIs.
10. Avoid deprecated dependencies.
11. Avoid excessive dependencies.
12. Handle all important loading and error states.
13. Keep the application maintainable.
14. Validate every major implementation.
15. Never claim a feature works without testing it.

Do not create a fake production implementation with hardcoded audio values.

---

# 16. EXPECTED DELIVERABLES

Create:

1. Project architecture documentation.
2. Technical implementation plan.
3. UI/UX design system.
4. Working frontend application.
5. Audio engine.
6. Real-time graph visualization.
7. Game session controller.
8. Settings panel.
9. Offline support.
10. Automated tests.
11. Hardware integration guide.
12. Production deployment guide.
13. Event-day testing checklist.

Documentation should include:

- README.md
- ARCHITECTURE.md
- UI_GUIDELINES.md
- AUDIO_ENGINE.md
- HARDWARE_SETUP.md
- TESTING.md
- DEPLOYMENT.md
- CHANGELOG.md

---

# 17. EXECUTION STRATEGY

Do not implement everything in one step.

Work incrementally.

First:

- Inspect project files.
- Discover available skills.
- Analyze requirements.
- Validate the proposed architecture.
- Identify technical risks.
- Create the implementation plan.

Then wait for the next iteration prompt.

Do not skip architecture planning.

Do not invent hardware specifications.

If the exact mixer model is unknown, implement a generic audio input interface and a simulated development mode.

The final objective is a polished, reliable, offline-capable Scream Meter application suitable for professional event activation.