import { Star, Lock, ShieldCheck, BadgeCheck } from "lucide-react";
import { useScrollReveal, useScrollRevealGroup } from "@/hooks/useScrollReveal";
import { useTranslation } from "react-i18next";

const guarantees = [
  { icon: Lock, labelKey: "testimonials.guarantees.payment" },
  { icon: ShieldCheck, labelKey: "testimonials.guarantees.protection" },
  { icon: BadgeCheck, labelKey: "testimonials.guarantees.community" },
];

// Les avis ci-dessous sont fictifs : ils restent dans le code, éteints,
// jusqu'à ce que de vrais retours d'utilisateurs puissent être publiés.
const testimonialsEnabled = false;

const testimonials = [
  {
    quoteKey: "testimonials.items.camille.quote",
    author: "Camille Dupont",
    role: "buyr",
    avatar: "https://i.pravatar.cc/60?img=5",
    rating: 5,
  },
  {
    quoteKey: "testimonials.items.antoine.quote",
    author: "Antoine Marchand",
    role: "findr",
    avatar: "https://i.pravatar.cc/60?img=12",
    rating: 5,
  },
  {
    quoteKey: "testimonials.items.julien.quote",
    author: "Julien Renard",
    role: "buyr",
    avatar: "https://i.pravatar.cc/60?img=8",
    rating: 5,
  },
];

const Testimonials = () => {
  const { t } = useTranslation();
  const guaranteesRef = useScrollReveal();
  const headingRef = useScrollReveal();
  const cardsRef = useScrollRevealGroup();

  return (
    <section className="py-14 bg-cream">
      <div className="container mx-auto px-4">

        {/* Guarantees badges */}
        <div ref={guaranteesRef} className="scroll-reveal flex flex-wrap items-center justify-center gap-6 md:gap-10 mb-7">
          {guarantees.map((g, i) => (
            <div key={i} className="flex items-center gap-3 px-6 py-3 rounded-full border border-foreground/12 bg-background">
              <g.icon className="w-5 h-5 text-accent" />
              <span className="text-sm font-semibold text-foreground">{t(g.labelKey)}</span>
            </div>
          ))}
        </div>

        {testimonialsEnabled && (
          <>
            {/* Section header */}
            <div ref={headingRef} className="scroll-reveal text-center mb-7">
              <span className="text-sm font-barlow font-medium uppercase tracking-wider text-accent">
                {t("testimonials.eyebrow")}
              </span>
              <h2 className="text-3xl md:text-5xl font-display font-bold mt-4 text-foreground">
                {t("testimonials.title")}
              </h2>
            </div>

            {/* Testimonial cards */}
            <div ref={cardsRef} className="stagger-group grid md:grid-cols-3 gap-4 max-w-5xl mx-auto mb-10">
              {testimonials.map((testimonial, index) => (
                <div
                  key={index}
                  className="stagger-item rounded-2xl p-7 border border-foreground/8 bg-background"
                >
                  <div className="flex gap-1 mb-4">
                    {Array.from({ length: testimonial.rating }).map((_, i) => (
                      <Star key={i} className="w-4 h-4 text-accent fill-accent" />
                    ))}
                  </div>
                  <p className="text-sm leading-relaxed mb-6 text-foreground/80">
                    “{t(testimonial.quoteKey)}”
                  </p>
                  <div className="flex items-center gap-3">
                    <img src={testimonial.avatar} alt={testimonial.author} loading="lazy" className="w-10 h-10 rounded-full" />
                    <div>
                      <p className="text-sm font-semibold text-foreground">{testimonial.author}</p>
                      <p className="text-xs text-foreground/50">{testimonial.role}</p>
                    </div>
                  </div>
                  <p className="mt-4 text-foreground/60" style={{ fontSize: '11px', opacity: 0.6 }}>
                    {t("testimonials.disclaimer")}
                  </p>
                </div>
              ))}
            </div>
          </>
        )}

      </div>
    </section>
  );
};

export default Testimonials;
