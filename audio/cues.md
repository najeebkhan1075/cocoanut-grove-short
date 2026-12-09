# Cocoanut Grove Fire - soundtrack cue sheet

All sound is original: synthesized in numpy/scipy by `sfx_gen.py` / `instruments.py`, placed by `sfx.py` / `music.py`, mixed by `mix.py`.
Voice = `voice/voice.wav`, gain only (no EQ, no compression, no pitch).

## Files
| file | content |
|---|---|
| `mix.wav` | final mix, 48 kHz, stereo, 24-bit, 3,251,104 samples = 67.731 s |
| `stem_voice.wav` / `stem_music.wav` / `stem_sfx.wav` | stems at mix gain (they sum to the mix before the master limiter) |

## Master loudness (own BS.1770-4 meter)
- Integrated **-14.0 LUFS**, true peak **-1.2 dBTP**, LRA 3.0 LU, max momentary -7.8 LUFS, max short-term -11.7 LUFS
- Stems: voice -13.3 LUFS, music -24.0 LUFS, sfx -31.5 LUFS (voice gain +6.99 dB, same gain on every stem)
- Master limiter (4x oversampled look-ahead, ceiling -1.2 dBTP): max gain reduction 6.68 dB, active (>0.1 dB) on 26.87 % of samples, >0.5 dB on 13.91 %

ffmpeg ebur128 cross-check:
```
Summary:
  Integrated loudness:
    I:         -14.0 LUFS
    Threshold: -24.2 LUFS
  Loudness range:
    LRA:         3.0 LU
    Threshold: -34.2 LUFS
    LRA low:   -15.9 LUFS
    LRA high:  -12.9 LUFS
  True peak:
    Peak:       -1.2 dBFS
```

## Voice on top: per-section loudness (LUFS, integrated per stem, at mix gain)
bed = music + sfx. margin = voice - bed (integrated over the section). speech median / p10 = median and 10th percentile of the 400 ms momentary margin (voice - bed) over windows centred on spoken words.

| section (shots) | time s | voice | music | sfx | bed | margin LU | speech median LU | speech p10 LU |
|---|---|---|---|---|---|---|---|---|
| hook | 0.00-4.12 | -11.4 | -21.1 | -35.7 | -21.0 | 9.6 | 7.6 | 2.8 |
| setting | 4.12-17.94 | -12.4 | -22.9 | -30.9 | -22.3 | 10.0 | 9.9 | 4.5 |
| action | 17.94-24.34 | -12.0 | -22.0 | -38.1 | -21.9 | 9.9 | 8.8 | 2.8 |
| burst (dropout) | 24.34-40.71 | -13.3 | -41.2 | -30.1 | -30.1 | 16.8 | 16.1 | 10.4 |
| return | 40.71-48.62 | -13.6 | -25.6 | -37.8 | -25.3 | 11.7 | 10.9 | 6.0 |
| bowl | 48.62-59.26 | -14.7 | -26.3 | -34.1 | -25.6 | 10.9 | 11.7 | 4.6 |
| consequence | 59.26-62.91 | -17.5 | -28.0 | -33.9 | -27.0 | 9.6 | 8.6 | 6.8 |
| callback | 62.91-67.73 | -16.4 | -27.5 | -37.5 | -27.1 | 10.7 | 11.5 | 4.4 |

## Music map (original march, Bb major, 120 bpm: quarter note = footfall)
Music target per section, LU under the voice (after a -3 dB speech duck keyed from words.json): hook -9.5, setting -10.5, action -10.0, return -12.0, bowl -11.5, consequence -10.5, callback -11.0. Applied section gains (dB): hook -10.6, setting -8.0, action -7.0, return -9.4, bowl -10.9, consequence -13.3, callback -14.0, dropout -7.0.

Rides (music only, dB): 3.55-4.05 s -3.0, 58.70-59.20 s -4.0, 67.00-67.50 s -3.0 - so quiet sentence-final words stay on top and the band blooms in the gaps after them.

| time s | frame | music |
|---|---|---|
| 0.00 | 0 | hook: theme A1-A2 tutti, 7 whistlers, tuba/after-beats/snare; snare fill 3.0-3.95 under the deadliest nightclub fire |
| 4.19 | 126 | setting: theme A1-A2 light (glock + fife, tuba on 1/3, horns on 2/4, light snare) |
| 8.42 | 253 | full band: theme A3-A4 (cymbal) under the crowded club, Saturday night |
| 17.94 | 538 | action march: fire begins in the lounge, cause disputed (theme, thinning) |
| 23.39 | 702 | action: snare roll crescendo into the dead stop on the flames |
| 24.34 | 730 | DEAD STOP on the flames - music silent through jammed door, locked exits and the loss, memorial |
| 40.71 | 1221 | warm return: pad Bb - Eb/Bb - Bb - F7, soft low brass, vibes over the funnel analogy |
| 48.62 | 1459 | reforms: music-box theme over exit signs, side doors and occupancy limits |
| 59.26 | 1778 | promise: soft march returns under the glowing exit sign |
| 62.91 | 1887 | callback: find your nearest exit, relaxed swung version, vibes, walking pizzicato bass, brushes |
| 66.83 | 2005 | final Bb chord on the quiet promise, rings out to the end |

