#!/usr/bin/env python3
"""HUSTory 发布视频配乐：纯合成（numpy/scipy），120 BPM，28 小节 = 56 秒。
事件时间与 video/launch/timeline.js 一一对应：每一拍楼栋长出、每一枚印章落下、
每一次点赞、占领、收尾都有对应的音效。输出 video/audio/bgm.wav。

用法：python3 video/audio/synth.py [--out video/audio/bgm.wav]
"""
import argparse
import json
import os
import wave

import numpy as np
from scipy import signal

SR = 44100
BPM = 120.0
BEAT = 60.0 / BPM  # 0.5s
BAR = 4 * BEAT  # 2s
DUR = 56.0
N = int(SR * DUR)

rng = np.random.default_rng(20261213)


# ---------------------------------------------------------------- 基础
def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12.0)


def env_exp(n, tau, attack=0.002):
    t = np.arange(n) / SR
    e = np.exp(-t / tau)
    a = int(attack * SR)
    if a > 1:
        e[:a] *= np.linspace(0, 1, a)
    return e


def env_adsr(n, a=0.01, d=0.08, s=0.7, r=0.05):
    t = np.arange(n) / SR
    dur = n / SR
    e = np.where(t < a, t / max(a, 1e-6), s + (1 - s) * np.exp(-(t - a) / max(d, 1e-6)))
    rel = np.clip((dur - t) / max(r, 1e-6), 0, 1)
    return e * rel


def osc(freq, n, kind="sine", duty=0.5, vib=0.0, phase=0.0):
    t = np.arange(n) / SR
    f = np.full(n, float(freq)) if np.isscalar(freq) else np.asarray(freq, dtype=float)
    if vib:
        f = f * (1 + vib * np.sin(2 * np.pi * 5.5 * t))
    ph = phase + np.cumsum(f) / SR
    if kind == "sine":
        return np.sin(2 * np.pi * ph)
    if kind == "saw":
        return 2 * (ph % 1.0) - 1
    if kind == "square":
        return np.where((ph % 1.0) < duty, 1.0, -1.0)
    if kind == "tri":
        return 2 * np.abs(2 * (ph % 1.0) - 1) - 1
    raise ValueError(kind)


def lp(x, fc, order=2):
    sos = signal.butter(order, min(fc, SR * 0.45) / (SR / 2), "low", output="sos")
    return signal.sosfilt(sos, x)


def hp(x, fc, order=2):
    sos = signal.butter(order, fc / (SR / 2), "high", output="sos")
    return signal.sosfilt(sos, x)


def bp(x, lo, hi, order=2):
    sos = signal.butter(order, [lo / (SR / 2), min(hi, SR * 0.45) / (SR / 2)], "band", output="sos")
    return signal.sosfilt(sos, x)


class Bus:
    def __init__(self):
        self.buf = np.zeros((N, 2), dtype=np.float64)

    def add(self, sig, t, gain=1.0, pan=0.0):
        i = int(round(t * SR))
        if i >= N or i + len(sig) <= 0:
            return
        if i < 0:
            sig = sig[-i:]
            i = 0
        sig = sig[: N - i]
        l = np.cos((pan + 1) * np.pi / 4)
        r = np.sin((pan + 1) * np.pi / 4)
        self.buf[i : i + len(sig), 0] += sig * gain * l * 1.4142
        self.buf[i : i + len(sig), 1] += sig * gain * r * 1.4142


def echo(bus, delay, fb=0.3, mix=0.25, taps=4, pingpong=True):
    out = bus.buf.copy()
    d = int(delay * SR)
    for k in range(1, taps + 1):
        g = mix * fb ** (k - 1)
        src = bus.buf[: N - k * d]
        if pingpong and k % 2 == 1:
            src = src[:, ::-1]
        out[k * d :] += src * g
    bus.buf = out


# ---------------------------------------------------------------- 音色
def kick(gain=1.0):
    n = int(0.36 * SR)
    t = np.arange(n) / SR
    f = 44 + 120 * np.exp(-t / 0.028)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.15)
    click = hp(rng.standard_normal(n), 2500) * np.exp(-t / 0.004) * 0.35
    return np.tanh((body + click) * 1.6) * gain


