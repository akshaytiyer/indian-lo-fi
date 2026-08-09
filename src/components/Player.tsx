import { useEffect, useRef, useState } from "react";
import { useYouTubePlayer } from "../hooks/useYouTubePlayer";
import type { Track } from "../types";

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

type Props = {
  tracks: Track[];
};

export function Player({ tracks }: Props) {
  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);
  const loadRef = useRef<(id: string) => void>(() => {});
  indexRef.current = index;

  const track = tracks[index] ?? tracks[0];
  const [progress, setProgress] = useState({ current: 0, duration: 0 });

  const player = useYouTubePlayer({
    initialVideoId: tracks[0].youtubeId,
    initialStart: 5,
    onEnded: () => {
      const next = (indexRef.current + 1) % tracks.length;
      indexRef.current = next;
      setIndex(next);
      loadRef.current(tracks[next].youtubeId);
    },
  });

  loadRef.current = player.loadAndPlay;

  const goTo = (next: number) => {
    const wrapped = (next + tracks.length) % tracks.length;
    indexRef.current = wrapped;
    setIndex(wrapped);
    player.loadAndPlay(tracks[wrapped].youtubeId);
  };

  useEffect(() => {
    if (!player.ready) return;
    const id = window.setInterval(() => {
      setProgress(player.getProgress());
    }, 250);
    return () => window.clearInterval(id);
  }, [player.ready, player.getProgress]);

  const fraction =
    progress.duration > 0 ? progress.current / progress.duration : 0;

  const onSeek = (event: React.MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const value = (event.clientX - rect.left) / rect.width;
    player.seekToFraction(Math.min(1, Math.max(0, value)));
  };

  return (
    <div className="player-wrap">
      <div className="yt-hidden" aria-hidden="true">
        <div ref={player.containerRef} />
      </div>

      <div className="player">
        <div className="vinyl-wrap">
          <div
            className="vinyl"
            style={{
              animationPlayState: player.playing ? "running" : "paused",
            }}
          >
            {track.cover ? (
              <img src={track.cover} alt="" />
            ) : (
              <div className="vinyl-fallback" />
            )}
          </div>
          <div className="vinyl-hub" />
        </div>

        <div className="player-meta">
          <p className="track-title">{track.title}</p>
          <p className="track-artist">{track.artist}</p>

          <div
            className="seek"
            role="slider"
            aria-label="Seek"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(fraction * 100)}
            onClick={onSeek}
          >
            <div className="seek-track">
              <div
                className="seek-fill"
                style={{ width: `${fraction * 100}%` }}
              />
            </div>
            <div
              className="seek-thumb"
              style={{ left: `${fraction * 100}%` }}
            />
          </div>

          <div className="time-row">
            <span>{formatTime(progress.current)}</span>
            <span>{formatTime(progress.duration)}</span>
          </div>
        </div>

        <div className="controls">
          <button
            type="button"
            className="ctrl"
            aria-label="Previous track"
            onClick={() => goTo(index - 1)}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
              <path d="M6 6h2v12H6zm3.5 6 8.5 6V6z" />
            </svg>
          </button>
          <button
            type="button"
            className="ctrl ctrl-main"
            aria-label={player.playing ? "Pause" : "Play"}
            onClick={player.toggle}
            disabled={!player.ready}
          >
            {player.playing ? (
              <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
                <path d="M7 5h4v14H7zm6 0h4v14h-4z" />
              </svg>
            ) : (
              <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
                <path d="M8 5v14l11-7z" />
              </svg>
            )}
          </button>
          <button
            type="button"
            className="ctrl"
            aria-label="Next track"
            onClick={() => goTo(index + 1)}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
              <path d="M16 6h2v12h-2zM6 18l8.5-6L6 6z" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
