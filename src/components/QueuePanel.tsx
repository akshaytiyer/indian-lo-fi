import type { Track } from "../types";

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

function chapterDuration(track: Track) {
  const start = track.start ?? 0;
  const end = track.end ?? start;
  return Math.max(0, end - start);
}

type QueueItem = {
  track: Track;
  trackIndex: number;
};

type Props = {
  items: QueueItem[];
  playing: boolean;
  onSelect: (trackIndex: number) => void;
  onClear: () => void;
};

export function QueuePanel({ items, playing, onSelect, onClear }: Props) {
  const countLabel = `${items.length} TRACK${items.length === 1 ? "" : "S"}`;

  return (
    <section className="lofi-queue" aria-label="Up next">
      <div className="lofi-queue-header">
        <div className="lofi-queue-header-left">
          <h2 className="lofi-queue-title">Up Next</h2>
          <span className="lofi-queue-badge">{countLabel}</span>
        </div>
        <button
          type="button"
          className="lofi-queue-clear"
          onClick={onClear}
          disabled={items.length === 0}
        >
          Clear Queue
        </button>
      </div>

      {items.length === 0 ? (
        <p className="lofi-queue-empty">No songs up next</p>
      ) : (
      <ul className="lofi-queue-list">
        {items.map((item, i) => {
          const isNext = i === 0;
          const cover =
            item.track.cover ||
            `https://i.ytimg.com/vi/${item.track.youtubeId}/hqdefault.jpg`;
          const duration = formatTime(chapterDuration(item.track));
          const startLabel = formatTime(item.track.start ?? 0);

          return (
            <li key={item.track.id}>
              <button
                type="button"
                className={`lofi-queue-row${isNext ? " is-next" : ""}`}
                onClick={() => onSelect(item.trackIndex)}
                aria-current={isNext ? "true" : undefined}
                aria-label={`Play ${item.track.title}, starts at ${startLabel}`}
              >
                <span className="lofi-queue-index" aria-hidden="true">
                  {isNext ? (
                    <img
                      className={`lofi-queue-dot${playing ? " is-live" : ""}`}
                      src="/player/queue-bars.svg"
                      alt=""
                      width={24}
                      height={6}
                    />
                  ) : (
                    i + 1
                  )}
                </span>
                <span className="lofi-queue-thumb">
                  <img src={cover} alt="" width={44} height={44} />
                </span>
                <span className="lofi-queue-meta">
                  <span className="lofi-queue-track-title">
                    {item.track.title}
                  </span>
                  <span className="lofi-queue-track-artist">
                    {item.track.artist}
                  </span>
                </span>
                <span className="lofi-queue-duration" title={`Starts ${startLabel}`}>
                  {duration}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      )}
    </section>
  );
}
