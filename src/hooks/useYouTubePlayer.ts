import { useCallback, useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    YT?: typeof YT;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<typeof YT> | null = null;

function loadYouTubeApi(): Promise<typeof YT> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;

  apiPromise = new Promise((resolve) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      resolve(window.YT!);
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(script);
  });

  return apiPromise;
}

type Options = {
  initialVideoId: string;
  /** Skip intros / ads bumpers — mirrors saloon.wtf start offset */
  initialStart?: number;
  onEnded?: () => void;
};

export function useYouTubePlayer({
  initialVideoId,
  initialStart = 5,
  onEnded,
}: Options) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YT.Player | null>(null);
  const startedRef = useRef(false);
  const onEndedRef = useRef(onEnded);
  onEndedRef.current = onEnded;

  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    let cancelled = false;

    loadYouTubeApi().then((YT) => {
      if (cancelled || !containerRef.current || playerRef.current) return;

      playerRef.current = new YT.Player(containerRef.current, {
        videoId: initialVideoId,
        playerVars: {
          controls: 0,
          disablekb: 1,
          playsinline: 1,
          rel: 0,
          modestbranding: 1,
          ...(initialStart ? { start: initialStart } : {}),
        },
        events: {
          onReady: () => setReady(true),
          onStateChange: (event) => {
            const state = window.YT!.PlayerState;
            if (event.data === state.PLAYING) setPlaying(true);
            else if (event.data === state.PAUSED) setPlaying(false);
            else if (event.data === state.ENDED) onEndedRef.current?.();
          },
        },
      });
    });

    return () => {
      cancelled = true;
      try {
        playerRef.current?.destroy?.();
      } catch {
        /* iframe may already be gone */
      }
      playerRef.current = null;
      setReady(false);
      setPlaying(false);
    };
    // Mount once — subsequent tracks use loadAndPlay
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const getProgress = useCallback(() => {
    const player = playerRef.current;
    if (!player || typeof player.getCurrentTime !== "function") {
      return { current: 0, duration: 0 };
    }
    return {
      current: player.getCurrentTime() || 0,
      duration: player.getDuration() || 0,
    };
  }, []);

  const play = useCallback(() => {
    startedRef.current = true;
    playerRef.current?.playVideo();
  }, []);

  const pause = useCallback(() => {
    playerRef.current?.pauseVideo();
  }, []);

  const toggle = useCallback(() => {
    if (playing) pause();
    else play();
  }, [playing, play, pause]);

  const loadAndPlay = useCallback((videoId: string) => {
    startedRef.current = true;
    playerRef.current?.loadVideoById(videoId);
  }, []);

  const seekToFraction = useCallback((fraction: number) => {
    const player = playerRef.current;
    if (!player) return;
    const duration = player.getDuration();
    if (duration) player.seekTo(duration * fraction, true);
  }, []);

  return {
    containerRef,
    ready,
    playing,
    started: startedRef,
    play,
    pause,
    toggle,
    loadAndPlay,
    seekToFraction,
    getProgress,
  };
}
