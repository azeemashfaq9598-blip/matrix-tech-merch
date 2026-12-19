import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Loader2, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { fetchProductVideo } from '../lib/storeService';
import { resolveVideoSource } from '../types';

interface VideoPlayerStageProps {
  productId: string;
  videoUrl?: string;
  hasUploadedVideo?: boolean;
  poster?: string;
  title: string;
  compact?: boolean;
}

export function VideoPlayerStage({
  productId,
  videoUrl = '',
  hasUploadedVideo = false,
  poster,
  title,
  compact = false,
}: VideoPlayerStageProps) {
  const [resolvedRawUrl, setResolvedRawUrl] = useState(videoUrl.trim());
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    let active = true;
    const directUrl = videoUrl.trim();
    if (directUrl) {
      setResolvedRawUrl(directUrl);
      setLoadError(false);
      setLoading(false);
      return;
    }
    if (hasUploadedVideo) {
      setLoading(true);
      setLoadError(false);
      void fetchProductVideo(productId).then((dataUrl) => {
        if (!active) return;
        setResolvedRawUrl(dataUrl || '');
        if (!dataUrl) setLoadError(true);
        setLoading(false);
      });
    } else {
      setResolvedRawUrl('');
      setLoading(false);
    }
    return () => {
      active = false;
    };
  }, [productId, videoUrl, hasUploadedVideo]);

  const info = resolveVideoSource(resolvedRawUrl);

  const togglePlay = (e: MouseEvent) => {
    e.stopPropagation();
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play().then(() => setPlaying(true)).catch(() => setLoadError(true));
    } else {
      el.pause();
      setPlaying(false);
    }
  };

  const toggleMute = (e: MouseEvent) => {
    e.stopPropagation();
    const el = videoRef.current;
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (el) el.muted = nextMuted;
  };

  if (loading) {
    return (
      <div className="w-full h-full bg-[#0D0D0D] text-[#D4AF37] flex flex-col items-center justify-center gap-2 p-4">
        <Loader2 className="w-6 h-6 animate-spin" />
        <span className="text-xs text-neutral-300">Loading product video...</span>
      </div>
    );
  }

  if (loadError || !info) {
    return (
      <div className="w-full h-full bg-[#0D0D0D] text-neutral-300 flex flex-col items-center justify-center gap-2 p-4 text-center">
        <span className="text-xs font-medium text-[#E91E63]">Video unavailable</span>
        <span className="text-[11px] text-neutral-400">Try viewing the product photos instead.</span>
      </div>
    );
  }

  if (info.kind === 'iframe') {
    return (
      <div className="w-full h-full bg-[#0D0D0D]" onClick={(e) => e.stopPropagation()}>
        <iframe
          src={info.src}
          title={`${title} product video`}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="w-full h-full border-0"
        />
      </div>
    );
  }

  return (
    <div
      className="relative w-full h-full bg-[#0D0D0D] flex items-center justify-center"
      onClick={compact ? togglePlay : (e) => e.stopPropagation()}
    >
      <video
        ref={videoRef}
        src={info.src}
        poster={poster}
        playsInline
        loop
        muted={muted}
        controls={!compact}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onError={() => setLoadError(true)}
        className="w-full h-full object-contain bg-[#0D0D0D]"
      />

      {compact && (
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? `Pause ${title} video` : `Play ${title} video`}
          className={`absolute inset-0 m-auto h-12 w-12 rounded-full bg-[#0D0D0D]/80 hover:bg-[#D4AF37] text-[#FAF9F7] hover:text-[#0D0D0D] flex items-center justify-center transition-all cursor-pointer ${
            playing ? 'opacity-0 hover:opacity-100 focus-visible:opacity-100' : 'opacity-100'
          }`}
        >
          {playing ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
        </button>
      )}

      <button
        type="button"
        onClick={toggleMute}
        aria-label={muted ? `Unmute ${title} video` : `Mute ${title} video`}
        className={`absolute ${compact ? 'bottom-10 right-2.5' : 'top-3 right-3'} h-8 px-2.5 rounded-full bg-[#0D0D0D]/80 hover:bg-[#E91E63] text-white text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer z-20`}
      >
        {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
        <span>{muted ? 'Muted' : 'Sound'}</span>
      </button>
    </div>
  );
}
