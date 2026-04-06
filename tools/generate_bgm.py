import math
import random
import struct
import wave
from pathlib import Path


SAMPLE_RATE = 44100
BPM = 138
BEAT = 60.0 / BPM
BAR = BEAT * 4
TOTAL_BARS = 8
TOTAL_SECONDS = BAR * TOTAL_BARS


NOTE_TO_SEMITONE = {
    "C": 0,
    "D": 2,
    "E": 4,
    "F": 5,
    "G": 7,
    "A": 9,
    "B": 11,
}


def note_freq(note: str) -> float:
    pitch = note[0]
    octave = int(note[-1])
    accidental = 1 if "#" in note else -1 if "b" in note else 0
    midi = 12 * (octave + 1) + NOTE_TO_SEMITONE[pitch] + accidental
    return 440.0 * (2 ** ((midi - 69) / 12))


def clamp(value: float) -> float:
    return max(-1.0, min(1.0, value))


def smoothstep(x: float) -> float:
    return x * x * (3 - 2 * x)


class Track:
    def __init__(self, sample_count: int):
        self.samples = [0.0] * sample_count

    def add_note(self, start_s: float, duration_s: float, freq: float, volume: float, wave_type: str = "sine", vibrato: float = 0.0):
        start = int(start_s * SAMPLE_RATE)
        end = min(len(self.samples), int((start_s + duration_s) * SAMPLE_RATE))
        attack = max(1, int(SAMPLE_RATE * 0.018))
        release = max(1, int(SAMPLE_RATE * 0.11))
        for i in range(start, end):
            t = (i - start) / SAMPLE_RATE
            total = max(1, end - start)
            pos = i - start
            if pos < attack:
                env = smoothstep(pos / attack)
            elif pos > total - release:
                env = smoothstep((total - pos) / release)
            else:
                env = 1.0
            vibrato_freq = freq * (1 + math.sin(2 * math.pi * 5 * t) * vibrato)
            phase = 2 * math.pi * vibrato_freq * t
            if wave_type == "triangle":
                value = 2 * abs(2 * ((vibrato_freq * t) % 1) - 1) - 1
            elif wave_type == "square":
                value = 1.0 if math.sin(phase) >= 0 else -1.0
            else:
                value = math.sin(phase)
            self.samples[i] += value * volume * env

    def add_noise_hit(self, start_s: float, duration_s: float, volume: float):
        start = int(start_s * SAMPLE_RATE)
        end = min(len(self.samples), int((start_s + duration_s) * SAMPLE_RATE))
        local_random = random.Random(int(start_s * 1000) + 13)
        for i in range(start, end):
            t = (i - start) / SAMPLE_RATE
            env = math.exp(-13 * t)
            tone = math.sin(2 * math.pi * 180 * t) * 0.35
            noise = (local_random.random() * 2 - 1) * 0.65
            self.samples[i] += (tone + noise) * env * volume


def add_chords(track: Track):
    chord_bars = [
        ["C4", "E4", "G4"],
        ["A3", "C4", "E4"],
        ["F3", "A3", "C4"],
        ["G3", "B3", "D4"],
        ["C4", "E4", "G4"],
        ["A3", "C4", "E4"],
        ["F3", "A3", "C4"],
        ["G3", "B3", "D4"],
    ]
    for bar_index, chord in enumerate(chord_bars):
        start = bar_index * BAR
        for note in chord:
            track.add_note(start, BAR * 0.94, note_freq(note), 0.08, wave_type="triangle", vibrato=0.0018)


def add_bass(track: Track):
    bass_notes = ["C3", "C3", "A2", "A2", "F2", "F2", "G2", "G2"]
    for bar_index, root in enumerate(bass_notes):
        bar_start = bar_index * BAR
        for beat_index in range(4):
            start = bar_start + beat_index * BEAT
            dur = BEAT * (0.52 if beat_index % 2 == 0 else 0.36)
            track.add_note(start, dur, note_freq(root), 0.11, wave_type="sine")