def clap(gain=1.0):
    n = int(0.22 * SR)
    t = np.arange(n) / SR
    nz = bp(rng.standard_normal(n), 900, 5200)
    e = np.zeros(n)
    for d in (0.0, 0.011, 0.023):
        k = int(d * SR)
        e[k:] = np.maximum(e[k:], np.exp(-(t[: n - k]) / 0.075))
    tone = np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.04) * 0.5
    return (nz * e * 0.9 + tone) * gain


def hat(open_=False, gain=1.0):
    n = int((0.2 if open_ else 0.06) * SR)
    t = np.arange(n) / SR
    return hp(rng.standard_normal(n), 7500, 3) * np.exp(-t / (0.07 if open_ else 0.016)) * gain


def bass_note(m, dur):
    n = int(dur * SR)
    f = hz(m)
    x = 0.6 * osc(f, n, "saw") + 0.5 * osc(f, n, "square", duty=0.5) + 0.6 * np.sin(2 * np.pi * f * np.arange(n) / SR)
    x = lp(x, 520, 2)
    return x * env_adsr(n, 0.004, 0.09, 0.62, 0.03)


def arp_note(m, dur=0.14):
    n = int(dur * SR)
    x = osc(hz(m), n, "square", duty=0.25) * 0.7 + osc(hz(m) * 2, n, "sine") * 0.25
    return lp(x, 5200, 1) * env_exp(n, 0.085, 0.002)


def pluck(m, dur=0.5):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = hz(m)
    x = np.sin(2 * np.pi * f * t) + 0.45 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t / 0.06) + 0.2 * np.sin(2 * np.pi * 4 * f * t) * np.exp(-t / 0.02)
    return x * env_exp(n, 0.2, 0.003)


def lead_note(m, dur):
    n = int((dur + 0.08) * SR)
    f = hz(m)
    x = osc(f, n, "square", duty=0.5, vib=0.004) * 0.6 + osc(f * 1.003, n, "saw") * 0.3
    x = lp(x, 4200, 2)
    return x * env_adsr(n, 0.008, 0.12, 0.72, 0.07)


def pad_chord(notes, dur, fc=1300):
    n = int(dur * SR)
    out = np.zeros((n, 2))
    t = np.arange(n) / SR
    e = np.clip(t / 0.45, 0, 1) * np.clip((dur - t) / 0.6, 0, 1)
    for i, m in enumerate(notes):
        for det, ch in ((-0.006, 0), (0.006, 1), (0.0, 2)):
            x = osc(hz(m) * (1 + det), n, "saw", phase=rng.random())
            if ch == 2:
                out[:, 0] += x * 0.5
                out[:, 1] += x * 0.5
            else:
                out[:, ch] += x
    out[:, 0] = lp(out[:, 0], fc, 2)
    out[:, 1] = lp(out[:, 1], fc, 2)
    return out * e[:, None] / max(1, len(notes))


# ---------------------------------------------------------------- 音效
def sfx_slam():
    n = int(0.6 * SR)
    t = np.arange(n) / SR
    f = 38 + 60 * np.exp(-t / 0.05)
    boom = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.22)
    thud = lp(rng.standard_normal(n), 380) * np.exp(-t / 0.05) * 0.7
    return np.tanh((boom + thud) * 1.4)


def sfx_whoosh(dur=0.34):
    n = int(dur * SR)
    t = np.arange(n) / SR
    u = t / dur
    nz = rng.standard_normal(n)
    lo = bp(nz, 250, 1200)
    hi = bp(nz, 1500, 7000)
    x = lo * (1 - u) + hi * u
    return x * np.sin(np.pi * u) ** 2


def sfx_stamp(m=88):
    n = int(0.7 * SR)
    t = np.arange(n) / SR
    f = 52 + 80 * np.exp(-t / 0.03)
    thud = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.11)
    click = hp(rng.standard_normal(n), 1800) * np.exp(-t / 0.012) * 0.6
    ding = (np.sin(2 * np.pi * hz(m) * t) + 0.5 * np.sin(2 * np.pi * hz(m + 7) * t) + 0.25 * np.sin(2 * np.pi * hz(m + 12) * t)) * np.exp(-t / 0.26) * 0.5
    return np.tanh((thud * 1.3 + click)) + ding


def sfx_pop(f0=320, f1=980, dur=0.09):
    n = int(dur * SR)
    u = np.arange(n) / n
    f = f0 + (f1 - f0) * u
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * u) ** 0.6


