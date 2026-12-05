import { useRef, useState, type ReactNode } from 'react';
import { UserRound } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { useHome } from './HomeContext';

/**
 * The two photos and names at the top of the dashboard are one button. Tapping any of them opens a small menu with
 * exactly one option: edit my profile. (There is deliberately no arrow next to them and no other options.)
 */
export function ProfileMenu({ children, className }: { children: ReactNode; className?: string }) {
  const { myName, partnerName, setProfileOpen } = useHome();
  const [open, setOpen] = useState(false);
  // when the menu item opens a dialog, focus must go to that dialog, not back to the trigger
  const chose = useRef(false);

  const editProfile = () => {
    chose.current = true;
    setOpen(false);
    setProfileOpen(true);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-profile-trigger
          aria-label={`${partnerName ? `${myName} and ${partnerName}` : myName}: edit my profile`}
          className={cn(
            // no bar behind the circles and names in any state: the circles themselves lift on hover (see Hub)
            'group -m-2 flex cursor-pointer items-center gap-4 rounded-3xl bg-transparent p-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring',
            className
          )}
        >
          {children}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={10}
        data-profile-menu
        aria-label="Profile options"
        className="w-[min(92vw,19rem)] rounded-3xl border-white/80 bg-card p-2 shadow-romantic"
        onCloseAutoFocus={e => { if (chose.current) { e.preventDefault(); chose.current = false; } }}
      >
        <button
          type="button"
          data-profile-edit
          onClick={editProfile}
          className="flex min-h-[60px] w-full items-center gap-3 rounded-2xl px-2.5 py-2 text-left transition hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring active:scale-[0.99]"
        >
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent text-primary"><UserRound className="h-5 w-5" /></span>
          <span className="min-w-0">
            <span className="block font-semibold leading-tight text-foreground">Edit my profile</span>
            <span className="block text-xs text-muted-foreground">Photo, name and anniversary</span>
          </span>
        </button>
      </PopoverContent>
    </Popover>
  );
}
