"""撮った連番の画像と音の記録から、トレーラーの動画を作ります。
使い方: python3 tools/trailer_edit.py 撮影先 字幕の場所 出力.mp4
映像は「出力.video.mp4」に残します。すでにある場合は作り直さず、音だけを差し替えます。
映像はカットごとの連番をつなぎ、効果音はゲーム内で鳴った時刻どおりに置き、BGM はゲームの曲を拍に合わせてつなぎます。"""
import json, subprocess, sys, tempfile
from pathlib import Path
import numpy as np, soundfile as sf

SR = 48000; ROOT = Path(__file__).resolve().parent.parent; AUD = ROOT / 'public/audio'


class Mixer:
    """音を1本の時間軸に重ねるクラスです。"""

    def __init__(self, sec):
        """sec: 全体の秒数です。効果音用と曲用の、2つの入れ物を作ります。"""
        self.n = int(sec * SR); self.sfx = np.zeros((self.n, 2)); self.bgm = np.zeros((self.n, 2)); self.cache = {}
        v = AUD / 'volumes.json'; self.vol = json.loads(v.read_text()) if v.exists() else {}

    def load(self, k):
        """k(例 'sfx/close')を読み、48kHz のステレオで返します。"""
        if k not in self.cache:
            x, r = sf.read(AUD / f'{k}.ogg', always_2d=True); x = np.repeat(x, 2, 1) if x.shape[1] == 1 else x[:, :2]; self.cache[k] = self.rate(x, r / SR)
        return self.cache[k]

    @staticmethod
    def rate(x, k):
        """音 x を k 倍の速さにして返します。"""
        if abs(k - 1) < 1e-6: return x
        t = np.arange(0, len(x) - 1, k); return np.stack([np.interp(t, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)

    def put(self, bus, x, at, g=1.0):
        """bus の at 秒の位置に、音 x を音量 g で重ねます。"""
        i = int(at * SR); a, b = max(0, i), min(self.n, i + len(x))
        if b > a: bus[a:b] += x[a - i:b - i] * g

    def event(self, at, k, v, rate, pan):
        """ゲームが鳴らした1つの効果音を置きます。左右の割り当ては、等しい力の配分です。"""
        a = (pan + 1) * np.pi / 4; self.put(self.sfx, self.rate(self.load(f'sfx/{k}'), rate) * [np.cos(a) * 1.414, np.sin(a) * 1.414], at, v * self.vol.get(k, 1))

    def music(self, name, at, dur, frm=0.0, heat=0.0, fi=0.05, fo=0.4, g=1.0):
        """曲 name を、frm 秒目から dur 秒流します。heat は激しい層の量です。"""
        x = self.load(f'bgm/{name}').copy()
        if heat and (AUD / f'bgm/{name}_x.ogg').exists(): h = self.load(f'bgm/{name}_x'); m = min(len(x), len(h)); x = x[:m] + h[:m] * heat
        x = np.roll(x, -int(frm * SR), 0); n = int(dur * SR); x = np.tile(x, (n // len(x) + 1, 1))[:n]; e = np.minimum(1, np.minimum(np.arange(n) / (fi * SR), (n - np.arange(n)) / (fo * SR))); self.put(self.bgm, x * e[:, None], at, g)

    def write(self, path):
        """曲を効果音に合わせて少し下げ、音割れしないようにまとめて書き出します。"""
        k = int(.03 * SR); e = np.sqrt(np.convolve((self.sfx ** 2).mean(1), np.ones(k) / k, 'same')); y = self.bgm * (1 - np.clip(e * 1.1, 0, .45))[:, None] * .8 + self.sfx * .8
        y = np.tanh(y * 1.15); y *= .89 / max(1e-9, np.abs(y).max()); f = int(.6 * SR); y[-f:] *= np.linspace(1, 0, f)[:, None]; sf.write(path, y, SR); return 20 * np.log10(np.sqrt((y ** 2).mean()))


def render(E, frames, tn, t, cards, d, vid):
    """連番の画像 frames と題名(tn コマ)をつなぎ、字幕を重ねて、音のない動画 vid を作ります。t は全体の秒数、d は作業場所です。"""
    (d / 'l.txt').write_text(''.join(f"file '{f}'\nduration {1 / 60:.8f}\n" for f in frames)); still = lambda sec: ['-loop', '1', '-framerate', '60', '-t', f'{sec:.4f}']
    cmd = ['ffmpeg', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-r', '60', '-i', d / 'l.txt', *still(tn / 60), '-i', ROOT / 'public/img/title.jpg', *still(tn / 60), '-i', cards / 'title.png']
    g = "[0:v]fps=60,format=yuv420p,setsar=1[g];[1:v]scale=2880:1620,zoompan=z='1.10-0.0004*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1920x1080:fps=60,format=yuv420p,setsar=1,fade=in:0:14:color=white[ti];[2:v]format=rgba,fade=in:st=0.25:d=0.5:alpha=1[tt];[ti][tt]overlay=shortest=1,format=yuv420p[tc];[g][tc]concat=n=2:v=1[v0]"
    for i, (k, a, z) in enumerate(E['show']):
        cmd += [*still(z - a), '-i', cards / f'{k}.png']
        g += f";[{i + 3}:v]crop=1920:300:0:680,format=rgba,fade=in:st=0:d=0.16:alpha=1,fade=out:st={z - a - .22:.3f}:d=0.22:alpha=1,setpts=PTS+{a}/TB[c{i}];[v{i}][c{i}]overlay=0:680:eof_action=pass[v{i + 1}]"
    g += f";[v{len(E['show'])}]fade=in:0:18,fade=out:st={t - .7:.3f}:d=0.7[v]"
    subprocess.run([str(c) for c in cmd + ['-filter_complex', g, '-map', '[v]', '-c:v', 'libx264', '-preset', 'fast', '-crf', '22', '-maxrate', '16M', '-bufsize', '32M', '-pix_fmt', 'yuv420p', '-r', '60', '-t', f'{t:.3f}', vid]], check=True)


def main(shots, cards, out):
    """カット表のとおりに映像と音をつなぎ、out に書き出します。"""
    E = json.loads((ROOT / 'tools/trailer-edit.json').read_text()); shots, cards = Path(shots), Path(cards); t = 0; at = {}; frames = []
    for name, dur in E['cuts']:
        at[name] = t; n = round((t + dur) * 60) - round(t * 60); t += dur
        if name != 'title':
            fs = sorted((shots / name).glob('*.jpg')); assert len(fs) >= n - 1, f'{name}: {len(fs)} < {n}'; frames += [fs[min(i, len(fs) - 1)] for i in range(n)]
        else: tn = n
    m = Mixer(t)
    for name, dur in E['cuts']:
        p = shots / name / 'audio.json'
        if p.exists():
            for s, k, v, r, pan in json.loads(p.read_text())['ev']:
                if s < dur and not k.startswith('bgm:'): m.event(at[name] + s, k, v, r, pan)
    b = 60 / 140; hit = at['03-dragon'] + 2.6; city = at['04-city']; last = at['11-last']; ti = at['title']
    m.music('town', 0, hit + .3, 19.2, .8, .02, .5); m.music('title', hit + .4, city - hit - .3, 0, 0, 1.2, .3, .9)
    m.music('cosmos', city, last - city + .35, b * 32, 1, .01, .5, 1.05); m.music('ending', last + .1, t - last - .1, 0, 0, .8, 1.2, 1.1); m.event(ti, 'bigbang', .55, 1.0, 0); m.event(ti + .05, 'huge', .8, .8, 0)
    vid = Path(out).with_suffix('.video.mp4')
    with tempfile.TemporaryDirectory() as d:
        d = Path(d); lv = m.write(d / 'a.wav')
        if not vid.exists(): render(E, frames, tn, t, cards, d, vid)
        subprocess.run([str(c) for c in ['ffmpeg', '-loglevel', 'error', '-y', '-i', vid, '-i', d / 'a.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', 'volume=-3.6dB', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-t', f'{t:.3f}', out]], check=True)
    print(f'{out}: {t:.1f}秒 {len(frames) + tn}コマ 音量 {lv:.1f}dB')


if __name__ == '__main__': main(*sys.argv[1:4])
