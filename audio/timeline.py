# Cocoanut Grove Fire picture/sound timeline. DUR is the measured voice.wav
# duration; every beat is anchored to words.json / sentences.json.
import json
import os
import wave

FPS = 30
_HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(_HERE)
VOICE = os.path.join(ROOT, "voice", "voice.wav")


def _voice_dur():
    with wave.open(VOICE, "rb") as w:
        return w.getnframes() / w.getframerate()


DUR = _voice_dur()                       # 67.731 s (measured)
TOTAL = int(round(DUR * FPS))
fr = lambda f: f / FPS

WORDS = json.load(open(os.path.join(ROOT, "voice", "words.json"), encoding="utf-8"))


def word_start(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["start"])


def word_end(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["end"])


# sentence starts (exact, from sentences.json) -- the reliable anchors
SENT = {0: 0.0, 1: 4.118, 2: 9.166, 3: 11.862, 4: 13.738, 5: 17.938, 6: 21.318, 7: 23.603, 8: 26.628, 9: 30.254, 10: 34.098, 11: 37.259, 12: 39.272, 13: 40.71, 14: 45.457, 15: 48.618, 16: 53.501, 17: 59.26, 18: 62.913, 19: 64.434}

# ---- anchors from the narration (words.json / sentences.json) ----
# Legacy names kept so music.py / sfx.py / mix.py need no structural changes.
HOOK_END = SENT[1]                       # setting: Boston, 28 Nov 1942
SETTING_END = SENT[5]                    # fire begins in the lounge
HOOP = SENT[2]
SLIP = SENT[2]                           # licensed for 460
BURST = SENT[15]                         # laws changed across America
BURST_SENT = SENT[16]                    # revolving doors needed side doors
BLAST = SENT[16]                         # side doors / occupancy
WALL = 29.17                             # revolving door jammed
GALLONS = SENT[7]                        # flames and smoke raced
WAVE = SENT[10]                          # waiters unlocked one side door
TEA = 39.006                             # died (memorial bell, gentle)
WAKE = SENT[17]                          # every glowing exit sign
SNAP = 29.17                             # jam moment, soft thud then quiet
DIED2 = SENT[17]
LUCKILY = SENT[10]
UNLUCKY = SENT[11]
VAT = SENT[13]                           # funnel analogy
HOOPS = SENT[13]
STRAIN = SENT[14]                        # funnel was a door
BALLOON = SENT[15]                       # laws changed (warm swell)
POP = SENT[16]                           # side doors open (gentle)
AFTER = SENT[17]                         # glowing exit sign / promise
CENTURY = SENT[18]
THEATRE = SENT[18]                       # find your nearest exit
STILL = SENT[18]
END = DUR

# music dropout: silent from the flames through the jammed door,
# locked exits and the plainly stated loss, returning at the funnel
# analogy. Memorial, respectful.
QUAKE = 24.339                           # "flames" — dead stop, memorial silence
DROPOUT_START = QUAKE
RETURN = SENT[13]                        # funnel analogy: warm return
CRASH = SNAP
BOWL_ANALOGY = SENT[15]                  # reforms
LAKE = SENT[18]                          # find your nearest exit

SECTIONS = [
    ("hook", 0.0, HOOK_END),
    ("setting", HOOK_END, SETTING_END),
    ("action", SETTING_END, QUAKE),
    ("dropout", QUAKE, RETURN),
    ("return", RETURN, BOWL_ANALOGY),
    ("bowl", BOWL_ANALOGY, AFTER),
    ("consequence", AFTER, LAKE),
    ("callback", LAKE, DUR),
]


def words(path):
    return json.load(open(path, encoding="utf-8"))
