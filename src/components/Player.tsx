import { useEffect, useMemo, useRef, useState } from "react";
import { useYouTubePlayer } from "../hooks/useYouTubePlayer";
import type { Track } from "../types";
import { QueuePanel } from "./QueuePanel";

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

function shuffleOrder(length: number, current: number) {
  const rest = Array.from({ length }, (_, i) => i).filter((i) => i !== current);
  for (let i = rest.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return [current, ...rest];
}

function chapterBounds(track: Track, videoDuration: number) {
  const start = track.start ?? 0;
  const end =
    typeof track.end === "number"
      ? track.end
      : videoDuration > 0
        ? videoDuration
        : start + 1;
  return { start, end: Math.max(end, start + 1) };
}

type Props = {
  tracks: Track[];
};

export function Player({ tracks }: Props) {
  const [index, setIndex] = useState(0);
  const [order, setOrder] = useState(() => tracks.map((_, i) => i));
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const indexRef = useRef(0);
  const orderRef = useRef(order);
  const repeatRef = useRef(false);
  const advancingRef = useRef(false);

  indexRef.current = index;
  orderRef.current = order;
  repeatRef.current = repeat;

  const track = tracks[index] ?? tracks[0];
  const cover =
    track.cover ||
    `https://i.ytimg.com/vi/${track.youtubeId}/hqdefault.jpg`;
  const [progress, setProgress] = useState({ current: 0, duration: 0 });

  const playChapter = (
    nextIndex: number,
    api: {
      loadAndPlay: (id: string, start?: number) => void;
      seekTo: (seconds: number, andPlay?: boolean) => void;
    },
  ) => {
    const next = tracks[nextIndex];
    const prev = tracks[indexRef.current];
    const start = next.start ?? 0;
    indexRef.current = nextIndex;
    setIndex(nextIndex);

    if (prev?.youtubeId === next.youtubeId) {
      api.seekTo(start, true);
    } else {
      api.loadAndPlay(next.youtubeId, start);
    }
  };

  const player = useYouTubePlayer({
    initialVideoId: tracks[0].youtubeId,
    initialStart: tracks[0].start ?? 0,
    onEnded: () => {
      if (repeatRef.current) {
        player.seekTo(tracks[indexRef.current].start ?? 0, true);
        return;
      }
      const currentOrder = orderRef.current;
      const pos = currentOrder.indexOf(indexRef.current);
      const nextIndex = currentOrder[(pos + 1) % currentOrder.length];
      if (nextIndex === indexRef.current && !repeatRef.current) {
        player.pause();
        return;
      }
      playChapter(nextIndex, player);
    },
  });

  const goRelative = (delta: number) => {
    const currentOrder = orderRef.current;
    const pos = currentOrder.indexOf(indexRef.current);
    const nextIndex =
      currentOrder[(pos + delta + currentOrder.length) % currentOrder.length];
    advancingRef.current = false;
    playChapter(nextIndex, player);
  };

  const toggleShuffle = () => {
    setShuffle((on) => {
      const next = !on;
      if (next) {
        const nextOrder = shuffleOrder(tracks.length, indexRef.current);
        orderRef.current = nextOrder;
        setOrder(nextOrder);
      } else {
        const sequential = tracks.map((_, i) => i);
        orderRef.current = sequential;
        setOrder(sequential);
      }
      return next;
    });
  };

  useEffect(() => {
    if (!player.ready) return;

    const id = window.setInterval(() => {
      const absolute = player.getAbsoluteTime();
      const videoDuration = player.getVideoDuration();
      const current = tracks[indexRef.current];
      const { start, end } = chapterBounds(current, videoDuration);
      const duration = end - start;
      const relative = Math.min(duration, Math.max(0, absolute - start));

      setProgress({ current: relative, duration });

      // Auto-advance at chapter boundary (same long video)
      if (
        !advancingRef.current &&
        absolute >= end - 0.35 &&
        player.playing
      ) {
        advancingRef.current = true;
        if (repeatRef.current) {
          player.seekTo(start, true);
          window.setTimeout(() => {
            advancingRef.current = false;
          }, 500);
          return;
        }
        const currentOrder = orderRef.current;
        const pos = currentOrder.indexOf(indexRef.current);
        const nextIndex = currentOrder[(pos + 1) % currentOrder.length];
        if (nextIndex === indexRef.current && !repeatRef.current) {
          player.pause();
          advancingRef.current = false;
          return;
        }
        playChapter(nextIndex, player);
        window.setTimeout(() => {
          advancingRef.current = false;
        }, 600);
      }
    }, 250);

    return () => window.clearInterval(id);
  }, [player.ready, player.playing, player.getAbsoluteTime, player.getVideoDuration, player.seekTo, player, tracks]);

  const fraction =
    progress.duration > 0 ? progress.current / progress.duration : 0;

  const onSeek = (event: React.MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const value = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const videoDuration = player.getVideoDuration();
    const { start, end } = chapterBounds(track, videoDuration);
    const target = start + (end - start) * value;
    player.seekTo(target, true);
  };

  const queueItems = useMemo(() => {
    const pos = order.indexOf(index);
    const startPos = pos >= 0 ? pos + 1 : 0;
    return order.slice(startPos).map((trackIndex) => ({
      track: tracks[trackIndex],
      trackIndex,
    }));
  }, [order, index, tracks]);

  const clearQueue = () => {
    const nextOrder = [indexRef.current];
    orderRef.current = nextOrder;
    setOrder(nextOrder);
    setShuffle(false);
  };

  const selectFromQueue = (trackIndex: number) => {
    advancingRef.current = false;
    playChapter(trackIndex, player);
  };

  return (
    <div className="player-wrap">
      <div className="yt-hidden" aria-hidden="true">
        <div ref={player.containerRef} />
      </div>

      <div className="lofi-player">
        <div className="lofi-art">
          <img src={cover} alt={`${track.title} album art`} />
        </div>

        <div className="lofi-side">
          <div className="lofi-header">
            <div className="now-playing-pill" aria-live="polite">
              <img
                className={`pulse-dot${player.playing ? " is-live" : ""}`}
                src="/player/pulse-dot.svg"
                alt=""
                width={6}
                height={6}
              />
              <span>now playing</span>
            </div>
            <div className="lofi-meta">
              <p className="lofi-title">{track.title}</p>
              <p className="lofi-artist">{track.artist}</p>
            </div>
          </div>

          <div className="lofi-spacer" aria-hidden="true" />

          <div className="lofi-progress">
            <div
              className="lofi-seek"
              role="slider"
              aria-label="Seek"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(fraction * 100)}
              onClick={onSeek}
            >
              <div className="lofi-seek-track">
                <div
                  className="lofi-seek-fill"
                  style={{ width: `${fraction * 100}%` }}
                >
                  <img
                    className="lofi-seek-knob"
                    src="/player/slider-knob.svg"
                    alt=""
                    width={10}
                    height={10}
                  />
                </div>
              </div>
            </div>
            <div className="lofi-time">
              <span>{formatTime(progress.current)}</span>
              <span className="lofi-time-end">
                {formatTime(progress.duration)}
              </span>
            </div>
          </div>

          <div className="lofi-spacer" aria-hidden="true" />

          <div className="lofi-controls">
            <button
              type="button"
              className={`lofi-ctrl soft${shuffle ? " is-active" : ""}`}
              aria-label="Shuffle"
              aria-pressed={shuffle}
              onClick={toggleShuffle}
            >
              <img src="/player/shuffle.svg" alt="" width={18} height={18} />
            </button>
            <button
              type="button"
              className="lofi-ctrl"
              aria-label="Previous track"
              onClick={() => goRelative(-1)}
            >
              <img src="/player/skip-back.svg" alt="" width={20} height={20} />
            </button>
            <button
              type="button"
              className="lofi-play"
              aria-label={player.playing ? "Pause" : "Play"}
              onClick={player.toggle}
              disabled={!player.ready}
            >
              <img
                src={player.playing ? "/player/pause.svg" : "/player/play.svg"}
                alt=""
                width={18}
                height={18}
              />
            </button>
            <button
              type="button"
              className="lofi-ctrl"
              aria-label="Next track"
              onClick={() => goRelative(1)}
            >
              <img
                src="/player/skip-forward.svg"
                alt=""
                width={20}
                height={20}
              />
            </button>
            <button
              type="button"
              className={`lofi-ctrl soft${repeat ? " is-active" : ""}`}
              aria-label="Repeat"
              aria-pressed={repeat}
              onClick={() => setRepeat((v) => !v)}
            >
              <img src="/player/repeat.svg" alt="" width={18} height={18} />
            </button>
          </div>
        </div>
      </div>

      <QueuePanel
        items={queueItems}
        playing={player.playing}
        onSelect={selectFromQueue}
        onClear={clearQueue}
      />
    </div>
  );
}
