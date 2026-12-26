"""環喰の効果音とBGMを、計算だけで作ります(外部の音源は使いません)。

使い方: python3 tools/synth.py [名前 ...]   名前を省くと、すべて作ります。
出力先: public/audio/sfx/*.ogg と public/audio/bgm/*.ogg
"""
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from scipy.signal import butter, fftconvolve, lfilter, sosfilt

SR = 44100
OUT = Path(__file__).resolve().parent.parent / 'public' / 'audio'


def t_(d):
    """長さ d 秒ぶんの時刻の列を返します。"""
    return np.arange(int(d * SR)) / SR


def filt(x, kind, f, order=2):
    """低域通過(low)・高域通過(high)・帯域通過(band)のフィルターをかけます。"""
    f = np.clip(np.atleast_1d(f), 20, SR * 0.45)
    return sosfilt(butter(order, f if len(f) > 1 else f[0], kind, fs=SR, output='sos'), x)


def env(n, a, r, curve=1.0):
    """立ち上がり a 秒・終わり r 秒の音量の形を返します。"""
    e = np.ones(n); na, nr = min(n, max(1, int(a * SR))), min(n, max(1, int(r * SR)))
    e[:na] = np.linspace(0, 1, na) ** curve; e[-nr:] *= np.linspace(1, 0, nr) ** 1.6
    return e


def sweep(f0, f1, d, k=1.0):
    """f0 から f1 へ動く正弦波を返します。k が大きいほど、早く動き終わります。"""
    t = t_(d); f = f1 + (f0 - f1) * np.exp(-t * k * 6 / d)
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def noise(d, seed=0):
    """再現できる白色雑音です。"""
    return np.random.default_rng(seed).uniform(-1, 1, int(d * SR))


# ---- 楽器 ----
def koto(f, d, v=1.0, bright=0.5, seed=1):
    """琴: 弦を弾く計算(Karplus-Strong)で作ります。"""
    n = int((d + 1.4) * SR); p = SR / f; N = int(p); frac = p - N
    b = np.random.default_rng(seed + int(f)).uniform(-1, 1, N); b = filt(b, 'low', 1800 + 7000 * bright * v, 1); b -= np.roll(b, max(1, int(N * 0.18))) * 0.85
    x = np.zeros(n); x[:N] = b; g = 0.9965 ** (f and 220 / f if f < 220 else 1.0)
    a = np.zeros(N + 3); a[0] = 1; s = 0.5 - 0.3 * bright * 0.5; a[N] = -g * (1 - s) * (1 - frac * 0.5); a[N + 1] = -g * (s + (1 - s) * frac * 0.5) + 0.0
    y = lfilter([1], a, x); y *= env(n, 0.001, 0.5); m = np.max(np.abs(y)) or 1
    body = filt(y, 'band', [180, 900], 1) * 0.5
    return (y + body) / m * 0.55 * v


def shamisen(f, d, v=1.0, seed=3):
    """三味線: 短い弦の音に、撥が皮を打つ音を重ねます。"""
    y = koto(f, d * 0.6, v, 1.0, seed); k = int(0.05 * SR); y[:k] += filt(noise(0.05, seed), 'band', [700, 2600]) * np.exp(-t_(0.05) * 90) * 0.55 * v
    return y * np.exp(-np.arange(len(y)) / SR * 3.2) * 1.15


def shaku(f, d, v=1.0, seed=5):
    """尺八: 息の雑音と、しゃくり上げ、ゆれを持つ笛です。"""
    t = t_(d); vib = 1 + 0.009 * np.sin(2 * np.pi * 5.1 * t) * np.clip((t - 0.25) * 3, 0, 1); fr = f * vib * (1 - 0.055 * np.exp(-t * 16)); ph = 2 * np.pi * np.cumsum(fr) / SR
    y = np.sin(ph) + 0.34 * np.sin(2 * ph + 0.4) + 0.13 * np.sin(3 * ph) + 0.05 * np.sin(4 * ph); br = filt(noise(d, seed), 'band', [f * 0.9, min(9000, f * 3.2)], 1) * (0.2 + 0.7 * np.exp(-t * 9))
    return (y * 0.5 + br * 0.55) * env(len(t), 0.07, min(0.28, d * 0.5)) * 0.42 * v


def saws(f, d, n=5, det=0.007, cut=2400, seed=7, a=0.4, r=0.6):
    """少しずつずらした鋸波を重ねた、厚い音です。左右に広げて返します。"""
    t = t_(d); rg = np.random.default_rng(seed + int(f * 3)); L = np.zeros(len(t)); R = L.copy()
    for i in range(n):
        q = f * (1 + det * (i / max(1, n - 1) * 2 - 1)); p = (t * q + rg.uniform()) % 1.0; w = 2 * p - 1; pan = i / max(1, n - 1) if n > 1 else 0.5; L += w * (1 - pan); R += w * pan
    e = env(len(t), a, r); o = np.stack([filt(L, 'low', cut), filt(R, 'low', cut)]) / n
    return o * e * 0.9


def choir(f, d, v=1.0, seed=11):
    """合唱に似た音: 厚い音を、母音「お」に近い帯域で強めます。"""
    s = saws(f, d, 7, 0.011, 5200, seed, 0.5, 0.8); o = np.zeros_like(s)
    for fq, g in ((430, 1.0), (820, 0.7), (2500, 0.16)):
        for c in (0, 1):
            o[c] += filt(s[c], 'band', [fq * 0.82, fq * 1.2], 1) * g
    return o * 1.25 * v


def bell(f, d, v=1.0, ratio=3.5, idx=2.2):
    """鈴: 周波数変調で作る、澄んだ減衰音です。"""
    t = t_(d + 1.2); m = np.sin(2 * np.pi * f * ratio * t) * idx * np.exp(-t * 4.5)
    return np.sin(2 * np.pi * f * t + m) * np.exp(-t * (2.6 if d < 1 else 1.7)) * 0.34 * v


def pluck(f, d, v=1.0, cut=2600):
    """短い電子音です。"""
    t = t_(d + 0.12); w = np.sign(np.sin(2 * np.pi * f * t)) * 0.5 + (2 * ((t * f * 1.003) % 1) - 1) * 0.5
    return (filt(w, 'low', cut, 2) * np.exp(-t * 9) + filt(w, 'low', cut * 0.35, 2) * np.exp(-t * 5) * 0.6) * env(len(t), 0.002, 0.05) * 0.4 * v


def bass(f, d, v=1.0, cut=520):
    """低音です。"""
    t = t_(d); w = 2 * ((t * f) % 1) - 1; w2 = 2 * ((t * f * 1.004) % 1) - 1
    return (filt((w + w2) * 0.5, 'low', cut) * 0.75 + np.sin(2 * np.pi * f * t) * 0.6) * env(len(t), 0.006, 0.06) * 0.6 * v


