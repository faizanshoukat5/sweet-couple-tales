import { useRef, useState } from 'react';
import { Camera, ImagePlus, RotateCcw, Smile } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { PersonAvatar } from '@/components/home/bits';
import { AvatarError, fileToAvatarDataUrl } from '@/lib/avatarImage';
import { EMOJI_AVATARS } from '@/lib/avatarEmojis';
import { isEmptyLook, type ChatPerson, type PartnerLook } from '@/lib/chatPeople';
import { cn } from '@/lib/utils';

/**
 * The partner's picture in the chat header. Tap it to choose what YOU see for your partner in this chat: a photo from your
 * gallery or an emoji, instead of the picture they uploaded. Only you see it; their profile is never changed.
 */
export function PartnerLookPicker({
  shown,
  partnerOwn,
  look,
  onChange,
  children,
}: {
  /** what the chat shows now (the choice, or their own picture) */
  shown: ChatPerson;
  /** their own profile picture */
  partnerOwn: ChatPerson;
  look: PartnerLook | null;
  /** null = back to their own picture. Answers false when the device would not keep the choice */
  onChange: (next: PartnerLook | null) => boolean;
  /** the trigger (the avatar in the header) */
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [emojis, setEmojis] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const custom = !isEmptyLook(look);

  const save = (next: PartnerLook | null) => {
    const kept = onChange(next);
    setNote(kept ? null : 'Could not keep this on your device (storage is full). It shows for now only.');
  };

  const pickPhoto = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    setNote(null);
    try {
      save({ photo: await fileToAvatarDataUrl(f) });
      setEmojis(false);
    } catch (e) {
      setNote(e instanceof AvatarError ? e.message : 'Could not use that picture. Please try another.');
    } finally {
      setBusy(false);
      if (file.current) file.current.value = ''; // choosing the same file again must still fire
    }
  };

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setEmojis(false); setNote(null); } }}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={8}
        collisionPadding={8}
        data-partner-look
        className="w-[min(19rem,calc(100vw-1.5rem))] rounded-2xl p-3"
      >
        <div className="flex items-center gap-3">
          <PersonAvatar url={shown.url} emoji={shown.emoji} name={shown.name} className="h-14 w-14 shrink-0 text-2xl" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground">Picture for {shown.name}</p>
            <p className="text-xs leading-snug text-muted-foreground">Only you see this, on this device.</p>
          </div>
        </div>

        <input ref={file} type="file" accept="image/*" data-look-input className="sr-only" tabIndex={-1} onChange={(e) => void pickPhoto(e.target.files?.[0])} />
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => file.current?.click()} className="h-9 rounded-full px-3" data-look-photo>
            <ImagePlus className="h-4 w-4" /> {busy ? 'Preparing...' : look?.photo ? 'Change photo' : 'Choose photo'}
          </Button>
          <Button type="button" variant="outline" size="sm" aria-expanded={emojis} onClick={() => setEmojis((v) => !v)} className={cn('h-9 rounded-full px-3', emojis && 'bg-accent')} data-look-emoji-toggle>
            <Smile className="h-4 w-4" /> Use emoji
          </Button>
          {custom && (
            <Button type="button" variant="ghost" size="sm" onClick={() => { save(null); setEmojis(false); }} className="h-9 rounded-full px-3 text-muted-foreground" data-look-reset>
              <RotateCcw className="h-4 w-4" /> Their own picture
            </Button>
          )}
        </div>

        {emojis && (
          <div className="mt-2 grid max-h-[min(12rem,35vh)] grid-cols-7 gap-1 overflow-y-auto" data-look-emojis>
            {EMOJI_AVATARS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                data-emoji={emoji}
                aria-label={`Use ${emoji}`}
                className={cn(
                  'grid h-9 w-9 place-items-center rounded-full border border-transparent text-xl transition-colors hover:bg-accent',
                  look?.emoji === emoji && 'border-primary/60 bg-accent'
                )}
                onClick={() => { save({ emoji }); setEmojis(false); }}
              >
                {emoji}
              </button>
            ))}
          </div>
        )}

        {note && <p role="alert" className="mt-2 text-xs font-medium text-destructive">{note}</p>}
        {!custom && partnerOwn.url === null && partnerOwn.emoji === null && (
          <p className="mt-2 text-xs text-muted-foreground">They have not added a picture yet, so their initial shows.</p>
        )}
      </PopoverContent>
    </Popover>
  );
}

/** the small camera badge on the header picture: the sign that it can be tapped */
export const LookBadge = () => (
  <span aria-hidden className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-primary text-primary-foreground shadow ring-2 ring-background">
    <Camera className="h-2.5 w-2.5" />
  </span>
);
