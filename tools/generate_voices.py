#!/usr/bin/env python3
"""Generate the bundled caller voice clips with Piper TTS.

For each voice this writes two clips per number into src/renderer/audio/<voice>/:
  call-NN.ogg  -> "B, 7."
  nick-NN.ogg  -> "Lucky seven."
Nicknames are read from NICKNAMES in src/renderer/app.js, so the spoken and
displayed text stay in sync. Re-run this after editing a nickname.

Requirements: pip install piper-tts, ffmpeg on PATH, and the Piper voice models
(.onnx + .onnx.json) from https://huggingface.co/rhasspy/piper-voices in MODELS_DIR.

Usage: python tools/generate_voices.py /path/to/models [voice ...]
"""
import os
import re
import subprocess
import sys
import tempfile
import wave

from piper import PiperVoice, SynthesisConfig

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP_JS = os.path.join(ROOT, "src", "renderer", "app.js")
OUT = os.path.join(ROOT, "src", "renderer", "audio")

# id -> (piper model name, licence note)
VOICES = {
    "linda": ("en_US-ljspeech-high", "LJ Speech dataset, public domain"),
    "cori": ("en_GB-cori-high", "LibriVox recordings, public domain"),
    "norman": ("en_US-norman-medium", "LibriVox recordings, public domain"),
}

# Lower noise keeps short phrases crisp; at the defaults some voices (Norman
# especially) babble or stutter on two-word utterances.
SYN = SynthesisConfig(noise_scale=0.4, noise_w_scale=0.4)

# Spoken text where the displayed nickname would be misread by TTS.
SPOKEN_OVERRIDES = {49: "Pee Cee"}


def letter_for(n):
    return "BINGO"[(n - 1) // 15]


def read_nicknames():
    src = open(APP_JS, encoding="utf-8").read()
    block = re.search(r"const NICKNAMES\s*=\s*\{(.*?)\};", src, re.S).group(1)
    names = {}
    for m in re.finditer(r"(\d+):\s*(\"(?:[^\"\\]|\\.)*\"|'(?:[^'\\]|\\.)*')", block):
        names[int(m.group(1))] = m.group(2)[1:-1].replace("\\'", "'").replace('\\"', '"')
    return names


def synth(voice, text, out_path):
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        wav_path = tmp.name
    try:
        with wave.open(wav_path, "wb") as wf:
            voice.synthesize_wav(text, wf, syn_config=SYN)
        # Trim silence at both ends, even out loudness, encode small mono Opus.
        trim = "silenceremove=start_periods=1:start_threshold=-45dB"
        subprocess.run(
            ["ffmpeg", "-loglevel", "error", "-y", "-i", wav_path, "-af",
             f"{trim},areverse,{trim},areverse,loudnorm=I=-16:TP=-1.5:LRA=11",
             "-ac", "1", "-ar", "48000", "-c:a", "libopus", "-b:a", "40k", out_path],
            check=True,
        )
    finally:
        os.unlink(wav_path)


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    models_dir = sys.argv[1]
    wanted = sys.argv[2:] or list(VOICES)
    nicknames = read_nicknames()
    for vid in wanted:
        model, _ = VOICES[vid]
        path = os.path.join(models_dir, model, model + ".onnx")
        if not os.path.exists(path):
            path = os.path.join(models_dir, model + ".onnx")
        voice = PiperVoice.load(path)
        out_dir = os.path.join(OUT, vid)
        os.makedirs(out_dir, exist_ok=True)
        for n in range(1, 76):
            synth(voice, f"{letter_for(n)}, {n}.", os.path.join(out_dir, f"call-{n:02d}.ogg"))
            nick = SPOKEN_OVERRIDES.get(n, nicknames.get(n))
            if nick:
                synth(voice, nick.rstrip("?!.") + ".", os.path.join(out_dir, f"nick-{n:02d}.ogg"))
        print(f"{vid}: done")


if __name__ == "__main__":
    main()
