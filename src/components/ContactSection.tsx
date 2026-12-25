import { Link } from "react-router-dom";
import { ArrowRight, Mail, PlayCircle, Sparkles, type LucideIcon } from "lucide-react";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import { CONTACT } from "@/lib/siteContact";

// The last block of the home page: "Got questions?", the Explore FAQ button, and ways to reach us.

const Row = ({ icon: Icon, title, hint, to, href }: { icon: LucideIcon; title: string; hint: string; to?: string; href?: string }) => {
  const cls =
    "group flex items-center gap-4 rounded-2xl border border-[#B73158]/10 bg-white/80 px-4 py-3.5 text-left shadow-[0_10px_24px_-18px_rgba(122,40,66,0.7)] transition duration-200 hover:-translate-y-0.5 hover:border-[#B73158]/35 hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B73158]";
  const body = (
    <>
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#FBE3E8] text-[#B73158] transition-transform duration-200 group-hover:scale-110">
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-foreground">{title}</span>
        <span className="block break-words text-sm text-muted-foreground">{hint}</span>
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-[#B73158] transition-transform duration-200 group-hover:translate-x-1" aria-hidden />
    </>
  );
  return to ? (
    <Link to={to} className={cls}>{body}</Link>
  ) : (
    <a href={href} className={cls}>{body}</a>
  );
};

const ContactSection = () => {
  const { ref, isVisible } = useScrollReveal();

  return (
    <section ref={ref} id="contact" className="pb-28 pt-12" aria-labelledby="contact-heading">
      <div className="container mx-auto px-4">
        <div
          className={`mx-auto grid max-w-5xl items-center gap-8 rounded-[2rem] border border-white/80 bg-gradient-to-br from-[#FFF3EA] via-white to-[#FDE3D6] p-7 shadow-[0_30px_60px_-34px_rgba(122,40,66,0.55)] scroll-reveal md:grid-cols-2 md:gap-10 md:p-10 ${
            isVisible ? "revealed" : ""
          }`}
        >
          <div className="text-center md:text-left">
            <h3 id="contact-heading" className="font-serif text-3xl font-bold tracking-tight text-foreground md:text-4xl">
              Got <span className="text-primary">questions?</span>
            </h3>
            <p className="mt-3 text-lg leading-relaxed text-muted-foreground">
              Go to our FAQ for quick answers on memories, chat, privacy and more. Still stuck? Write to us.
            </p>
            <Link
              to="/faq"
              data-explore-faq
              className="group mt-7 inline-flex items-center rounded-full bg-[#B73158] px-8 py-3.5 text-base font-semibold text-white shadow-[0_14px_30px_-12px_rgba(183,49,88,0.6)] transition duration-200 hover:-translate-y-0.5 hover:bg-[#C93E66] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B73158]"
            >
              Explore FAQ
              <span className="ml-2 inline-block transition-transform duration-200 group-hover:translate-x-1" aria-hidden>
                →
              </span>
            </Link>
          </div>

          <div className="space-y-3" aria-label="Contact us">
            <Row icon={Mail} title="Email us" hint={CONTACT.email} href={`mailto:${CONTACT.email}`} />
            <Row icon={PlayCircle} title="See it in action" hint="Take a look around before you sign up" to="/demo" />
            <Row icon={Sparkles} title="New here?" hint="Create your free account" to="/auth" />
          </div>
        </div>
        <p className="mt-6 text-center text-sm">
          <Link to="/privacy" className="font-medium text-primary underline-offset-2 hover:underline">Privacy Policy</Link>
        </p>
      </div>
    </section>
  );
};

export default ContactSection;