def sfx_blip(m, dur=0.16):
    n = int(dur * SR)
    x = osc(hz(m), n, "square", duty=0.5) * 0.5 + np.sin(2 * np.pi * hz(m) * np.arange(n) / SR) * 0.6
    return x * env_exp(n, 0.06, 0.002)


def sfx_tick():
    n = int(0.012 * SR)
    t = np.arange(n) / SR
    return hp(rng.standard_normal(n), 3200, 2) * np.exp(-t / 0.0022)


def sfx_riser(dur):
    n = int(dur * SR)
    u = np.arange(n) / n
    nz = rng.standard_normal(n)
    lo = bp(nz, 400, 2000)
    hi = hp(nz, 4000)
    x = lo * (1 - u) * 0.6 + hi * u
    tone = np.sin(2 * np.pi * np.cumsum(180 * 2 ** (u * 2.2)) / SR) * 0.25
    return (x + tone) * u ** 2


def sfx_impact():
    n = int(1.4 * SR)
    t = np.arange(n) / SR
    f = 34 + 90 * np.exp(-t / 0.07)
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.35)
    crash = hp(rng.standard_normal(n), 4200) * np.exp(-t / 0.5) * 0.42
    return np.tanh(sub * 1.5) + crash


def bell(m, dur=0.5):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = hz(m)
    return (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 2.76 * f * t) * np.exp(-t / 0.05)) * np.exp(-t / 0.16)


# ---------------------------------------------------------------- 乐曲
CH = {
    "F": [53, 57, 60],
    "G": [55, 59, 62],
    "Em": [52, 55, 59],
    "Am": [57, 60, 64],
    "C": [60, 64, 67],
    "Dm": [62, 65, 69],
}
ROOT = {"F": 41, "G": 43, "Em": 40, "Am": 45, "C": 36, "Dm": 38}
# 28 小节的和弦
PROG = (
    ["F", "G", "Em", "Am"]  # P1 钩子
    + ["F", "G", "Em", "Am"]  # P2 四批楼
    + ["F", "G", "Em", "Am"]  # P3 地标
    + ["C", "G", "Am", "F"]  # P4 走到盖章
    + ["C", "G", "Am", "F"]  # P5 写故事
    + ["F", "G", "Em", "Am"]  # P6 被看见
    + ["Dm", "G"]  # P7 手账
    + ["C", "C"]  # 收尾
)
assert len(PROG) == 28

# 主旋律（每小节 8 个八分音符；None 为休止）
THEME = [
    [69, None, 72, 74, 72, None, 69, 67],
    [71, None, 74, 76, 74, None, 71, 67],
    [67, None, 71, 76, 74, None, 71, 67],
    [69, 72, 76, None, 74, 72, 69, None],
]
TAG = [76, 79, 84, None, 79, 76, 72, None]  # 收尾

drums = Bus()
bass = Bus()
arp = Bus()
pad = Bus()
lead = Bus()
fx = Bus()

K, CL, HC, HO = kick(), clap(), hat(), hat(True)

