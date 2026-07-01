"use client"

import { useRef, useEffect } from "react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { motion } from "framer-motion"
import { GlassCard } from "./glass-card"
import { AnimatedCounter } from "./animated-counter"
import { Layers, Zap, Code2, Shield, Compass, Cpu } from "lucide-react"

gsap.registerPlugin(ScrollTrigger)

const capabilities = [
  {
    icon: Layers,
    title: "Interactive System Design",
    description:
      "Semantic design tokens, variable styling matrices, and cohesive layout architectures that scale from atoms to organisms.",
    accent: "from-violet-500/10 to-indigo-500/5",
    iconColor: "text-violet-400",
    iconBg: "bg-violet-500/10 border-violet-500/20",
    delay: 0,
  },
  {
    icon: Zap,
    title: "High-Framerate Motion",
    description:
      "Hardware-accelerated layouts, exit gesture animations, spring physics properties. Every transition engineered for 60fps.",
    accent: "from-blue-500/10 to-cyan-500/5",
    iconColor: "text-blue-400",
    iconBg: "bg-blue-500/10 border-blue-500/20",
    delay: 0.1,
  },
  {
    icon: Code2,
    title: "Creative Engineering",
    description:
      "Bespoke WebGL canvases, Three.js graphics, GLSL shaders, and procedural visual systems for modern viewports.",
    accent: "from-cyan-500/10 to-teal-500/5",
    iconColor: "text-cyan-400",
    iconBg: "bg-cyan-500/10 border-cyan-500/20",
    delay: 0.2,
  },
  {
    icon: Cpu,
    title: "Performance Architecture",
    description:
      "GPU-accelerated rendering pipelines, code-split bundles, optimized WebGL, and sub-30ms edge routing by default.",
    accent: "from-teal-500/10 to-emerald-500/5",
    iconColor: "text-teal-400",
    iconBg: "bg-teal-500/10 border-teal-500/20",
    delay: 0.1,
  },
  {
    icon: Compass,
    title: "Edge Optimization & SEO",
    description:
      "Semantic HTML structures built ground-up for Core Web Vitals, dynamic indexing, and premium search visibility.",
    accent: "from-emerald-500/10 to-green-500/5",
    iconColor: "text-emerald-400",
    iconBg: "bg-emerald-500/10 border-emerald-500/20",
    delay: 0.2,
  },
  {
    icon: Shield,
    title: "Type-Safe Systems",
    description:
      "Absolute TypeScript safety, schema validation, and hardened React state management across all data layers.",
    accent: "from-indigo-500/10 to-violet-500/5",
    iconColor: "text-indigo-400",
    iconBg: "bg-indigo-500/10 border-indigo-500/20",
    delay: 0.3,
  },
]

const achievements = [
  { value: 140, suffix: "+", label: "Projects" },
  { value: 60, suffix: "fps", label: "Target" },
  { value: 99, suffix: "%", label: "Satisfaction", decimals: 0 },
  { value: 8, suffix: "yr", label: "Experience" },
]

export function CapabilitiesSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const headerRef = useRef<HTMLDivElement>(null)
  const lineRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (prefersReduced) {
      gsap.set(headerRef.current, { opacity: 1, y: 0 })
      return
    }

    const ctx = gsap.context(() => {
      // Animate section header
      gsap.fromTo(
        headerRef.current,
        { opacity: 0, y: 40 },
        {
          opacity: 1,
          y: 0,
          duration: 1,
          ease: "power3.out",
          scrollTrigger: {
            trigger: headerRef.current,
            start: "top 85%",
            once: true,
          },
        }
      )

      // Animate expand line
      gsap.fromTo(
        lineRef.current,
        { scaleX: 0, transformOrigin: "left" },
        {
          scaleX: 1,
          duration: 1.2,
          ease: "power4.out",
          scrollTrigger: {
            trigger: lineRef.current,
            start: "top 90%",
            once: true,
          },
        }
      )
    }, sectionRef)

    return () => ctx.revert()
  }, [])

  return (
    <section
      ref={sectionRef}
      id="capabilities"
      className="relative py-14 md:py-20 overflow-hidden"
      aria-labelledby="capabilities-heading"
    >
      {/* Background mesh */}
      <div
        className="absolute inset-0 pointer-events-none opacity-60"
        style={{
          background: `
            radial-gradient(ellipse at 0% 50%, oklch(0.40 0.18 270 / 0.08) 0%, transparent 50%),
            radial-gradient(ellipse at 100% 50%, oklch(0.40 0.18 250 / 0.06) 0%, transparent 50%)
          `,
        }}
        aria-hidden="true"
      />

      <div className="container mx-auto px-6 md:px-8">
        {/* Section Header */}
        <div ref={headerRef} className="opacity-0 mb-10">
          <div className="flex items-center gap-4 mb-6">
            <span className="text-[10px] uppercase font-bold tracking-[0.35em] text-violet-400">
              01 — Capabilities
            </span>
            <div ref={lineRef} className="h-px flex-1 bg-gradient-to-r from-violet-500/40 to-transparent max-w-xs origin-left" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-end">
            <h2
              id="capabilities-heading"
              className="font-black uppercase tracking-tighter leading-none"
              style={{
                background: "linear-gradient(180deg, oklch(0.97 0.003 240) 0%, oklch(0.65 0.05 260) 100%)",
                WebkitBackgroundClip: "text",
                backgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              Bespoke design,
              <br />
              <span className="font-light italic text-white/50">engineered</span> to
              <br />
              perfection.
            </h2>

            <div className="lg:text-right">
              <p className="text-white/40 text-sm leading-relaxed max-w-sm lg:ml-auto">
                Six specialized disciplines, unified by a single objective: creating interfaces that
                make people stop and look twice.
              </p>
            </div>
          </div>
        </div>

        {/* Achievement numbers */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-8">
          {achievements.map((item, i) => (
            <motion.div
              key={i}
              className="text-center p-6 rounded-2xl border border-white/[0.04] bg-white/[0.02]"
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            >
              <div className="font-black stat-number text-gradient-primary mb-1" style={{ fontSize: "clamp(2rem, 4vw, 3rem)" }}>
                <AnimatedCounter end={item.value} suffix={item.suffix} duration={1800} />
              </div>
              <div className="text-white/35 text-xs font-medium uppercase tracking-[0.2em]">{item.label}</div>
            </motion.div>
          ))}
        </div>

        {/* Capability cards grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {capabilities.map((cap, i) => {
            const Icon = cap.icon
            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 40 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{
                  delay: cap.delay,
                  duration: 0.8,
                  ease: [0.16, 1, 0.3, 1],
                }}
              >
                <GlassCard
                  className={`h-full bg-gradient-to-br ${cap.accent} p-8`}
                  glowColor={`oklch(0.62 0.24 278)`}
                  tiltStrength={6}
                >
                  {/* Icon */}
                  <div className={`p-3 rounded-xl border inline-flex mb-6 ${cap.iconBg}`}>
                    <Icon className={`h-5 w-5 ${cap.iconColor}`} aria-hidden="true" />
                  </div>

                  {/* Content */}
                  <h3 className="text-base font-bold mb-3 tracking-tight text-white">
                    {cap.title}
                  </h3>
                  <p className="text-white/45 text-sm leading-relaxed">{cap.description}</p>

                  {/* Bottom accent line */}
                  <div
                    className="mt-6 h-px w-full"
                    style={{
                      background: "linear-gradient(90deg, oklch(0.62 0.24 278 / 0.3), transparent)",
                    }}
                  />
                </GlassCard>
              </motion.div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
