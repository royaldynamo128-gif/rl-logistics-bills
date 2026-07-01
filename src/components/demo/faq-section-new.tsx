"use client"

import { useState, useRef } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Plus } from "lucide-react"

const faqs = [
  {
    question: "How does VERTEX structure its design token pipeline?",
    answer:
      "We use a three-tier architecture: Primitive tokens (raw values), Semantic tokens (role-based), and Component tokens (override layer). This creates absolute visual coherence from mobile to WebGL — every pixel inherits from the same source of truth.",
  },
  {
    question: "What animation philosophy do you follow?",
    answer:
      "Physics first. Every transition uses spring or inertia-based easing — never linear duration. Animations should feel like objects in the real world: responsive, weighted, and satisfying. We benchmark everything at 60fps on mid-tier hardware before shipping.",
  },
  {
    question: "Can you work with an existing Tailwind codebase?",
    answer:
      "Yes. We specialize in upgrading legacy Tailwind v3 codebases to v4's CSS-first architecture, eliminating config bloat and reducing bundle sizes by 40–70%. We can audit and refactor incrementally without breaking production.",
  },
  {
    question: "Do you offer WebGL and Three.js development?",
    answer:
      "Absolutely. We build custom WebGL experiences using Three.js, React Three Fiber, and OGL. From product visualizers to procedural background systems, we optimize for performance with LOD, instanced rendering, and texture compression.",
  },
  {
    question: "How do you handle accessibility in complex UIs?",
    answer:
      "Accessibility is non-negotiable, not an afterthought. We build WCAG 2.1 AA compliance in from the start: semantic HTML, ARIA roles, keyboard navigation, focus management, and prefers-reduced-motion support. We run axe-core audits before every delivery.",
  },
]

function FaqItem({ item, index }: { item: typeof faqs[0]; index: number }) {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <motion.div
      className="border-b border-white/[0.05] overflow-hidden"
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay: index * 0.08, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
    >
      <button
        className="w-full flex items-start justify-between gap-6 py-6 text-left cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent rounded-lg"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        data-cursor="hover"
      >
        <span className="text-sm md:text-base font-semibold text-white/80 group-hover:text-white transition-colors duration-200 leading-relaxed">
          {item.question}
        </span>

        <motion.div
          className="flex-shrink-0 h-6 w-6 rounded-full flex items-center justify-center mt-0.5 transition-colors duration-200"
          style={{
            border: `1px solid ${isOpen ? "rgba(124, 58, 237, 0.5)" : "rgba(255,255,255,0.1)"}`,
          }}
          animate={{ rotate: isOpen ? 45 : 0 }}
          transition={{ duration: 0.25 }}
          aria-hidden="true"
        >
          <Plus className="h-3.5 w-3.5 text-white/50" />
        </motion.div>
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          >
            <p className="pb-6 text-sm text-white/40 leading-relaxed max-w-2xl">
              {item.answer}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

export function FaqSectionNew() {
  const sectionRef = useRef<HTMLElement>(null)

  return (
    <section
      ref={sectionRef}
      id="faq"
      className="relative py-16 md:py-24"
      aria-labelledby="faq-heading"
    >
      {/* Background */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: "radial-gradient(ellipse at 50% 50%, oklch(0.35 0.15 260 / 0.05) 0%, transparent 70%)",
        }}
        aria-hidden="true"
      />

      <div className="container mx-auto px-6 md:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-16">
          {/* Left column */}
          <motion.div
            className="lg:col-span-2"
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="flex items-center gap-4 mb-6">
              <span className="text-[10px] uppercase font-bold tracking-[0.35em] text-violet-400">
                04 — Insights
              </span>
            </div>

            <h2
              id="faq-heading"
              className="font-black uppercase tracking-tighter leading-none mb-6"
              style={{
                background: "linear-gradient(180deg, oklch(0.97 0.003 240) 0%, oklch(0.65 0.05 260) 100%)",
                WebkitBackgroundClip: "text",
                backgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              Frequently
              <br />
              <span className="font-light italic text-white/40">asked</span> things.
            </h2>

            <p className="text-white/35 text-sm leading-relaxed">
              Technical questions from engineering teams, design leads, and founders who
              have worked with us before.
            </p>
          </motion.div>

          {/* Right column — FAQ items */}
          <div className="lg:col-span-3" role="list" aria-label="Frequently asked questions">
            {faqs.map((faq, i) => (
              <div key={i} role="listitem">
                <FaqItem item={faq} index={i} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
