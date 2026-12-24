import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MIN_PASSWORD } from '@/lib/password';

/** "New password" and "type it again", with one switch to see what you typed. */
export function NewPasswordFields({ password, again, onPassword, onAgain }: { password: string; again: string; onPassword: (v: string) => void; onAgain: (v: string) => void }) {
  const [show, setShow] = useState(false);
  const type = show ? 'text' : 'password';
  return (
    <>
      <div className="space-y-1.5">
        <Label htmlFor="new-password">New password</Label>
        <div className="relative">
          <Input id="new-password" type={type} autoComplete="new-password" value={password} onChange={e => onPassword(e.target.value)} placeholder={`At least ${MIN_PASSWORD} characters`} className="h-12 rounded-xl pr-12 text-base" />
          <button type="button" onClick={() => setShow(s => !s)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-1 top-1 grid h-10 w-10 place-items-center rounded-lg text-muted-foreground hover:text-foreground">
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="new-password-again">Type it again</Label>
        <Input id="new-password-again" type={type} autoComplete="new-password" value={again} onChange={e => onAgain(e.target.value)} className="h-12 rounded-xl text-base" />
      </div>
    </>
  );
}
