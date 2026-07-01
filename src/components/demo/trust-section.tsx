"use client"

import { motion } from "framer-motion"
import { Marquee } from "@/components/magicui/marquee"
import { ArrowRight } from "lucide-react"
import { GlowButton } from "./magnetic-button"

const logos = ["Vercel", "Stripe", "Linear", "Figma", "Supabase", "Retool", "OpenAI", "Raycast", "Arc", "Framer"]

const testimonials = [
  {
    quote: "VERTEX elevated our design system from functional to extraordinary. The WebGL work alone was worth three times the investment.",
    author: "Sarah Chen",
    role: "VP of Design, Aether Corp",
    initials: "SC",
    color: "0.62 0.24 278",
  },
  {
    quote: "The motion design they delivered was cinematic. Our users noticed immediately — session time increased 40% in the first week.",
    author: "Marcus Webb",
    role: "CTO, Helios Technologies",
    initials: "MW",
    color: "0.65 0.20 240",
  },
  {
    quote: "I've worked with many design studios. VERTEX is in a different league — they think in systems, not screens.",
    author: "Priya Kapoor",
    role: "Founder, Vesper Platform",
    initials: "PK",
    color: "0.70 0.18 55",
  },
]

export function TrustSection() {
  return (
    <section
      className="relative py-14 overflow-hidden border-t border-white/[0.04]"
      aria-label="Client testimonials and trust signals"
    >
      {/* Background */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: "radial-gradient(ellipse at 50% 50%, oklch(0.35 0.15 270 / 0.04) 0%, transparent 70%)",
        }}
        aria-hidden="true"
      />

      <div className="container mx-auto px-6 md:px-8">
        {/* Logo marquee */}
        <div className="mb-12">
          <p className="text-center text-[10px] uppercase font-bold tracking-[0.3em] text-white/20 mb-8">
            Systems deployed for leading technology organizations
          </p>
          <Marquee className="[--duration:35s] opacity-30 hover:opacity-50 transition-opacity duration-500" pauseOnHover>
            {logos.map((logo, i) => (
              <span
                key={i}
                className="mx-10 text-sm font-bold uppercase tracking-[0.25em] text-white hover:text-violet-300 transition-colors duration-300 cursor-default font-mono"
              >
                {logo}
              </span>
            ))}
          </Marquee>
        </div>

        {/* Testimonials */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-14">
          {testimonials.map((t, i) => (
            <motion.div
              key={i}
              className="relative p-8 rounded-3xl bg-white/[0.02] flex flex-col gap-6"
              style={{ border: "1px solid rgba(255,255,255,0.05)" }}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.12, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
              whileHover={{
                y: -3,
                borderColor: `oklch(${t.color} / 0.25)`,
                boxShadow: `0 20px 60px -15px oklch(${t.color} / 0.20)`,
              }}
            >
              {/* Quotation mark */}
              <div
                className="text-6xl font-serif leading-none -mb-4 opacity-30 select-none"
                style={{ color: `oklch(${t.color})` }}
                aria-hidden="true"
              >
                &ldquo;
              </div>

              <p className="text-white/60 text-sm leading-relaxed italic">
                {t.quote}
              </p>

              <div className="flex items-center gap-4 mt-auto pt-4 border-t border-white/[0.04]">
                <div
                  className="h-9 w-9 rounded-full flex items-center justify-center text-xs font-black flex-shrink-0"
                  style={{ background: `oklch(${t.color} / 0.25)`, color: `oklch(${t.color})` }}
                  aria-hidden="true"
                >
                  {t.initials}
                </div>
                <div>
                  <div className="text-xs font-bold text-white/75">{t.author}</div>
                  <div className="text-[10px] text-white/35 font-mono">{t.role}</div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* CTA Banner */}
        <motion.div
          className="relative overflow-hidden rounded-3xl border border-violet-500/20 p-12 md:p-16 text-center"
          style={{
            background: "linear-gradient(135deg, oklch(0.20 0.10 280 / 0.8) 0%, oklch(0.15 0.08 260 / 0.8) 100%)",
          }}
          initial={{ opacity: 0, scale: 0.98 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
        >
          {/* Static background glow */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: "radial-gradient(ellipse at 50% 50%, oklch(0.50 0.22 278 / 0.12) 0%, transparent 70%)",
            }}
            aria-hidden="true"
          />

          <div className="relative z-10">
            <p className="text-[10px] uppercase font-bold tracking-[0.35em] text-violet-400 mb-4">
              05 — Let&apos;s Connect
            </p>

            <h2
              className="font-black uppercase tracking-tighter leading-none mb-6"
              style={{
                fontSize: "clamp(2rem, 5vw, 4rem)",
                background: "linear-gradient(180deg, white 0%, rgba(255,255,255,0.7) 100%)",
                WebkitBackgroundClip: "text",
                backgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              Ready to build
              <br />
              <span className="font-light italic" style={{ color: "oklch(0.65 0.18 280)" }}>
                something remarkable?
              </span>
            </h2>

            <p className="text-white/40 text-sm leading-relaxed mb-10 max-w-md mx-auto">
              Let&apos;s discuss your next project. We typically respond within 24 hours.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <GlowButton variant="primary" size="lg" className="uppercase text-xs tracking-widest min-w-44">
                <span>Start a Project</span>
                <ArrowRight className="h-4 w-4" />
              </GlowButton>
              <GlowButton variant="outline" size="lg" className="uppercase text-xs tracking-widest min-w-44">
                <span>Schedule a Call</span>
              </GlowButton>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
