import { useEffect, useState } from 'react';
import { WidgetRendererProps, FrontendWidgetPlugin } from '../types';
import { resolveMediaUrl } from '../../lib/api';

export function ImageWidgetRenderer({ config, fitMode }: WidgetRendererProps) {
  const url = resolveMediaUrl(config.url || '');
  const fit = config.fitMode || fitMode || 'cover';
  if (!url) {
    return <div className="w-full h-full flex items-center justify-center text-xs text-gray-500">No image selected</div>;
  }
  return (
    <img
      src={url}
      alt={config.alt || ''}
      className="w-full h-full"
      style={{ objectFit: fit }}
    />
  );
}

export function VideoWidgetRenderer({ config, fitMode }: WidgetRendererProps) {
  const url = resolveMediaUrl(config.url || '');
  const fit = config.fitMode || fitMode || 'cover';
  if (!url) {
    return <div className="w-full h-full flex items-center justify-center text-xs text-gray-500">No video selected</div>;
  }
  return (
    <video
      src={url}
      autoPlay
      muted={config.muted !== false}
      loop={config.loop !== false}
      playsInline
      className="w-full h-full"
      style={{ objectFit: fit }}
    />
  );
}

export function PdfWidgetRenderer({ config }: WidgetRendererProps) {
  const url = resolveMediaUrl(config.url || '');
  const durationSec = Math.max(3, Number(config.pageDurationSec) || 10);
  const totalPages = Math.max(1, Number(config.totalPages) || 1);
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
    if (totalPages <= 1) return;
    const id = setInterval(() => {
      setPage(p => (p >= totalPages ? 1 : p + 1));
    }, durationSec * 1000);
    return () => clearInterval(id);
  }, [durationSec, totalPages, url]);

  if (!url) {
    return <div className="w-full h-full flex items-center justify-center text-xs text-gray-500">No PDF selected</div>;
  }

  return (
    <div className="relative w-full h-full bg-gray-900">
      <iframe
        key={`${url}#page=${page}`}
        src={`${url}#page=${page}&toolbar=0&navpanes=0&scrollbar=0`}
        title="PDF Viewer"
        className="w-full h-full border-0"
      />
      {totalPages > 1 && (
        <div className="absolute bottom-2 right-2 bg-black/70 text-white text-[10px] px-2 py-0.5 rounded">
          Page {page}/{totalPages}
        </div>
      )}
    </div>
  );
}

export const mediaWidgetPlugins: FrontendWidgetPlugin[] = [
  { key: 'image', Renderer: ImageWidgetRenderer },
  { key: 'video', Renderer: VideoWidgetRenderer },
  { key: 'pdf',   Renderer: PdfWidgetRenderer },
];
