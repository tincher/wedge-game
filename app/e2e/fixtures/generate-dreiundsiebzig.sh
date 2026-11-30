#!/bin/sh
# Regenerates the spoken-number fixture for app/e2e/voice-model.spec.js.
#
# The real-model spec feeds this WAV through a mocked recorder, so the Vosk
# worker has to recognise actual speech – a synthetic transcript cannot prove
# that the recognizer runs at all. espeak-ng speaks „dreiundsiebzig“; the file
# is resampled to 16 kHz mono and three seconds of silence are appended so Vosk
# reaches its endpoint and emits the final `result` event (partial results
# alone would never confirm a shot).
#
# Requirements: espeak-ng and python3 (stdlib only).
#   sh app/e2e/fixtures/generate-dreiundsiebzig.sh
set -eu

dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
out="$dir/dreiundsiebzig.wav"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

espeak-ng -v de -s 120 -w "$tmp/speech.wav" "dreiundsiebzig"

python3 - "$tmp/speech.wav" "$out" <<'PY'
import array
import sys
import wave

source, destination = sys.argv[1], sys.argv[2]
target_rate = 16000
silence_seconds = 3

with wave.open(source, "rb") as reader:
    channels = reader.getnchannels()
    width = reader.getsampwidth()
    rate = reader.getframerate()
    frames = reader.readframes(reader.getnframes())

if channels != 1 or width != 2:
    raise SystemExit(f"expected mono 16-bit, got {channels} channels, {width * 8} bit")

samples = array.array("h")
samples.frombytes(frames)

# Linear resample to 16 kHz mono, then pad with silence.
length = int(len(samples) * target_rate / rate)
resampled = array.array("h", bytes(2 * length))
for i in range(length):
    position = i * rate / target_rate
    index = int(position)
    fraction = position - index
    a = samples[index] if index < len(samples) else 0
    b = samples[index + 1] if index + 1 < len(samples) else a
    resampled[i] = int(a + (b - a) * fraction)

data = resampled.tobytes() + b"\x00\x00" * (target_rate * silence_seconds)
with wave.open(destination, "wb") as writer:
    writer.setnchannels(1)
    writer.setsampwidth(2)
    writer.setframerate(target_rate)
    writer.writeframes(data)
PY

echo "wrote $out"
