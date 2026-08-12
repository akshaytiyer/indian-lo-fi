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
  initialStart?: number;
  onEnded?: () => void;
};

/** Block PiP — we only want audio from the hidden embed. */
const IFRAME_ALLOW =
  "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; web-share";

function disablePictureInPicture(player: YT.Player) {
  const iframe = player.getIframe?.();
  if (!iframe) return;
  iframe.setAttribute("allow", IFRAME_ALLOW);
  iframe.removeAttribute("allowfullscreen");
  iframe.setAttribute("playsinline", "1");
}

function exitPictureInPicture() {
  const doc = document as Document & {
    pictureInPictureElement?: Element | null;
    exitPictureInPicture?: () => Promise<void>;
  };
  if (doc.pictureInPictureElement && doc.exitPictureInPicture) {
    void doc.exitPictureInPicture().catch(() => {});
  }
}

export function useYouTubePlayer({
  initialVideoId,
  initialStart = 0,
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
    const onEnterPip = () => exitPictureInPicture();
    document.addEventListener("enterpictureinpicture", onEnterPip, true);
    document.addEventListener("visibilitychange", exitPictureInPicture);
    window.addEventListener("pagehide", exitPictureInPicture);
    return () => {
      document.removeEventListener("enterpictureinpicture", onEnterPip, true);
      document.removeEventListener("visibilitychange", exitPictureInPicture);
      window.removeEventListener("pagehide", exitPictureInPicture);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    loadYouTubeApi().then((YT) => {
      if (cancelled || !containerRef.current || playerRef.current) return;

      playerRef.current = new YT.Player(containerRef.current, {
        videoId: initialVideoId,
        width: 1,
        height: 1,
        playerVars: {
          controls: 0,
          disablekb: 1,
          fs: 0,
          playsinline: 1,
          rel: 0,
          modestbranding: 1,
          ...(initialStart > 0 ? { start: Math.floor(initialStart) } : {}),
        },
        events: {
          onReady: (event) => {
            disablePictureInPicture(event.target);
            setReady(true);
          },
          onStateChange: (event) => {
            disablePictureInPicture(event.target);
            const state = window.YT!.PlayerState;
            if (event.data === state.PLAYING) {
              setPlaying(true);
              exitPictureInPicture();
            } else if (event.data === state.PAUSED) setPlaying(false);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const getAbsoluteTime = useCallback(() => {
    const player = playerRef.current;
    if (!player || typeof player.getCurrentTime !== "function") return 0;
    return player.getCurrentTime() || 0;
  }, []);

  const getVideoDuration = useCallback(() => {
    const player = playerRef.current;
    if (!player || typeof player.getDuration !== "function") return 0;
    return player.getDuration() || 0;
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

  const loadAndPlay = useCallback((videoId: string, startSeconds = 0) => {
    startedRef.current = true;
    const player = playerRef.current;
    if (!player) return;
    player.loadVideoById({
      videoId,
      startSeconds: Math.max(0, Math.floor(startSeconds)),
    });
  }, []);

  const seekTo = useCallback((seconds: number, andPlay = true) => {
    startedRef.current = true;
    const player = playerRef.current;
    if (!player) return;
    player.seekTo(Math.max(0, seconds), true);
    if (andPlay) player.playVideo();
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
    seekTo,
    getAbsoluteTime,
    getVideoDuration,
  };
}
