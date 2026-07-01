"use client"

import { useRef, useEffect } from "react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { motion } from "framer-motion"
import { Check, Sparkles } from "lucide-react"
import { GlowButton } from "./magnetic-button"
import { BorderBeam } from "@/components/magicui/border-beam"

gsap.registerPlugin(ScrollTrigger)

const tiers = [
  {
    name: "Design Audit",
    price: "$2,500",
    period: "flat",
    tagline: "Perfect for teams that need clarity.",
    features: [
      "Front-end performance analysis",
      "Tailwind CSS v4 stylesheet refactor",
      "Bundle breakdown profiling",
      "SEO & Core Web Vitals audit",
      "48-hour detailed report",
    ],
    cta: "Book Consultation",
    highlighted: false,
    color: "0.65 0.20 240",
    badge: null,
  },
  {
    name: "Studio Retainer",
    price: "$8,000",
    period: "/month",
    tagline: "Your dedicated creative engineering team.",
    features: [
      "Continuous UI/UX design iteration",
      "Custom WebGL & animation systems",
      "Weekly production deployments",
      "Schema & type-safe validation setups",
      "Dedicated Slack channel & support",
    ],
    cta: "Secure Your Slot",
    highlighted: true,
    color: "0.62 0.24 278",
    badge: "Most Popular",
  },
  {
    name: "Bespoke Production",
    price: "Custom",
    period: "",
    tagline: "Full execution for landmark projects.",
    features: [
      "Custom design token architecture",
      "High-fidelity WebGL experiences",
      "Full motion system specification",
      "SLA & performance guarantees",
      "Dedicated senior engineer",
    ],
    cta: "Initiate Brief",
    highlighted: false,
    color: "0.70 0.18 55",
    badge: null,
  },
]

function PricingCard({ tier, index }: { tier: typeof tiers[0]; index: number }) {
  const cardRef = useRef<HTMLDivElement>(null)

  return (
    <motion.div
      ref={cardRef}
      className={`relative flex flex-col rounded-3xl p-8 overflow-hidden ${ 
        tier.highlighted
          ? "bg-gradient-to-b from-violet-950/50 to-violet-900/20"
          : "bg-white/[0.02]"
      }`}
      style={{
        border: `1px solid ${tier.highlighted ? "rgba(139, 92, 246, 0.30)" : "rgba(255,255,255,0.06)"}`,
      }}
      initial={{ opacity: 0, y: 50, scale: 0.97 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true }}
      transition={{
        delay: index * 0.12,
        duration: 0.9,
        ease: [0.16, 1, 0.3, 1],
      }}
      whileHover={{
        y: -4,
        boxShadow: `0 30px 80px -15px oklch(${tier.color} / 0.30)`,
        borderColor: `oklch(${tier.color} / 0.30)`,
      }}
    >
      {/* Badge */}
      {tier.badge && (
        <div
          className="absolute top-6 right-6 flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest"
          style={{
            background: `oklch(${tier.color} / 0.20)`,
            border: `1px solid oklch(${tier.color} / 0.40)`,
            color: `oklch(${tier.color})`,
          }}
        >
          <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
          {tier.badge}
        </div>
      )}

      {/* Header */}
      <div className="mb-8">
        <h3 className="text-base font-bold uppercase tracking-wide text-white/80 mb-2">
          {tier.name}
        </h3>
        <p className="text-white/35 text-xs leading-relaxed">{tier.tagline}</p>
      </div>

      {/* Price */}
      <div className="flex items-baseline gap-1 mb-8 pb-8 border-b border-white/[0.05]">
        <span
          className="font-black tracking-tighter"
          style={{
            fontSize: "clamp(2.5rem, 5vw, 3.5rem)",
            color: tier.highlighted ? tier.color : "white",
          }}
        >
          {tier.price}
        </span>
        {tier.period && (
          <span className="text-white/35 text-sm font-mono">{tier.period}</span>
        )}
      </div>

      {/* Features */}
      <ul className="space-y-3.5 mb-10 flex-1" role="list">
        {tier.features.map((feature, i) => (
          <li key={i} className="flex items-start gap-3 text-sm text-white/55">
            <span
              className="mt-0.5 h-4 w-4 rounded-full flex items-center justify-center flex-shrink-0"
              style={{ background: `${tier.color}20` }}
              aria-hidden="true"
            >
              <Check
                className="h-2.5 w-2.5"
                style={{ color: tier.color }}
              />
            </span>
            <span>{feature}</span>
          </li>
        ))}
      </ul>

      {/* CTA */}
      <GlowButton
        variant={tier.highlighted ? "primary" : "outline"}
        size="md"
        className="w-full justify-center uppercase text-xs tracking-[0.15em] font-bold"
      >
        {tier.cta}
      </GlowButton>

      {/* Animated border for featured */}
      {tier.highlighted && (
        <BorderBeam
          size={300}
          duration={10}
          colorFrom={`oklch(${tier.color})`}
          colorTo="oklch(0.65 0.22 300)"
        />
      )}
    </motion.div>
  )
}

export function ServicesSection() {
  const sectionRef = useRef<HTMLElement>(null)

  return (
    <section
      ref={sectionRef}
      id="services"
      className="relative py-14 md:py-20 overflow-hidden"
      aria-labelledby="services-heading"
    >
      {/* Background */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: `
            radial-gradient(ellipse at 50% 0%, oklch(0.35 0.18 270 / 0.08) 0%, transparent 60%),
            radial-gradient(ellipse at 50% 100%, oklch(0.35 0.15 250 / 0.06) 0%, transparent 60%)
          `,
        }}
        aria-hidden="true"
      />

      {/* Top section line */}
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/[0.05] to-transparent" aria-hidden="true" />

      <div className="container mx-auto px-6 md:px-8">
        {/* Section header */}
        <motion.div
          className="mb-12 text-center max-w-3xl mx-auto"
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="flex items-center justify-center gap-4 mb-6">
            <div className="h-px flex-1 bg-gradient-to-r from-transparent to-violet-500/40" aria-hidden="true" />
            <span className="text-[10px] uppercase font-bold tracking-[0.35em] text-violet-400 whitespace-nowrap">
              03 — Engagement
            </span>
            <div className="h-px flex-1 bg-gradient-to-l from-transparent to-violet-500/40" aria-hidden="true" />
          </div>

          <h2
            id="services-heading"
            className="font-black uppercase tracking-tighter leading-none mb-6"
            style={{
              background: "linear-gradient(180deg, oklch(0.97 0.003 240) 0%, oklch(0.65 0.05 260) 100%)",
              WebkitBackgroundClip: "text",
              backgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            Engagement
            <br />
            <span className="font-light italic text-white/40">structured</span> for scale.
          </h2>

          <p className="text-white/35 text-sm leading-relaxed">
            Three distinct engagement models, each calibrated for different stages of ambition.
            No lock-in. No surprises.
          </p>
        </motion.div>

        {/* Pricing grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 max-w-5xl mx-auto items-stretch">
          {tiers.map((tier, i) => (
            <PricingCard key={tier.name} tier={tier} index={i} />
          ))}
        </div>

        {/* Trust row */}
        <motion.div
          className="mt-16 text-center"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.4, duration: 0.8 }}
        >
          <p className="text-white/25 text-xs font-mono uppercase tracking-[0.2em]">
            All engagements include weekly check-ins · 30-day satisfaction guarantee · NDA available
          </p>
        </motion.div>
      </div>
    </section>
  )
}