def taiko(v=1.0, f=58, d=0.9, seed=2):
    """大太鼓です。"""
    y = sweep(f * 2.5, f, d, 5) * np.exp(-t_(d) * 5.2); hit = filt(noise(0.09, seed), 'low', 1500) * np.exp(-t_(0.09) * 55); y[:len(hit)] += hit * 0.75
    return np.tanh(y * 1.5) * 0.85 * v


def shime(v=1.0, seed=4):
    """締太鼓です。"""
    d = 0.2; y = sweep(520, 330, d, 4) * np.exp(-t_(d) * 27) + filt(noise(d, seed), 'band', [900, 4200]) * np.exp(-t_(d) * 42) * 0.8
    return y * 0.5 * v


def kick(v=1.0):
    """電子のバスドラムです。"""
    d = 0.32; return np.tanh(sweep(190, 46, d, 6) * np.exp(-t_(d) * 9) * 1.8) * 0.8 * v


def snare(v=1.0, seed=9):
    """手拍子に近いスネアです。"""
    d = 0.24; return (filt(noise(d, seed), 'band', [1000, 6500]) * np.exp(-t_(d) * 19) * 0.75 + sweep(280, 170, d, 5) * np.exp(-t_(d) * 24) * 0.5) * 0.62 * v


def hat(v=1.0, d=0.05, seed=13):
    """細かく刻む、高い音です。"""
    return filt(noise(d + 0.02, seed), 'high', 7200) * np.exp(-t_(d + 0.02) * (70 if d < 0.1 else 16)) * 0.24 * v


def reverb(x, d=2.4, damp=5200, seed=21, wrap=True):
    """残響を作ります。wrap のときは、終わりの響きを先頭へ回して、つなぎ目をなくします。"""
    t = t_(d); rg = np.random.default_rng(seed); o = []
    for c in range(2):
        ir = filt(rg.normal(0, 1, len(t)), 'low', damp, 1) * np.exp(-t * 6.6 / d) * np.clip(t * 90, 0, 1); ir = filt(ir, 'high', 160, 1); ir /= np.sqrt(np.sum(ir ** 2)); y = fftconvolve(x[c], ir); n = x.shape[1]
        if wrap: z = y[:n].copy(); tail = y[n:]; k = min(n, len(tail)); z[:k] += tail[:k]; y = z
        o.append(y)
    return np.stack(o)


