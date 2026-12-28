# Maqam Tuner: MIDI and Android architecture

## Product goal

Turn Maqam Tuner into an Android music application that can act as:
1. A standalone instrument and practice tool with local sound playback.
2. A multi-touch MIDI controller that sends performance data to a laptop over USB MIDI or Bluetooth LE MIDI.

The existing GitHub Pages application remains supported during the migration.

## Current implementation: browser MIDI prototype

- Separate `midi-controller.js` module, loaded after `app.js`.
- Web MIDI API output discovery and selection where supported.
- Note On / Note Off, MIDI channel selection, velocity, sustain CC64, pitch bend, and panic/all-notes-off.
- Multi-pointer key tracking so a note is released only after its final pointer is lifted.
- No SysEx permission requested.
- Browser support and secure-context restrictions apply. Android browser support is inconsistent; this prototype does not claim to be the Android USB/Bluetooth implementation.

## Target Android architecture

```text
Android UI (Kotlin + Jetpack Compose)
        |
        +-- Feature modules
        |     Tuner / Maqam / Rhythm / Instrument Library / MIDI Keyboard
        |
        +-- MIDI service (Android MIDI API)
        |     USB MIDI / Bluetooth LE MIDI
        |     Device discovery / lifecycle / channel routing
        |     Note On-Off / CC / Pitch Bend / Panic
        |
        +-- Audio engine (Oboe / AAudio)
        |     Sample playback / voice allocation / effects / mixer
        |
        +-- Instrument data
              Versioned JSON manifests + licensed sample packs
```

## MIDI service contract

Keep the user interface independent from the transport:

- `connect()`: discover and open a selected MIDI output.
- `disconnect()`: send note-offs and all-notes-off before closing.
- `noteOn(channel, note, velocity)`
- `noteOff(channel, note)`
- `controlChange(channel, controller, value)`
- `pitchBend(channel, value14Bit)`
- `allNotesOff(channel)`

Transport implementations:
- Android USB MIDI through the platform MIDI APIs.
- Bluetooth LE MIDI through Android's MIDI device services.
- Browser Web MIDI remains an optional desktop prototype, not a required mobile transport.

## Audio and instrument library

MIDI messages do not contain instrument audio. The laptop DAW or virtual instrument creates sound when the phone is acting as a controller. In standalone mode, the Android app's audio engine plays local sample instruments.

Use instrument manifests rather than hard-coded UI options. Each instrument entry should define:
- Stable instrument ID and display name.
- Source and license for every sample pack.
- Sample note/root MIDI pitch, file format, velocity layers, and loop points.
- Supported note range and transposition limits.
- Optional articulations and effects.

Do not label synthesized approximations as acoustic recordings. Do not redistribute samples until their license and attribution requirements have been verified.

## Delivery sequence

1. Browser MIDI prototype and automated message/lifecycle tests.
2. Native Android shell with a MIDI device browser and a minimal 25-key keyboard.
3. USB MIDI connection and laptop DAW validation.
4. Bluetooth LE MIDI connection and reconnect handling.
5. Native low-latency audio engine for standalone playback.
6. Move maqam tuning and instrument definitions into versioned shared data.
7. Add licensed sample packs, user presets, and release-quality device testing.

## Quality gates

- Every pressed note receives a Note Off on release, cancellation, focus loss, disconnect, or panic.
- No stuck notes after changing channel or output.
- Multi-touch presses are tracked independently.
- Verify timing and latency on physical Android devices and the target laptop/DAW.
- Test USB host/device role and cable compatibility on each target phone; not every phone or adapter supports the same setup.
- Test Bluetooth LE MIDI pairing, reconnect, and latency separately.
- Automated source tests do not replace real hardware tests.
