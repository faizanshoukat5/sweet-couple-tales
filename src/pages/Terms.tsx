import { Link } from 'react-router-dom';
import { ScrollText } from 'lucide-react';
import LegalPage, { Section } from '@/components/LegalPage';
import { CONTACT } from '@/lib/siteContact';

/*
 * The terms of use (linked from sign-up and the footer). Every statement about the app here must match what it really
 * does: when disconnecting, deleting an account, sharing or pricing changes, change this page too.
 */

const UPDATED = '25 December 2026';

const link = 'font-medium text-primary hover:underline';

export default function Terms() {
  return (
    <LegalPage
      name="terms"
      title="Terms of Use"
      icon={ScrollText}
      intro={`The rules for using CoupleConnect at coupleconnect.tech. Last updated ${UPDATED}.`}
    >
      <Section title="Agreeing to these terms">
        <p>
          By creating an account or signing in, you agree to these terms and to our <Link to="/privacy" className={link}>Privacy Policy</Link>.
          You must be at least <strong>13 years old</strong>.
        </p>
      </Section>

      <Section title="Your account">
        <p>
          Sign up with your own details, keep your password to yourself, and tell us if you think someone else has got into your account.
        </p>
      </Section>

      <Section title="Your partner">
        <ul className="space-y-1">
          <li>Once you connect, your partner can see what you share. Only connect with someone you know and trust.</li>
          <li><strong>Treat an invite link like a key.</strong> Whoever opens it first and presses Connect becomes your partner. It works once, for 14 days.</li>
          <li>You can disconnect at any time in Settings. You then stop seeing each other&rsquo;s chat, memories, albums and cycle dates, and the love notes between you are deleted.</li>
        </ul>
      </Section>

      <Section title="What you add is yours">
        <p>
          Your photos, words and recordings stay yours. You allow us to store, copy and show them only as far as needed to run CoupleConnect
          for you and your partner. We do not sell them or use them for advertising.
        </p>
      </Section>

      <Section title="What is not allowed">
        <ul className="space-y-1">
          <li>Anything illegal, and anything sexual involving a child.</li>
          <li>Sharing someone&rsquo;s private photos or details without their permission.</li>
          <li>Harassing, threatening or controlling another person, or using CoupleConnect to watch someone who has not agreed to it.</li>
          <li>Trying to get into other people&rsquo;s accounts or data, or to break or overload the service.</li>
        </ul>
      </Section>

      <Section title="Health information">
        <p>
          Period and ovulation dates, food ideas and health articles are estimates and general information. They are{' '}
          <strong>not medical advice, and not a way to prevent or plan a pregnancy</strong>. Speak to a doctor about your health.
        </p>
      </Section>

      <Section title="Price">
        <p>CoupleConnect is free to use today. If we ever add something you have to pay for, we will say so clearly before you pay anything.</p>
      </Section>

      <Section title="No guarantees">
        <p>
          We work to keep CoupleConnect running and safe, but it is provided as it is. It can have faults or be offline, and data can be lost,
          so <strong>keep your own copy of what matters</strong> (the Memory book on the Memories page saves one).
        </p>
        <p>
          As far as the law allows, we are not responsible for loss or damage that comes from using CoupleConnect or from not being able to use
          it. Nothing here takes away rights that the law gives you.
        </p>
      </Section>

      <Section title="Ending">
        <p>
          You can stop at any time and delete your account in Settings. We may suspend or close an account that breaks these terms or puts other
          people at risk.
        </p>
      </Section>

      <Section title="Changes and contact">
        <p>If these terms change, this page and the date above will change too.</p>
        <p>
          Questions: <a className={link} href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
        </p>
      </Section>
    </LegalPage>
  );
}