for bar, name in enumerate(PROG):
    t0 = bar * BAR
    notes = CH[name]
    root = ROOT[name]
    sec = bar // 4  # 0..6

    # ---- 鼓
    if sec == 0:  # 钩子：只有轻踩镲，第 3 小节起加底鼓
        for b in range(8):
            drums.add(HC, t0 + b * 0.25, 0.10 if b % 2 else 0.16, 0.25)
        if bar >= 2:
            for b in (0, 2):
                drums.add(K, t0 + b * BEAT, 0.55)
    elif sec == 1:  # 四批楼：四拍底鼓
        for b in range(4):
            drums.add(K, t0 + b * BEAT, 0.95)
            if b in (1, 3):
                drums.add(CL, t0 + b * BEAT, 0.5)
        for b in range(8):
            drums.add(HC, t0 + b * 0.25, 0.16 if b % 2 else 0.22, 0.3)
        drums.add(HO, t0 + 3.5 * BEAT, 0.2, 0.3)
        if bar == 7:  # 军鼓滚奏冲向下一段
            for k in range(8):
                drums.add(CL, t0 + 1.0 + k * 0.125, 0.18 + 0.05 * k)
    elif sec == 2:  # 地标：底鼓在 1、3 拍，印章落在第 4 拍
        if bar < 11:
            for b in (0, 2):
                drums.add(K, t0 + b * BEAT, 0.95)
            for b in (1, 3):
                drums.add(CL, t0 + b * BEAT, 0.42)
            for b in range(8):
                drums.add(HC, t0 + b * 0.25, 0.15 if b % 2 else 0.2, 0.3)
        else:  # 拉远：鼓停，只留踩镲
            for b in range(8):
                drums.add(HC, t0 + b * 0.25, 0.12, 0.3)
    elif sec == 3:  # 走路：轻快
        if bar < 15:
            for b in (0, 2):
                drums.add(K, t0 + b * BEAT, 0.8)
            for b in (1, 3):
                drums.add(CL, t0 + b * BEAT, 0.32)
            for b in range(8):
                drums.add(HC, t0 + b * 0.25 + (0.03 if b % 2 else 0), 0.2 if b % 2 else 0.14, 0.3)
        else:
            drums.add(K, t0, 1.0)
            for b in range(4, 8):
                drums.add(HC, t0 + b * 0.25, 0.14, 0.3)
    elif sec == 4:  # 写故事：打字时收鼓，发布后回来
        if bar < 18:
            for b in range(8):
                drums.add(HC, t0 + b * 0.25, 0.13, 0.3)
            if bar == 17:
                for k in range(8):
                    drums.add(CL, t0 + 1.0 + k * 0.125, 0.12 + 0.05 * k)
        else:
            for b in range(4):
                drums.add(K, t0 + b * BEAT, 0.95)
                if b in (1, 3):
                    drums.add(CL, t0 + b * BEAT, 0.5)
            for b in range(8):
                drums.add(HC, t0 + b * 0.25, 0.16 if b % 2 else 0.22, 0.3)
    elif sec == 5:  # 被看见：完整律动
        for b in range(4):
            drums.add(K, t0 + b * BEAT, 0.95)
            if b in (1, 3):
                drums.add(CL, t0 + b * BEAT, 0.5)
        for b in range(8):
            drums.add(HC, t0 + b * 0.25, 0.16 if b % 2 else 0.22, 0.3)
        drums.add(HO, t0 + 3.5 * BEAT, 0.2, 0.3)
    elif sec == 6:  # 手账：收一点
        for b in (0, 2):
            drums.add(K, t0 + b * BEAT, 0.7)
        for b in range(8):
            drums.add(HC, t0 + b * 0.25, 0.13, 0.3)
        if bar == 25:
            for k in range(8):
                drums.add(CL, t0 + 1.0 + k * 0.125, 0.14 + 0.06 * k)
    else:  # 收尾
        if bar == 26:
            drums.add(K, t0, 1.0)
            drums.add(CL, t0, 0.55)
            for b in range(4):
                drums.add(HC, t0 + b * BEAT, 0.14, 0.3)
        else:
            drums.add(K, t0, 0.8)

    # ---- 贝斯（八分音符，反拍跳八度）
    quiet = (sec == 0 and bar < 2) or (sec == 2 and bar == 11) or (sec == 4 and bar < 18) or (sec == 6 and bar == 24)
    if not quiet and bar < 27:
        for b in range(8):
            m = root + (12 if b in (3, 7) else 0)
            bass.add(bass_note(m, 0.23), t0 + b * 0.25, 0.5 if b % 2 == 0 else 0.38)
    elif bar == 27:
        bass.add(bass_note(root, 1.6), t0, 0.5)

    # ---- 琶音（十六分）
    if sec in (1, 2, 5) or (sec == 4 and bar >= 18) or (sec == 3 and bar < 15):
        pat = [notes[0] + 12, notes[1] + 12, notes[2] + 12, notes[1] + 12, notes[0] + 24, notes[2] + 12, notes[1] + 12, notes[2] + 12]
        for k in range(16):
            m = pat[k % 8]
            arp.add(arp_note(m), t0 + k * 0.125, 0.26 if k % 4 == 0 else 0.19, -0.55 if k % 2 == 0 else 0.55)
    elif sec == 0 or (sec == 4 and bar < 18) or (sec == 6 and bar == 24):
        for k in range(0, 16, 2):
            m = [notes[0] + 12, notes[1] + 12, notes[2] + 12, notes[1] + 12][(k // 2) % 4]
            arp.add(arp_note(m, 0.2), t0 + k * 0.125, 0.16, -0.4 if (k // 2) % 2 == 0 else 0.4)
    elif sec == 3 and bar == 15:
        for k in range(8):
            arp.add(arp_note(notes[k % 3] + 24, 0.2), t0 + k * 0.125, 0.2, -0.5 if k % 2 == 0 else 0.5)

    # ---- 铺底
    if bar < 27:
        fc = 900 if sec in (0, 6) else 1500
        pc = pad_chord([n - 12 for n in notes] + [notes[0]], BAR + 0.5, fc)
        i = int(t0 * SR)
        seg = pc[: N - i]
        pad.buf[i : i + len(seg)] += seg * (0.2 if sec not in (0,) else 0.26)
    else:
        pc = pad_chord([48, 55, 60, 64, 67, 72], 2.6, 1800)
        i = int(t0 * SR)
        seg = pc[: N - i]
        pad.buf[i : i + len(seg)] += seg * 0.24

    # ---- 主旋律
    if (sec == 2 and bar < 11) or sec == 5:
        for k, m in enumerate(THEME[bar % 4]):
            if m is not None:
                lead.add(lead_note(m, 0.24), t0 + k * 0.25, 0.3)
    if sec == 3 and bar < 15:  # 走路：拨弦旋律
        walk = [[72, None, 76, None, 79, None, 76, None], [74, None, 79, None, 83, None, 79, None], [72, None, 76, None, 81, None, 76, None], [77, None, 81, None, 84, None, 81, None]][bar % 4]
        for k, m in enumerate(walk):
            if m is not None:
                lead.add(pluck(m, 0.45), t0 + k * 0.25, 0.3, 0.15)
    if sec == 4 and bar >= 18:  # 占领之后：凯旋
        for k, m in enumerate(THEME[bar % 4]):
            if m is not None:
                lead.add(lead_note(m + 12 if bar == 19 and k < 4 else m, 0.24), t0 + k * 0.25, 0.28)
    if bar == 26:
        for k, m in enumerate(TAG):
            if m is not None:
                lead.add(lead_note(m, 0.26), t0 + k * 0.25, 0.3)
    if bar == 27:
        lead.add(lead_note(84, 1.4), t0, 0.24)
        lead.add(lead_note(79, 1.4), t0, 0.16)

echo(arp, 0.375, 0.34, 0.3)
echo(lead, 0.25, 0.3, 0.22, taps=3)

# ---------------------------------------------------------------- 事件音效（与 timeline.js 对齐）
def E(sig, t, gain=1.0, pan=0.0):
    fx.add(sig, t, gain, pan)


# 大字砸下
for t in (0.4, 3.0, 38.0):
    E(sfx_slam(), t, 0.55)
# 大字升起：轻微的气流声
for t in (6.0, 8.0, 10.0, 12.0, 14.0, 16.6, 22.0, 24.4, 28.0, 32.1, 33.2, 36.1, 40.3, 44.1, 48.3):
    E(sfx_whoosh(0.22), t - 0.04, 0.16, -0.2 if int(t) % 4 else 0.2)
# 四批楼：每批一个上行的「啵」+ 三个闪烁音
for i, t in enumerate((8.0, 10.0, 12.0, 14.0)):
    E(sfx_pop(300 + 60 * i, 900 + 120 * i), t, 0.3)
    for k, m in enumerate((72, 76, 79)):
        E(bell(m + (0 if i < 2 else 12), 0.4), t + 0.08 + k * 0.07, 0.12, (-0.4, 0.4, 0.0)[k])
# 段落转场：上升 + 冲击
for t_hit, ln in ((8.0, 1.6), (16.0, 1.8), (24.0, 1.6), (52.0, 2.0)):
    E(sfx_riser(ln), t_hit - ln, 0.2)
    E(sfx_impact(), t_hit, 0.5)
# P3 地标：甩镜 + 盖章
SHOTS = [("south-gate", 16.0, None), ("mao-statue", 17.0, 17.5), ("museum", 18.0, 18.5), ("youth-park", 19.0, 19.5), ("einstein", 20.0, 20.5)]
for i, (_, arrive, stamp) in enumerate(SHOTS):
    E(sfx_whoosh(0.34), arrive - 0.32, 0.34, (-0.3, 0.0, 0.2, -0.4, 0.5)[i])
    if stamp:
        E(sfx_stamp(88 + (0, 2, 4, 7)[i - 1]), stamp, 0.5)
E(sfx_whoosh(0.4), 22.0 - 0.34, 0.3)
# P4 走路：脚步 + 到达盖章
for k in range(int((29.6 - 25.2) / 0.25)):
    E(sfx_tick(), 25.2 + k * 0.25, 0.22, -0.15 if k % 2 else 0.15)
E(sfx_whoosh(0.34), 24.0 - 0.32, 0.34)
E(sfx_stamp(91), 30.0, 0.62)
for k, m in enumerate((84, 88, 91, 96)):
    E(bell(m, 0.6), 30.05 + k * 0.07, 0.14)
# P5 打字、发布、点赞、占领
t = 33.25
while t < 35.8:
    E(sfx_tick(), t, 0.16, rng.uniform(-0.2, 0.2))
    t += rng.uniform(0.055, 0.11)
E(sfx_pop(360, 1100, 0.12), 36.0, 0.4)
for k, (t, m) in enumerate(((36.5, 76), (37.0, 79), (37.5, 84))):
    E(sfx_blip(m), t, 0.3, 0.35)
E(sfx_stamp(84), 38.0, 0.5)
for m in (72, 76, 79, 84):
    E(bell(m, 0.9), 38.0, 0.13)
# P6 气泡、点赞、足迹亮起
for i in range(6):
    E(sfx_pop(420 + 40 * i, 760 + 60 * i, 0.07), 41.0 + i * 0.14, 0.2, -0.4 + 0.16 * i)
for t, m in ((42.5, 79), (43.5, 84)):
    E(sfx_blip(m), t, 0.28, 0.2)
for k in range(22):
    m = (72, 74, 76, 79, 81, 84, 86, 88)[int(rng.integers(0, 8))]
    E(bell(m, 0.4), 44.0 + k * 0.15, 0.085, rng.uniform(-0.7, 0.7))
# P7 手账：印章依次盖下
for i in range(5):
    E(sfx_pop(500, 900, 0.06), 48.6 + i * 0.11, 0.16, -0.3)
E(sfx_whoosh(0.4), 48.0 - 0.05, 0.26)
E(sfx_stamp(84), 52.0, 0.5)
for m in (72, 76, 79, 84, 88):
    E(bell(m, 1.2), 52.0, 0.11)
for i in range(8):
    E(sfx_pop(600, 1000, 0.05), 52.8 + i * 0.09, 0.12, 0.4)

# ---------------------------------------------------------------- 混音
mix = np.zeros((N, 2))
for bus, g in ((drums, 0.85), (bass, 0.9), (arp, 0.8), (pad, 1.0), (lead, 0.85), (fx, 0.9)):
    mix += bus.buf * g
mix = hp(mix.T, 28, 2).T
# 末尾淡出
fade = np.ones(N)
k = int(0.5 * SR)
fade[-k:] = np.linspace(1, 0, k) ** 1.5
mix *= fade[:, None]
mix = np.tanh(mix * 1.15) / 1.15
peak = float(np.abs(mix).max())
mix = mix / peak * 0.89
rms = float(np.sqrt((mix ** 2).mean()))

os.makedirs(os.path.dirname(os.path.abspath(__file__)), exist_ok=True)
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "bgm.wav")
with wave.open(out, "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())

# 自检：各段能量 + 节拍对齐
def seg_rms(a, b):
    x = mix[int(a * SR) : int(b * SR)]
    return round(float(20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9)), 1)


report = {
    "out": out,
    "seconds": N / SR,
    "pre_norm_peak": round(peak, 3),
    "rms_db": round(20 * np.log10(rms), 1),
    "sections_db": {k: seg_rms(*v) for k, v in {"P1": (0, 8), "P2": (8, 16), "P3": (16, 24), "P4": (24, 32), "P5": (32, 40), "P6": (40, 48), "P7": (48, 56)}.items()},
}
mono = mix.mean(axis=1)
hop = 441
env = np.array([np.abs(mono[i : i + hop]).mean() for i in range(0, len(mono) - hop, hop)])
on = np.maximum(0, np.diff(env))
ac = np.correlate(on, on, "full")[len(on) - 1 :]
lag = int(round((60 / BPM) * SR / hop))
report["beat_peak_ratio"] = round(float(ac[lag] / (ac[lag // 2] + 1e-9)), 2)
print(json.dumps(report, ensure_ascii=False, indent=1))
