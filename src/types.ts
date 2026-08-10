export type Track = {
  id: string;
  youtubeId: string;
  title: string;
  artist: string;
  cover?: string | null;
  /** Chapter start within the YouTube video (seconds) */
  start?: number;
  /** Chapter end within the YouTube video (seconds) */
  end?: number;
};
