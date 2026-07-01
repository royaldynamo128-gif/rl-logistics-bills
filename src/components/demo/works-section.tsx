"use client"

import { useRef, useEffect } from "react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { motion } from "framer-motion"
import { ArrowUpRight } from "lucide-react"

gsap.registerPlugin(ScrollTrigger)

const works = [
  {
    id: "01",
    title: "Aether OS",
    category: "Spatial Interface Design",
    year: "2026",
    tags: ["WebGL", "Three.js", "React"],
    description:
      "An immersive spatial desktop environment for decentralized computing. Custom GLSL shaders, physics-based window management, and ambient intelligence UI.",
    gradient: "from-violet-900/30 via-indigo-900/20 to-transparent",
    accentColor: "0.62 0.24 278",
    size: "large",
    stat: "12 Awards",
    statSub: "Site of the Day",
  },
  {
    id: "02",
    title: "Sovereign Type",
    category: "Variable Typography",
    year: "2025",
    tags: ["Fontlab", "Variable Fonts", "CSS"],
    description:
      "A custom variable typeface and font rendering system built for micro-displays and high-contrast ambient UI environments.",
    gradient: "from-rose-900/25 via-pink-900/15 to-transparent",
    accentColor: "0.65 0.22 350",
    size: "small",
    stat: "9 axes",
    statSub: "Variable font",
  },
  {
    id: "03",
    title: "Helios Motion",
    category: "Interaction Physics",
    year: "2026",
    tags: ["GSAP", "Matter.js", "Physics"],
    description:
      "Hardware-accelerated fluid motion library modeling physical aerodynamics for touchscreen gesture UI transitions.",
    gradient: "from-amber-900/25 via-orange-900/15 to-transparent",
    accentColor: "0.70 0.18 55",
    size: "small",
    stat: "60fps",
    statSub: "Consistent",
  },
  {
    id: "04",
    title: "Vesper Platform",
    category: "Creative Infrastructure",
    year: "2025",
    tags: ["Next.js", "Edge", "CDN"],
    description:
      "High-performance pipeline distributing real-time design assets and theme matrices to edge servers globally across 40+ regions.",
    gradient: "from-teal-900/25 via-emerald-900/15 to-transparent",
    accentColor: "0.65 0.20 170",
    size: "large",
    stat: "40+ regions",
    statSub: "Edge deployed",
  },
]