def save(name, x, q=3):
    """音をoggで保存します。"""
    x = np.atleast_2d(x); p = OUT / f'{name}.ogg'; p.parent.mkdir(parents=True, exist_ok=True); d = (np.clip(x, -1, 1).T * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', str(x.shape[0]), '-i', '-', '-c:a', 'libvorbis', '-q:a', str(q), '-map_metadata', '-1', str(p)], input=d, check=True)


def balance(y, low=-5.5, high=-10.5):
    """低音と高音の量をそろえます。low と high は、全体に対する割合(dB)の目標です。"""
    n = y.shape[1]; Y = np.fft.rfft(y, axis=1); f = np.fft.rfftfreq(n, 1 / SR); wl = 1 / (1 + (f / 125) ** 6); wh = 1 - 1 / (1 + (f / 1700) ** 4); wm = np.clip(1 - wl - wh, 0, 1); p = lambda w: np.sum(np.abs(Y * w) ** 2)
    L, H = 10 ** (low / 10), 10 ** (high / 10); m = p(wm) / (1 - L - H); kl = np.clip(np.sqrt(L * m / p(wl)), .2, 1.4); kh = np.clip(np.sqrt(H * m / p(wh)), .7, 3)
    return np.fft.irfft(Y * (wm + wl * kl + wh * kh), n, axis=1)


# ---- 曲 ----
IN = [0, 1, 5, 7, 8]        # 都節(半音を含む、日本の短い音階)
YO = [0, 2, 5, 7, 9]        # 律(明るい五音)
MIN = [0, 3, 5, 7, 10]      # 短い五音
MAJ = [0, 2, 4, 7, 9]       # 長い五音
# 全曲に共通の主題です。始まりの音に戻ってくる「輪」の形をしています。(拍, 長さ, 音階の番号)
THEME = [(0, 1.5, 0), (1.5, .5, 2), (2, 1, 3), (3, 1, 4), (4, 2, 5), (6, 1, 4), (7, 1, 3), (8, 1.5, 4), (9.5, .5, 3), (10, 1, 2), (11, 1, 1), (12, 4, 0)]
THEME_B = [(0, 1, 5), (1, 1, 6), (2, 2, 7), (4, 1, 6), (5, 1, 5), (6, 2, 4), (8, 1, 5), (9, 1, 4), (10, 1, 3), (11, 1, 2), (12, 1, 3), (13, 3, 0)]


class Song:
    """1曲を、小節の格子の上に組み立てるクラスです。base(基本)と hot(激しい層)を別々に書き出します。"""

    def __init__(self, name, bpm, root, scale, chords, bars=32, seed=1):
        self.name, self.bpm, self.root, self.scale, self.chords, self.bars = name, bpm, root, scale, chords, bars
        self.beat = 60 / bpm; self.n = int(round(bars * 4 * self.beat * SR)); self.dry = {'b': np.zeros((2, self.n)), 'x': np.zeros((2, self.n))}; self.wet = {'b': np.zeros((2, self.n)), 'x': np.zeros((2, self.n))}; self.rg = np.random.default_rng(seed)

    def f(self, deg, octv=0):
        """音階の番号を、周波数に変えます。"""
        k = len(self.scale); s = self.scale[deg % k] + 12 * (deg // k) + 12 * octv
        return self.root * 2 ** (s / 12)

    def chord(self, bar):
        """その小節の和音(主音からの半音の組)を返します。"""
        return self.chords[bar % len(self.chords)]

    def put(self, layer, beat, y, pan=0.0, g=1.0, wet=0.25):
        """音を拍の位置に置きます。曲の終わりを越えた分は、先頭に回します。"""
        y = np.atleast_2d(y); y = np.vstack([y[0] * np.cos((pan + 1) * np.pi / 4), y[0] * np.sin((pan + 1) * np.pi / 4)]) * 1.2 if y.shape[0] == 1 else y; i = int(beat * self.beat * SR) % self.n; L = y.shape[1]
        for buf, k in ((self.dry[layer], g), (self.wet[layer], g * wet)):
            m = min(L, self.n - i); buf[:, i:i + m] += y[:, :m] * k
            if L > m: buf[:, :min(L - m, self.n)] += y[:, m:m + self.n] * k

    def pads(self, layer, make, g, octv=0, wet=0.6, bars=2, frm=0, to=None):
        """和音を、長く伸ばして敷きます。"""
        for b in range(frm, to or self.bars, bars):
            for i, s in enumerate(self.chord(b)): self.put(layer, b * 4, make(self.root * 2 ** ((s + 12 * octv) / 12), bars * 4 * self.beat + 0.35), (i - 1) * 0.35, g, wet)

    def theme(self, layer, make, bar, g, octv=0, wet=0.35, pan=0.0, B=False, orn=0.0):
        """主題を鳴らします。orn は、装飾の音を入れる割合です。"""
        for b, d, k in (THEME_B if B else THEME):
            f = self.f(k, octv); self.put(layer, bar * 4 + b, make(f, d * self.beat), pan, g, wet)
            if orn and self.rg.uniform() < orn and d >= 1: self.put(layer, bar * 4 + b + d - 0.25, make(self.f(k + 1, octv), 0.2 * self.beat), pan, g * 0.6, wet)

    def hits(self, layer, pat, make, g, frm=0, to=None, pan=0.0, wet=0.15, sub=4):
        """16分音符の文字列(x=強い、o=弱い、.=休み)で、打楽器を並べます。"""
        c = {}
        for b in range(frm, to or self.bars):
            p = pat[(b - frm) % len(pat)] if isinstance(pat, list) else pat
            for i, ch in enumerate(p):
                if ch in 'xo':
                    if ch not in c: c[ch] = make(1.0 if ch == 'x' else 0.55)
                    self.put(layer, b * 4 + i * 4 / len(p), c[ch], pan, g * self.rg.uniform(0.9, 1.05), wet)

    def bassline(self, layer, pat, g, octv=-2, cut=520, frm=0, to=None):
        """和音の根音で、低音を刻みます。"""
        for b in range(frm, to or self.bars):
            r = self.chord(b)[0]
            for i, ch in enumerate(pat):
                if ch != '.': self.put(layer, b * 4 + i * 4 / len(pat), bass(self.root * 2 ** ((r + 12 * octv + (12 if ch == '8' else 7 if ch == '5' else 0)) / 12), 4 / len(pat) * self.beat * (1.7 if ch == '-' else 0.92), 1, cut), 0, g, 0.03)

    def arp(self, layer, make, g, order, octv=0, frm=0, to=None, steps=16, wet=0.35, wide=0.5):
        """和音を分けて、くり返し鳴らします。"""
        for b in range(frm, to or self.bars):
            c = self.chord(b); tones = [s + 12 * o for o in range(3) for s in c]
            for i in range(steps): k = order[i % len(order)]; self.put(layer, b * 4 + i * 4 / steps, make(self.root * 2 ** ((tones[k % len(tones)] + 12 * octv) / 12), 4 / steps * self.beat), np.sin(i * 1.7) * wide, g * (1.12 if i % 4 == 0 else 0.85), wet)

    def finish(self, rv=2.6, level=0.15, duck=0.0, hot=True):
        """残響を足し、音量をそろえて保存します。"""
        d = np.ones(self.n)
        if duck: ph = (np.arange(self.n) / SR / self.beat) % 1; d = 1 - duck * np.exp(-ph * 5)
        k = None
        for lay in (['b', 'x'] if hot else ['b']):
            y = self.dry[lay] * (d if lay == 'b' else 1) + reverb(self.wet[lay], rv) * 1.0; y = np.stack([filt(np.concatenate([c[-SR:], c]), 'high', 32, 1)[SR:] for c in y])
            y = balance(y)
            if k is None: k = level / np.sqrt(np.mean(y ** 2))
            g = k if lay == 'b' else level * 1.12 / np.sqrt(np.mean(y ** 2)); y = np.tanh(y * g * 1.25) / 1.12; save(f'bgm/{self.name}{"" if lay == "b" else "_x"}', y, 2)


def chords(*names):
    """和音の名前を、主音からの半音の組に変えます。"""
    T = {'i': (0, 3, 7), 'I': (0, 4, 7), 'VI': (-4, 0, 3), 'VII': (-2, 2, 5), 'iv': (-7, -4, 0), 'III': (3, 7, 10), 'II': (1, 5, 8), 'v': (-5, -2, 2), 'V': (-5, -1, 2), 'IV': (-7, -3, 0), 'vi': (-3, 0, 4), 'ii': (2, 5, 9), 'sus': (0, 5, 7), 'iii': (-8, -5, -1)}
    return [T[n] for n in names]


D3 = 146.83


def song_title():
    """題名: 静かな琴と尺八です。"""
    s = Song('title', 66, D3, IN, chords('i', 'i', 'VI', 'VI', 'iv', 'iv', 'II', 'i'), 16, 3); s.pads('b', lambda f, d: saws(f, d, 5, .006, 900, a=1.2, r=1.2), .34, 0); s.pads('b', lambda f, d: choir(f, d), .2, 0, .8)
    s.theme('b', lambda f, d: koto(f, d, .9, .35), 0, .6, 1, .5, -.2, orn=.4); s.theme('b', lambda f, d: koto(f, d, .9, .35), 4, .5, 1, .5, -.2, orn=.4); s.theme('b', lambda f, d: shaku(f, d), 8, .5, 1, .8, .25, B=True); s.theme('b', lambda f, d: koto(f, d, .8, .3), 12, .5, 1, .5, -.2, orn=.6); s.theme('b', lambda f, d: shaku(f, d), 12, .32, 1, .8, .25)
    s.arp('b', lambda f, d: koto(f, d, .5, .2), .2, [0, 2, 4, 5, 4, 2, 1, 2], 0, steps=8); s.hits('b', ['x.......', '........'], lambda v: taiko(v, 44, 1.4), .42, wet=.7); s.finish(4, .12, hot=False)


def song_town():
    """宵町: 琴と笛の祭り囃子です。"""
    s = Song('town', 100, D3, IN, chords('i', 'i', 'VI', 'VII', 'i', 'iv', 'II', 'i'), 32, 5); K = lambda f, d: koto(f, d, 1, .5); H = lambda f, d: shaku(f, d)
    s.pads('b', lambda f, d: saws(f, d, 5, .006, 1000, a=.8, r=.8), .24); s.arp('b', lambda f, d: koto(f, d, .7, .4), .3, [0, 3, 5, 3, 1, 4, 5, 4], 0, steps=8)
    for b in (0, 4, 16, 20): s.theme('b', K, b, .62, 1, .35, -.15, orn=.45)
    for b in (8, 24): s.theme('b', H, b, .5, 1, .6, .2, B=True); s.theme('b', H, b + 4, .5, 1, .6, .2)
    s.hits('b', ['x.....o.x.......', 'x.....o.x...o...'], taiko, .4, wet=.25); s.hits('b', '..x...x...x.x.x.', shime, .16, pan=.35); s.bassline('b', '0..0....0..0..5.', .3)
    s.hits('x', ['x..x..x.x..x.oxo', 'x..x..x.xx.x.xxx'], taiko, .62, wet=.2); s.hits('x', 'xoxxoxxoxoxxoxxx', shime, .34, pan=.3); s.hits('x', '....x.......x...', snare, .4); s.bassline('x', '0.00.0.00.00.05.', .42, cut=760)
    for b in range(0, 32, 4): s.theme('x', lambda f, d: shamisen(f, min(d, .5)), b, .5, 1, .2, .25, B=b % 16 >= 8)
    s.arp('x', lambda f, d: shamisen(f, d, .8), .26, [0, 0, 2, 0, 3, 0, 2, 1], 0, steps=16, wet=.12); s.finish(2.2, .13)


def song_city():
    """摩天都: 電子の低音に、三味線を重ねます。"""
    s = Song('city', 120, D3 * 2 ** (-1 / 12), MIN, chords('i', 'i', 'VI', 'VI', 'III', 'III', 'VII', 'VII'), 32, 7); s.pads('b', lambda f, d: saws(f, d, 7, .012, 1700, a=.3, r=.5), .3); s.arp('b', lambda f, d: pluck(f, d, 1, 1900), .32, [0, 2, 4, 2, 5, 4, 2, 1], 1); s.bassline('b', '0.0.0.0.0.0.0.8.', .38, cut=600)
    s.hits('b', 'x...x...x...x...', kick, .42, wet=.03); s.hits('b', '..x...x...x...x.', hat, .5, pan=.3)
    for b in (0, 8, 16, 24): s.theme('b', lambda f, d: koto(f, d, 1, .8), b, .48, 1, .35, -.2, B=b == 16)
    for b in (12, 28): s.theme('b', lambda f, d: shaku(f, d), b, .42, 1, .6, .2, B=True)
    s.hits('x', 'x...x...x...x.x.', kick, .62, wet=.02); s.hits('x', '....x.......x..o', snare, .6, wet=.2); s.hits('x', 'xoxoxoxoxoxoxoxo', hat, .55, pan=-.25); s.bassline('x', '0080008000800580', .5, cut=1100); s.hits('x', ['x.....x...x.....', 'x.....x...x.x.xx'], taiko, .42)
    s.arp('x', lambda f, d: pluck(f, d, 1, 3800), .3, [0, 3, 6, 3, 1, 4, 7, 4], 1, wide=.8)
    for b in range(0, 32, 4): s.theme('x', lambda f, d: shamisen(f, min(d, .6)), b, .55, 1, .2, .2, B=b % 16 >= 8)
    s.finish(1.9, .135, .35)


def song_isles():
    """群島: 明るい五音と、大きな太鼓の航海です。"""
    s = Song('isles', 108, D3 * 2 ** (3 / 12), YO, chords('sus', 'IV', 'VII', 'sus', 'I', 'IV', 'ii', 'V'), 32, 9); s.pads('b', lambda f, d: saws(f, d, 6, .007, 1500, a=.5, r=.6), .3, 0, bars=1); s.arp('b', lambda f, d: bell(f, d, .7, 4, .8), .34, [0, 2, 4, 5, 4, 2], 0, steps=12); s.hits('b', ['x..x..x..x..', 'x..x..x..xxx'], taiko, .4); s.hits('b', 'x.ox.ox.ox.o', shime, .13, pan=.3); s.bassline('b', '0..0..5..0..', .34)
    for b in (0, 4, 16, 20): s.theme('b', lambda f, d: shaku(f, d), b, .55, 1, .55, .1, B=b in (4, 20))
    for b in (8, 12, 24, 28): s.theme('b', lambda f, d: koto(f, d, 1, .55), b, .55, 1, .4, -.15, B=b in (12, 28), orn=.4)
    s.hits('x', ['x.xx.xx.xx.x', 'x.xx.xx.xxxx'], taiko, .62); s.hits('x', 'xooxooxooxoo', shime, .32, pan=.3); s.hits('x', '...x.....x..', snare, .42); s.bassline('x', '0.00.05.00.0', .46, cut=800); s.pads('x', lambda f, d: choir(f, d), .4, 0, .6, 1)
    for b in range(0, 32, 4): s.theme('x', lambda f, d: saws(f, d + .1, 5, .006, 3400, a=.04, r=.15), b, .32, 1, .4, B=b % 8 == 4)
    s.finish(2.6, .135)


def song_orbit():
    """天蓋: 無重力の鈴と、ゆっくりした拍です。"""
    s = Song('orbit', 92, D3 * 2 ** (-2 / 12), MIN, chords('i', 'i', 'III', 'III', 'VI', 'VI', 'VII', 'v'), 32, 11); s.pads('b', lambda f, d: saws(f, d, 7, .01, 1300, a=1, r=1), .34); s.pads('b', lambda f, d: choir(f, d), .2, 1, .9); s.arp('b', lambda f, d: bell(f, d, .7, 3, 1.1), .3, [0, 4, 2, 5, 3, 7, 5, 4], 1, steps=8, wet=.7, wide=.9); s.bassline('b', '0-......5.......', .4, cut=300); s.hits('b', 'x.........x.....', kick, .4)
    for b in (0, 8, 16, 24): s.theme('b', lambda f, d: bell(f, d, 1, 2, 1.4), b, .55, 2, .7, -.2)
    for b in (4, 12, 20, 28): s.theme('b', lambda f, d: shaku(f, d), b, .42, 1, .8, .2, B=True)
    s.hits('x', ['x..x..x...x..x..', 'x..x..x...x.xx.x'], kick, .62); s.hits('x', '....x..o.o..x...', snare, .55, wet=.3); s.hits('x', 'xoxoxoxoxoxoxxxo', hat, .5, pan=.25); s.bassline('x', '0..0..0.0..08.5.', .5, cut=900); s.arp('x', lambda f, d: pluck(f, d, 1, 3000), .34, [0, 3, 5, 7, 5, 3, 4, 2], 1, wide=.9)
    for b in range(0, 32, 4): s.theme('x', lambda f, d: koto(f, d, 1, .9), b, .55, 1, .35, B=b % 8 == 4)
    s.finish(3.6, .13)


def song_solar():
    """日輪: 弦の刻みと合唱の、大きな行進です。"""
    s = Song('solar', 132, D3, IN, chords('i', 'i', 'II', 'II', 'VI', 'VII', 'II', 'i'), 32, 13); S = lambda f, d: saws(f, min(d, .16), 5, .005, 3200, a=.008, r=.08); s.arp('b', S, .5, [0, 0, 2, 0, 1, 0, 2, 3], 0, steps=8, wet=.3); s.pads('b', lambda f, d: choir(f, d), .5, 0, .7); s.pads('b', lambda f, d: saws(f, d, 5, .006, 900, a=.4, r=.6), .24, -1); s.hits('b', ['x.....x.....x...', 'x.....x...x.x.x.'], taiko, .5); s.bassline('b', '0...0...0...0.5.', .36)
    for b in (0, 8, 16, 24): s.theme('b', lambda f, d: saws(f, d + .12, 6, .007, 2600, a=.06, r=.2), b, .44, 1, .5)
    for b in (4, 12, 20, 28): s.theme('b', lambda f, d: koto(f, d, 1, .7), b, .6, 1, .4, B=True, orn=.3)
    s.hits('x', ['x..x..x.x..x..x.', 'x..x..x.x.xxx.xx'], taiko, .7); s.hits('x', 'xoxoxxoxoxoxxxox', shime, .34, pan=.3); s.hits('x', '....x.......x...', snare, .5); s.arp('x', S, .55, [0, 2, 3, 2, 4, 3, 2, 1], 1, steps=16, wet=.25); s.bassline('x', '00.000.000.00055', .5, cut=1000)
    for b in range(0, 32, 4): s.theme('x', lambda f, d: saws(f, d + .1, 7, .009, 4600, a=.03, r=.14), b, .4, 1, .4, B=b % 8 == 4)
    s.finish(3, .14)


def song_galaxy():
    """銀漢: 星の粒のような分散和音と、合唱です。"""
    s = Song('galaxy', 112, D3 * 2 ** (5 / 12), MAJ, chords('vi', 'vi', 'IV', 'IV', 'I', 'I', 'V', 'iii'), 32, 15); s.pads('b', lambda f, d: choir(f, d), .5, 0, .9); s.pads('b', lambda f, d: saws(f, d, 7, .01, 1500, a=.9, r=.9), .28); s.arp('b', lambda f, d: bell(f, d, .7, 2, .9), .3, [0, 2, 4, 6, 8, 6, 4, 2, 1, 3, 5, 7, 5, 3, 1, 4], 1, wet=.6, wide=.95); s.bassline('b', '0-......0-....5.', .38, cut=360); s.hits('b', 'x.......x.......', kick, .38)
    for b in (0, 8, 16, 24): s.theme('b', lambda f, d: koto(f, d, 1, .5), b, .55, 1, .6, -.1, orn=.3)
    for b in (4, 12, 20, 28): s.theme('b', lambda f, d: shaku(f, d), b, .46, 1, .8, .2, B=True)
    s.hits('x', ['x.....x...x.....', 'x.....x...x..x..'], kick, .62); s.hits('x', '....x.......x.oo', snare, .55, wet=.3); s.hits('x', 'xoxoxoxoxoxoxoxo', hat, .5); s.hits('x', ['x.....x.....x...', 'x..x..x..x..xxxx'], taiko, .45); s.bassline('x', '0.0.0.0.0.0.0.58', .5, cut=900); s.arp('x', lambda f, d: pluck(f, d, 1, 4200), .34, [0, 4, 7, 4, 2, 5, 8, 5], 1, wide=.9)
    for b in range(0, 32, 4): s.theme('x', lambda f, d: saws(f, d + .15, 7, .01, 4200, a=.05, r=.2), b, .36, 1, .5, B=b % 8 == 4)
    s.finish(4, .135, .15)


def song_cosmos():
    """果て: これまでの楽器がすべて集まる、最後の曲です。"""
    s = Song('cosmos', 140, D3, IN, chords('i', 'i', 'VI', 'VI', 'iv', 'iv', 'II', 'V'), 32, 17); S = lambda f, d: saws(f, min(d, .15), 5, .005, 3600, a=.006, r=.07); s.pads('b', lambda f, d: choir(f, d), .55, 0, .8); s.arp('b', S, .42, [0, 2, 3, 2, 4, 2, 3, 1], 0, wet=.25); s.arp('b', lambda f, d: bell(f, d, .6, 3, 1), .2, [0, 4, 7, 5], 2, steps=8, wet=.7); s.hits('b', ['x..x..x.x..x..x.', 'x..x..x.x.x.xxxx'], taiko, .5); s.bassline('b', '0.0.0.0.0.0.0.5.', .4, cut=640)
    for b in (0, 8, 16, 24): s.theme('b', lambda f, d: koto(f, d, 1, .8), b, .6, 1, .4, -.15); s.theme('b', lambda f, d: saws(f, d + .1, 5, .006, 2400, a=.05, r=.2), b, .24, 1, .5)
    for b in (4, 12, 20, 28): s.theme('b', lambda f, d: shaku(f, d), b, .55, 1, .6, .2, B=True)
    s.hits('x', 'x...x...x...x...', kick, .6); s.hits('x', '....x.......x..o', snare, .6, wet=.25); s.hits('x', 'xoxxoxxoxoxxoxxx', shime, .34, pan=.35); s.hits('x', ['x.xx..x.x.xx..x.', 'x.xx..x.xxxxxxxx'], taiko, .6); s.bassline('x', '0008000800080058', .55, cut=1200); s.arp('x', lambda f, d: pluck(f, d, 1, 4200), .28, [0, 3, 6, 4, 7, 5, 3, 1], 1, wide=.95)
    for b in range(0, 32, 4): s.theme('x', lambda f, d: saws(f, d + .1, 7, .01, 5200, a=.03, r=.15), b, .4, 1, .45, B=b % 8 == 4); s.theme('x', lambda f, d: shamisen(f, min(d, .5)), b, .4, 2, .2, .3, B=b % 8 == 4)
    s.finish(3, .145, .2)


def song_ending():
    """終わり: 主題を、明るい音階で歌い直します。"""
    s = Song('ending', 76, D3, MAJ, chords('I', 'V', 'vi', 'iii', 'IV', 'I', 'IV', 'V'), 32, 19); s.pads('b', lambda f, d: saws(f, d, 7, .008, 1500, a=.6, r=.7), .34, 0, bars=1); s.pads('b', lambda f, d: choir(f, d), .36, 0, .9, 1, 8); s.arp('b', lambda f, d: koto(f, d, .7, .35), .32, [0, 2, 4, 5, 4, 2, 3, 1], 0, steps=8, wet=.5); s.bassline('b', '0-......0-......', .32, cut=320, frm=4)
    for b in (0, 8, 16, 24): s.theme('b', lambda f, d: koto(f, d, 1, .5), b, .62, 1, .5, -.1, orn=.3)
    for b in (4, 12, 20, 28): s.theme('b', lambda f, d: shaku(f, d), b, .55, 1, .8, .15, B=True)
    for b in (16, 24): s.theme('b', lambda f, d: saws(f, d + .2, 6, .007, 2600, a=.1, r=.3), b, .32, 1, .6)
    s.hits('b', ['x...............', 'x.......x...x...'], lambda v: taiko(v, 46, 1.3), .42, 8, wet=.5); s.finish(4, .13, hot=False)


# ---- 効果音 ----
def st(x):
    """左右に同じ音を並べます。"""
    return np.stack([x, x])


def room(x, d=1.2, k=0.3, pad=None):
    """音に短い余韻を足します。"""
    x = x if x.ndim == 2 else st(x); n = int((pad if pad is not None else d) * SR); x = np.concatenate([x, np.zeros((2, n))], 1); y = x + reverb(x, d, wrap=False)[:, :x.shape[1]] * k; y[:, -int(.05 * SR):] *= np.linspace(1, 0, int(.05 * SR)); return y


def mix(*a):
    """始まりの時刻を指定して、音を重ねます。引数は (音, 開始秒, 音量) です。"""
    n = max(len(x) + int(t * SR) for x, t, _ in a); o = np.zeros(n)
    k = int(.006 * SR); fade = np.linspace(1, 0, k)  # 部品の終わりで「プチ」と鳴らないように、短く消します
    for x, t, g in a: i = int(t * SR); x = x * g; x[-k:] *= fade; o[i:i + len(x)] += x
    return o


def loud(y):
    """いちばん大きい所(50ミリ秒の平均)の大きさを返します。"""
    k = int(.05 * SR); e = np.mean(y ** 2, axis=0); return np.sqrt(np.max(np.convolve(e, np.ones(k) / k, 'same')) + 1e-12)


def presence(y, gap=-7.0):
    """小さなスピーカーでも手応えが残るように、低い音に中くらいの高さの成分を足します。

    ノートPCなどは、およそ200Hzより下をほとんど鳴らせません。220Hzより上の大きさが、全体より gap(dB)以上小さいときだけ、
    まず元からある成分を持ち上げ(最大で約8dB)、足りない分は、低音をひずませて作った倍音で補います。
    """
    want = loud(y) * 10 ** (gap / 20); hi = np.stack([filt(c, 'high', 220, 4) for c in y]); h = loud(hi)
    if h >= want: return y
    g = min(2.5, want / h); y = y + hi * (g - 1); rest = want ** 2 - (h * g) ** 2
    if rest > 0:
        low = np.stack([filt(c, 'low', 220, 2) for c in y]); d = low / (np.max(np.abs(low)) + 1e-9); d = np.tanh(d * 5 + .35) - np.tanh(.35)
        d = np.stack([filt(filt(c, 'high', 220, 4), 'low', 2600, 2) for c in d]); y = y + d * (np.sqrt(rest) / loud(d))
    return y


def whoosh(d, f0, f1, seed=1, peak=.35):
    """風を切る音です。高さが f0 から f1 へ動きます。"""
    n = noise(d, seed); t = t_(d); out = np.zeros(len(t)); K = 14; hop = len(t) // K + 1
    w = np.zeros(len(t))
    for i in range(K + 1):
        f = f0 * (f1 / f0) ** (i / K); c = i * hop; win = np.clip(1 - np.abs(np.arange(len(t)) - c) / hop, 0, 1); out += filt(n, 'band', [f * .7, f * 1.45], 1) * win; w += win
    p = peak * d; e = np.where(t < p, (t / p) ** 1.6, np.exp(-(t - p) / (d - p) * 4.2)); return out / np.maximum(w, .01) * e


def sfx():
    """すべての効果音を、名前と音の組で返します。"""
    T, S = {}, lambda f, d=.5, v=1: koto(f, d, v, .8)
    D5 = 587.33; sc = lambda k, b=D5: b * 2 ** (([0, 1, 5, 7, 8][k % 5] + 12 * (k // 5)) / 12)
    T['ui_move'] = room(shime(.5)[:4000] * .6, .2, .15); T['ui_ok'] = room(mix((S(sc(0)), 0, .7), (S(sc(3)), .06, .7)), .8, .3)
    T['start'] = room(mix((taiko(1, 50, 1.2), 0, 1), (S(sc(0, 293)), .02, .6), (S(sc(3, 293)), .12, .6), (S(sc(5, 293)), .22, .8), (whoosh(1.3, 300, 2600, 3), 0, .5)), 2, .45)
    T['close'] = room(mix((whoosh(.42, 500, 5200, 2, .22), 0, .75), (sweep(120, 330, .3, 1) * np.exp(-t_(.3) * 9), 0, .45), (bell(880, .3, 1, 2.76, 2.6), .05, .5), (taiko(.8, 74, .4), .06, .7)), .9, .28)
    T['devour'] = room(mix((sweep(260, 44, .5, 1.6) * np.exp(-t_(.5) * 6), 0, .95), (filt(noise(.4, 5), 'low', 900) * np.exp(-t_(.4) * 11), 0, .7), (whoosh(.5, 2600, 260, 6, .1), 0, .55), (taiko(1, 52, .7), .02, .7)), .9, .25)
    T['chime'] = room(mix((bell(sc(5), .5, 1, 2, 1.3), 0, 1), (S(sc(5), .5), 0, .5)), 1.2, .4)
    T['tail'] = room(mix((whoosh(.9, 260, 4800, 8, .4), 0, .8), *[(S(sc(k)), .05 + k * .055, .55) for k in range(7)], (bell(sc(10), 1.2, 1, 2, 1.6), .42, .7), (taiko(1, 46, 1.2), .4, .9)), 2, .45)
    T['huge'] = room(mix((taiko(1, 38, 1.6), 0, 1.1), (filt(noise(1.2, 9), 'low', 420) * np.exp(-t_(1.2) * 4), 0, .9), (sweep(200, 30, 1.3, 1.2) * np.exp(-t_(1.3) * 3), 0, .8), (choir(sc(0, 293), 1.4)[0], 0, .7)), 2.4, .4)
    T['bite'] = room(mix((sweep(780, 1500, .07, .6) * np.exp(-t_(.07) * 40), 0, .6), (filt(noise(.05, 3), 'band', [1200, 5000]) * np.exp(-t_(.05) * 80), 0, .5)), .25, .15)
    T['kill'] = room(mix((filt(noise(.3, 11), 'band', [500, 5200]) * np.exp(-t_(.3) * 20), 0, .8), (sweep(900, 120, .25, 2) * np.exp(-t_(.25) * 14), 0, .7), (bell(1318, .2, .6, 1.41, 3), 0, .4)), .5, .22)
    T['crack'] = room(mix(*[(filt(noise(.09, 20 + i), 'band', [700 + i * 260, 4600]) * np.exp(-t_(.09) * 60), i * .027 + (i % 2) * .012, .9 - i * .1) for i in range(6)], (taiko(.5, 90, .3), 0, .6)), .4, .16)
    T['block'] = room(mix((bell(1760, .15, .8, 1.4, 1.6)[:9000], 0, .7), (filt(noise(.05, 4), 'high', 3000) * np.exp(-t_(.05) * 90), 0, .6)), .4, .2); T['bolt'] = room(mix((filt(noise(.7, 13), 'high', 900) * np.exp(-t_(.7) * 8) * (.5 + .5 * np.sign(np.sin(t_(.7) * 520 + 9 * noise(.7, 2)))), 0, .9), (filt(noise(.9, 14), 'low', 300) * np.exp(-t_(.9) * 5), .02, 1.2)), 1.4, .3)
    T['frost'] = room(mix(*[(bell(1900 + 420 * ((i * 7) % 5), .3, .6, 3.3, 1.6), i * .03, .5) for i in range(8)], (whoosh(.7, 5000, 1800, 15, .15), 0, .6)), 1.4, .4); T['meteor'] = room(mix((taiko(1, 42, 1.1), 0, 1), (filt(noise(.9, 16), 'low', 1200) * np.exp(-t_(.9) * 6), 0, 1)), 1.4, .3)
    T['boom'] = room(mix((taiko(1, 60, .7), 0, .9), (filt(noise(.6, 17), 'low', 1900) * np.exp(-t_(.6) * 8), 0, .9)), .9, .25); T['shadow'] = room(mix((whoosh(.5, 1600, 300, 18, .5), 0, .8), (sweep(330, 165, .5, 1) * env(int(.5 * SR), .1, .3), 0, .35)), .9, .4)
    T['warn'] = room(mix(*[(np.sin(2 * np.pi * 740 * t_(.09)) * env(int(.09 * SR), .004, .05) + .4 * np.sin(2 * np.pi * 1110 * t_(.09)) * env(int(.09 * SR), .004, .05), i * .13, .5) for i in range(2)]), .3, .2)
    b = saws(98, 1.1, 5, .02, 5200, a=.04, r=.3)[0]; T['beam'] = room(mix((b * (1 + .4 * np.sin(t_(1.1) * 170)), 0, .8), (whoosh(1.1, 900, 3600, 19, .1), 0, .6)), .9, .25); T['stomp'] = room(mix((taiko(1, 36, 1.4), 0, 1.2), (filt(noise(.5, 20), 'low', 700) * np.exp(-t_(.5) * 9), 0, .9)), 1.5, .35)
    # 咆哮: 喉の震えのある低い声が開き、息が噴き出します
    v = saws(82, .8, 7, .03, 1500, a=.03, r=.35)[0]; v = v * (.6 + .4 * np.sin(2 * np.pi * 31 * np.arange(len(v)) / SR))
    T['roar'] = room(mix((v, 0, .9), (sweep(150, 62, .7, 1.1) * np.exp(-t_(.7) * 4), 0, .8), (whoosh(.7, 420, 3400, 47, .18), 0, .8), (taiko(1, 46, .8), 0, .7)), 1.1, .3)
    T['heal'] = room(mix(*[(bell(D5 * 2 ** (k / 12), .6, .8, 2, .8), i * .08, .6) for i, k in enumerate((0, 4, 7, 12))]), 1.5, .45); T['treasure'] = room(mix(*[(bell(D5 * 2 ** (k / 12), .8, .9, 3, 1.4), i * .06, .5) for i, k in enumerate((0, 4, 7, 11, 14, 16, 19, 24))], (taiko(.8, 55, .8), 0, .7)), 2, .45); T['gold'] = room(mix(*[(bell(D5 * 2 ** (k / 12), .5, .7, 3, 1.2), i * .12, .6) for i, k in enumerate((12, 7, 12, 16))]), 1.2, .4)
    T['hurt'] = room(mix((sweep(420, 70, .55, 1.6) * np.exp(-t_(.55) * 6), 0, .9), (filt(noise(.4, 21), 'band', [250, 2400]) * np.exp(-t_(.4) * 13), 0, 1), (taiko(1, 48, .8), 0, .8), (np.sin(2 * np.pi * 311 * t_(.4)) * np.sin(2 * np.pi * 329 * t_(.4)) * np.exp(-t_(.4) * 9), 0, .5)), 1.1, .3)
    T['dead'] = room(mix((taiko(1, 32, 2.4), 0, 1.1), (sweep(330, 36, 2.6, .8) * np.exp(-t_(2.6) * 1.6), 0, .7), (choir(146.8, 2.4)[0], .1, .8), (choir(155.6, 2.2)[1], .3, .6)), 3, .5); T['boss'] = room(mix((taiko(1, 38, 1.6), 0, 1), (taiko(1, 38, 1.6), .42, 1), (taiko(1, 30, 2), .84, 1.2), (choir(146.8, 2.2)[0], .8, .9), (choir(155.6, 2.2)[1], .84, .8), (saws(73.4, 2.4, 7, .02, 1400, a=.02, r=1)[0], .84, .9)), 3, .5)
    T['bosshit'] = room(mix((taiko(1, 44, 1.1), 0, 1), (filt(noise(.5, 23), 'band', [300, 5200]) * np.exp(-t_(.5) * 9), 0, .9), (bell(440, 1, 1, 1.41, 4), 0, .6)), 1.6, .4); T['bossdead'] = room(mix((taiko(1, 30, 2.6), 0, 1.2), (filt(noise(2.4, 24), 'low', 800) * np.exp(-t_(2.4) * 2.2), 0, 1), (sweep(260, 26, 2.4, .9) * np.exp(-t_(2.4) * 1.6), 0, .9), *[(S(sc(k, 293)), .5 + k * .07, .5) for k in range(10)], (choir(293.6, 2)[0], .7, .7)), 3.4, .5)
    up = lambda d: whoosh(d, 180, 5200, 25, .82); T['ascend'] = room(mix((up(5.2), .4, .9), (sweep(60, 420, 5.2, .25) * env(int(5.2 * SR), 2.4, 1.2), .3, .4), *[(S(sc(i % 5 + 5 * (i // 7), 220), .4), .6 + i * .17, .3 + i * .012) for i in range(27)], (choir(146.8, 3.4)[0], 2.4, .8), (choir(220, 3.2)[1], 2.8, .8), (taiko(1, 34, 2), 5.7, 1.1), (bell(D5, 1.5, 1, 2, 1.5), 5.7, .5)), 3, .5)
    T['levelup'] = room(mix(*[(S(sc(k, 440)), i * .06, .6) for i, k in enumerate((0, 2, 3, 5))], (bell(880, .8, .8, 2, 1), .2, .5)), 1.4, .4); T['chosen'] = room(mix((taiko(.9, 58, .8), 0, .9), (S(sc(0, 293)), 0, .7), (S(sc(3, 293)), .03, .7), (S(sc(5, 293)), .06, .7), (whoosh(.6, 700, 4000, 26, .2), 0, .4)), 1.4, .4)
    T['evolve'] = room(mix((up(.9), 0, .7), (taiko(1, 36, 2), .75, 1.2), *[(S(sc(k, 293)), .75 + i * .045, .55) for i, k in enumerate((0, 2, 3, 5, 7, 8, 10))], (choir(293.6, 1.8)[0], .75, .9), (choir(440, 1.8)[1], .75, .7)), 2.8, .5); T['mile'] = room(mix((bell(sc(3), .8, .8, 2, 1), 0, .6), (bell(sc(5), .8, .8, 2, 1), .1, .6)), 1.6, .5)
    T['bigbang'] = room(mix((sweep(30, 900, 2.6, .12) * env(int(2.6 * SR), 2.2, .05), 0, .4), (whoosh(2.7, 140, 7000, 27, .96), 0, .9), (taiko(1, 28, 3.4), 2.62, 1.5), (filt(noise(4, 28), 'low', 700) * np.exp(-t_(4) * 1.1), 2.62, 1.3), *[(choir(f, 4.2)[i % 2], 2.62, .7) for i, f in enumerate((146.8, 220, 293.6, 369.9, 440))]), 4, .6)
    # 界の龍の技です。art_ は出た瞬間、arthit_ は当たる(喰う)瞬間の音です
    T['art_okuribi'] = room(mix(*[(bell(620 * k, .7, .7, 1.5, 1.1), i * .09, .5) for i, k in enumerate((1, 1.19, .94))], (whoosh(1.1, 700, 1900, 31, .5), 0, .5), (choir(311, 1)[0], .05, .35)), 1.6, .5)
    T['arthit_okuribi'] = room(mix((whoosh(.45, 1800, 420, 32, .12), 0, .8), (bell(930, .4, .8, 1.5, 1.6), 0, .5), (sweep(520, 160, .3, 1.4) * np.exp(-t_(.3) * 9), 0, .5)), .9, .35)
    # 轟雷: 空気がはぜる音が高まり、裂ける音のすぐあとに、腹に響く雷鳴が転がります
    zap = filt(noise(1.2, 33), 'high', 2200) * (noise(1.2, 41) > 1.1) * env(int(1.2 * SR), 1, .15)
    buzz = filt(np.sign(np.sin(2 * np.pi * 60 * t_(1.2))), 'low', 1800) * env(int(1.2 * SR), .9, .2)
    T['art_ikazuchi'] = room(mix((zap, 0, .8), (buzz, 0, .5), (sweep(52, 130, 1.2, .7) * env(int(1.2 * SR), .9, .2), 0, .6)), .9, .28)
    crackle = filt(noise(.35, 42), 'high', 1500) * np.exp(-t_(.35) * 13) * (.35 + .65 * (np.abs(noise(.35, 43)) > .8))
    T['arthit_ikazuchi'] = room(mix((crackle, 0, 1.3), (filt(noise(.12, 44), 'band', [600, 7000]) * np.exp(-t_(.12) * 40), .015, 1.1), (filt(noise(1.9, 45), 'low', 260) * np.exp(-t_(1.9) * 2.3) * (.6 + .4 * np.sin(t_(1.9) * 23)), .04, 1.6), (taiko(1, 38, 1.3), .02, 1.1)), 1.7, .34)
    T['art_oshio'] = room(mix((filt(noise(1.9, 34), 'low', 1500) * env(int(1.9 * SR), .7, .9), 0, .9), (whoosh(1.8, 260, 2600, 35, .55), 0, .8), (sweep(60, 110, 1.6, .5) * env(int(1.6 * SR), .5, .7), 0, .5)), 1.6, .4)
    T['arthit_oshio'] = room(mix((filt(noise(.9, 36), 'band', [400, 4200]) * np.exp(-t_(.9) * 5), 0, 1), (taiko(.8, 44, .9), 0, .6)), 1, .3)
    T['art_seiza'] = room(mix(*[(bell(D5 * 2 ** (k / 12), .9, .7, 3, .9), i * .2, .5) for i, k in enumerate((12, 19, 14, 21, 17, 24))]), 1.8, .5)
    T['arthit_seiza'] = room(mix((bell(D5 * 4, 1, .8, 2.76, 1.6), 0, .5), (S(sc(5, 587)), 0, .5), (whoosh(.6, 6000, 900, 37, .08), 0, .7), (taiko(.8, 60, .8), 0, .7)), 1.8, .45)
    T['art_koen'] = room(mix((filt(noise(1.2, 38), 'low', 500) * env(int(1.2 * SR), .6, .4), 0, 1), (sweep(48, 95, 1.2, .7) * env(int(1.2 * SR), .6, .3), 0, .7), (filt(noise(.9, 39), 'high', 2600) * (noise(.9, 40) > 1.4), .1, .5)), .9, .3)
    T['arthit_koen'] = room(mix((whoosh(.8, 300, 2400, 41, .16), 0, 1), (filt(noise(.8, 42), 'low', 1300) * np.exp(-t_(.8) * 5), 0, 1), (taiko(1, 50, .9), 0, .9)), 1.2, .3)
    T['art_shoku'] = room(mix((sweep(220, 41, 1.8, .8) * env(int(1.8 * SR), .3, .8), 0, .9), (choir(110, 1.8)[0], 0, .6), (choir(116.5, 1.8)[1], .1, .5), (whoosh(1.7, 3000, 200, 43, .7), 0, .5)), 1.8, .5)
    T['arthit_shoku'] = room(mix((whoosh(.35, 300, 3800, 44, .92), 0, .8), (taiko(1, 30, 1.8), .3, 1.3), (sweep(180, 28, 1.1, 1.3) * np.exp(-t_(1.1) * 3.4), .3, .9)), 1.8, .45)
    hush = np.sin(2 * np.pi * 1244 * t_(1.4)) * np.sin(2 * np.pi * 7 * t_(1.4)) ** 2 * env(int(1.4 * SR), .9, .1)
    T['art_mu'] = room(mix((hush, 0, .45), (whoosh(1.5, 5200, 5600, 45, .9), 0, .45), (choir(233, 1.4)[0], 0, .4)), .5, .2)
    T['arthit_mu'] = room(mix((sweep(2400, 60, .16, 2.2) * np.exp(-t_(.16) * 12), 0, .9), (taiko(1, 26, 2), .05, 1.2), (choir(155.6, 1.4)[1], .1, .5)), 2.2, .5)
    return T


LOUD = {'bite': .3, 'ui_move': .22, 'block': .35, 'warn': .4, 'ui_ok': .4, 'chime': .5}


def master(y):
    """音量をそろえ、小さなスピーカーでも聞こえるまで presence をくり返します。頂点は .88 まで、大きさは -5dB までに抑えます。"""
    for _ in range(5):
        y = np.tanh(y / np.max(np.abs(y)) * 1.3) / np.tanh(1.3) * .9; z = presence(y)
        if z is y: break
        y = z
    return y * min(.88 / np.max(np.abs(y)), 10 ** (-5 / 20) / loud(y))


def do_sfx():
    """効果音を、すべて書き出します。"""
    for k, y in sfx().items(): save(f'sfx/{k}', master(y) * (.6 + .4 * LOUD.get(k, 1)), 3)
    return 'sfx'


JOBS = {'sfx': do_sfx, **{k[5:]: v for k, v in list(globals().items()) if k.startswith('song_')}}


def run(k):
    """1つの仕事を実行します。"""
    JOBS[k](); return k


if __name__ == '__main__':
    names = sys.argv[1:] or list(JOBS)
    with ProcessPoolExecutor(4) as ex:
        for k in ex.map(run, names): print('できました:', k)
