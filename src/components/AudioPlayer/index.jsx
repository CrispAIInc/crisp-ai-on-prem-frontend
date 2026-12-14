import React, {
    forwardRef,
    useCallback,
    useContext,
    useEffect,
    useImperativeHandle,
    useMemo,
    useRef,
    useState,
} from "react";
import { Play, Pause, RotateCcw, RotateCw, Volume2, VolumeX, X, AudioLines } from "lucide-react";
import { MainContext } from '../../contexts/mainContext';

const BAR_COUNT = 120;
const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

const toSeconds = (ts) =>
    String(ts || "0")
        .split(":")
        .map(Number)
        .reduce((acc, n) => acc * 60 + (n || 0), 0);

const fmt = (t) => {
    t = Math.max(0, Math.floor(t || 0));
    const h = Math.floor(t / 3600);
    const m = Math.floor((t % 3600) / 60);
    const s = String(t % 60).padStart(2, "0");
    return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function fallbackPeaks(n) {
    return Array.from({ length: n }, (_, i) => {
        const v = Math.abs(Math.sin(i * 0.37) * Math.cos(i * 0.11));
        return 0.18 + v * 0.7 + (i % 5) * 0.02;
    });
}

function useWaveform(src, precomputed) {
    const [peaks, setPeaks] = useState(() =>
        precomputed?.length ? resample(precomputed, BAR_COUNT) : fallbackPeaks(BAR_COUNT)
    );
    const [ready, setReady] = useState(!!precomputed?.length);

    useEffect(() => {
        if (precomputed?.length) {
            setPeaks(resample(precomputed, BAR_COUNT));
            setReady(true);
            return;
        }
        if (!src) return;
        let cancelled = false;
        setReady(false);
        (async () => {
            try {
                const res = await fetch(src);
                const buf = await res.arrayBuffer();
                const Ctx = window.AudioContext || window.webkitAudioContext;
                const ctx = new Ctx();
                const decoded = await ctx.decodeAudioData(buf);
                ctx.close?.();
                const data = decoded.getChannelData(0);
                const size = Math.floor(data.length / BAR_COUNT);
                const out = [];
                for (let i = 0; i < BAR_COUNT; i++) {
                    let max = 0;
                    const start = i * size;
                    const step = Math.max(1, Math.floor(size / 200));
                    for (let j = 0; j < size; j += step) max = Math.max(max, Math.abs(data[start + j]));
                    out.push(max);
                }
                const top = Math.max(...out, 0.0001);
                if (!cancelled) {
                    setPeaks(out.map((v) => 0.12 + (v / top) * 0.88));
                    setReady(true);
                }
            } catch {
                if (!cancelled) setReady(true);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [src, precomputed]);

    return { peaks, ready };
}

function resample(arr, n) {
    return Array.from({ length: n }, (_, i) => clamp(arr[Math.floor((i / n) * arr.length)] ?? 0.2, 0.1, 1));
}

const AudioPlayer = forwardRef(function AudioPlayer(
    { audio, src, onClose, onTimeUpdate, className = "" },
    ref
) {

    const {
        setIsPlayerReady
    } = useContext(MainContext);


    const meta = audio?.metadata || {};
    const audioRef = useRef(null);
    const waveRef = useRef(null);
    const rafRef = useRef(0);

    const [duration, setDuration] = useState(audio?.source_duration || 0);
    const [current, setCurrent] = useState(0);
    const [playing, setPlaying] = useState(false);
    const [rate, setRate] = useState(1);
    const [volume, setVolume] = useState(0.2);
    const [muted, setMuted] = useState(false);
    const [hover, setHover] = useState(null);
    const [dragging, setDragging] = useState(false);

    useEffect(() => {
        setIsPlayerReady(true);

        () => setIsPlayerReady(false);
    }, [setIsPlayerReady, src]);

    const title =
        meta.chapters?.title || meta.summary?.title || (audio?.source_path || "Audio").replace(/\.[^.]+$/, "");

    const chapters = useMemo(
        () =>
            (meta.chapters?.content || []).map((c) => ({
                title: c.title,
                start: toSeconds(c.timestamp?.[0]),
                end: toSeconds(c.timestamp?.[1]),
            })),
        [meta.chapters]
    );

    const highlights = useMemo(
        () =>
            (meta.highlights?.content || []).map((h) => ({
                title: h.title,
                start: toSeconds(h.timestamp?.[0]),
            })),
        [meta.highlights]
    );

    const { peaks, ready } = useWaveform(src, meta.waveform);

    const seekTo = useCallback(
        (t, opts = {}) => {
            const el = audioRef.current;
            if (!el) return;
            const next = clamp(t, 0, duration || el.duration || 0);
            el.currentTime = next;
            setCurrent(next);
            onTimeUpdate?.(next);
            if (opts.play) el.play();
        },
        [duration, onTimeUpdate]
    );

    useImperativeHandle(
        ref,
        () => ({
            seekTo,
            play: () => audioRef.current?.play(),
            pause: () => audioRef.current?.pause(),
            getCurrentTime: () => audioRef.current?.currentTime || 0,
        }),
        [seekTo]
    );

    useEffect(() => {
        if (!playing) return;
        const tick = () => {
            const el = audioRef.current;
            if (el) {
                setCurrent(el.currentTime);
                onTimeUpdate?.(el.currentTime);
            }
            rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(rafRef.current);
    }, [playing, onTimeUpdate]);

    useEffect(() => {
        if (audioRef.current) audioRef.current.playbackRate = rate;
    }, [rate]);

    useEffect(() => {
        if (audioRef.current) {
            audioRef.current.volume = volume;
            audioRef.current.muted = muted;
        }
    }, [volume, muted]);

    const toggle = () => {
        const el = audioRef.current;
        if (!el) return;
        el.paused ? el.play() : el.pause();
    };

    const cycleRate = () => setRate(SPEEDS[(SPEEDS.indexOf(rate) + 1) % SPEEDS.length]);

    const timeFromEvent = (e) => {
        const r = waveRef.current.getBoundingClientRect();
        return clamp((e.clientX - r.left) / r.width, 0, 1) * duration;
    };

    const onPointerDown = (e) => {
        waveRef.current.setPointerCapture(e.pointerId);
        setDragging(true);
        seekTo(timeFromEvent(e));
    };
    const onPointerMove = (e) => {
        const t = timeFromEvent(e);
        const r = waveRef.current.getBoundingClientRect();
        setHover({ t, x: clamp(e.clientX - r.left, 0, r.width) });
        if (dragging) seekTo(t);
    };
    const onPointerUp = (e) => {
        waveRef.current.releasePointerCapture?.(e.pointerId);
        setDragging(false);
    };

    const onKeyDown = (e) => {
        if (e.target.tagName === "INPUT") return;
        const k = e.key.toLowerCase();
        const map = {
            " ": toggle,
            k: toggle,
            arrowleft: () => seekTo(current - 5),
            arrowright: () => seekTo(current + 5),
            j: () => seekTo(current - 10),
            l: () => seekTo(current + 10),
            m: () => setMuted((v) => !v),
        };
        if (map[k]) {
            e.preventDefault();
            map[k]();
        }
    };

    const progress = duration ? current / duration : 0;
    const playedBars = Math.floor(progress * BAR_COUNT);
    const hoverBar = hover && duration ? Math.floor((hover.t / duration) * BAR_COUNT) : -1;
    const activeChapter = chapters.find((c) => current >= c.start && current < c.end);
    const hoverChapter = hover ? chapters.find((c) => hover.t >= c.start && hover.t < c.end) : null;

    return (
        <div className={`ap ${className}`} tabIndex={0} onKeyDown={onKeyDown} aria-label={`Audio player: ${title}`}>
            <style>{CSS}</style>

            <audio
                ref={audioRef}
                src={src}
                preload="metadata"
                onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || audio?.source_duration || 0)}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onEnded={() => setPlaying(false)}
            />

            <div className="ap-head">
                <span className="ap-icon">
                    <AudioLines size={16} />
                </span>
                <span className="ap-title" title={title}>
                    {title}
                </span>
                {/* <span className="ap-badge">Audio</span> */}
                {onClose && (
                    <button className="ap-iconbtn" onClick={onClose} aria-label="Close player">
                        <X size={18} />
                    </button>
                )}
            </div>

            <div className="ap-body">
                <div
                    ref={waveRef}
                    className={`ap-wave ${ready ? "" : "ap-loading"}`}
                    role="slider"
                    aria-label="Seek"
                    aria-valuemin={0}
                    aria-valuemax={Math.round(duration)}
                    aria-valuenow={Math.round(current)}
                    aria-valuetext={`${fmt(current)} of ${fmt(duration)}`}
                    onPointerDown={onPointerDown}
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerUp}
                    onPointerLeave={() => !dragging && setHover(null)}
                >
                    {peaks.map((p, i) => {
                        const state =
                            i < playedBars ? "played" : hoverBar >= 0 && i <= hoverBar && i >= playedBars ? "preview" : "";
                        return <span key={i} className={`ap-bar ${state}`} style={{ height: `${Math.round(p * 100)}%` }} />;
                    })}

                    {highlights.map((h, i) => (
                        <span
                            key={i}
                            className="ap-dot"
                            style={{ left: `${(h.start / (duration || 1)) * 100}%` }}
                            title={h.title}
                        />
                    ))}

                    {duration > 0 && <span className="ap-playhead" style={{ left: `${progress * 100}%` }} />}

                    {hover && (
                        <span className="ap-tip" style={{ left: hover.x }}>
                            {fmt(hover.t)}
                            {hoverChapter && <em>{hoverChapter.title}</em>}
                        </span>
                    )}
                </div>

                {chapters.length > 0 && (
                    <div className="ap-chapters">
                        {chapters.map((c, i) => {
                            const fill = clamp((current - c.start) / Math.max(c.end - c.start, 1), 0, 1);
                            return (
                                <button
                                    key={i}
                                    className="ap-seg"
                                    style={{ flexGrow: Math.max(c.end - c.start, 1) }}
                                    title={c.title}
                                    aria-label={`Chapter ${i + 1}: ${c.title}`}
                                    onClick={() => seekTo(c.start)}
                                >
                                    <span style={{ width: `${fill * 100}%` }} />
                                </button>
                            );
                        })}
                    </div>
                )}

                <div className="ap-times">
                    <span>
                        {fmt(current)} / {fmt(duration)}
                    </span>
                    {activeChapter && <span className="ap-chap-label">{activeChapter.title}</span>}
                </div>

                <div className="ap-controls">
                    <div className="ap-side">
                        <button
                            className="ap-iconbtn"
                            onClick={() => setMuted((v) => !v)}
                            aria-label={muted ? "Unmute" : "Mute"}
                        >
                            {muted || volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
                        </button>
                        <input
                            className="ap-range"
                            type="range"
                            min="0"
                            max="1"
                            step="0.05"
                            value={muted ? 0 : volume}
                            onChange={(e) => {
                                setVolume(Number(e.target.value));
                                setMuted(false);
                            }}
                            aria-label="Volume"
                        />
                    </div>

                    <div className="ap-main">
                        <button className="ap-skip" onClick={() => seekTo(current - 10)} aria-label="Back 10 seconds">
                            <RotateCcw size={22} />
                            <b>10</b>
                        </button>
                        <button className="ap-play" onClick={toggle} aria-label={playing ? "Pause" : "Play"}>
                            {playing ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}
                        </button>
                        <button className="ap-skip" onClick={() => seekTo(current + 10)} aria-label="Forward 10 seconds">
                            <RotateCw size={22} />
                            <b>10</b>
                        </button>
                    </div>

                    <div className="ap-side ap-right">
                        <button className="ap-rate" onClick={cycleRate} aria-label="Playback speed">
                            {rate}x
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
});

export default AudioPlayer;

const CSS = `
.ap{--accent:#755BEA;--accent-soft:#c9c2f2;--accent-bg:#f0eefc;--ink:#1f2330;--muted:#6b7280;--line:#e5e7eb;--idle:#d5d7e3;
  background:#fff;border:1px solid var(--line);border-radius:12px;color:var(--ink);font-family:inherit;outline:none;overflow:hidden}
.ap:focus-visible{box-shadow:0 0 0 2px var(--accent-soft)}
.ap-head{display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid var(--line)}
.ap-icon{display:grid;place-items:center;width:28px;height:28px;border-radius:8px;background:var(--accent-bg);color:var(--accent);flex:none}
.ap-title{flex:1;min-width:0;font-size:14px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ap-badge{font-size:12px;color:var(--muted);background:#f3f4f6;padding:2px 8px;border-radius:6px}
.ap-iconbtn{display:grid;place-items:center;border:0;background:none;color:var(--muted);padding:4px;border-radius:6px;cursor:pointer}
.ap-iconbtn:hover{background:#f3f4f6;color:var(--ink)}
.ap-body{padding:20px 16px 16px}
.ap-wave{position:relative;display:flex;align-items:center;gap:2px;height:96px;cursor:pointer;touch-action:none;user-select:none}
.ap-loading .ap-bar{animation:ap-pulse 1.2s ease-in-out infinite alternate}
@keyframes ap-pulse{to{opacity:.45}}
@media (prefers-reduced-motion:reduce){.ap-loading .ap-bar{animation:none}}
.ap-bar{flex:1;min-width:1px;border-radius:2px;background:var(--idle)}
.ap-bar.played{background:var(--accent)}
.ap-bar.preview{background:var(--accent-soft)}
.ap-playhead{position:absolute;top:-4px;bottom:-4px;width:2px;margin-left:-1px;background:var(--accent);border-radius:1px;pointer-events:none}
.ap-dot{position:absolute;bottom:-9px;width:10px;height:10px;margin-left:-3px;border-radius:50%;background:#f5a524;pointer-events:auto;transition:background .12s,transform .12s}
.ap-dot:hover{background:#d97706;transform:scale(1.2)}
.ap-tip{position:absolute;top:-34px;transform:translateX(-50%);background:var(--ink);color:#fff;font-size:12px;padding:3px 8px;border-radius:6px;white-space:nowrap;pointer-events:none;display:flex;flex-direction:column;align-items:center;max-width:220px}
.ap-tip em{font-style:normal;opacity:.75;font-size:11px;overflow:hidden;text-overflow:ellipsis;max-width:200px}
.ap-chapters{display:flex;gap:3px;margin-top:18px}
.ap-seg{flex-basis:0;height:12px;padding:4px 0;border:0;background:none;cursor:pointer;position:relative}
.ap-seg::before{content:"";position:absolute;left:0;right:0;top:4px;height:4px;border-radius:2px;background:var(--idle)}
.ap-seg span{position:absolute;left:0;top:4px;height:4px;border-radius:2px;background:var(--accent)}
.ap-seg:hover::before{background:#c3c6d6}
.ap-times{display:flex;justify-content:space-between;gap:12px;margin-top:6px;font-size:12px;color:var(--muted);font-variant-numeric:tabular-nums}
.ap-chap-label{color:var(--accent);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ap-controls{display:flex;align-items:center;justify-content:space-between;margin-top:14px}
.ap-side{display:flex;align-items:center;gap:6px;flex:1}
.ap-right{justify-content:flex-end}
.ap-main{display:flex;align-items:center;gap:16px}
.ap-play{display:grid;place-items:center;width:46px;height:46px;border-radius:50%;border:0;background:var(--accent);color:#fff;cursor:pointer;transition:transform .12s}
.ap-play:hover{background:#755BEA}
.ap-play:active{transform:scale(.95)}
.ap-skip{position:relative;display:grid;place-items:center;border:0;background:none;color:var(--ink);padding:4px;border-radius:50%;cursor:pointer}
.ap-skip:hover{background:#f3f4f6}
.ap-skip b{position:absolute;font-size:8px;font-weight:600;top:50%;left:50%;transform:translate(-50%,-45%)}
.ap-rate{border:1px solid var(--line);background:#fff;color:var(--ink);font-size:12px;padding:3px 10px;border-radius:8px;cursor:pointer;min-width:44px;font-variant-numeric:tabular-nums}
.ap-rate:hover{background:#f3f4f6}
.ap-range{width:80px;accent-color:var(--accent)}
.ap button:focus-visible,.ap-range:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
@media (max-width:520px){.ap-range{display:none}}
`;