function WorkCard({ work, index }: { work: typeof works[0]; index: number }) {
  const cardRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (prefersReduced) {
      gsap.set(cardRef.current, { opacity: 1, y: 0, scale: 1 })
      return
    }

    const ctx = gsap.context(() => {
      gsap.fromTo(
        cardRef.current,
        { opacity: 0, y: 50, scale: 0.98 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 1,
          ease: "power3.out",
          scrollTrigger: {
            trigger: cardRef.current,
            start: "top 88%",
            once: true,
          },
          delay: index * 0.12,
        }
      )
    })

    return () => ctx.revert()
  }, [index])

  return (
    <motion.div
      ref={cardRef}
      className="opacity-0 group relative overflow-hidden rounded-3xl cursor-pointer"
      style={{
        border: "1px solid rgba(255,255,255,0.06)",
      }}
      whileHover={{
        borderColor: `oklch(${work.accentColor} / 0.3)`,
        boxShadow: `0 20px 60px -10px oklch(${work.accentColor} / 0.25), 0 0 0 1px oklch(${work.accentColor} / 0.1)`,
      }}
      transition={{ duration: 0.35 }}
      data-cursor="hover"
      data-cursor-label="View"
      tabIndex={0}
      role="article"
      aria-label={`${work.title} — ${work.category}`}
    >
      {/* Background gradient */}
      <div className={`absolute inset-0 bg-gradient-to-br ${work.gradient} opacity-80`} aria-hidden="true" />

      {/* Hover glow */}
      <div
        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
        style={{
          background: `radial-gradient(400px at 50% 50%, oklch(${work.accentColor} / 0.1), transparent)`,
        }}
        aria-hidden="true"
      />

      {/* Content */}
      <div className="relative z-10 p-8 md:p-10 h-full flex flex-col min-h-[320px]">

        {/* Header */}
        <div className="flex items-start justify-between mb-8">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span className="text-[9px] font-bold uppercase tracking-[0.3em]"
                style={{ color: `oklch(${work.accentColor})` }}>
                {work.id}
              </span>
              <span className="text-white/20 text-[10px]">—</span>
              <span className="text-white/35 text-[9px] font-mono uppercase tracking-wider">{work.year}</span>
            </div>
            <div className="text-white/40 text-[10px] uppercase tracking-[0.2em] font-medium">{work.category}</div>
          </div>

          {/* Stat badge */}
          <div
            className="text-right border rounded-lg px-3 py-2 backdrop-blur-sm"
            style={{ borderColor: `oklch(${work.accentColor} / 0.25)`, background: `oklch(${work.accentColor} / 0.08)` }}
          >
            <div className="font-black text-sm" style={{ color: `oklch(${work.accentColor})` }}>{work.stat}</div>
            <div className="text-white/30 text-[9px] uppercase tracking-wider">{work.statSub}</div>
          </div>
        </div>

        {/* Title */}
        <h3
          className="font-black uppercase tracking-tighter leading-none mb-5"
          style={{
            fontSize: work.size === "large" ? "clamp(2rem, 5vw, 3.5rem)" : "clamp(1.5rem, 3vw, 2.25rem)",
            background: "linear-gradient(180deg, #fff 0%, rgba(255,255,255,0.7) 100%)",
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            WebkitTextFillColor: "transparent",
          }}
        >
          {work.title}
        </h3>

        {/* Description */}
        <p className="text-white/40 text-sm leading-relaxed mb-8 max-w-sm">
          {work.description}
        </p>

        {/* Tags */}
        <div className="flex flex-wrap gap-2 mb-8">
          {work.tags.map((tag) => (
            <span
              key={tag}
              className="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider border"
              style={{
                color: `oklch(${work.accentColor} / 0.8)`,
                borderColor: `oklch(${work.accentColor} / 0.2)`,
                background: `oklch(${work.accentColor} / 0.08)`,
              }}
            >
              {tag}
            </span>
          ))}
        </div>

        {/* CTA */}
        <div className="mt-auto flex items-center gap-2 group/link">
          <span
            className="text-xs font-bold uppercase tracking-[0.15em] transition-colors duration-200"
            style={{ color: `oklch(${work.accentColor} / 0.66)` }}
          >
            Explore Case Study
          </span>
          <ArrowUpRight
            className="h-4 w-4 transition-transform duration-200 group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5"
            style={{ color: `oklch(${work.accentColor})` }}
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Border beam effect */}
      <div
        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none rounded-3xl"
        style={{
          background: `linear-gradient(135deg, oklch(${work.accentColor} / 0.2) 0%, transparent 50%)`,
          maskImage: "linear-gradient(black, black)",
          WebkitMaskImage: "linear-gradient(black, black)",
          padding: "1px",
        }}
        aria-hidden="true"
      />
    </motion.div>
  )
}

export function WorksSection() {
  const sectionRef = useRef<HTMLElement>(null)

  return (
    <section
      ref={sectionRef}
      id="works"
      className="relative py-14 md:py-20 overflow-hidden"
      aria-labelledby="works-heading"
    >
      {/* Background */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: `
            radial-gradient(ellipse at 100% 30%, oklch(0.40 0.18 270 / 0.06) 0%, transparent 50%),
            radial-gradient(ellipse at 0% 70%, oklch(0.40 0.15 250 / 0.05) 0%, transparent 50%)
          `,
        }}
        aria-hidden="true"
      />

      <div className="container mx-auto px-6 md:px-8">
        {/* Section Header */}
        <motion.div
          className="mb-10"
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="flex items-center gap-4 mb-6">
            <span className="text-[10px] uppercase font-bold tracking-[0.35em] text-violet-400">
              02 — Selected Works
            </span>
            <div className="h-px flex-1 bg-gradient-to-r from-violet-500/40 to-transparent max-w-xs" aria-hidden="true" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-end">
            <h2
              id="works-heading"
              className="font-black uppercase tracking-tighter leading-none"
              style={{
                background: "linear-gradient(180deg, oklch(0.97 0.003 240) 0%, oklch(0.65 0.05 260) 100%)",
                WebkitBackgroundClip: "text",
                backgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              Landmark
              <br />
              <span className="font-light italic text-white/50">creative</span> projects.
            </h2>

            <p className="text-white/35 text-sm leading-relaxed max-w-sm lg:ml-auto lg:text-right">
              Each project represents a unique design challenge, solved with precision engineering
              and creative courage.
            </p>
          </div>
        </motion.div>

        {/* Works grid — asymmetric bento layout */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {works.map((work, i) => (
            <WorkCard key={work.id} work={work} index={i} />
          ))}
        </div>
      </div>
    </section>
  )
}
