import type { ReactNode } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer';
import { cn } from '@/lib/utils';
import { useMediaQuery } from './useMediaQuery';

/**
 * A bottom sheet on phones, a centred dialog from tablet width up. The children only exist while it is open,
 * so a form inside always starts fresh. Use <SheetFooter> for a Save button that stays pinned while the form scrolls.
 */
export function ResponsiveSheet({ open, onOpenChange, title, description, children }: { open: boolean; onOpenChange: (open: boolean) => void; title: string; description?: string; children: ReactNode }) {
  const desktop = useMediaQuery('(min-width: 768px)');
  if (desktop) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-3xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">{title}</DialogTitle>
            <DialogDescription>{description ?? ''}</DialogDescription>
          </DialogHeader>
          {children}
        </DialogContent>
      </Dialog>
    );
  }
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="max-h-[92dvh] rounded-t-[28px] bg-card">
        <DrawerHeader className="pb-2 text-left">
          <DrawerTitle className="font-serif text-2xl">{title}</DrawerTitle>
          <DrawerDescription>{description ?? ''}</DrawerDescription>
        </DrawerHeader>
        <div data-vaul-no-drag className="min-h-0 flex-1 overflow-y-auto px-4 pt-2">{children}</div>
      </DrawerContent>
    </Drawer>
  );
}

/** the pinned bottom bar of a sheet form (matches the padding of both the drawer and the dialog) */
export function SheetFooter({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'sticky bottom-0 z-10 -mx-4 border-t border-border/60 bg-card px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 md:-bottom-6 md:-mx-6 md:-mb-6 md:px-6 md:pb-5',
        className
      )}
    >
      {children}
    </div>
  );
}
