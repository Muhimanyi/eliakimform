import { useRef, useState } from 'react';
import { Upload, Trash2, ImageIcon, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';

interface ImageUploadProps {
  value: string | null;
  onChange: (url: string | null) => void;
  label?: string;
}

const ACCEPTED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const MAX_SIZE = 5 * 1024 * 1024; // 5 MB

export function ImageUpload({ value, onChange, label = 'Image de la formation' }: ImageUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(value);

  const handleFile = async (file: File) => {
    setError(null);

    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError('Format non supporte. Utilisez JPG, PNG ou WebP.');
      return;
    }

    if (file.size > MAX_SIZE) {
      setError('L\'image est trop lourde (5 Mo maximum).');
      return;
    }

    setUploading(true);

    try {
      const { url } = await api.storage.uploadImage(file);
      setPreview(url);
      onChange(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du telechargement.');
    } finally {
      setUploading(false);
    }
  };

  const handleReplace = () => {
    inputRef.current?.click();
  };

  const handleRemove = async () => {
    if (value) {
      await api.storage.deleteImage(value);
    }
    setPreview(null);
    onChange(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div>
      <label className="label">{label}</label>

      {preview ? (
        <div className="space-y-3">
          <div className="relative rounded-xl overflow-hidden border border-neutral-300/30 bg-neutral-100 aspect-video">
            <img
              src={preview}
              alt="Apercu"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleReplace}
              disabled={uploading}
              className="btn-secondary text-sm py-2 px-3 flex items-center gap-2"
            >
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              Remplacer
            </button>
            <button
              type="button"
              onClick={handleRemove}
              disabled={uploading}
              className="btn text-sm py-2 px-3 bg-error-500/10 text-error-500 hover:bg-error-500/20 border border-error-500/20 flex items-center gap-2 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              Supprimer
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="w-full rounded-xl border-2 border-dashed border-neutral-300/40 hover:border-primary-600/50 bg-neutral-100/50 hover:bg-primary-600/5 transition-colors py-8 flex flex-col items-center gap-3 group"
        >
          {uploading ? (
            <Loader2 className="w-8 h-8 text-primary-600 animate-spin" />
          ) : (
            <div className="w-12 h-12 rounded-full bg-primary-600/10 flex items-center justify-center group-hover:bg-primary-600/20 transition-colors">
              <Upload className="w-5 h-5 text-primary-600" />
            </div>
          )}
          <div className="text-center">
            <p className="text-sm font-medium text-white">
              {uploading ? 'Telechargement...' : 'Importer une image'}
            </p>
            <p className="text-xs text-neutral-400 mt-1 flex items-center gap-1 justify-center">
              <ImageIcon className="w-3 h-3" /> JPG, PNG, WebP — 5 Mo max
            </p>
          </div>
        </button>
      )}

      {error && (
        <p className="text-xs text-error-500 mt-2">{error}</p>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
        }}
      />
    </div>
  );
}
