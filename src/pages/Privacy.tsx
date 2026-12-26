import { ShieldCheck } from 'lucide-react';
import LegalPage, { Section } from '@/components/LegalPage';
import { CONTACT } from '@/lib/siteContact';

/*
 * The public privacy policy (Google sign-in asks for its address). Every statement here describes how the app really
 * works: when the app changes what it keeps or who can see it, change this page too.
 */

const UPDATED = '26 December 2026';

export default function Privacy() {
  return (
    <LegalPage
      name="privacy"
      title="Privacy Policy"
      icon={ShieldCheck}
      intro={`CoupleConnect is a private journal for two people, at coupleconnect.tech. Last updated ${UPDATED}.`}
    >
      <Section title="What we keep">
        <ul className="space-y-1">
          <li><strong>Your account:</strong> your email address and name. Passwords are handled by our sign-in provider and are never readable by us.</li>
          <li><strong>Your profile:</strong> display name, picture or emoji, and gender.</li>
          <li><strong>What you add:</strong> memories, photos, albums, chat messages, voice messages and attachments, love notes, moods, goals, important dates, date ideas and quiz answers.</li>
          <li><strong>Health details, if you use the cycle tracker:</strong> period dates, daily check-ins, symptoms, moods and notes.</li>
          <li><strong>To make the app work:</strong> your link to your partner, whether you are online, and, if you turn notifications on, your browser's notification address.</li>
        </ul>
      </Section>

      <Section title="If you sign in with Google">
        <p>
          We receive your <strong>name, email address and profile picture</strong> from Google, and use them only to create your account and sign you in.
          We do not ask for your contacts, email, files or calendar. We do not sell this information or use it for advertising.
        </p>
      </Section>

      <Section title="What your partner can see">
        <p>Once you link with a partner, only that person can see what you share:</p>
        <ul className="space-y-1">
          <li>Your chat, love notes and albums.</li>
          <li>Your memories. They are shared unless you switch sharing off for a memory.</li>
          <li><strong>Your whole cycle tracker</strong>, including daily check-ins, symptoms and notes.</li>
          <li>Other things the app shows as shared between you, such as moods and quiz results.</li>
        </ul>
      </Section>

      <Section title="Service providers">
        <p>We use trusted service providers to run CoupleConnect. Each receives only what it needs to do its job:</p>
        <ul className="space-y-1">
          <li><strong>Cloud hosting</strong> for the website, the database, your files and sign-in, including ordinary server logs.</li>
          <li><strong>Email services</strong> for account emails and our support inbox.</li>
          <li><strong>Web fonts</strong> for the lettering, so the font provider receives your IP address when a page loads.</li>
          <li><strong>Notifications</strong>, if you turn them on, through your browser maker's notification service.</li>
        </ul>
        <p>These providers may process information outside your country. For the list of them, write to us at the address below.</p>
        <p>We use no advertising or analytics trackers. Your browser stores your sign-in and a few settings so you stay signed in.</p>
      </Section>

      <Section title="How it is protected">
        <p>
          Connections are encrypted, and database rules limit your content to you and your partner. It is <strong>not end-to-end encrypted</strong>:
          we and our service providers can technically access stored data. We do not sell it.
        </p>
      </Section>

      <Section title="Your choices">
        <ul className="space-y-1">
          <li>Change your profile, or unlink from your partner, at any time.</li>
          <li>
            <strong>Delete your account</strong> in Settings. This removes your account and your data, including the chat between you and your
            partner. Your partner's own memories stay theirs. Copies in provider backups can remain for a while.
          </li>
        </ul>
      </Section>

      <Section title="Children">
        <p>CoupleConnect is not meant for children under 13.</p>
      </Section>

      <Section title="Changes and contact">
        <p>If this policy changes, this page and the date above will change too.</p>
        <p>
          Questions or requests:{' '}
          <a className="font-medium text-primary hover:underline" href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
        </p>
      </Section>
    </LegalPage>
  );
}
