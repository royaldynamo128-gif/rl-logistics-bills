"use client"

import * as React from "react"
import { useState, useEffect, useRef } from "react"
import { toast } from "sonner"
import {
  Plus,
  Trash2,
  Printer,
  Download,
  Save,
  RefreshCw,
  FileText,
  Search,
  FilePlus,
  Trash,
  ChevronDown,
  ChevronUp,
  Copy,
  Calculator
} from "lucide-react"
import { numberToWordsIndian } from "@/lib/numberToWords"
import { ProfileMenu } from "@/components/ui/profile-menu"
import { CalculatorWindow } from "@/components/ui/calculator"
import { ProtectedRoute } from "@/components/auth/protected-route"
import { useAuth } from "@/components/providers/auth-provider"
import { useDriveBackgroundService } from "@/lib/drive-service"

interface BillItem {
  no: string;
  particulars: string;
  loading_date: string;
  weight_mt: number;
  rate_per_mt: number;
  amount_rs: number;
  amount_p: number;
}

interface Bill {
  id?: number;
  bill_number: number;
  bill_date: string;
  client_name: string;
  vehicle_no: string;
  service_tax_payer: "consignor" | "consignee" | "";
  total_amount: number;
  advance_amount: number;
  balance_amount: number;
  amount_in_words: string;
  items_json: string; // JSON string of BillItem[]
  created_at?: string;
  updated_at?: string;
}

