import { PlayCircle } from 'lucide-react';

function getEmbedUrl(url: string): { type: 'youtube' | 'vimeo' | 'file' | 'iframe'; src: string } | null {
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) return { type: 'youtube', src: `https://www.youtube.com/embed/${yt[1]}` };
  const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeo) return { type: 'vimeo', src: `https://player.vimeo.com/video/${vimeo[1]}` };
  if (/\.(mp4|webm|ogg|mov|m4v)(\?.*)?$/i.test(url)) return { type: 'file', src: url };
  if (/^https:\/\//i.test(url)) return { type: 'iframe', src: url };
  return null;
}

export function VideoPlayer({ url, title }: { url: string; title: string }) {
  const embed = getEmbedUrl(url);

  if (!embed) {
    return (
      <div className="aspect-video rounded-xl bg-neutral-100 flex flex-col items-center justify-center text-center p-4">
        <PlayCircle className="w-10 h-10 text-neutral-400 mb-2" />
        <p className="text-sm text-neutral-500">Format de vidéo non pris en charge.</p>
      </div>
    );
  }

  if (embed.type === 'file') {
    return (
      <video
        controls
        preload="metadata"
        playsInline
        className="w-full aspect-video rounded-xl bg-black"
        src={embed.src}
      />
    );
  }

  return (
    <iframe
      src={embed.src}
      title={`Preuve vidéo — ${title}`}
      className="w-full aspect-video rounded-xl"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      allowFullScreen
      loading="lazy"
    />
  );
}