## SFX events
Level convention: every EVENT has a naive level (LU vs the voice stem, as the event's max momentary loudness); applied = naive - 6 dB (standard mix rule) + distance/intensity offsets. BEDS are integrated loudness, not reduced. 'mix LUFS' = the event's max momentary loudness in the final mix (voice stem = -13.3 LUFS integrated).

| # | time s | frame | cue | what | naive LU | applied LU | mix LUFS | pan |
|---|---|---|---|---|---|---|---|---|
| 1 | 0.000 | 0.0 | amb_farm (bed, integrated) | Boston street air: breeze, distant city murmur (hook-setting) | -29 | -29.0 | -42.3 | +0.00 |
| 2 | 1.870 | 56.1 | bell_knock | revolving door brass clink on trap (hook) | -8 | -14.0 | -27.3 | +0.00 |
| 3 | 4.118 | 123.5 | family_murmur | Saturday-night crowd murmur outside the club | -10 | -16.0 | -29.4 | +0.00 |
| 4 | 9.166 | 275.0 | warning_clank | licensed for 460: door clank + queue rattle | -7 | -13.0 | -26.3 | +0.00 |
| 5 | 23.603 | 708.1 | doors_smash | flames race: fire whoosh + timber tear (no voices) | -7 | -13.0 | -26.3 | +0.00 |
| 6 | 24.339 | 730.2 | amb_blast (bed, integrated) | low fire rumble bed (flames to loss, gentle, memorial) | -18 | -18.0 | -31.3 | +0.00 |
| 7 | 29.170 | 875.1 | house_wreck | revolving door jammed: strain whoosh + soft thud (gentle) | -5 | -11.0 | -24.3 | +0.00 |
| 8 | 29.170 | 875.1 | impact_boom | jam moment: soft thud, then quiet | -12 | -18.0 | -31.3 | +0.00 |
| 9 | 34.098 | 1022.9 | fall_whistle | side door unlocked: whoosh + latch clink, people escape | -8 | -14.0 | -27.3 | +0.00 |
| 10 | 39.006 | 1170.2 | cat_bell | memorial bell on died (gentle, far) | -16 | -22.0 | -35.3 | +0.20 |
| 11 | 40.710 | 1221.3 | amb_farm2 (bed, integrated) | warm air returns (funnel analogy, reforms, memorial) | -30 | -30.0 | -43.3 | +0.00 |
| 12 | 40.710 | 1221.3 | squeeze_creak | funnel creak over the theatre analogy | -9 | -15.0 | -28.3 | +0.00 |
| 13 | 45.457 | 1363.7 | hands_strain | one-at-a-time door: soft whoosh + creak | -10 | -16.0 | -29.3 | +0.00 |
| 14 | 48.618 | 1458.5 | empty_swell | warm swell as the laws change | -10 | -16.0 | -29.3 | +0.00 |
| 15 | 48.618 | 1458.5 | release_clank | laws changed: chain tap + brass clink (exit hardware) | -10 | -16.0 | -29.3 | +0.00 |
| 16 | 53.501 | 1605.0 | empty_pop | side doors open: gentle latch + relief | -9 | -15.0 | -28.3 | +0.00 |
| 17 | 53.501 | 1605.0 | exploded_hit | side doors required: door clink + soft whoosh | -8 | -14.0 | -27.3 | +0.00 |
| 18 | 59.260 | 1777.8 | chickens_gone | quiet murmur under the glowing exit sign | -13 | -19.0 | -32.6 | +0.00 |
| 19 | 59.260 | 1777.8 | survived_clank | exit sign promise: quiet brass clanks | -11 | -17.0 | -30.3 | +0.00 |
| 20 | 62.913 | 1887.4 | crater_steps | quiet steps toward the nearest exit | -16 | -22.0 | -35.3 | +0.00 |
| 21 | 63.713 | 1911.4 | theatre_step | quiet step 2/3 toward the exit | -16 | -22.0 | -35.3 | +0.20 |
| 22 | 64.513 | 1935.4 | theatre_step | quiet step 3/3 toward the exit | -16 | -22.0 | -35.3 | +0.00 |
| 23 | 66.831 | 2004.9 | final_chime | soft triangle chime on the final chord | -12 | -18.0 | -31.3 | +0.30 |
