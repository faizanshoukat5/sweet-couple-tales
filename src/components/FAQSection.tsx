import { useNavigate } from "react-router-dom";
import { useScrollReveal } from "@/hooks/useScrollReveal";

// "Got questions?": just a line of text and a button at the very end of the page. No box around it.
const FAQSection = () => {
  const { ref, isVisible } = useScrollReveal();
  const navigate = useNavigate();

  return (
    <section ref={ref} className="pb-28 pt-12">
      <div className="container mx-auto px-4">
        <div
          className={`mx-auto max-w-3xl text-center scroll-reveal ${
            isVisible ? "revealed" : ""
          }`}
        >
          <h3 className="font-serif text-3xl font-bold tracking-tight text-foreground md:text-4xl">
            Got <span className="text-primary">questions?</span>
          </h3>
          <p className="mx-auto mt-3 max-w-2xl text-lg leading-relaxed text-muted-foreground">
            Go to our FAQ for quick answers on memories, chat, privacy and more.
          </p>
          <button
            type="button"
            onClick={() => navigate("/faq")}
            className="group mt-7 rounded-full bg-[#B73158] px-8 py-3.5 text-base font-semibold text-white shadow-[0_14px_30px_-12px_rgba(183,49,88,0.6)] transition duration-200 hover:-translate-y-0.5 hover:bg-[#C93E66] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B73158]"
          >
            Explore FAQ
            <span className="ml-2 inline-block" aria-hidden>
              →
            </span>
          </button>
        </div>
      </div>
    </section>
  );
};

export default FAQSection;
