"""Render Flock Frenzy's two original instrumental scores (PCM, mono, 32 kHz)."""
from pathlib import Path
from math import sin, pi, exp
from array import array
import random
import wave

OUT = Path(__file__).resolve().parents[1] / "public" / "assets"
RATE = 32000

def render(title, bpm, chords, melody, tense):
    beat = 60 / bpm
    samples = array('f', [0]) * round(RATE * beat * len(chords) * 4)
    noise = random.Random(19)
    def note(at, length, midi, voice, volume):
        start = round(at * beat * RATE)
        duration = length * beat
        hz = 440 * 2 ** ((midi - 69) / 12)
        for i in range(round(duration * RATE)):
            t = i / RATE
            env = min(1, t / .005, max(0, (duration - t) / .025))
            angle = 2 * pi * hz * t
            if voice == 'pluck':
                tone = (sin(angle) + .48*sin(2*angle) + .23*sin(3*angle)) * exp(-6*t)
            elif voice == 'bell':
                tone = (sin(angle) + .35*sin(2.99*angle)) * exp(-5*t)
            elif voice == 'kick':
                tone = sin(2*pi*(52*t+1.8*(1-exp(-28*t)))) * exp(-15*t)
            elif voice == 'brush':
                tone = noise.uniform(-1,1)*exp(-45*t)
            else:
                tone = (sin(angle)+.23*sin(2*angle))*exp(-3*t)
            samples[(start+i)%len(samples)] += volume * env * tone
    for bar, root in enumerate(chords):
        at = bar*4
        for j in range(4):
            note(at+j, .36, 36, 'kick' if j%2==0 or tense else 'brush', .32)
            note(at+j+.58, .18, 70, 'brush', .11)
        if tense and bar==0:
            for j in [0,1]: note(at+j,.8,root+12,'bell',.50)
        else:
            for j in [0,2]: note(at+j,.75,root+(7 if j else 0),'bass',.28)
        for j, step in enumerate(melody[bar % len(melody)]):
            if step is None: continue
            offset=(j//2)+(0.57 if j%2 and not tense else .5 if j%2 else 0)
            note(at+offset,.42,root+24+step,'bell' if tense else 'pluck',.31)
        if not tense:
            for j in [1,3]:
                for step in [0,4,7]: note(at+j+.04,.24,root+12+step,'pluck',.095)
    peak=max(abs(x) for x in samples)
    data=array('h',(round(x/peak*24000) for x in samples))
    with wave.open(str(OUT / (title+'.wav')), 'wb') as f:
        f.setparams((1,2,RATE,len(data),'NONE','not compressed')); f.writeframes(data.tobytes())

render('hayloft-hop',126,[48,53,55,48,45,53,55,48],
       [[0,4,7,None,9,7,4,2],[4,None,2,0,7,4,None,2],[2,4,7,9,7,None,2,4],[7,4,2,None,0,None,4,7]],False)
render('last-kernel',170,[38,38,39,33],
       [[None,None,None,None,0,1,0,7],[0,7,1,7,0,7,3,1],[0,6,0,7,0,6,3,1],[0,7,0,10,9,7,6,1]],True)
