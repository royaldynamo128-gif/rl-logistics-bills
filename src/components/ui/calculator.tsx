"use client"

import * as React from "react"
import { useState, useRef, useEffect, useCallback } from "react"
import { X, Minus, Calculator, GripVertical } from "lucide-react"

interface CalculatorWindowProps {
  isOpen: boolean
  onClose: () => void
}

type OperatorType = "+" | "-" | "×" | "÷" | null

export function CalculatorWindow({ isOpen, onClose }: CalculatorWindowProps) {
  // Calculator state
  const [display, setDisplay] = useState("0")
  const [prevValue, setPrevValue] = useState<number | null>(null)
  const [operator, setOperator] = useState<OperatorType>(null)
  const [waitingForOperand, setWaitingForOperand] = useState(false)
  const [expression, setExpression] = useState("")

  // Window position & size (desktop)
  const [position, setPosition] = useState({ x: 0, y: 0 })
  const [size, setSize] = useState({ w: 280, h: 400 })
  const [minimized, setMinimized] = useState(false)
  const [isInitialized, setIsInitialized] = useState(false)

  // Mobile bottom sheet
  const [sheetExpanded, setSheetExpanded] = useState(false)

  // Drag state
  const dragging = useRef(false)
  const dragStart = useRef({ x: 0, y: 0, posX: 0, posY: 0 })
  const windowRef = useRef<HTMLDivElement>(null)

  // Resize state
  const resizing = useRef(false)
  const resizeStart = useRef({ x: 0, y: 0, w: 0, h: 0 })

  const isMobile = typeof window !== "undefined" && window.innerWidth < 768

  // Initialize position to bottom-right on first open
  useEffect(() => {
    if (isOpen && !isInitialized && typeof window !== "undefined") {
      const vw = window.innerWidth
      const vh = window.innerHeight
      setPosition({
        x: Math.max(20, vw - 300 - 20),
        y: Math.max(20, vh - 420 - 80),
      })
      setIsInitialized(true)
    }
  }, [isOpen, isInitialized])

  // Keyboard support
  useEffect(() => {
    if (!isOpen) return
    const handler = (e: KeyboardEvent) => {
      if (e.key >= "0" && e.key <= "9") handleDigit(e.key)
      else if (e.key === ".") handleDecimal()
      else if (e.key === "+") handleOperator("+")
      else if (e.key === "-") handleOperator("-")
      else if (e.key === "*") handleOperator("×")
      else if (e.key === "/") { e.preventDefault(); handleOperator("÷") }
      else if (e.key === "%") handlePercent()
      else if (e.key === "Enter" || e.key === "=") handleEquals()
      else if (e.key === "Escape") handleClear()
      else if (e.key === "Backspace") handleBackspace()
    }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [isOpen, display, prevValue, operator, waitingForOperand])

  // Drag handlers (desktop)
  const startDrag = useCallback((e: React.MouseEvent) => {
    if (isMobile) return
    dragging.current = true
    dragStart.current = { x: e.clientX, y: e.clientY, posX: position.x, posY: position.y }
    e.preventDefault()
  }, [position, isMobile])

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (dragging.current) {
        const dx = e.clientX - dragStart.current.x
        const dy = e.clientY - dragStart.current.y
        const newX = Math.max(0, Math.min(window.innerWidth - size.w, dragStart.current.posX + dx))
        const newY = Math.max(0, Math.min(window.innerHeight - 48, dragStart.current.posY + dy))
        setPosition({ x: newX, y: newY })
      }
      if (resizing.current) {
        const dx = e.clientX - resizeStart.current.x
        const dy = e.clientY - resizeStart.current.y
        setSize({
          w: Math.max(240, Math.min(480, resizeStart.current.w + dx)),
          h: Math.max(320, Math.min(600, resizeStart.current.h + dy)),
        })
      }
    }
    const onMouseUp = () => {
      dragging.current = false
      resizing.current = false
    }
    window.addEventListener("mousemove", onMouseMove)
    window.addEventListener("mouseup", onMouseUp)
    return () => {
      window.removeEventListener("mousemove", onMouseMove)
      window.removeEventListener("mouseup", onMouseUp)
    }
  }, [size.w])

  // Calculator logic
  const handleDigit = (digit: string) => {
    if (waitingForOperand) {
      setDisplay(digit)
      setWaitingForOperand(false)
    } else {
      setDisplay(display === "0" ? digit : display.length < 12 ? display + digit : display)
    }
  }

  const handleDecimal = () => {
    if (waitingForOperand) {
      setDisplay("0.")
      setWaitingForOperand(false)
      return
    }
    if (!display.includes(".")) {
      setDisplay(display + ".")
    }
  }

  const handleOperator = (op: OperatorType) => {
    const current = parseFloat(display)
    if (prevValue !== null && operator && !waitingForOperand) {
      const result = calculate(prevValue, current, operator)
      const resultStr = formatResult(result)
      setDisplay(resultStr)
      setPrevValue(result)
      setExpression(`${resultStr} ${op}`)
    } else {
      setPrevValue(current)
      setExpression(`${display} ${op}`)
    }
    setOperator(op)
    setWaitingForOperand(true)
  }

  const calculate = (a: number, b: number, op: OperatorType): number => {
    switch (op) {
      case "+": return a + b
      case "-": return a - b
      case "×": return a * b
      case "÷": return b !== 0 ? a / b : 0
      default: return b
    }
  }

  const formatResult = (n: number): string => {
    if (isNaN(n) || !isFinite(n)) return "Error"
    const str = parseFloat(n.toPrecision(12)).toString()
    return str
  }

  const handleEquals = () => {
    if (operator && prevValue !== null) {
      const current = parseFloat(display)
      const result = calculate(prevValue, current, operator)
      const resultStr = formatResult(result)
      setExpression(`${prevValue} ${operator} ${display} =`)
      setDisplay(resultStr)
      setPrevValue(null)
      setOperator(null)
      setWaitingForOperand(true)
    }
  }

  const handleClear = () => {
    setDisplay("0")
    setPrevValue(null)
    setOperator(null)
    setWaitingForOperand(false)
    setExpression("")
  }

  const handleBackspace = () => {
    if (waitingForOperand) return
    if (display.length === 1 || (display.length === 2 && display.startsWith("-"))) {
      setDisplay("0")
    } else {
      setDisplay(display.slice(0, -1))
    }
  }

  const handlePercent = () => {
    const current = parseFloat(display)
    if (prevValue !== null) {
      setDisplay(formatResult((prevValue * current) / 100))
    } else {
      setDisplay(formatResult(current / 100))
    }
    setWaitingForOperand(true)
  }

  const handleToggleSign = () => {
    setDisplay(display.startsWith("-") ? display.slice(1) : "-" + display)
  }

  if (!isOpen) return null

  // Button styling helpers
  const btnBase = "flex items-center justify-center rounded-lg text-sm font-semibold transition-all duration-100 active:scale-95 cursor-pointer select-none h-full w-full"
  const btnNumber = `${btnBase} bg-zinc-800 hover:bg-zinc-700 text-zinc-100`
  const btnOperator = `${btnBase} bg-zinc-700/60 hover:bg-zinc-600/80 text-orange-400 font-bold`
  const btnAction = `${btnBase} bg-zinc-700/40 hover:bg-zinc-700 text-zinc-300`
  const btnEquals = `${btnBase} bg-orange-500 hover:bg-orange-400 text-white font-bold`

  const buttons = [
    [
      { label: "AC", action: handleClear, style: btnAction },
      { label: "+/-", action: handleToggleSign, style: btnAction },
      { label: "%", action: handlePercent, style: btnAction },
      { label: "÷", action: () => handleOperator("÷"), style: operator === "÷" ? `${btnBase} bg-orange-400 text-white font-bold` : btnOperator },
    ],
    [
      { label: "7", action: () => handleDigit("7"), style: btnNumber },
      { label: "8", action: () => handleDigit("8"), style: btnNumber },
      { label: "9", action: () => handleDigit("9"), style: btnNumber },
      { label: "×", action: () => handleOperator("×"), style: operator === "×" ? `${btnBase} bg-orange-400 text-white font-bold` : btnOperator },
    ],
    [
      { label: "4", action: () => handleDigit("4"), style: btnNumber },
      { label: "5", action: () => handleDigit("5"), style: btnNumber },
      { label: "6", action: () => handleDigit("6"), style: btnNumber },
      { label: "−", action: () => handleOperator("-"), style: operator === "-" ? `${btnBase} bg-orange-400 text-white font-bold` : btnOperator },
    ],
    [
      { label: "1", action: () => handleDigit("1"), style: btnNumber },
      { label: "2", action: () => handleDigit("2"), style: btnNumber },
      { label: "3", action: () => handleDigit("3"), style: btnNumber },
      { label: "+", action: () => handleOperator("+"), style: operator === "+" ? `${btnBase} bg-orange-400 text-white font-bold` : btnOperator },
    ],
    [
      { label: "0", action: () => handleDigit("0"), style: `${btnNumber} col-span-2`, wide: true },
      { label: ".", action: handleDecimal, style: btnNumber },
      { label: "=", action: handleEquals, style: btnEquals },
    ],
  ]

  // Font size based on display length
  const displayFontSize =
    display.length > 12 ? "text-lg" :
    display.length > 8 ? "text-2xl" :
    display.length > 5 ? "text-3xl" : "text-4xl"

  // ========================
  // MOBILE BOTTOM SHEET
  // ========================
  if (typeof window !== "undefined" && window.innerWidth < 768) {
    return (
      <div className="fixed inset-x-0 bottom-0 z-50 flex flex-col" style={{ touchAction: "none" }}>
        {/* Backdrop */}
        <div
          className="absolute inset-0 -top-full bg-black/20 backdrop-blur-sm"
          onClick={onClose}
          style={{ top: sheetExpanded ? "-100vh" : "-60vh" }}
        />

        {/* Sheet */}
        <div
          className={`relative bg-zinc-900 border-t border-zinc-700 rounded-t-2xl shadow-2xl transition-all duration-300 ${sheetExpanded ? "h-[90vh]" : "h-auto"}`}
        >
          {/* Handle & Header */}
          <div
            className="flex items-center justify-between px-4 py-3 border-b border-zinc-800 cursor-pointer"
            onClick={() => setSheetExpanded(!sheetExpanded)}
          >
            <div className="flex items-center gap-2">
              <Calculator className="h-4 w-4 text-orange-400" />
              <span className="text-sm font-bold text-zinc-200">Calculator</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-10 h-1 rounded-full bg-zinc-600 mx-auto" />
              <button
                onClick={(e) => { e.stopPropagation(); onClose() }}
                className="p-1.5 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Calculator body */}
          <div className="flex flex-col p-3 gap-2">
            {/* Display */}
            <div className="bg-zinc-950 rounded-xl p-4 text-right min-h-[80px] flex flex-col justify-end">
              <div className="text-zinc-500 text-xs font-mono truncate h-4">{expression}</div>
              <div className={`text-zinc-100 font-mono font-light tracking-tight break-all ${displayFontSize}`}>
                {display}
              </div>
            </div>

            {/* Buttons */}
            <div className="grid grid-cols-4 gap-2 auto-rows-[56px]">
              {buttons.flat().map((btn, i) => (
                btn.wide
                  ? <button key={i} onClick={btn.action} className={btn.style + " col-span-2"} style={{ gridColumn: "span 2" }}>{btn.label}</button>
                  : <button key={i} onClick={btn.action} className={btn.style}>{btn.label}</button>
              ))}
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ========================
  // DESKTOP FLOATING WINDOW
  // ========================
  return (
    <div
      ref={windowRef}
      id="calculator-window"
      className="fixed z-50 flex flex-col rounded-2xl overflow-hidden shadow-2xl shadow-black/70 border border-zinc-700/60 bg-zinc-900"
      style={{
        left: position.x,
        top: position.y,
        width: minimized ? 280 : size.w,
        height: minimized ? 44 : size.h,
        minWidth: 240,
        minHeight: minimized ? 44 : 320,
        transition: "height 0.2s cubic-bezier(0.25, 1, 0.5, 1)",
      }}
    >
      {/* Title bar – drag handle */}
      <div
        onMouseDown={startDrag}
        className="flex items-center justify-between px-3 py-2.5 bg-zinc-800/80 border-b border-zinc-700/50 cursor-grab active:cursor-grabbing select-none flex-shrink-0"
      >
        <div className="flex items-center gap-2">
          <Calculator className="h-3.5 w-3.5 text-orange-400" />
          <span className="text-xs font-bold text-zinc-300 tracking-wide">Calculator</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onMouseDown={(e) => e.stopPropagation()}
            onClick={() => setMinimized(!minimized)}
            className="h-5 w-5 rounded-full flex items-center justify-center bg-yellow-500/20 hover:bg-yellow-500/40 text-yellow-400 transition-colors cursor-pointer"
            title="Minimize"
          >
            <Minus className="h-2.5 w-2.5" />
          </button>
          <button
            onMouseDown={(e) => e.stopPropagation()}
            onClick={onClose}
            className="h-5 w-5 rounded-full flex items-center justify-center bg-red-500/20 hover:bg-red-500/50 text-red-400 transition-colors cursor-pointer"
            title="Close"
          >
            <X className="h-2.5 w-2.5" />
          </button>
        </div>
      </div>

      {/* Calculator body (hidden when minimized) */}
      {!minimized && (
        <div className="flex flex-col flex-1 p-3 gap-2 min-h-0">
          {/* Display */}
          <div className="bg-zinc-950/80 rounded-xl px-4 py-3 text-right flex flex-col justify-end flex-shrink-0 min-h-[80px]">
            <div className="text-zinc-500 text-[10px] font-mono truncate h-4">{expression}</div>
            <div className={`text-zinc-100 font-mono font-light tracking-tight break-all ${displayFontSize}`}>
              {display}
            </div>
          </div>

          {/* Button grid */}
          <div className="grid grid-cols-4 gap-1.5 flex-1">
            {buttons.map((row, ri) =>
              row.map((btn, bi) => {
                if (btn.wide) {
                  return (
                    <button
                      key={`${ri}-${bi}`}
                      onClick={btn.action}
                      className={btn.style + " col-span-2"}
                      style={{ gridColumn: "span 2" }}
                    >
                      {btn.label}
                    </button>
                  )
                }
                return (
                  <button
                    key={`${ri}-${bi}`}
                    onClick={btn.action}
                    className={btn.style}
                  >
                    {btn.label}
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}

      {/* Resize handle – bottom right corner */}
      {!minimized && (
        <div
          onMouseDown={(e) => {
            resizing.current = true
            resizeStart.current = { x: e.clientX, y: e.clientY, w: size.w, h: size.h }
            e.preventDefault()
          }}
          className="absolute bottom-0 right-0 w-5 h-5 cursor-nwse-resize flex items-end justify-end p-0.5 opacity-30 hover:opacity-70 transition-opacity"
          title="Resize"
        >
          <GripVertical className="h-3.5 w-3.5 text-zinc-400 rotate-45" />
        </div>
      )}
    </div>
  )
}