def add_melody(track: Track):
    melody = [
        [("E5", 0.5), ("G5", 0.5), ("A5", 0.5), ("G5", 0.5), ("E6", 0.5), ("D6", 0.5), ("C6", 1.0)],
        [("D5", 0.5), ("E5", 0.5), ("G5", 0.5), ("A5", 0.5), ("G5", 0.5), ("E5", 0.5), ("D5", 1.0)],
        [("C5", 0.5), ("E5", 0.5), ("F5", 0.5), ("A5", 0.5), ("G5", 0.5), ("E5", 0.5), ("C5", 1.0)],
        [("D5", 0.5), ("G5", 0.5), ("A5", 0.5), ("G5", 0.5), ("D6", 0.5), ("C6", 0.5), ("A5", 1.0)],
        [("E5", 0.5), ("G5", 0.5), ("A5", 0.5), ("C6", 0.5), ("E6", 0.5), ("C6", 0.5), ("A5", 1.0)],
        [("E5", 0.5), ("D5", 0.5), ("E5", 0.5), ("G5", 0.5), ("A5", 0.5), ("G5", 0.5), ("E5", 1.0)],
        [("C5", 0.5), ("E5", 0.5), ("F5", 0.5), ("A5", 0.5), ("C6", 0.5), ("A5", 0.5), ("G5", 1.0)],
        [("D5", 0.5), ("G5", 0.5), ("E5", 0.5), ("C5", 0.5), ("D5", 0.5), ("G5", 0.5), ("C6", 1.0)],
    ]
    for bar_index, notes in enumerate(melody):
        cursor = bar_index * BAR
        for note, beats in notes:
            track.add_note(cursor, BEAT * beats * 0.84, note_freq(note), 0.14, wave_type="sine", vibrato=0.006)
            cursor += BEAT * beats


def add_bells(track: Track):
    accent_notes = ["C6", "E6", "A5", "G5", "C6", "E6", "F6", "G6"]
    for bar_index, note in enumerate(accent_notes):
        start = bar_index * BAR + BEAT * 3
        track.add_note(start, BEAT * 0.34, note_freq(note), 0.09, wave_type="sine", vibrato=0.003)
        track.add_note(start + BEAT * 0.25, BEAT * 0.2, note_freq(note) * 2, 0.035, wave_type="sine", vibrato=0.003)


def add_arp(track: Track):
    arp_patterns = [
        ["C5", "E5", "G5", "E5", "G5", "E5", "C6", "G5"],
        ["A4", "C5", "E5", "C5", "E5", "C5", "A5", "E5"],
        ["F4", "A4", "C5", "A4", "C5", "A4", "F5", "C5"],
        ["G4", "B4", "D5", "B4", "D5", "B4", "G5", "D5"],
        ["C5", "E5", "G5", "E5", "G5", "E5", "C6", "G5"],
        ["A4", "C5", "E5", "C5", "E5", "C5", "A5", "E5"],
        ["F4", "A4", "C5", "A4", "C5", "A4", "F5", "C5"],
        ["G4", "B4", "D5", "B4", "D5", "B4", "G5", "D5"],
    ]
    for bar_index, notes in enumerate(arp_patterns):
        bar_start = bar_index * BAR
        for step_index, note in enumerate(notes):
            start = bar_start + step_index * (BEAT * 0.5)
            track.add_note(start, BEAT * 0.24, note_freq(note), 0.07, wave_type="triangle", vibrato=0.0025)


def add_percussion(track: Track):
    total_beats = int(TOTAL_SECONDS / BEAT)
    for beat_index in range(total_beats):
        start = beat_index * BEAT
        if beat_index % 4 == 0:
            track.add_noise_hit(start, 0.12, 0.11)
        elif beat_index % 2 == 0:
            track.add_noise_hit(start, 0.07, 0.05)
        else:
            track.add_noise_hit(start, 0.04, 0.025)


def mix_tracks(*tracks: Track):
    sample_count = len(tracks[0].samples)
    mixed = [0.0] * sample_count
    for track in tracks:
        for i in range(sample_count):
            mixed[i] += track.samples[i]
    peak = max(max(abs(x) for x in mixed), 1e-6)
    target = 0.82
    gain = target / peak
    return [clamp(x * gain) for x in mixed]


def write_wav(path: Path, samples):
    with wave.open(str(path), "wb") as wav_file:
        wav_file.setnchannels(1)
        wav_file.setsampwidth(2)
        wav_file.setframerate(SAMPLE_RATE)
        frames = bytearray()
        for sample in samples:
            frames.extend(struct.pack("<h", int(clamp(sample) * 32767)))
        wav_file.writeframes(frames)


def main():
    root = Path(__file__).resolve().parents[1]
    out_dir = root / "audio"
    wav_path = out_dir / "game-bgm-cuter.wav"
    sample_count = int(TOTAL_SECONDS * SAMPLE_RATE)

    chords = Track(sample_count)
    bass = Track(sample_count)
    melody = Track(sample_count)
    bells = Track(sample_count)
    arp = Track(sample_count)
    drums = Track(sample_count)

    add_chords(chords)
    add_bass(bass)
    add_melody(melody)
    add_bells(bells)
    add_arp(arp)
    add_percussion(drums)

    mixed = mix_tracks(chords, bass, melody, bells, arp, drums)
    write_wav(wav_path, mixed)
    print(wav_path)


if __name__ == "__main__":
    main()