export default function BillApp() {
  // DB States
  const [bills, setBills] = useState<Bill[]>([])
  const [nextBillNumber, setNextBillNumber] = useState<number>(1660)
  const [loading, setLoading] = useState<boolean>(true)
  const [searchQuery, setSearchQuery] = useState<string>("")
  const [selectedBillId, setSelectedBillId] = useState<number | null>(null)
  const [hasGuestData, setHasGuestData] = useState<boolean>(false)
  const [exitGuestPromptOpen, setExitGuestPromptOpen] = useState<boolean>(false)
  const [importGuestPromptOpen, setImportGuestPromptOpen] = useState<boolean>(false)
  const [importPromptStage, setImportPromptStage] = useState<"ask-import" | "ask-discard">("ask-import")
  const [guestDeleting, setGuestDeleting] = useState<boolean>(false)

  const handleImportGuestData = async () => {
    try {
      const res = await fetch("/api/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "import-guest" }),
      })
      if (!res.ok) throw new Error(await res.text())
      toast.success("Local guest data successfully imported into your Google account!")
      setHasGuestData(false)
      setImportGuestPromptOpen(false)
      fetchBills()
    } catch (err: any) {
      toast.error("Failed to import guest data: " + err.message)
    }
  }

  const handleDeleteGuestData = async () => {
    try {
      setGuestDeleting(true)
      const res = await fetch("/api/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete-guest" }),
      })
      if (!res.ok) throw new Error(await res.text())
      toast.success("Guest workspace data deleted permanently.")
      setExitGuestPromptOpen(false)
      setImportGuestPromptOpen(false)
      setHasGuestData(false)
      logout()
    } catch (err: any) {
      toast.error("Failed to delete guest data: " + err.message)
    } finally {
      setGuestDeleting(false)
    }
  }

  const handleDeleteGuestDataOnly = async () => {
    try {
      setGuestDeleting(true)
      const res = await fetch("/api/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete-guest" }),
      })
      if (!res.ok) throw new Error(await res.text())
      toast.success("Local guest workspace deleted.")
      setImportGuestPromptOpen(false)
      setHasGuestData(false)
    } catch (err: any) {
      toast.error("Failed to delete guest data: " + err.message)
    } finally {
      setGuestDeleting(false)
    }
  }

  // Form States
  const [billNumber, setBillNumber] = useState<string>("")
  const [billDate, setBillDate] = useState<string>("")
  const [clientName, setClientName] = useState<string>("")
  const [vehicleNo, setVehicleNo] = useState<string>("")
  const [serviceTaxPayer, setServiceTaxPayer] = useState<"consignor" | "consignee" | "">("")
  const [items, setItems] = useState<BillItem[]>([
    { no: "1", particulars: "", loading_date: "", weight_mt: 0, rate_per_mt: 0, amount_rs: 0, amount_p: 0 }
  ])
  const [advanceAmount, setAdvanceAmount] = useState<number>(0)
  const [totalAmount, setTotalAmount] = useState<number>(0)
  const [printCopiesCount, setPrintCopiesCount] = useState<number>(1)

  // Loading indicator for actions
  const [saving, setSaving] = useState<boolean>(false)

  // A4 Preview Scale State (for responsive viewing on laptops/tablets)
  const [previewScale, setPreviewScale] = useState<number>(1)
  const previewRef = useRef<HTMLDivElement>(null)

  // Track if form is dirty for unsaved changes warning
  const [isDirty, setIsDirty] = useState<boolean>(false)

  // ── Calculator window state ──────────────────────────────
  const [calcOpen, setCalcOpen] = useState<boolean>(false)

  // ── Auth integration ────────────────────────────────────
  const { user, accessToken, login, logout, switchAccount, updateDisplayName } = useAuth()

  const userProfile = user
    ? {
        displayName: user.name,
        email: user.email,
        initials: user.initials,
      }
    : {
        displayName: "Owner",
        email: "",
        initials: "O",
      }

  // ── Google Drive background service ──────────────────────
  const { triggerBackup, uploadExport } = useDriveBackgroundService({
    accessToken,
    onBackupReady: () => {
      if (bills.length === 0) return null
      try {
        const backupString = JSON.stringify(bills)
        return new Blob([backupString], { type: "application/json" })
      } catch (err) {
        console.error("[Drive] Failed to serialize backup", err)
        return null
      }
    },
    onRestoreData: async (jsonText) => {
      try {
        const restoredBills = JSON.parse(jsonText)
        if (Array.isArray(restoredBills)) {
          const res = await fetch("/api/bills/seed", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ bills: restoredBills }),
          })
          if (res.ok) {
            toast.success("Database restored successfully from Google Drive backup")
            fetchBills()
          } else {
            console.warn("[Drive] Failed to write restored bills to database")
          }
        }
      } catch (err) {
        console.error("[Drive] Failed to restore backup", err)
      }
    },
  })

  const [historyExpanded, setHistoryExpanded] = useState<boolean>(true)

  // Hydrate client-only localStorage state variables after mounting
  useEffect(() => {
    try {
      const savedHistory = localStorage.getItem("rl_history_expanded")
      if (savedHistory !== null) {
        setHistoryExpanded(savedHistory === "true")
      }
    } catch (e) {
      console.warn("localStorage hydration failed:", e)
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem("rl_history_expanded", String(historyExpanded))
    } catch (e) {
      console.warn("localStorage setItem failed:", e)
    }
  }, [historyExpanded])

  // Warn on page close if unsaved changes
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault()
        e.returnValue = ""
      }
    }
    window.addEventListener("beforeunload", handleBeforeUnload)
    return () => window.removeEventListener("beforeunload", handleBeforeUnload)
  }, [isDirty])

  // Fetch Bills from API
  const fetchBills = async () => {
    try {
      setLoading(true)
      const res = await fetch("/api/bills")
      if (!res.ok) throw new Error("Failed to fetch bills")
      const data = await res.json()
      setBills(data.bills || [])
      setNextBillNumber(data.nextBillNumber || 1660)
      setHasGuestData(data.hasGuestData || false)
      
      // If we are in "Create New" mode, update default bill number
      if (selectedBillId === null) {
        setBillNumber(String(data.nextBillNumber || 1660))
      }
    } catch (error: any) {
      toast.error("Error loading bills: " + error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchBills()
    
    // Set default date to today in YYYY-MM-DD in India time zone
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })
    setBillDate(today)
  }, [])

  useEffect(() => {
    if (hasGuestData && user && user.email !== "") {
      setImportGuestPromptOpen(true)
      setImportPromptStage("ask-import")
    }
  }, [hasGuestData, user])

  // Sum the actual stored amount fields of all rows
  const calculatedTotal = items.reduce((sum, item) => {
    const itemTotal = (item.amount_rs || 0) + (item.amount_p ? item.amount_p / 100 : 0)
    return sum + itemTotal
  }, 0)

  const roundedTotal = Math.round(calculatedTotal * 100) / 100
  
  // Sync auto-calculated roundedTotal with totalAmount state
  useEffect(() => {
    setTotalAmount(roundedTotal)
  }, [roundedTotal])

  const balanceAmount = totalAmount - advanceAmount
  const amountInWords = numberToWordsIndian(totalAmount)

  // Dynamic scaling for desktop/mobile preview fit
  useEffect(() => {
    const handleResize = () => {
      if (previewRef.current) {
        const containerWidth = previewRef.current.parentElement?.parentElement?.clientWidth || 800
        // A4 width is 794. Deducting padding of p-3 (12px on each side = 24px)
        const scale = Math.min(1, (containerWidth - 24) / 794)
        setPreviewScale(scale > 0.25 ? scale : 0.25)
      }
    }
    
    handleResize()
    window.addEventListener("resize", handleResize)
    return () => window.removeEventListener("resize", handleResize)
  }, [bills])


  // Handle row values change
  const handleItemChange = (index: number, field: keyof BillItem | "amount", value: any) => {
    const newItems = [...items]
    const item = newItems[index]
    
    if (field === "weight_mt" || field === "rate_per_mt") {
      const numVal = parseFloat(value) || 0
      
      const oldWeight = item.weight_mt || 0
      const oldRate = item.rate_per_mt || 0
      const oldCalculated = Math.round(oldWeight * oldRate * 100) / 100
      const currentAmt = (item.amount_rs || 0) + (item.amount_p ? item.amount_p / 100 : 0)
      
      // Overridden if the previous calculation was valid (>0) and does not match current amount
      const isOverridden = oldCalculated > 0 && Math.abs(currentAmt - oldCalculated) > 0.05
      
      let shouldRecalculate = true
      if (isOverridden) {
        shouldRecalculate = window.confirm(
          `Row #${index + 1} has a manual amount override of ₹${currentAmt.toLocaleString("en-IN")}.\n\nDo you want to recalculate the amount based on the new Weight/Rate?`
        )
      }
      
      item[field] = numVal as never
      
      if (shouldRecalculate) {
        const amt = item.weight_mt * item.rate_per_mt
        const roundedAmt = Math.round(amt * 100) / 100
        item.amount_rs = Math.floor(roundedAmt)
        item.amount_p = Math.round((roundedAmt - item.amount_rs) * 100)
      }
    } else if (field === "amount") {
      const numVal = parseFloat(value) || 0
      const roundedAmt = Math.round(numVal * 100) / 100
      item.amount_rs = Math.floor(roundedAmt)
      item.amount_p = Math.round((roundedAmt - item.amount_rs) * 100)
    } else {
      item[field] = value as never
    }
    
    setItems(newItems)
    setIsDirty(true)
  }

  // Add Item row
  const addItemRow = () => {
    setItems([
      ...items,
      {
        no: String(items.length + 1),
        particulars: "",
        loading_date: "",
        weight_mt: 0,
        rate_per_mt: 0,
        amount_rs: 0,
        amount_p: 0
      }
    ])
  }

  // Remove Item row
  const removeItemRow = (index: number) => {
    if (items.length === 1) {
      toast.warning("At least one item line is required")
      return
    }
    const newItems = items.filter((_, i) => i !== index).map((item, idx) => ({
      ...item,
      no: String(idx + 1)
    }))
    setItems(newItems)
  }

  // Reset form to clear/new state
  const resetForm = async () => {
    setSelectedBillId(null)
    setClientName("")
    setVehicleNo("")
    setServiceTaxPayer("")
    setItems([
      { no: "1", particulars: "", loading_date: "", weight_mt: 0, rate_per_mt: 0, amount_rs: 0, amount_p: 0 }
    ])
    setAdvanceAmount(0)
    setTotalAmount(0)
    setIsDirty(false)
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })
    setBillDate(today)
    
    try {
      const res = await fetch("/api/bills")
      if (res.ok) {
        const data = await res.json()
        setBills(data.bills || [])
        setNextBillNumber(data.nextBillNumber || 1660)
        setBillNumber(String(data.nextBillNumber || 1660))
      } else {
        setBillNumber(String(nextBillNumber))
      }
    } catch (e) {
      setBillNumber(String(nextBillNumber))
    }

    toast.info("Form reset. Ready to create a new bill.")
  }

  // Load a bill into editor
  const loadBill = (bill: Bill) => {
    setSelectedBillId(bill.id || null)
    setBillNumber(String(bill.bill_number))
    setBillDate(bill.bill_date)
    setClientName(bill.client_name)
    setVehicleNo(bill.vehicle_no)
    setServiceTaxPayer(bill.service_tax_payer)
    setAdvanceAmount(bill.advance_amount)
    setTotalAmount(bill.total_amount)
    
    try {
      const parsedItems = JSON.parse(bill.items_json)
      setItems(parsedItems)
    } catch (e) {
      setItems([{ no: "1", particulars: bill.items_json, loading_date: "", weight_mt: 0, rate_per_mt: 0, amount_rs: 0, amount_p: 0 }])
    }
    setIsDirty(false)
    toast.success(`Bill #${bill.bill_number} loaded successfully`)
    
    // Smooth scroll to top of form
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  // Seed sample demo data
  const handleSeedSamples = async () => {
    if (!window.confirm("This will clear all current bills and seed 25 sequential sample bills. Are you sure?")) {
      return
    }
    try {
      setLoading(true)
      const res = await fetch("/api/bills/seed", { method: "POST" })
      if (res.ok) {
        toast.success("Database successfully reset and seeded with 25 bills!")
        await fetchBills()
      } else {
        toast.error("Failed to seed database")
      }
    } catch (e: any) {
      toast.error("Error seeding database: " + e.message)
    } finally {
      setLoading(false)
    }
  }

  // Duplicate current bill
  const handleDuplicate = () => {
    setSelectedBillId(null)
    setBillNumber(String(nextBillNumber))
    setIsDirty(true)
    toast.success("Bill duplicated! Ready to save as a new database record.")
  }

  // Save or Update Bill
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!billNumber || !billDate || !clientName || !vehicleNo) {
      toast.error("Please fill in all required fields (Bill No, Date, Client Name, Vehicle No)")
      return
    }

    // Check for duplicate bill number if creating a new bill
    if (!selectedBillId) {
      const isDuplicate = bills.some(b => String(b.bill_number) === String(billNumber))
      if (isDuplicate) {
        toast.error(`Bill number ${billNumber} already exists. Please use a different number.`)
        return
      }
    }

    setSaving(true)
    const billPayload = {
      bill_number: Number(billNumber),
      bill_date: billDate,
      client_name: clientName,
      vehicle_no: vehicleNo,
      service_tax_payer: serviceTaxPayer,
      total_amount: totalAmount,
      advance_amount: advanceAmount,
      balance_amount: balanceAmount,
      amount_in_words: amountInWords,
      items: items
    }

    try {
      let res;
      if (selectedBillId) {
        res = await fetch(`/api/bills/${selectedBillId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(billPayload)
        })
      } else {
        res = await fetch("/api/bills", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(billPayload)
        })
      }

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to save bill")

      toast.success(selectedBillId ? "Bill updated successfully" : "Bill saved successfully")
      await fetchBills()
      triggerBackup()
      
      // If newly saved, load it so ID is set
      if (!selectedBillId && data.id) {
        setSelectedBillId(data.id)
      }
      setIsDirty(false)
    } catch (error: any) {
      toast.error(error.message)
    } finally {
      setSaving(false)
    }
  }

  // Delete Bill
  const handleDelete = async (id: number) => {
    if (!window.confirm("Are you sure you want to delete this bill permanently?")) return

    try {
      const res = await fetch(`/api/bills/${id}`, { method: "DELETE" })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to delete bill")

      toast.success("Bill deleted successfully")
      if (selectedBillId === id) {
        resetForm()
      }
      await fetchBills()
      triggerBackup()
    } catch (error: any) {
      toast.error("Error deleting bill: " + error.message)
    }
  }

  // PNG Export
  const downloadPNG = async () => {
    console.log("[App] downloadPNG started");
    try {
      const htmlToImage = await import("html-to-image")
      console.log("[App] html-to-image loaded successfully");
      const element = document.getElementById("bill-preview-printable")
      if (!element) {
        console.error("[App] bill-preview-printable element not found!");
        return
      }

      toast.loading("Generating PNG image...", { id: "png-export" })

      console.log("[App] rendering image using html-to-image...");
      const dataUrl = await htmlToImage.toPng(element, {
        backgroundColor: "#ffffff",
        pixelRatio: 4,
        style: {
          transform: "none",
          transformOrigin: "top left",
          width: "794px",
          height: "1123px",
        }
      })

      console.log("[App] image rendering finished");
      const link = document.createElement("a")
      link.download = `RL_Logistics_Bill_${billNumber || "Draft"}.png`
      link.href = dataUrl
      document.body.appendChild(link)
      console.log("[App] clicking download link...");
      link.click()
      document.body.removeChild(link)
      console.log("[App] download link clicked and removed");

      toast.success("PNG image downloaded successfully", { id: "png-export" })
      
      // Upload exported PNG to Google Drive in the background
      fetch(dataUrl)
        .then((res) => res.blob())
        .then((blob) => {
          uploadExport(blob, `RL_Logistics_Bill_${billNumber || "Draft"}.png`)
        })
        .catch((err) => console.warn("[Drive] Failed to upload PNG export", err))
    } catch (error: any) {
      toast.error("Failed to export PNG: " + error.message, { id: "png-export" })
    }
  }

  // JPG Export
  const downloadJPG = async () => {
    console.log("[App] downloadJPG started");
    try {
      const htmlToImage = await import("html-to-image")
      console.log("[App] html-to-image loaded successfully for JPG");
      const element = document.getElementById("bill-preview-printable")
      if (!element) {
        console.error("[App] bill-preview-printable element not found for JPG!");
        return
      }

      toast.loading("Generating JPG image...", { id: "jpg-export" })

      console.log("[App] rendering JPG image using html-to-image...");
      const dataUrl = await htmlToImage.toJpeg(element, {
        backgroundColor: "#ffffff",
        pixelRatio: 4,
        quality: 0.95,
        style: {
          transform: "none",
          transformOrigin: "top left",
          width: "794px",
          height: "1123px",
        }
      })

      console.log("[App] JPG rendering finished");
      const link = document.createElement("a")
      link.download = `RL_Logistics_Bill_${billNumber || "Draft"}.jpg`
      link.href = dataUrl
      document.body.appendChild(link)
      console.log("[App] clicking JPG download link...");
      link.click()
      document.body.removeChild(link)
      console.log("[App] JPG download link clicked and removed");

      toast.success("JPG image downloaded successfully", { id: "jpg-export" })

      // Upload exported JPG to Google Drive in the background
      fetch(dataUrl)
        .then((res) => res.blob())
        .then((blob) => {
          uploadExport(blob, `RL_Logistics_Bill_${billNumber || "Draft"}.jpg`)
        })
        .catch((err) => console.warn("[Drive] Failed to upload JPG export", err))
    } catch (error: any) {
      toast.error("Failed to export JPG: " + error.message, { id: "jpg-export" })
    }
  }

  // PDF Export (A4 dimension) - Hybrid High-Definition vector/raster output
  const downloadPDF = async () => {
    try {
      const htmlToImage = await import("html-to-image")
      const { jsPDF } = await import("jspdf")
      
      const element = document.getElementById("bill-preview-printable")
      if (!element) return

      toast.loading("Generating A4 PDF...", { id: "pdf-export" })

      console.log("[App] rendering image for PDF using html-to-image...");
      const imgData = await htmlToImage.toPng(element, {
        backgroundColor: "#ffffff",
        pixelRatio: 4,
        style: {
          transform: "none",
          transformOrigin: "top left",
          width: "794px",
          height: "1123px",
        }
      })

      // Get dimensions by creating an image element to get correct width/height ratio
      const img = new Image()
      const loadPromise = new Promise((resolve, reject) => {
        img.onload = () => resolve(null);
        img.onerror = (err) => reject(err);
      })
      img.src = imgData
      await loadPromise

      // A4 dimensions: 210mm x 297mm
      const pdf = new jsPDF("p", "mm", "a4")
      const imgWidth = 210
      const imgHeight = (img.height * imgWidth) / img.width

      // Add searchable vector text layer under the image for OCR/verification searchability
      pdf.setFont("helvetica", "bold")
      pdf.setFontSize(16)
      pdf.text("R. L. LOGISTICS", 105, 15, { align: "center" })

      pdf.setFont("helvetica", "normal")
      pdf.setFontSize(10)
      
      // Client name lines
      const clientLines = clientName.split("\n")
      clientLines.forEach((line, idx) => {
        pdf.text(line, 20, 42 + idx * 6)
      })

      // Bill Metadata
      pdf.text(`Bill No: ${billNumber}`, 195, 42, { align: "right" })
      pdf.text(`Date: ${billDate ? new Date(billDate).toLocaleDateString("en-IN") : ""}`, 195, 48, { align: "right" })
      pdf.text(`Vehicle No: ${vehicleNo}`, 195, 54, { align: "right" })

      // Items table
      items.forEach((item, idx) => {
        const y = 75 + idx * 8
        if (item.particulars) {
          pdf.text(item.particulars, 45, y)
        }
        if (item.weight_mt) {
          pdf.text(String(item.weight_mt), 105, y)
        }
        if (item.rate_per_mt) {
          pdf.text(String(item.rate_per_mt), 125, y)
        }
        if (item.amount_rs) {
          pdf.text(String(item.amount_rs), 155, y)
        }
      })

      // Totals
      pdf.text(`Total Amount: ${roundedTotal}`, 195, 160, { align: "right" })
      pdf.text(`Advance: ${advanceAmount}`, 195, 168, { align: "right" })
      pdf.text(`Balance: ${balanceAmount}`, 195, 176, { align: "right" })
      pdf.text(amountInWords, 20, 170)

      // Add the visual high-resolution layer on top
      pdf.addImage(imgData, "PNG", 0, 0, imgWidth, imgHeight)
      pdf.save(`RL_Logistics_Bill_${billNumber || "Draft"}.pdf`)

      toast.success("A4 PDF downloaded successfully", { id: "pdf-export" })

      // Upload exported PDF to Google Drive in the background
      try {
        const pdfBlob = pdf.output("blob")
        uploadExport(pdfBlob, `RL_Logistics_Bill_${billNumber || "Draft"}.pdf`)
      } catch (err) {
        console.warn("[Drive] Failed to upload PDF export", err)
      }
    } catch (error: any) {
      console.error("[App] PDF generation caught error:", error)
      toast.error("Failed to export PDF: " + error.message, { id: "pdf-export" })
    }
  }

  // Print Action
  const triggerPrint = () => {
    window.print()
  }

  // Filter bills list based on search term
  const filteredBills = bills.filter((b) => {
    const term = searchQuery.toLowerCase().trim()
    const num = b.bill_number ? String(b.bill_number) : ""
    const client = b.client_name ? b.client_name.toLowerCase() : ""
    const vehicle = b.vehicle_no ? b.vehicle_no.toLowerCase() : ""
    return (
      num.includes(term) ||
      client.includes(term) ||
      vehicle.includes(term)
    )
  })

  // Format amount into separated Rupees & Paise strings for display
  const formatAmountRS = (amt: number): string => {
    if (amt === 0) return ""
    const absAmt = Math.abs(amt)
    const sign = amt < 0 ? "-" : ""
    return sign + String(Math.floor(absAmt))
  }
  const formatAmountP = (amt: number): string => {
    if (amt === 0) return ""
    const absAmt = Math.abs(amt)
    const paise = Math.round((absAmt - Math.floor(absAmt)) * 100)
    return paise === 0 ? "00" : String(paise).padStart(2, "0")
  }

  // Padding items to 6 items so preview maintains exact height of reference bill
  const paddedItemsForPreview = [...items]
  while (paddedItemsForPreview.length < 6) {
    paddedItemsForPreview.push({
      no: "",
      particulars: "",
      loading_date: "",
      weight_mt: 0,
      rate_per_mt: 0,
      amount_rs: 0,
      amount_p: 0
    })
  }

  // Render a single bill preview body matching the photograph
  const renderBillBody = (copyLabel?: string) => {
    // Split client details by newlines to render exactly on writing underlines
    const clientLines = clientName.split("\n")
    const paddedClientLines = [...clientLines]
    while (paddedClientLines.length < 3) {
      paddedClientLines.push("")
    }

    return (
      <div className="flex flex-col h-full select-none text-[#1b3d6c] bill-font">
        {/* Copy Label (Only displayed when printing copies) */}
        {copyLabel && (
          <div className="text-center font-mono text-[9px] uppercase tracking-widest border border-dashed border-[#1b3d6c]/40 py-0.5 mb-1.5 rounded">
            {copyLabel}
          </div>
        )}

        {/* Small header metadata */}
        <div className="flex justify-between items-center text-[10px] uppercase font-bold tracking-tight">
          <span className="text-[9px]">TRANSPORTATION BILL</span>
          <span className="text-[8.5px] font-semibold text-center border-b border-[#1b3d6c] pb-0.5">
            ALL DISPUTES ARE SUBJECT TO MUMBAI JURISDICTION
          </span>
          <span className="text-red-600 font-extrabold text-[10.5px]">Mob: 7303351602</span>
        </div>

        {/* Main Logo & Subheaders */}
        <div className="text-center mt-2.5">
          <h1 className="text-red-600 font-black text-4xl tracking-wide select-none leading-none">
            R. L. LOGISTICS
          </h1>
          <h2 className="text-[#1b3d6c] font-black text-xs tracking-wider mt-1 leading-none select-none">
            TRANSPORT CONTRACTORS & COMMISSION AGENT
          </h2>
          <p className="text-[#1b3d6c] text-[8.5px] font-semibold tracking-tight mt-1 select-none">
            Bima Complex, B-5030, 5th Floor, Kalamboli, Navi Mumbai - 410218, | E-mail: r.l.logistic57@gmail.com
          </p>
        </div>

        {/* Client & Metadata Block */}
        <div className="grid grid-cols-[1.8fr_1fr] border border-[#1b3d6c] mt-3.5 divide-x divide-[#1b3d6c]">
          {/* Client lines (left side) */}
          <div className="p-2 flex flex-col justify-between space-y-1.5">
            {paddedClientLines.map((line, idx) => (
              <div key={idx} className="flex items-center text-[11px] font-bold leading-tight h-5">
                {idx === 0 && <span className="mr-1.5 font-extrabold italic text-xs">M.s</span>}
                <div className="flex-1 border-b border-[#1b3d6c] border-solid pb-0.5 overflow-hidden text-ellipsis whitespace-nowrap px-1">
                  {line}
                </div>
              </div>
            ))}
          </div>

          {/* Bill Metadata (right side) */}
          <div className="p-2 flex flex-col justify-between text-[11px] font-extrabold space-y-2">
            <div className="flex items-center">
              <span>Bill No.</span>
              <span className="ml-2 text-red-600 font-black text-sm bill-number-font">{billNumber}</span>
            </div>
            <div className="flex items-center">
              <span>Date:</span>
              <span className="ml-2 flex-1 border-b border-[#1b3d6c] pb-0.5 px-1 bill-number-font">
                {billDate ? new Date(billDate).toLocaleDateString("en-IN") : ""}
              </span>
            </div>
            <div className="flex items-center">
              <span>Vehicle No.:</span>
              <span className="ml-2 flex-1 border-b border-[#1b3d6c] pb-0.5 px-1 uppercase bill-number-font">{vehicleNo}</span>
            </div>
          </div>
        </div>

        {/* Main Table Grid */}
        <div className="flex-1 mt-3.5 border border-[#1b3d6c] flex flex-col overflow-hidden">
          {/* Table Headers */}
          <div className="grid grid-cols-[40px_1fr_90px_80px_85px_80px_35px] border-b border-[#1b3d6c] text-[10px] font-extrabold text-center items-center bg-[#1b3d6c]/5 divide-x divide-[#1b3d6c] h-9">
            <div className="py-1">No.</div>
            <div className="py-1 uppercase">Particulars</div>
            <div className="py-1 leading-tight">Loading Date</div>
            <div className="py-1 leading-tight">Weight M.T</div>
            <div className="py-1 leading-tight">Rate Per M.T</div>
            <div className="py-1 uppercase">Amount RS.</div>
            <div className="py-1">P.</div>
          </div>

          {/* Table Rows Container */}
          <div className="flex-1 grid grid-rows-6 relative">
            {paddedItemsForPreview.map((item, index) => {
              const itemTotal = (item.amount_rs || 0) + (item.amount_p ? item.amount_p / 100 : 0)
              return (
                <div
                  key={index}
                  className="grid grid-cols-[40px_1fr_90px_80px_85px_80px_35px] text-[11px] font-bold text-center items-stretch h-full"
                >
                  {/* No. cell — has border-b (contained within this column) and border-r */}
                  <div className="py-0.5 border-b border-r border-[#1b3d6c]/40 bill-number-font flex items-center justify-center">
                    {item.no}
                  </div>
                  {/* Particulars cell — has border-b (contained within this column) and border-r */}
                  <div className="py-0.5 text-left px-2 truncate border-b border-r border-[#1b3d6c]/40 flex items-center">
                    {item.particulars}
                  </div>
                  {/* Loading Date — no horizontal line, only border-r */}
                  <div className="py-0.5 truncate flex items-center justify-center border-r border-[#1b3d6c] bill-number-font">
                    {item.loading_date ? new Date(item.loading_date).toLocaleDateString("en-IN") : ""}
                  </div>
                  {/* Weight M.T — no horizontal line, only border-r */}
                  <div className="py-0.5 flex items-center justify-center border-r border-[#1b3d6c] bill-number-font">
                    {item.weight_mt > 0 ? item.weight_mt.toFixed(3) : ""}
                  </div>
                  {/* Rate Per M.T — no horizontal line, only border-r */}
                  <div className="py-0.5 flex items-center justify-center border-r border-[#1b3d6c] bill-number-font">
                    {item.rate_per_mt > 0 ? item.rate_per_mt.toFixed(2) : ""}
                  </div>
                  {/* Amount RS — no horizontal line, only border-r */}
                  <div className="py-0.5 text-right pr-2 flex items-center justify-end border-r border-[#1b3d6c] bill-number-font">
                    {itemTotal > 0 ? formatAmountRS(itemTotal) : ""}
                  </div>
                  {/* P. (Paisa) — no horizontal line, no right border (outermost) */}
                  <div className="py-0.5 flex items-center justify-center bill-number-font">
                    {itemTotal > 0 ? formatAmountP(itemTotal) : ""}
                  </div>
                </div>
              )
            })}
          </div>

          {/* Sub-footer inside table block */}
          <div className="grid grid-cols-[1fr_200px] border-t border-[#1b3d6c] items-stretch divide-x divide-[#1b3d6c] h-[80px]">
            {/* Service Tax Liable Section */}
            <div className="p-2 text-[9.5px] font-extrabold flex flex-col justify-center space-y-1">
              <div>Person liable for Payment of Service Tax :</div>
              <div className="flex items-center gap-6 mt-1 font-black">
                <label className="flex items-center cursor-pointer select-none">
                  <span className={`inline-flex items-center justify-center border border-[#1b3d6c] w-3.5 h-3.5 mr-1.5 rounded-sm text-[10px] font-black leading-none ${serviceTaxPayer === "consignor" ? "bg-[#1b3d6c]/10" : ""}`}>
                    {serviceTaxPayer === "consignor" ? "✓" : ""}
                  </span>
                  Consignor
                </label>
                <label className="flex items-center cursor-pointer select-none">
                  <span className={`inline-flex items-center justify-center border border-[#1b3d6c] w-3.5 h-3.5 mr-1.5 rounded-sm text-[10px] font-black leading-none ${serviceTaxPayer === "consignee" ? "bg-[#1b3d6c]/10" : ""}`}>
                    {serviceTaxPayer === "consignee" ? "✓" : ""}
                  </span>
                  Consignee
                </label>
              </div>
            </div>

            {/* Total / Advance / Balance calculations block */}
            <div className="flex flex-col text-[10.5px] font-black divide-y divide-[#1b3d6c] h-full justify-between">
              {/* Total Row */}
              <div className="grid grid-cols-[80px_1fr_35px] divide-x divide-[#1b3d6c] flex-1 items-center">
                <div className="px-2 uppercase font-extrabold">TOTAL</div>
                <div className="px-2 text-right bill-number-font">{formatAmountRS(roundedTotal)}</div>
                <div className="text-center bill-number-font">{formatAmountP(roundedTotal)}</div>
              </div>
              {/* Advance Row */}
              <div className="grid grid-cols-[80px_1fr_35px] divide-x divide-[#1b3d6c] flex-1 items-center">
                <div className="px-2 uppercase font-extrabold">ADVANCE</div>
                <div className="px-2 text-right bill-number-font">{advanceAmount > 0 ? formatAmountRS(advanceAmount) : ""}</div>
                <div className="text-center bill-number-font">{advanceAmount > 0 ? formatAmountP(advanceAmount) : "00"}</div>
              </div>
              {/* Balance Row */}
              <div className="grid grid-cols-[80px_1fr_35px] divide-x divide-[#1b3d6c] flex-1 items-center bg-[#1b3d6c]/5">
                <div className="px-2 uppercase font-extrabold">BALANCE</div>
                <div className="px-2 text-right bill-number-font text-red-600 font-extrabold">{formatAmountRS(balanceAmount)}</div>
                <div className="text-center bill-number-font text-red-600 font-extrabold">{formatAmountP(balanceAmount)}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Amount in words representation */}
        <div className="mt-3.5 flex items-baseline text-[11px] font-extrabold gap-1 leading-tight">
          <span className="italic">Words Rs.</span>
          <span className="flex-1 border-b border-[#1b3d6c] pb-0.5 px-1 truncate select-none">
            {amountInWords}
          </span>
        </div>

        {/* Terms & Signature Section */}
        <div className="grid grid-cols-[1.6fr_1fr] mt-4.5 gap-4 items-stretch select-none">
          {/* Terms & Conditions list */}
          <div className="text-[8.5px] font-bold leading-normal text-[#1b3d6c]/90">
            <div className="text-[9px] font-extrabold underline uppercase mb-0.5">Terms & Conditions:</div>
            <ul className="list-none space-y-0.5">
              <li>1) No claims are entertained yniess bbrought to our notice in writting within 3 days of receipt of goods.</li>
              <li>2) No receipt will be considered valid uniess company's receipt form.</li>
              <li>3) We are not responsible for breakage or damage in transit.</li>
              <li>4) All payments are made by A/C. payee's Cheque or draft only.</li>
              <li>5) All figures are rounded to the nearest rupee.</li>
              <li>6) Interest @ 24% will be cherged on overdue payment.</li>
            </ul>
          </div>

          {/* Signature block */}
          <div className="flex flex-col justify-between text-right p-1 items-end">
            <div className="text-red-600 font-black text-xs uppercase italic tracking-wide">
              For R. L. LOGISTICS
            </div>
            
            <div className="h-10 border-b border-dashed border-[#1b3d6c]/40 w-44"></div>
            
            <div className="text-[8.5px] font-extrabold uppercase tracking-wider text-[#1b3d6c]/80 pr-1.5">
              Authorised Signatory
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col font-sans select-none">
        {/* Top Application Header */}
      <header className="border-b border-zinc-900 bg-zinc-950 py-2.5 px-4 lg:py-3.5 lg:px-6 sticky top-0 z-30 shadow-md">
        <div className="flex justify-between items-center max-w-7xl mx-auto">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded bg-red-600 flex items-center justify-center text-white font-extrabold text-lg select-none">
              R
            </div>
            <div>
              <h1 className="font-extrabold text-xs sm:text-base tracking-wider uppercase leading-none select-none">
                R. L. LOGISTICS
              </h1>
              <span className="text-[9px] sm:text-[10px] text-zinc-500 font-mono tracking-widest uppercase mt-0.5 block select-none">
                Transport Billing System
              </span>
            </div>
          </div>

          {/* Right side controls */}
          <div className="flex items-center gap-2">
            {/* New Bill shortcut */}
            <button
              onClick={resetForm}
              className="flex items-center gap-1 px-2.5 py-1 text-xs bg-zinc-900 hover:bg-zinc-800 text-zinc-300 font-semibold rounded border border-zinc-800 transition-colors select-none cursor-pointer"
              title="Create a new bill"
            >
              <FilePlus className="h-3 w-3 text-zinc-400" />
              <span className="hidden sm:inline">New</span>
            </button>

            {/* Calculator toggle */}
            <button
              id="header-calculator-btn"
              onClick={() => setCalcOpen((v) => !v)}
              className={`flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded border transition-colors select-none cursor-pointer ${
                calcOpen
                  ? "bg-orange-500/20 border-orange-500/40 text-orange-400"
                  : "bg-zinc-900 hover:bg-zinc-800 border-zinc-800 text-zinc-300"
              }`}
              title="Open Calculator"
            >
              <Calculator className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Calc</span>
            </button>

            {/* Profile avatar menu */}
            <ProfileMenu
              profile={userProfile}
              onLogout={logout}
              onSwitchAccount={switchAccount}
              onChangeDisplayName={updateDisplayName}
              onSignInWithGoogle={() => login("google")}
              onExitGuest={() => setExitGuestPromptOpen(true)}
            />
          </div>
        </div>
      </header>

      {/* Floating Calculator Window */}
      <CalculatorWindow isOpen={calcOpen} onClose={() => setCalcOpen(false)} />

      {/* Exit Guest Session Dialog */}
      {exitGuestPromptOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-md p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <h3 className="text-base font-extrabold tracking-wide uppercase text-zinc-100 mb-2 select-none">
              Exit Guest Session?
            </h3>
            <p className="text-xs text-zinc-400 leading-relaxed mb-6 select-none">
              Would you like to keep or delete your local guest bills and customers before returning to the welcome screen?
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                onClick={() => setExitGuestPromptOpen(false)}
                className="order-3 sm:order-1 px-4 py-2 text-xs font-semibold bg-zinc-800 hover:bg-zinc-750 text-zinc-300 rounded-xl transition-all cursor-pointer select-none"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteGuestData}
                disabled={guestDeleting}
                className="order-2 px-4 py-2 text-xs font-bold bg-red-600/10 hover:bg-red-600/20 text-red-400 border border-red-500/25 rounded-xl transition-all cursor-pointer disabled:opacity-50 select-none"
              >
                {guestDeleting ? "Deleting..." : "Delete Data & Exit"}
              </button>
              <button
                onClick={logout}
                className="order-1 sm:order-2 px-4 py-2 text-xs font-extrabold bg-zinc-100 hover:bg-white text-zinc-950 rounded-xl transition-all cursor-pointer select-none"
              >
                Keep Data & Exit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Import Guest Data Dialog */}
      {importGuestPromptOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-md p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            {importPromptStage === "ask-import" ? (
              <>
                <h3 className="text-base font-extrabold tracking-wide uppercase text-zinc-100 mb-2 select-none">
                  Import Guest Data?
                </h3>
                <p className="text-xs text-zinc-400 leading-relaxed mb-6 select-none">
                  We found local bills and customers from your guest session. Would you like to import them into your Google account so they are saved to the cloud?
                </p>
                <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                  <button
                    onClick={() => setImportPromptStage("ask-discard")}
                    className="order-2 sm:order-1 px-4 py-2 text-xs font-semibold bg-zinc-805 hover:bg-zinc-800 text-zinc-300 rounded-xl transition-all cursor-pointer select-none"
                  >
                    No, Keep Separate
                  </button>
                  <button
                    onClick={handleImportGuestData}
                    className="order-1 px-4 py-2 text-xs font-extrabold bg-red-600 hover:bg-red-550 text-white rounded-xl transition-all cursor-pointer select-none"
                  >
                    Yes, Import Data
                  </button>
                </div>
              </>
            ) : (
              <>
                <h3 className="text-base font-extrabold tracking-wide uppercase text-zinc-100 mb-2 select-none">
                  Keep or Discard Guest Data?
                </h3>
                <p className="text-xs text-zinc-400 leading-relaxed mb-6 select-none">
                  Would you like to keep the guest workspace data locally on this computer, or delete it permanently?
                </p>
                <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                  <button
                    onClick={() => setImportPromptStage("ask-import")}
                    className="order-3 sm:order-1 px-4 py-2 text-xs font-semibold bg-zinc-805 hover:bg-zinc-800 text-zinc-300 rounded-xl transition-all cursor-pointer select-none"
                  >
                    Go Back
                  </button>
                  <button
                    onClick={handleDeleteGuestDataOnly}
                    disabled={guestDeleting}
                    className="order-2 px-4 py-2 text-xs font-bold bg-red-600/10 hover:bg-red-600/20 text-red-400 border border-red-500/25 rounded-xl transition-all cursor-pointer disabled:opacity-50 select-none"
                  >
                    {guestDeleting ? "Deleting..." : "Delete Guest Data"}
                  </button>
                  <button
                    onClick={() => {
                      setImportGuestPromptOpen(false)
                      setHasGuestData(false)
                    }}
                    className="order-1 sm:order-2 px-4 py-2 text-xs font-extrabold bg-zinc-100 hover:bg-white text-zinc-950 rounded-xl transition-all cursor-pointer select-none"
                  >
                    Keep Locally
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col w-full max-w-[1700px] mx-auto p-3 lg:p-6 gap-4 lg:gap-6 min-h-0 bg-zinc-950">
        
        {/* Creator Form and Live Preview Side-by-Side */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-4 lg:gap-6 items-start">
          
          {/* Bill Form Column */}
          <section className="bg-zinc-900/10 border border-zinc-900 p-3.5 lg:p-5 rounded-lg space-y-4 lg:space-y-5">
            <form onSubmit={handleSave} className="space-y-4 lg:space-y-5">
              <div className="flex justify-between items-center border-b border-zinc-900 pb-3">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-zinc-300 select-none">
                  {selectedBillId ? `Edit Bill #${billNumber}` : "Create New Bill"}
                </h2>
                {selectedBillId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="text-xs text-red-500 hover:text-red-400 font-semibold select-none"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              {/* Metadata Fields Row */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5 text-left">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase select-none">Bill Number *</label>
                  <input
                    type="number"
                    required
                    id="input-bill-number"
                    value={billNumber}
                    onChange={(e) => setBillNumber(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded px-3 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-red-600 transition-colors font-mono select-none"
                  />
                </div>
                <div className="space-y-1.5 text-left">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase select-none">Bill Date *</label>
                  <input
                    type="date"
                    required
                    id="input-bill-date"
                    value={billDate}
                    onChange={(e) => setBillDate(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded px-3 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-red-600 transition-colors font-mono select-none"
                  />
                </div>
              </div>

              {/* Client & Vehicle Fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5 text-left">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase select-none">Client Name & Address (M.s) *</label>
                  <textarea
                    required
                    rows={3}
                    id="input-client-name"
                    placeholder="Enter M.s Client Name&#10;Address Line 1&#10;Address Line 2 (Optional)"
                    value={clientName}
                    onChange={(e) => {
                      setClientName(e.target.value)
                      setIsDirty(true)
                    }}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded px-3 py-1.5 text-xs text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-red-600 transition-colors select-none"
                  />
                </div>
                <div className="space-y-3 flex flex-col justify-between">
                  <div className="space-y-1.5 text-left">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase select-none">Vehicle Number *</label>
                    <input
                      type="text"
                      required
                      id="input-vehicle-no"
                      placeholder="e.g. MH-46-AR-1234"
                      value={vehicleNo}
                      onChange={(e) => {
                        setVehicleNo(e.target.value)
                        setIsDirty(true)
                      }}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded px-3 py-1.5 text-xs text-zinc-100 uppercase focus:outline-none focus:border-red-600 transition-colors select-none"
                    />
                  </div>
                  <div className="space-y-1.5 text-left">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase select-none">Service Tax Liable Person</label>
                    <select
                      value={serviceTaxPayer}
                      id="select-tax-payer"
                      onChange={(e) => setServiceTaxPayer(e.target.value as any)}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded px-3 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-red-600 transition-colors select-none"
                    >
                      <option value="">None Specified</option>
                      <option value="consignor">Consignor</option>
                      <option value="consignee">Consignee</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Table Items Dynamic Block */}
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider select-none">
                    Item Particulars Rows ({items.length})
                  </label>
                  <button
                    type="button"
                    onClick={addItemRow}
                    className="flex items-center gap-1 text-[11px] text-zinc-300 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 px-2 py-1 rounded transition-colors font-semibold select-none"
                  >
                    <Plus className="h-3 w-3" />
                    Add Row
                  </button>
                </div>

                <div className="space-y-3.5 border border-zinc-900 p-3 rounded bg-zinc-900/10">
                  {items.map((item, idx) => (
                    <div key={idx} className="flex flex-col gap-2.5 pb-3.5 border-b border-zinc-900 last:border-b-0 last:pb-0">
                      {/* Row Header with index and delete button */}
                      <div className="flex justify-between items-center select-none">
                        <span className="text-[10px] font-mono font-bold text-zinc-500">Row #{idx + 1}</span>
                        <button
                          type="button"
                          onClick={() => removeItemRow(idx)}
                          className="p-1 text-zinc-500 hover:text-red-500 hover:bg-zinc-900 rounded transition-colors self-center"
                          title="Remove Row"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {/* Particulars Field */}
                      <div className="space-y-1 text-left">
                        <span className="text-[9px] font-bold text-zinc-500 uppercase">Particulars</span>
                        <input
                          type="text"
                          placeholder="Description of goods"
                          value={item.particulars}
                          required
                          data-testid={`item-particulars-${idx}`}
                          onChange={(e) => handleItemChange(idx, "particulars", e.target.value)}
                          className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-xs text-zinc-100 focus:outline-none focus:border-red-600 transition-colors select-none"
                        />
                      </div>

                      {/* Other inputs in a grid (2 cols on mobile, 4 cols on desktop) */}
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 items-end">
                        <div className="space-y-1 text-left">
                          <span className="text-[9px] font-bold text-zinc-500 uppercase">Loading Date</span>
                          <input
                            type="date"
                            value={item.loading_date}
                            data-testid={`item-loading-date-${idx}`}
                            onChange={(e) => handleItemChange(idx, "loading_date", e.target.value)}
                            className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-xs text-zinc-100 focus:outline-none focus:border-red-600 transition-colors font-mono select-none"
                          />
                        </div>

                        <div className="space-y-1 text-left">
                          <span className="text-[9px] font-bold text-zinc-500 uppercase">Weight M.T</span>
                          <input
                            type="number"
                            step="0.001"
                            placeholder="0.000"
                            value={item.weight_mt || ""}
                            required
                            data-testid={`item-weight-${idx}`}
                            onChange={(e) => handleItemChange(idx, "weight_mt", e.target.value)}
                            className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-xs text-zinc-100 focus:outline-none focus:border-red-600 transition-colors font-mono select-none"
                          />
                        </div>

                        <div className="space-y-1 text-left">
                          <span className="text-[9px] font-bold text-zinc-500 uppercase">Rate M.T</span>
                          <input
                            type="number"
                            step="0.01"
                            placeholder="0.00"
                            value={item.rate_per_mt || ""}
                            required
                            data-testid={`item-rate-${idx}`}
                            onChange={(e) => handleItemChange(idx, "rate_per_mt", e.target.value)}
                            className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-xs text-zinc-100 focus:outline-none focus:border-red-600 transition-colors font-mono select-none"
                          />
                        </div>

                        <div className="space-y-1 text-left">
                          <span className="text-[9px] font-bold text-zinc-500 uppercase">Amount (₹)</span>
                          <input
                            type="number"
                            step="0.01"
                            placeholder="0.00"
                            value={((item.amount_rs || 0) + (item.amount_p ? item.amount_p / 100 : 0)) || ""}
                            onChange={(e) => handleItemChange(idx, "amount", e.target.value)}
                            className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-xs text-zinc-100 focus:outline-none focus:border-red-600 transition-colors font-mono select-none"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Financial Summary & Calculations */}
              <div className="border-t border-zinc-900 pt-4 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="space-y-1.5 text-left">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase select-none">Total Amount *</label>
                    <input
                      type="number"
                      id="input-total-amount"
                      value={totalAmount || ""}
                      onChange={(e) => {
                        setTotalAmount(Number(e.target.value) || 0)
                        setIsDirty(true)
                      }}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded px-3 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-red-600 transition-colors font-mono select-none"
                    />
                  </div>
                  <div className="space-y-1.5 text-left">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase select-none">Advance Amount</label>
                    <input
                      type="number"
                      id="input-advance-amount"
                      value={advanceAmount || ""}
                      onChange={(e) => setAdvanceAmount(Number(e.target.value) || 0)}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded px-3 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-red-600 transition-colors font-mono select-none"
                    />
                  </div>
                  <div className="bg-zinc-900/50 border border-zinc-900 p-3 rounded text-left select-none">
                    <span className="text-[9px] font-bold text-zinc-500 uppercase block">Total Calculated</span>
                    <span id="total-amount-display" className="text-sm font-mono font-bold text-zinc-100 mt-1 block">
                      ₹{roundedTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="bg-zinc-900/50 border border-zinc-900 p-3 rounded text-left select-none">
                    <span className="text-[9px] font-bold text-zinc-500 uppercase block">Balance Due</span>
                    <span id="balance-due-display" className="text-sm font-mono font-bold text-red-500 mt-1 block">
                      ₹{balanceAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>

                {/* In Words Display */}
                <div id="words-display-container" className="bg-zinc-900/20 border border-zinc-900 p-3 rounded text-left text-[11px] font-mono text-zinc-400 select-none">
                  <span className="text-[9px] font-bold text-zinc-500 uppercase block mb-1">Amount In Words</span>
                  <span id="words-display-text">{amountInWords}</span>
                </div>
              </div>

              {/* Save / Update DB Button (Directly inside Form) */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full flex items-center justify-center gap-1.5 bg-red-600 hover:bg-red-500 text-white font-extrabold py-2.5 px-4 rounded text-xs transition-colors cursor-pointer select-none"
                >
                  <Save className="h-3.5 w-3.5" />
                  {saving ? "Saving..." : selectedBillId ? "Update Database Record" : "Save Database Record"}
                </button>
              </div>
            </form>
          </section>

          {/* Live Preview & Actions Panel Column */}
          <section className="flex flex-col items-center gap-4 lg:gap-5 w-full">
            
            {/* Paper Preview Container */}
            <div className="w-full flex justify-center items-start overflow-hidden border border-zinc-900 rounded-lg p-3 bg-zinc-900/5 shadow-inner">
              <div 
                style={{ 
                  width: `${794 * previewScale}px`, 
                  height: `${1123 * previewScale}px` 
                }}
                className="relative overflow-hidden transition-all duration-100 flex-shrink-0"
              >
                <div
                  ref={previewRef}
                  style={{
                    transform: `scale(${previewScale})`,
                    transformOrigin: "top left",
                    width: "794px",
                    height: "1123px",
                    minWidth: "794px",
                    minHeight: "1123px",
                    position: "absolute",
                    left: 0,
                    top: 0
                  }}
                  className="bg-white border border-zinc-300 p-8 shadow-2xl transition-transform duration-100 flex flex-col justify-between"
                  id="bill-preview-printable"
                >
                  {renderBillBody()}
                </div>
              </div>
            </div>

            {/* Actions Card */}
            <div className="w-full bg-zinc-900 border border-zinc-800 p-4 rounded-lg flex flex-col gap-3 shadow-md">
              <h4 className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider text-left select-none">
                Export & Action Center
              </h4>
              
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={downloadPNG}
                  className="flex items-center justify-center gap-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 py-2 px-3 rounded text-[11px] font-bold transition-colors cursor-pointer select-none"
                >
                  <Download className="h-3 w-3" />
                  PNG
                </button>
                <button
                  onClick={downloadJPG}
                  className="flex items-center justify-center gap-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 py-2 px-3 rounded text-[11px] font-bold transition-colors cursor-pointer select-none"
                >
                  <Download className="h-3 w-3" />
                  JPG
                </button>
                <button
                  onClick={downloadPDF}
                  className="flex items-center justify-center gap-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 py-2 px-3 rounded text-[11px] font-bold transition-colors cursor-pointer select-none"
                >
                  <FileText className="h-3 w-3" />
                  A4 PDF
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleDuplicate}
                  className="flex items-center justify-center gap-1.5 bg-zinc-850 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 py-2 px-3 rounded text-[11px] font-bold transition-colors cursor-pointer select-none"
                  title="Clone current values to a new bill"
                >
                  <Copy className="h-3.5 w-3.5 text-zinc-400" />
                  Duplicate Bill
                </button>
                {selectedBillId ? (
                  <button
                    type="button"
                    onClick={() => handleDelete(selectedBillId)}
                    className="flex items-center justify-center gap-1.5 bg-zinc-950 hover:bg-red-950/20 text-red-500 border border-zinc-900 hover:border-red-900 py-2 px-3 rounded text-[11px] font-bold transition-colors cursor-pointer select-none"
                  >
                    <Trash className="h-3.5 w-3.5 text-red-400" />
                    Delete Bill
                  </button>
                ) : (
                  <div className="bg-zinc-950/20 border border-zinc-900/50 rounded py-2 text-center text-[10px] text-zinc-600 font-mono select-none">
                    Unsaved Bill Draft
                  </div>
                )}
              </div>

              <div className="border-t border-zinc-850 my-1"></div>

              {/* Copies Selection & Print Trigger */}
              <div className="flex items-center gap-2">
                <div className="flex-1 flex items-center bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1.5 text-xs select-none">
                  <span className="text-[10px] text-zinc-500 font-bold uppercase mr-2">Copies:</span>
                  <select
                    value={printCopiesCount}
                    onChange={(e) => setPrintCopiesCount(Number(e.target.value))}
                    className="bg-transparent border-0 text-zinc-200 focus:outline-none cursor-pointer font-mono font-bold w-12"
                  >
                    <option value={1} className="bg-zinc-950">1</option>
                    <option value={2} className="bg-zinc-950">2</option>
                    <option value={3} className="bg-zinc-950">3</option>
                  </select>
                </div>
                <button
                  onClick={triggerPrint}
                  className="flex-1 flex items-center justify-center gap-1.5 bg-red-600 hover:bg-red-500 text-white py-2 px-3 rounded text-xs font-black transition-colors cursor-pointer select-none"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print {printCopiesCount > 1 ? `${printCopiesCount} Copies` : "Bill"}
                </button>
              </div>
            </div>
          </section>

        </div>

        {/* Collapsible Ledger / Past Bills Section */}
        <div className="border-t border-zinc-900 pt-6 mt-4">
          <button
            type="button"
            onClick={() => setHistoryExpanded(!historyExpanded)}
            className="w-full flex items-center justify-between bg-zinc-900/30 hover:bg-zinc-900/60 border border-zinc-900 px-4 py-3 rounded-lg text-zinc-300 font-bold transition-all select-none cursor-pointer"
          >
            <span suppressHydrationWarning className="text-xs uppercase tracking-wider">
              {historyExpanded ? "Hide Past Bills Ledger" : "View Previous Bills Ledger"}
            </span>
            <div className="flex items-center gap-2">
              <span suppressHydrationWarning className="text-[10px] text-zinc-500 font-mono">Total records: {bills.length}</span>
              {historyExpanded ? (
                <ChevronUp className="h-4 w-4 text-zinc-400" />
              ) : (
                <ChevronDown className="h-4 w-4 text-zinc-400" />
              )}
            </div>
          </button>

          {historyExpanded && (
            <div className="mt-4 space-y-4 animate-in fade-in duration-200">
              {/* Search filter bar inside expanded ledger */}
              <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
                <div className="relative max-w-md flex-1">
                  <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-500" />
                  <input
                    type="text"
                    placeholder="Search ledger by Bill Number, Client Name, or Vehicle..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded py-1.5 pl-8 pr-3 text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-red-600 transition-colors select-none animate-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSeedSamples}
                  className="flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs bg-zinc-900 hover:bg-zinc-800 hover:text-red-500 text-zinc-400 font-semibold rounded border border-zinc-800 transition-colors cursor-pointer select-none"
                >
                  <RefreshCw className="h-3.5 w-3.5 animate-none" />
                  Reset & Seed 25 Demo Bills
                </button>
              </div>

              {/* Grid of past bills cards */}
              {loading ? (
                <div className="flex flex-col items-center justify-center py-10 gap-2">
                  <RefreshCw className="h-5 w-5 text-zinc-600 animate-spin" />
                  <span className="text-[11px] text-zinc-500 font-mono">Synchronizing database...</span>
                </div>
              ) : bills.length === 0 ? (
                <div className="text-center py-12 px-4 border border-dashed border-zinc-900 rounded-lg bg-zinc-950/20 max-w-md mx-auto select-none">
                  <div className="text-zinc-500 font-bold text-xs font-mono uppercase mb-2">No bills found in ledger</div>
                  <p className="text-[11px] text-zinc-600 font-mono mb-4 leading-relaxed">
                    No bills found. Click 'Load Demo Data' to generate sample bills.
                  </p>
                  <button
                    type="button"
                    onClick={handleSeedSamples}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs bg-zinc-900 hover:bg-zinc-800 hover:text-red-500 text-zinc-300 font-semibold rounded border border-zinc-800 transition-colors cursor-pointer select-none"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Load Demo Data
                  </button>
                </div>
              ) : filteredBills.length === 0 ? (
                <div className="text-center py-10 text-xs text-zinc-600 font-mono">
                  No records matching search query.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {filteredBills.map((b) => (
                    <div
                      key={b.id}
                      onClick={() => loadBill(b)}
                      className={`p-3.5 rounded-lg border text-left cursor-pointer transition-all flex flex-col justify-between gap-3 group relative select-none ${
                        selectedBillId === b.id
                          ? "bg-zinc-900 border-red-600 text-zinc-100 ring-1 ring-red-600/35"
                          : "bg-zinc-900/40 border-zinc-900 text-zinc-400 hover:bg-zinc-900/80 hover:border-zinc-800"
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex justify-between items-start">
                          <span className="font-extrabold text-xs text-zinc-200">Bill #{b.bill_number}</span>
                          <span className="text-[9px] text-zinc-500 font-mono">{b.bill_date}</span>
                        </div>
                        <div className="text-[11px] font-bold truncate text-zinc-300">{b.client_name}</div>
                        <div className="text-[9.5px] font-mono text-zinc-500 uppercase">Vehicle: {b.vehicle_no}</div>
                      </div>
                      
                      <div className="flex justify-between items-center border-t border-zinc-900/60 pt-2.5 mt-1">
                        <span className="font-mono text-xs font-bold text-zinc-200">
                          ₹{b.total_amount.toLocaleString("en-IN")}
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            if (b.id) handleDelete(b.id)
                          }}
                          className="text-zinc-600 hover:text-red-500 p-1 rounded hover:bg-zinc-950 transition-colors opacity-100 sm:opacity-0 group-hover:opacity-100 focus:opacity-100"
                          title="Delete Bill permanently"
                        >
                          <Trash className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

      </main>

      {/* HIDDEN PRINT CONTAINER (For rendering multiple copies during browser print) */}
      <div id="print-area">
        {Array.from({ length: printCopiesCount }).map((_, copyIndex) => {
          const labels = ["ORIGINAL FOR CONSIGNEE", "DUPLICATE FOR CONSIGNOR", "TRIPLICATE FOR CARRIER"]
          const currentLabel = labels[copyIndex] || `COPY #${copyIndex + 1}`
          return (
            <div key={copyIndex} className="print-page flex flex-col justify-between">
              {renderBillBody(currentLabel)}
            </div>
          )
        })}
      </div>
    </div>
    </ProtectedRoute>
  )
}
