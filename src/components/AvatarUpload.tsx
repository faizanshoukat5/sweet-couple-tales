import { useRef, useState, type ReactNode } from 'react';
import { Camera, ImagePlus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { AvatarError, fileToAvatarDataUrl } from '@/lib/avatarImage';
import { PersonAvatar } from '@/components/home/bits';

/**
 * Profile picture picker: tap the picture (or the button) to choose a photo from the gallery.
 * On a phone the system picker offers the gallery and the camera. No web address is ever asked for.
 */
export function AvatarUpload({
  value,
  emoji,
  name,
  onChange,
  className,
  pictureClassName,
  actions,
  stackOnPhone = false,
}: {
  /** the current picture (data URL or old web address); empty when there is none */
  value: string;
  /** a chosen emoji avatar, shown while there is no picture */
  emoji?: string | null;
  name: string;
  onChange: (url: string) => void;
  className?: string;
  pictureClassName?: string;
  /** extra options shown in the same row as the photo buttons (e.g. "Use emoji") */
  actions?: ReactNode;
  /** below 640px the picture sits on top and the buttons under it, smaller (for a narrow card); wider screens are unchanged */
  stackOnPhone?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      onChange(await fileToAvatarDataUrl(file));
    } catch (e) {
      setError(e instanceof AvatarError ? e.message : 'Could not use that picture. Please try another.');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = ''; // choosing the same file again must still fire
    }
  };

  return (
    <div className={cn('flex items-center gap-4', stackOnPhone && 'max-sm:flex-col max-sm:items-start max-sm:gap-2', className)}>
      <button
        type="button"
        onClick={() => input.current?.click()}
        aria-label="Choose a profile picture from your gallery"
        className="group relative shrink-0 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <PersonAvatar url={value || null} emoji={emoji} name={name} className={cn('h-20 w-20 text-3xl ring-4 ring-white shadow-soft', stackOnPhone && 'max-sm:h-14 max-sm:w-14 max-sm:text-2xl max-sm:ring-2', pictureClassName)} />
        <span className={cn('absolute -bottom-0.5 -right-0.5 grid h-8 w-8 place-items-center rounded-full bg-primary text-primary-foreground shadow-md ring-2 ring-white transition group-hover:scale-110', stackOnPhone && 'max-sm:h-6 max-sm:w-6')}>
          <Camera className={cn('h-4 w-4', stackOnPhone && 'max-sm:h-3 max-sm:w-3')} />
        </span>
      </button>

      <div className={cn('min-w-0 space-y-2', stackOnPhone && 'max-sm:w-full max-sm:space-y-1.5')}>
        <input
          ref={input}
          type="file"
          accept="image/*"
          data-avatar-input
          className="sr-only"
          tabIndex={-1}
          onChange={e => pick(e.target.files?.[0])}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" disabled={busy} onClick={() => input.current?.click()} className={cn('h-10 rounded-full bg-white/80 px-4', stackOnPhone && 'max-sm:h-auto max-sm:min-h-9 max-sm:whitespace-normal max-sm:px-3 max-sm:py-1.5 max-sm:text-xs max-sm:leading-tight')}>
            <ImagePlus className="h-4 w-4" /> {busy ? 'Preparing...' : value ? 'Change photo' : 'Upload from gallery'}
          </Button>
          {value && (
            <Button type="button" variant="ghost" onClick={() => { setError(null); onChange(''); }} className={cn('h-10 rounded-full px-3 text-muted-foreground', stackOnPhone && 'max-sm:h-9 max-sm:text-xs')} data-avatar-remove>
              <Trash2 className="h-4 w-4" /> Remove
            </Button>
          )}
          {actions}
        </div>
        {error ? (
          <p role="alert" className="text-xs font-medium text-destructive">{error}</p>
        ) : (
          <p className={cn('text-xs text-muted-foreground', stackOnPhone && 'max-sm:text-[10px] max-sm:leading-tight')}>Pick a photo from your gallery. It is cropped to a circle.</p>
        )}
      </div>
    </div>
  );
}
