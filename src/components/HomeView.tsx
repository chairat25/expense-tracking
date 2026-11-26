"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import clsx from "clsx";
import {
  User,
  Plus,
  Trash2,
  LogOut,
  X,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
  Calendar,
  Sun,
  Moon,
  Smartphone,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  History,
  RotateCcw,
  AlertCircle,
  Clock,
  CalendarDays,
  CalendarSearch,
  ScanText,
  FileImage,
  ClipboardPaste,
  ListPlus,
  BarChart3,
  List,
  WalletCards,
  LayoutGrid,
  Check,
} from "lucide-react";
import {
  todayKey,
  shiftDate,
  formatDayTH,
  formatTimeTH,
  formatBaht,
  CATEGORY_ICON,
  CATEGORY_LABEL,
  type Category,
  type Tx,
} from "@/lib/shared";
import { createClient } from "@/lib/supabase/client";
import MobileDatePicker from "@/components/MobileDatePicker";
import { Skeleton } from "@/components/Skeleton";
import { recognizeReceiptImage } from "@/lib/receipt/ocr";
import { parseReceiptText } from "@/lib/receipt/parser";
import { getSavedPattern, savePattern, getQuickNoteSuggestions } from "@/lib/receipt/patterns";
import dynamic from "next/dynamic";
import { type DailyHistoryItem } from "@/components/HistoryChartView";

const ReceiptBatchModal = dynamic(() => import("@/components/ReceiptBatchModal"), {
  ssr: false,
});
const BatchAddModal = dynamic(() => import("@/components/BatchAddModal"), {
  ssr: false,
});
const HistoryChartView = dynamic(() => import("@/components/HistoryChartView"), {
  ssr: false,
});
import { useWebTheme } from "@/lib/useWebTheme";
import { useBodyScrollLock } from "@/lib/useBodyScrollLock";
import { WORKSPACES } from "./WorkspaceHeader";

interface CategoryOption {
  slug: string;
  name: string;
  icon: string;
  type: string;
}

const DEFAULT_CATEGORIES: CategoryOption[] = [
  { slug: "food", name: "อาหาร", icon: "🍚", type: "expense" },
  { slug: "drink", name: "เครื่องดื่ม", icon: "🧋", type: "expense" },
  { slug: "transport", name: "เดินทาง", icon: "🚗", type: "expense" },
  { slug: "bill", name: "บิล/ค่างวด", icon: "🧾", type: "expense" },
  { slug: "shopping", name: "ของใช้", icon: "🛍️", type: "expense" },
  { slug: "fun", name: "บันเทิง", icon: "🎬", type: "expense" },
  { slug: "other", name: "อื่นๆ", icon: "📦", type: "expense" },
];

export default function HomeView() {
  const { mode: webThemeMode, setMode: setWebThemeMode } = useWebTheme();
  const today = todayKey();
  const yesterday = shiftDate(today, -1);

  // Selected Date state (defaults to today)
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [datePickerOpen, setDatePickerOpen] = useState(false);

  // Data States
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [transactions, setTransactions] = useState<Tx[]>([]);
  const [spentForDate, setSpentForDate] = useState(0);
  const [incomeForDate, setIncomeForDate] = useState(0);
  const [dailyBudget, setDailyBudget] = useState<number | null>(null);
  const [categories, setCategories] = useState<CategoryOption[]>(DEFAULT_CATEGORIES);

  // Form State
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<"expense" | "income">("expense");
  const [category, setCategory] = useState<string>("food");
  const [note, setNote] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // History Modal State
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyList, setHistoryList] = useState<DailyHistoryItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyViewMode, setHistoryViewMode] = useState<"list" | "chart">("list");

  // Profile Popover State
  const [profileOpen, setProfileOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [profile, setProfile] = useState<{
    displayName: string;
    email: string;
    avatarUrl: string;
    bio: string;
  } | null>(null);
  const [budgets, setBudgets] = useState<{
    daily: number;
    weekly: number;
    monthly: number;
  } | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [editName, setEditName] = useState("");

  const [workspaceSwitcherOpen, setWorkspaceSwitcherOpen] = useState(false);

  useEffect(() => {
    setAvatarError(false);
  }, [profile?.avatarUrl]);

  const anyHeaderPopoverOpen =
    profileOpen || historyOpen || datePickerOpen || workspaceSwitcherOpen;
  useBodyScrollLock(anyHeaderPopoverOpen);

  useEffect(() => {
    if (!anyHeaderPopoverOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setProfileOpen(false);
        setHistoryOpen(false);
        setDatePickerOpen(false);
        setWorkspaceSwitcherOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [anyHeaderPopoverOpen]);

  const amountInputRef = useRef<HTMLInputElement>(null);
  const activeDateRef = useRef<string>(today);

  // Receipt OCR State
  const [scanningReceipt, setScanningReceipt] = useState(false);
  const [scanProgress, setScanProgress] = useState<{ percent: number; status: string } | null>(null);
  const [detectedMerchant, setDetectedMerchant] = useState<string | null>(null);
  const [detectedDate, setDetectedDate] = useState<string | null>(null);
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [stagedFiles, setStagedFiles] = useState<File[]>([]);
  const [batchAddOpen, setBatchAddOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const noteSuggestions = getQuickNoteSuggestions(detectedMerchant);

  // Handle transaction added from batch review modal
  const handleTransactionAddedFromBatch = useCallback((createdTx: Tx) => {
    if (createdTx.date === activeDateRef.current) {
      setTransactions((prev) => [createdTx, ...prev]);
      if (createdTx.type === "expense") {
        setSpentForDate((prev) => prev + Number(createdTx.amount));
      } else {
        setIncomeForDate((prev) => prev + Number(createdTx.amount));
      }
    }
  }, []);

  // Handle multiple transactions added from batch manual entry modal
  const handleTransactionsAddedFromBatchManual = useCallback((createdTxs: Tx[]) => {
    let addedSpent = 0;
    let addedIncome = 0;
    const matchingTxs: Tx[] = [];

    for (const tx of createdTxs) {
      if (tx.date === activeDateRef.current) {
        matchingTxs.push(tx);
        if (tx.type === "expense") addedSpent += Number(tx.amount);
        else addedIncome += Number(tx.amount);
      }
    }

    if (matchingTxs.length > 0) {
      setTransactions((prev) => [...matchingTxs, ...prev]);
      if (addedSpent > 0) setSpentForDate((prev) => prev + addedSpent);
      if (addedIncome > 0) setIncomeForDate((prev) => prev + addedIncome);
    }
  }, []);

  // Load Transactions for Selected Date
  const loadDateData = useCallback(async (targetDate: string) => {
    activeDateRef.current = targetDate;
    setLoading(true);
    try {
      const res = await fetch(`/api/transactions?date=${targetDate}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        // Ignore stale response if user switched to another date in the meantime
        if (activeDateRef.current !== targetDate) return;
        setTransactions(data.transactions || []);
        setSpentForDate(data.todaySpent || 0);
        setIncomeForDate(data.todayIncome || 0);
        setDailyBudget(data.dailyBudget ?? null);
      }
    } catch (err) {
      console.error("Failed to load date transactions:", err);
    } finally {
      if (activeDateRef.current === targetDate) {
        setLoading(false);
      }
    }
  }, []);

  // When selectedDate changes, load data
  useEffect(() => {
    void loadDateData(selectedDate);
  }, [selectedDate, loadDateData]);

  // Load Categories & Profile
  useEffect(() => {
    async function loadMeta() {
      try {
        const [catRes, profRes] = await Promise.all([
          fetch("/api/categories", { cache: "no-store" }),
          fetch("/api/profile", { cache: "no-store" }),
        ]);

        if (catRes.ok) {
          const catData = await catRes.json();
          if (Array.isArray(catData.categories) && catData.categories.length > 0) {
            setCategories(catData.categories);
          }
        }

        if (profRes.ok) {
          const profData = await profRes.json();
          setProfile(profData.profile || null);
          setEditName(profData.profile?.displayName || "");
          setBudgets(profData.budgets || null);
          if (profData.budgets?.daily && dailyBudget === null) {
            setDailyBudget(profData.budgets.daily);
          }
        }
      } catch (err) {
        console.error("Failed to load meta data:", err);
      }
    }

    void loadMeta();
  }, []);

  // Load 14-day history
  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const res = await fetch("/api/transactions?history=true&days=14", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setHistoryList(data.history || []);
      }
    } catch (err) {
      console.error("Failed to load history:", err);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    if (historyOpen) {
      void loadHistory();
    }
  }, [historyOpen, loadHistory]);

  // Handle Quick Add Submit
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setErrorMsg("กรุณาระบุจำนวนเงินที่ถูกต้อง");
      amountInputRef.current?.focus();
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: selectedDate,
          type,
          amount: numAmount,
          category,
          note: note.trim(),
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "บันทึกรายการไม่สำเร็จ");
      }

      const created: Tx = await res.json();

      setTransactions((prev) => [created, ...prev]);
      if (type === "expense") {
        setSpentForDate((prev) => prev + numAmount);
      } else {
        setIncomeForDate((prev) => prev + numAmount);
      }

      // Save merchant pattern if detected
      if (detectedMerchant && note.trim()) {
        savePattern(detectedMerchant, category, note.trim());
      }

      // Reset form & Focus back
      setAmount("");
      setNote("");
      setDetectedMerchant(null);
      setDetectedDate(null);
      amountInputRef.current?.focus();
    } catch (err: any) {
      setErrorMsg(err.message || "เกิดข้อผิดพลาดในการบันทึก");
    } finally {
      setSubmitting(false);
    }
  }

  // Apply parsed receipt data into form fields
  const applyParsedReceipt = useCallback((parsed: ReturnType<typeof parseReceiptText>) => {
    if (parsed.amount) {
      setAmount(parsed.amount.toString());
    } else {
      setErrorMsg("ไม่พบตัวเลขยอดเงินในรูปภาพ กรุณาระบุจำนวนเงินด้วยตนเอง");
    }

    if (parsed.date) {
      if (parsed.date !== activeDateRef.current) {
        setDetectedDate(parsed.date);
      } else {
        setDetectedDate(null);
      }
    }

    if (parsed.merchant) {
      setDetectedMerchant(parsed.merchant);
      const saved = getSavedPattern(parsed.merchant);
      if (saved) {
        if (saved.note) setNote(saved.note);
        if (saved.category) setCategory(saved.category);
      } else {
        setNote(parsed.merchant);
      }
    }

    amountInputRef.current?.focus();
  }, []);

  // Handle Receipt Upload & OCR
  const handleReceiptFile = useCallback(async (file: File) => {
    if (!file) return;
    setScanningReceipt(true);
    setErrorMsg(null);
    setScanProgress({ percent: 10, status: "กำลังเตรียมรูปภาพ..." });

    try {
      const rawText = await recognizeReceiptImage(file, (percent, status) => {
        setScanProgress({ percent, status: status || "กำลังอ่านสลิป..." });
      });

      const parsed = parseReceiptText(rawText);
      applyParsedReceipt(parsed);
    } catch (err: any) {
      console.error("Receipt recognition error", err);
      setErrorMsg("ไม่สามารถอ่านสลิปได้ กรุณาลองใหม่อีกครั้งหรือกรอกข้อมูลเอง");
    } finally {
      setScanningReceipt(false);
      setScanProgress(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }, [applyParsedReceipt]);

  // Handle Paste from Clipboard (For Automated iOS Shortcut / 1-tap paste)
  const handlePasteFromClipboard = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.clipboard?.read) {
      fileInputRef.current?.click();
      return;
    }
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imgType = item.types.find((t) => t.startsWith("image/"));
        if (imgType) {
          const blob = await item.getType(imgType);
          const file = new File([blob], "clipboard-slip.png", { type: imgType });
          setStagedFiles([file]);
          setBatchModalOpen(true);
          return;
        }
      }
      // If no image in clipboard, gracefully fallback to file picker
      fileInputRef.current?.click();
    } catch {
      fileInputRef.current?.click();
    }
  }, []);

  // Global window paste listener (Support Command+V or long-press paste on mobile)
  useEffect(() => {
    function onWindowPaste(e: ClipboardEvent) {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            setStagedFiles([file]);
            setBatchModalOpen(true);
            break;
          }
        }
      }
    }
    window.addEventListener("paste", onWindowPaste);
    return () => window.removeEventListener("paste", onWindowPaste);
  }, []);

  // Detect URL parameter for Automation: e.g. ?paste=1, ?auto=1, ?text=..., or ?amount=...
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const rawText = params.get("slip") || params.get("text");
      const urlAmount = params.get("amount");

      if (rawText) {
        try {
          const parsed = parseReceiptText(decodeURIComponent(rawText));
          applyParsedReceipt(parsed);
        } catch (e) {
          console.error("Failed to parse slip text from URL param", e);
        }
      } else if (urlAmount) {
        setAmount(urlAmount);
        const urlNote = params.get("note");
        const urlCategory = params.get("category");
        if (urlNote) setNote(decodeURIComponent(urlNote));
        if (urlCategory) setCategory(urlCategory);
      } else if (params.get("paste") === "1" || params.get("auto") === "1") {
        void handlePasteFromClipboard();
      }
    }
  }, [applyParsedReceipt, handlePasteFromClipboard]);

  // Handle Delete
  async function handleDelete(id: number, txAmount: number, txType: "income" | "expense") {
    const beforeTxs = transactions;
    setTransactions((prev) => prev.filter((t) => t.id !== id));
    if (txType === "expense") {
      setSpentForDate((prev) => Math.max(0, prev - txAmount));
    } else {
      setIncomeForDate((prev) => Math.max(0, prev - txAmount));
    }

    try {
      const res = await fetch(`/api/transactions/${id}`, { method: "DELETE" });
      if (!res.ok) {
        throw new Error("ลบรายการไม่สำเร็จ");
      }
    } catch {
      setTransactions(beforeTxs);
      if (txType === "expense") setSpentForDate((prev) => prev + txAmount);
      else setIncomeForDate((prev) => prev + txAmount);
      alert("ไม่สามารถลบรายการได้ กรุณาลองใหม่อีกครั้ง");
    }
  }

  // Handle Logout
  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.href = "/login";
  }

  // Handle Save Profile
  async function handleSaveProfile() {
    if (!editName.trim()) return;
    setSavingProfile(true);
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: editName.trim() }),
      });
      if (res.ok) {
        const data = await res.json();
        setProfile(data.profile);
      }
    } catch (err) {
      console.error("Save profile failed:", err);
    } finally {
      setSavingProfile(false);
    }
  }

  const isToday = selectedDate === today;
  const isYesterday = selectedDate === yesterday;
  const canGoNext = selectedDate < today;

  const activeDailyBudget = dailyBudget ?? budgets?.daily ?? 0;
  const budgetRemaining = activeDailyBudget > 0 ? activeDailyBudget - spentForDate : null;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 antialiased selection:bg-emerald-500/30">
      {/* Click-outside backdrop rendered outside <header> so backdrop-blur-md does not trap fixed positioning */}
      {(profileOpen || historyOpen || datePickerOpen || workspaceSwitcherOpen) && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px] touch-none overscroll-none"
          onClick={() => {
            setProfileOpen(false);
            setHistoryOpen(false);
            setDatePickerOpen(false);
            setWorkspaceSwitcherOpen(false);
          }}
          aria-hidden="true"
        />
      )}

      {/* 1. Header Bar */}
      <header
        className={clsx(
          "sticky top-0 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md pt-[env(safe-area-inset-top,0px)]",
          (profileOpen || historyOpen || datePickerOpen || workspaceSwitcherOpen) ? "z-50" : "z-30"
        )}
      >
        <div className="relative mx-auto flex max-w-md items-center justify-between px-4 py-3">
          {/* Logo & Workspace Switcher */}
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-300 hover:text-white transition-colors"
              title="กลับหน้าหลัก Landing Hub"
            >
              <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>EXPENSE</span>
            </Link>

            {/* Switcher Pill */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  setHistoryOpen(false);
                  setDatePickerOpen(false);
                  setWorkspaceSwitcherOpen((prev) => !prev);
                }}
                aria-expanded={workspaceSwitcherOpen}
                aria-haspopup="dialog"
                aria-label="สลับ Workspace"
                className={clsx(
                  "flex h-7 items-center gap-1.5 rounded-full border px-2 text-[11px] font-semibold transition-all active:scale-95 shadow-sm",
                  workspaceSwitcherOpen
                    ? "border-emerald-500/60 bg-slate-800 text-white ring-2 ring-emerald-500/20"
                    : "border-emerald-500/30 bg-emerald-950/40 text-emerald-300 hover:border-emerald-500/50 hover:bg-slate-800"
                )}
              >
                <WalletCards size={12} className="text-emerald-400" />
                <span>รายวัน</span>
                <ChevronDown
                  size={10}
                  className={clsx(
                    "text-emerald-400/80 transition-transform duration-200",
                    workspaceSwitcherOpen && "rotate-180"
                  )}
                />
              </button>

              {/* Workspace Switcher Popover */}
              {workspaceSwitcherOpen && (
                <div
                  role="dialog"
                  aria-label="เลือก Workspace"
                  className="absolute left-0 top-full mt-2 z-50 w-[min(calc(100vw-2rem),18.5rem)] overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/98 p-2.5 shadow-2xl ring-1 ring-white/5 backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150 origin-top-left"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    พื้นที่จัดการ (Workspaces)
                  </div>

                  <div className="space-y-1">
                    <Link
                      href="/"
                      onClick={() => setWorkspaceSwitcherOpen(false)}
                      className="flex items-center justify-between rounded-xl p-2 text-xs font-semibold text-slate-300 hover:bg-slate-800/60 hover:text-white transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-800 border border-slate-700 text-slate-300">
                          <LayoutGrid size={14} />
                        </div>
                        <span>หน้าหลัก (Hub)</span>
                      </div>
                    </Link>

                    {WORKSPACES.map((w) => {
                      const isCurrent = w.id === "daily";
                      const Icon = w.icon;
                      return (
                        <Link
                          key={w.id}
                          href={w.href}
                          onClick={() => setWorkspaceSwitcherOpen(false)}
                          className={clsx(
                            "flex items-center justify-between rounded-xl p-2 text-xs font-semibold transition-colors",
                            isCurrent
                              ? "bg-slate-800 text-white"
                              : "text-slate-300 hover:bg-slate-800/60 hover:text-white"
                          )}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <div
                              className={clsx(
                                "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border",
                                w.badgeClass
                              )}
                            >
                              <Icon size={14} className={w.colorClass} />
                            </div>
                            <span className="truncate">{w.title}</span>
                          </div>
                          {isCurrent && (
                            <Check size={14} className="text-emerald-400 shrink-0 ml-1.5" />
                          )}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Action Icons */}
          <div className="flex items-center gap-2">
            <div>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  setDatePickerOpen(false);
                  setWorkspaceSwitcherOpen(false);
                  setHistoryOpen((prev) => !prev);
                }}
                aria-expanded={historyOpen}
                aria-haspopup="dialog"
                className={clsx(
                  "flex h-9 items-center gap-1.5 rounded-full border bg-slate-900 px-3 text-xs font-semibold text-slate-300 transition-all hover:border-emerald-500/50 hover:bg-slate-800 hover:text-white active:scale-95",
                  historyOpen
                    ? "border-emerald-500/60 ring-2 ring-emerald-500/20 text-white"
                    : "border-slate-800"
                )}
                title="ประวัติย้อนหลัง"
              >
                <History size={15} className="text-emerald-400" />
                <span>ประวัติ</span>
              </button>

              {/* History Popover (anchored to header container so it never clips off the left edge on mobile) */}
              {historyOpen && (
                <div
                  role="dialog"
                  aria-label="ประวัติรายวันย้อนหลัง (14 วันล่าสุด)"
                  className="absolute right-4 top-full mt-1 z-50 w-[min(calc(100vw-2rem),24rem)] max-h-[calc(100vh-5rem)] flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-2xl ring-1 ring-white/5 backdrop-blur-xl origin-top-right animate-in fade-in zoom-in-95 duration-150"
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Popover Header */}
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <div className="flex items-center gap-2 text-emerald-400">
                      <History size={18} />
                      <h3 className="text-sm font-bold text-white">ประวัติรายวัน (14 วันล่าสุด)</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setHistoryOpen(false)}
                      className="flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
                      title="ปิด"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  {/* Segmented View Toggle: List vs Chart */}
                  <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl border border-slate-800 bg-slate-950 p-1">
                    <button
                      type="button"
                      onClick={() => setHistoryViewMode("list")}
                      className={clsx(
                        "flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-all",
                        historyViewMode === "list"
                          ? "bg-slate-800 text-white shadow-sm"
                          : "text-slate-400 hover:text-slate-200"
                      )}
                    >
                      <List size={14} />
                      <span>รายการ</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setHistoryViewMode("chart")}
                      className={clsx(
                        "flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-all",
                        historyViewMode === "chart"
                          ? "bg-emerald-600 text-white shadow-sm"
                          : "text-slate-400 hover:text-slate-200"
                      )}
                    >
                      <BarChart3 size={14} />
                      <span>กราฟ</span>
                    </button>
                  </div>

                  {/* Popover Body: Daily Summary List / Chart */}
                  <div className="mt-3 flex-1 overflow-y-auto overscroll-contain space-y-2 pr-1 max-h-[55vh]">
                    {loadingHistory ? (
                      <div className="space-y-2" aria-busy="true" aria-label="กำลังโหลดประวัติ">
                        {[0, 1, 2, 3, 4].map((idx) => (
                          <Skeleton
                            key={idx}
                            className="h-14 w-full rounded-xl bg-slate-800/70"
                          />
                        ))}
                      </div>
                    ) : historyList.length === 0 ? (
                      <p className="text-center text-xs text-slate-500 py-8">ไม่พบประวัติรายการย้อนหลัง</p>
                    ) : historyViewMode === "chart" ? (
                      <HistoryChartView
                        historyList={historyList}
                        selectedDate={selectedDate}
                        today={today}
                        yesterday={yesterday}
                        onSelectDate={(d) => {
                          setSelectedDate(d);
                          setHistoryOpen(false);
                        }}
                      />
                    ) : (
                      historyList.map((item) => {
                        const isCurrent = item.date === selectedDate;
                        const itemIsToday = item.date === today;
                        const itemIsYesterday = item.date === yesterday;

                        return (
                          <button
                            key={item.date}
                            type="button"
                            onClick={() => {
                              setSelectedDate(item.date);
                              setHistoryOpen(false);
                            }}
                            className={clsx(
                              "w-full flex items-center justify-between rounded-xl border p-2.5 text-left transition-all active:scale-[0.99]",
                              isCurrent
                                ? "border-emerald-500/60 bg-emerald-950/30 text-emerald-300"
                                : "border-slate-800/80 bg-slate-950 hover:border-slate-700 hover:bg-slate-800/40 text-slate-300"
                            )}
                          >
                            <div className="flex flex-col">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold text-white">
                                  {formatDayTH(item.date)}
                                </span>
                                {(itemIsToday || itemIsYesterday) && (
                                  <span
                                    className={clsx(
                                      "rounded px-1.5 py-0.5 text-[9px] font-bold uppercase",
                                      itemIsToday
                                        ? "bg-emerald-500/20 text-emerald-400"
                                        : "bg-amber-500/20 text-amber-400"
                                    )}
                                  >
                                    {itemIsToday ? "วันนี้" : "เมื่อวาน"}
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] text-slate-500 mt-0.5">
                                {item.count > 0 ? `${item.count} รายการ` : "ไม่มีรายการ"}
                              </span>
                            </div>

                            <div className="flex flex-col items-end">
                              {item.expense > 0 && (
                                <span className="text-xs font-bold text-rose-400">
                                  -฿{formatBaht(item.expense)}
                                </span>
                              )}
                              {item.income > 0 && (
                                <span className="text-[11px] font-semibold text-emerald-400">
                                  +฿{formatBaht(item.income)}
                                </span>
                              )}
                              {item.expense === 0 && item.income === 0 && (
                                <span className="text-xs font-medium text-slate-600">-</span>
                              )}
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setHistoryOpen(false);
                  setDatePickerOpen(false);
                  setWorkspaceSwitcherOpen(false);
                  setProfileOpen((prev) => !prev);
                }}
                aria-expanded={profileOpen}
                aria-haspopup="dialog"
                className={clsx(
                  "group flex h-9 w-9 items-center justify-center rounded-full border bg-slate-900 text-slate-300 transition-all hover:border-emerald-500/50 hover:bg-slate-800 hover:text-white active:scale-95",
                  profileOpen ? "border-emerald-500/60 ring-2 ring-emerald-500/20" : "border-slate-800"
                )}
                title="โปรไฟล์และงบประมาณ"
              >
                {profile?.avatarUrl && !avatarError ? (
                  <img
                    src={profile.avatarUrl}
                    alt="Avatar"
                    onError={() => setAvatarError(true)}
                    className="h-full w-full rounded-full object-cover"
                  />
                ) : (
                  <User size={18} className="transition-transform group-hover:scale-110" />
                )}
              </button>

              {/* Profile & Budget Quotas Popover */}
              {profileOpen && (
                <div
                  role="dialog"
                  aria-label="โปรไฟล์และงบประมาณ"
                  className="absolute right-0 top-full mt-2 z-50 w-[min(calc(100vw-2rem),22rem)] max-h-[calc(100vh-5rem)] overflow-y-auto overscroll-contain rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-2xl ring-1 ring-white/5 origin-top-right animate-in fade-in zoom-in-95 duration-150"
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Popover Header */}
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-bold overflow-hidden">
                        {profile?.avatarUrl && !avatarError ? (
                          <img
                            src={profile.avatarUrl}
                            alt="Avatar"
                            onError={() => setAvatarError(true)}
                            className="h-full w-full rounded-full object-cover"
                          />
                        ) : (
                          profile?.displayName?.slice(0, 1).toUpperCase() || <User size={18} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-bold text-white">
                          {profile?.displayName || "โปรไฟล์ผู้ใช้"}
                        </h3>
                        <p className="truncate text-[11px] text-slate-400">
                          {profile?.email || ""}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setProfileOpen(false)}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-800 hover:text-white"
                      title="ปิด"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  {/* Popover Body */}
                  <div className="mt-3.5 space-y-3.5">
                    {/* Budget Quota Summary */}
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                        โควต้างบประมาณ (กำหนดจากหลังบ้าน)
                      </span>
                      <div className="mt-2 grid grid-cols-3 gap-2">
                        <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5 text-center">
                          <Sun size={15} className="mx-auto text-amber-400 mb-1" />
                          <span className="block text-[10px] text-slate-400">งบรายวัน</span>
                          <span className="mt-0.5 block text-xs font-bold text-white">
                            ฿{formatBaht(budgets?.daily ?? 0)}
                          </span>
                        </div>

                        <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5 text-center">
                          <Calendar size={15} className="mx-auto text-indigo-400 mb-1" />
                          <span className="block text-[10px] text-slate-400">งบรายสัปดาห์</span>
                          <span className="mt-0.5 block text-xs font-bold text-white">
                            ฿{formatBaht(budgets?.weekly ?? 0)}
                          </span>
                        </div>

                        <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5 text-center">
                          <Wallet size={15} className="mx-auto text-emerald-400 mb-1" />
                          <span className="block text-[10px] text-slate-400">งบประจำเดือน</span>
                          <span className="mt-0.5 block text-xs font-bold text-white">
                            ฿{formatBaht(budgets?.monthly ?? 0)}
                          </span>
                        </div>
                      </div>
                      <p className="mt-1.5 text-[10px] text-slate-500">
                        กำหนดและปรับเปลี่ยนตัวเลขงบประมาณได้ที่ระบบ Expense Dashboard หลังบ้าน
                      </p>
                    </div>

                    {/* Theme Selector */}
                    <div className="border-t border-slate-800/80 pt-3.5">
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        ธีมการแสดงผล
                      </label>
                      <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-800 bg-slate-950 p-1">
                        {(
                          [
                            { id: "system", label: "ตามระบบ", icon: Smartphone },
                            { id: "light", label: "สว่าง", icon: Sun },
                            { id: "dark", label: "มืด", icon: Moon },
                          ] as const
                        ).map((opt) => {
                          const active = webThemeMode === opt.id;
                          const IconComp = opt.icon;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setWebThemeMode(opt.id)}
                              className={clsx(
                                "flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition-all",
                                active
                                  ? "bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 font-semibold shadow-sm"
                                  : "text-slate-400 hover:text-slate-200 border border-transparent"
                              )}
                            >
                              <IconComp size={13} />
                              <span>{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Edit Display Name */}
                    <div className="border-t border-slate-800/80 pt-3.5">
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        ชื่อที่แสดง
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="flex-1 min-w-0 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-200 outline-none focus:border-emerald-500"
                        />
                        <button
                          type="button"
                          onClick={handleSaveProfile}
                          disabled={savingProfile}
                          className="shrink-0 rounded-xl bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-50"
                        >
                          {savingProfile ? "กำลังบันทึก..." : "บันทึกชื่อ"}
                        </button>
                      </div>
                    </div>

                    {/* Logout Button */}
                    <div className="border-t border-slate-800/80 pt-3.5">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-950/20 py-2 text-xs font-bold text-rose-400 transition-colors hover:bg-rose-950/50 active:scale-[0.98]"
                      >
                        <LogOut size={15} />
                        <span>ออกจากระบบ</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 2. Compact Mobile-Friendly Date Capsule Bar (Single Row) */}
        <div className="border-t border-slate-900 bg-slate-950/80 px-4 py-2">
          <div className="relative mx-auto flex max-w-md items-center justify-between gap-2">
            {/* Prev Day Arrow */}
            <button
              onClick={() => setSelectedDate(shiftDate(selectedDate, -1))}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-400 transition-all hover:bg-slate-800 hover:text-white active:scale-90"
              title="วันก่อนหน้า"
            >
              <ChevronLeft size={18} />
            </button>

            {/* Middle Capsule Date Button with Popover anchor */}
            <div className="flex-1">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  setHistoryOpen(false);
                  setWorkspaceSwitcherOpen(false);
                  setDatePickerOpen((prev) => !prev);
                }}
                aria-expanded={datePickerOpen}
                aria-haspopup="dialog"
                className={clsx(
                  "flex w-full items-center justify-center gap-2 rounded-xl border bg-slate-900/90 py-2 px-3 text-xs font-semibold transition-all hover:bg-slate-800 active:scale-[0.98] shadow-sm",
                  datePickerOpen
                    ? "border-emerald-500/60 ring-2 ring-emerald-500/20 text-white"
                    : "border-slate-800 text-slate-200 hover:border-emerald-500/50"
                )}
              >
                <span
                  className={clsx(
                    "flex h-2 w-2 rounded-full",
                    isToday ? "bg-emerald-400" : isYesterday ? "bg-amber-400" : "bg-indigo-400"
                  )}
                />
                <span className="font-bold text-white">
                  {isToday ? "วันนี้" : isYesterday ? "เมื่อวาน" : "ย้อนหลัง"}:
                </span>
                <span className="text-slate-300">{formatDayTH(selectedDate)}</span>
                {loading ? (
                  <Loader2 size={14} className="animate-spin text-emerald-400 shrink-0 ml-0.5" />
                ) : (
                  <CalendarDays size={14} className="text-emerald-400 shrink-0 ml-0.5" />
                )}
              </button>

              {/* DatePicker Popover (centered to date bar container so it never shifts off-screen) */}
              {datePickerOpen && (
                <div
                  role="dialog"
                  aria-label="เลือกวันที่"
                  className="absolute left-1/2 -translate-x-1/2 top-full mt-2 z-50 w-[min(calc(100vw-2rem),22.5rem)] rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-2xl ring-1 ring-white/5 backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150 origin-top"
                  onClick={(e) => e.stopPropagation()}
                >
                  <MobileDatePicker
                    selectedDate={selectedDate}
                    onSelectDate={(date) => {
                      setSelectedDate(date);
                      setDatePickerOpen(false);
                    }}
                    onClose={() => setDatePickerOpen(false)}
                  />
                </div>
              )}
            </div>

            {/* Next Day Arrow */}
            <button
              onClick={() => canGoNext && setSelectedDate(shiftDate(selectedDate, 1))}
              disabled={!canGoNext}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-400 transition-all hover:bg-slate-800 hover:text-white active:scale-90 disabled:opacity-20 disabled:pointer-events-none"
              title="วันถัดไป"
            >
              <ChevronRight size={18} />
            </button>

            {/* Jump to Today Button (Appears only when viewing past dates) */}
            {!isToday && (
              <button
                onClick={() => setSelectedDate(today)}
                className="flex h-9 items-center gap-1 rounded-xl bg-emerald-950/80 border border-emerald-500/40 px-2.5 text-xs font-bold text-emerald-400 hover:bg-emerald-900/60 active:scale-90 transition-all shrink-0"
                title="กลับสู่วันนี้"
              >
                <RotateCcw size={12} />
                <span>วันนี้</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* 3. Main Content Container */}
      <main className="mx-auto max-w-md space-y-4 px-4 pb-12 pt-3">
        {/* Error Alert */}
        {errorMsg && (
          <div className="flex items-center justify-between rounded-xl border border-rose-500/30 bg-rose-950/50 px-3.5 py-2.5 text-xs text-rose-300">
            <div className="flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
            <button
              onClick={() => setErrorMsg(null)}
              className="text-rose-400 hover:text-rose-200"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* 4. Status Card (Displays totals for the selected date) */}
        <section className="relative overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900/90 to-slate-950 p-5 shadow-xl">
          <div className="absolute right-0 top-0 -mr-6 -mt-6 h-28 w-28 rounded-full bg-emerald-500/10 blur-2xl" />

          <div className="relative flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
              {isToday ? "ยอดใช้จ่ายวันนี้" : `ยอดใช้จ่าย (${formatDayTH(selectedDate)})`}
            </span>
            {!loading && incomeForDate > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/20 bg-emerald-950/40 px-2.5 py-0.5 text-[11px] font-medium text-emerald-400 pop-in">
                <TrendingUp size={12} />
                +฿{formatBaht(incomeForDate)}
              </span>
            )}
          </div>

          {loading ? (
            <div className="relative mt-2 flex items-center h-10">
              <Skeleton className="h-8 w-36 rounded-xl bg-slate-800/80" />
            </div>
          ) : (
            <div className="relative mt-2 flex items-baseline gap-1.5 pop-in">
              <span className="text-sm font-semibold text-rose-400">฿</span>
              <span className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                {formatBaht(spentForDate)}
              </span>
            </div>
          )}

          {/* Budget Comparison Subtitle */}
          <div className="mt-3.5 border-t border-slate-800/80 pt-3 text-xs">
            {loading ? (
              <div className="flex items-center justify-between py-0.5">
                <Skeleton className="h-3.5 w-28 rounded-md bg-slate-800/80" />
                <Skeleton className="h-3.5 w-20 rounded-md bg-slate-800/80" />
              </div>
            ) : activeDailyBudget > 0 ? (
              <div className="flex items-center justify-between text-slate-400 pop-in">
                <span>
                  งบรายวัน: <strong className="text-slate-200">฿{formatBaht(activeDailyBudget)}</strong>
                </span>
                {budgetRemaining !== null && (
                  <span
                    className={clsx(
                      "font-medium",
                      budgetRemaining >= 0 ? "text-emerald-400" : "text-rose-400"
                    )}
                  >
                    {budgetRemaining >= 0
                      ? `เหลือ ฿${formatBaht(budgetRemaining)}`
                      : `เกินงบ ฿${formatBaht(Math.abs(budgetRemaining))}`}
                  </span>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-between text-slate-500 pop-in">
                <span>ยังไม่ได้ตั้งงบรายวัน</span>
                <span className="text-[11px] text-slate-500">กำหนดได้ใน Dashboard</span>
              </div>
            )}
          </div>
        </section>

        {/* 5. Quick Add Form */}
        <section className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 shadow-lg backdrop-blur-sm">
          {loading ? (
            <div
              className="space-y-3.5 select-none"
              aria-busy="true"
              aria-label="กำลังโหลดข้อมูล..."
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <Skeleton className="h-4 w-28 rounded-md bg-slate-800/80" />
                  <Skeleton className="h-7 w-20 rounded-lg bg-slate-800/80" />
                </div>
                <div className="flex items-center gap-1.5">
                  <Skeleton className="h-9 flex-1 rounded-xl bg-slate-800/80" />
                  <Skeleton className="h-9 flex-1 rounded-xl bg-slate-800/80" />
                  <Skeleton className="h-9 flex-1 rounded-xl bg-slate-800/80" />
                </div>
              </div>

              <Skeleton className="h-10 w-full rounded-xl bg-slate-800/80" />
              <Skeleton className="h-14 w-full rounded-xl bg-slate-800/80" />

              <div>
                <Skeleton className="mb-2 h-3 w-14 rounded-md bg-slate-800/80" />
                <div className="flex flex-wrap gap-1.5">
                  {["w-14", "w-20", "w-16", "w-20", "w-16", "w-16", "w-14"].map((widthClass, idx) => (
                    <Skeleton key={idx} className={clsx("h-8 rounded-lg bg-slate-800/80", widthClass)} />
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Skeleton className="h-10 w-full rounded-xl bg-slate-800/80" />
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {[0, 1, 2, 3, 4].map((idx) => (
                    <Skeleton key={idx} className="h-6 w-14 rounded-lg bg-slate-800/80" />
                  ))}
                </div>
              </div>

              <Skeleton className="h-11 w-full rounded-xl bg-slate-800/80" />
            </div>
          ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {/* Target Date Row & Quick Action Toolbar (2 rows for clean mobile wrapping) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs px-0.5">
                <span className="text-slate-400 whitespace-nowrap">
                  บันทึกลง:{" "}
                  <strong className={isToday ? "text-emerald-400" : "text-amber-400"}>
                    {isToday ? "วันนี้" : isYesterday ? "เมื่อวาน" : formatDayTH(selectedDate)}
                  </strong>
                </span>

                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    setHistoryOpen(false);
                    setDatePickerOpen(true);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1 text-[11px] font-semibold text-slate-400 hover:text-emerald-400 hover:border-slate-700 transition-colors"
                >
                  <CalendarSearch size={13} className="shrink-0" />
                  <span>เปลี่ยนวัน</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    const selected = Array.from(e.target.files || []);
                    if (selected.length > 0) {
                      setStagedFiles(selected);
                      setBatchModalOpen(true);
                    }
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                />

                <button
                  type="button"
                  onClick={handlePasteFromClipboard}
                  disabled={submitting}
                  className="flex-auto inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-indigo-500/40 bg-indigo-950/70 px-2.5 py-2 text-[11px] font-semibold text-indigo-300 hover:border-indigo-400 hover:bg-indigo-900/60 transition-all active:scale-95 disabled:opacity-50 shadow-sm"
                  title="วางสลิปจากคลิปบอร์ดทันที"
                >
                  <ClipboardPaste size={13} className="text-indigo-400 shrink-0" />
                  <span>วางสลิป</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={submitting}
                  className="flex-auto inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-800 bg-slate-950 px-2.5 py-2 text-[11px] font-semibold text-slate-400 hover:text-slate-200 hover:border-slate-700 transition-colors active:scale-95 disabled:opacity-50"
                  title="เลือกรูปสลิปจากอัลบั้ม (เลือกได้หลายรูปพร้อมกัน)"
                >
                  <ScanText size={13} className="text-slate-400 shrink-0" />
                  <span>เลือกสลิป</span>
                </button>

                <button
                  type="button"
                  onClick={() => setBatchAddOpen(true)}
                  disabled={submitting}
                  className="flex-auto inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-emerald-500/40 bg-emerald-950/70 px-2.5 py-2 text-[11px] font-semibold text-emerald-300 hover:border-emerald-400 hover:bg-emerald-900/60 transition-all active:scale-95 disabled:opacity-50 shadow-sm"
                  title="เพิ่มหลายรายการพร้อมกัน (ไม่ต้องมีสลิป)"
                >
                  <ListPlus size={13} className="text-emerald-400 shrink-0" />
                  <span>เพิ่มหลายรายการ</span>
                </button>
              </div>
            </div>

            {/* OCR Progress Indicator */}
            {scanningReceipt && scanProgress && (
              <div className="rounded-xl border border-indigo-500/30 bg-indigo-950/40 p-3 space-y-2 pop-in">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 text-indigo-300 font-medium">
                    <Loader2 size={14} className="animate-spin text-indigo-400" />
                    <span>{scanProgress.status}</span>
                  </div>
                  <span className="text-[11px] font-bold text-indigo-400">{scanProgress.percent}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-950">
                  <div
                    className="h-full bg-gradient-to-r from-indigo-500 to-emerald-400 transition-all duration-200"
                    style={{ width: `${scanProgress.percent}%` }}
                  />
                </div>
              </div>
            )}

            {/* Detected Date from Receipt Badge */}
            {detectedDate && detectedDate !== selectedDate && (
              <div className="flex items-center justify-between rounded-xl border border-indigo-500/30 bg-indigo-950/40 px-3 py-2 text-xs text-indigo-300 pop-in">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Calendar size={14} className="text-indigo-400 shrink-0" />
                  <span className="truncate">พบวันที่ในสลิป: <strong className="text-white">{formatDayTH(detectedDate)}</strong></span>
                </div>
                <div className="flex items-center gap-1 shrink-0 ml-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDate(detectedDate);
                      setDetectedDate(null);
                    }}
                    className="rounded-lg bg-indigo-600/70 hover:bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white transition-all active:scale-95"
                  >
                    ใช้วันที่นี้
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetectedDate(null)}
                    className="rounded-lg p-1 text-slate-400 hover:text-white"
                    title="ละเว้น"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>
            )}

            {/* Type Selector (Expense vs Income) */}
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-950/80 p-1 border border-slate-800">
              <button
                type="button"
                onClick={() => setType("expense")}
                className={clsx(
                  "flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all",
                  type === "expense"
                    ? "bg-rose-500 text-white shadow-md shadow-rose-500/20"
                    : "text-slate-400 hover:text-slate-200"
                )}
              >
                <TrendingDown size={14} />
                รายจ่าย
              </button>
              <button
                type="button"
                onClick={() => setType("income")}
                className={clsx(
                  "flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all",
                  type === "income"
                    ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/20"
                    : "text-slate-400 hover:text-slate-200"
                )}
              >
                <TrendingUp size={14} />
                รายรับ
              </button>
            </div>

            {/* Amount Input */}
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-lg font-bold text-slate-400">
                ฿
              </span>
              <input
                ref={amountInputRef}
                type="number"
                step="any"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-xl border border-slate-800 bg-slate-950 py-3 pl-9 pr-4 text-2xl font-bold tracking-tight text-white placeholder-slate-600 outline-none transition-all focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                autoFocus
              />
            </div>

            {/* Category Chips Selector */}
            <div>
              <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-slate-400">
                หมวดหมู่
              </label>
              <div className="flex flex-wrap gap-1.5">
                {categories.map((cat) => {
                  const isSelected = category === cat.slug;
                  return (
                    <button
                      key={cat.slug}
                      type="button"
                      onClick={() => setCategory(cat.slug)}
                      className={clsx(
                        "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all active:scale-95",
                        isSelected
                          ? "border border-emerald-500/60 bg-emerald-500/20 text-emerald-300 shadow-sm"
                          : "border border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700 hover:text-slate-200"
                      )}
                    >
                      <span>{cat.icon || (CATEGORY_ICON as any)[cat.slug] || "📦"}</span>
                      <span>{cat.name || (CATEGORY_LABEL as any)[cat.slug] || cat.slug}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Note Input & Suggestion Chips */}
            <div className="space-y-1.5">
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="หมายเหตุ (เช่น ข้าวกะเพรา, ค่าน้ำมัน)"
                className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-xs text-slate-200 placeholder-slate-600 outline-none transition-all focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />

              {/* Suggestion Chips (Zero-Emoji compliant) */}
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="text-[10px] text-slate-500 font-medium">ตัวอย่าง:</span>
                {noteSuggestions.map((sug) => (
                  <button
                    key={sug}
                    type="button"
                    onClick={() => setNote(sug)}
                    className={clsx(
                      "rounded-lg border px-2 py-0.5 text-[11px] transition-all active:scale-95",
                      note === sug
                        ? "border-emerald-500/80 bg-emerald-950/60 text-emerald-300 font-semibold"
                        : "border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700 hover:text-slate-300"
                    )}
                  >
                    {sug}
                  </button>
                ))}
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-600/30 transition-all hover:bg-emerald-500 active:scale-[0.98] disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>กำลังบันทึก...</span>
                </>
              ) : (
                <>
                  <Plus size={18} />
                  <span>บันทึกรายการ ({formatDayTH(selectedDate)})</span>
                </>
              )}
            </button>
          </form>
          )}
        </section>

        {/* 6. Date Timeline */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              รายการวันที่ {formatDayTH(selectedDate)} ({transactions.length})
            </h2>
            {transactions.length > 0 && (
              <span className="text-[11px] text-slate-500">เรียงตามเวลาล่าสุด</span>
            )}
          </div>

          {loading ? (
            <div
              className="divide-y divide-slate-800/80 rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden shadow-md select-none"
              aria-busy="true"
              aria-label="กำลังโหลดรายการ"
            >
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="flex items-center justify-between p-3.5">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <Skeleton className="h-10 w-10 shrink-0 rounded-xl bg-slate-800/80" />
                    <div className="space-y-2 flex-1 max-w-[180px]">
                      <Skeleton className="h-3.5 w-32 rounded-md bg-slate-800/80" />
                      <Skeleton className="h-2.5 w-20 rounded-md bg-slate-800/80" />
                    </div>
                  </div>
                  <Skeleton className="h-4 w-16 shrink-0 rounded-md bg-slate-800/80 ml-3" />
                </div>
              ))}
            </div>
          ) : transactions.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/20 py-10 text-center text-slate-500">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-900 text-emerald-400 mb-2">
                <Sparkles size={20} />
              </div>
              <p className="text-sm font-medium text-slate-300">
                ยังไม่มีรายการในวันที่ {formatDayTH(selectedDate)}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                ระบุจำนวนเงินด้านบนแล้วกดบันทึกได้เลย ✨
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-800/80 rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden shadow-md">
              {transactions.map((tx) => {
                const isExp = tx.type === "expense";
                const catObj = categories.find((c) => c.slug === tx.category);
                const icon = catObj?.icon || (CATEGORY_ICON as any)[tx.category] || "📦";
                const catName = catObj?.name || (CATEGORY_LABEL as any)[tx.category] || tx.category;

                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between p-3.5 transition-colors hover:bg-slate-800/30"
                  >
                    {/* Left details */}
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-950 border border-slate-800 text-lg">
                        {icon}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-200">
                          {tx.note || catName}
                        </p>
                        <div className="flex items-center gap-2 text-[11px] text-slate-400">
                          <span>{formatTimeTH(tx.spentAt)}</span>
                          {tx.note && (
                            <>
                              <span>•</span>
                              <span className="truncate">{catName}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right amount & delete */}
                    <div className="flex items-center gap-3 shrink-0 ml-3">
                      <span
                        className={clsx(
                          "text-sm font-bold tracking-tight",
                          isExp ? "text-rose-400" : "text-emerald-400"
                        )}
                      >
                        {isExp ? "-" : "+"}฿{formatBaht(tx.amount)}
                      </span>
                      <button
                        onClick={() => handleDelete(tx.id, tx.amount, tx.type)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-rose-950/40 hover:text-rose-400 active:scale-95"
                        title="ลบรายการ"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Batch Receipt Review Modal */}
      <ReceiptBatchModal
        isOpen={batchModalOpen}
        onClose={() => {
          setBatchModalOpen(false);
          setStagedFiles([]);
        }}
        files={stagedFiles}
        categories={categories}
        currentDate={selectedDate}
        onTransactionAdded={handleTransactionAddedFromBatch}
      />

      {/* Batch Manual Add Modal */}
      <BatchAddModal
        isOpen={batchAddOpen}
        onClose={() => setBatchAddOpen(false)}
        categories={categories}
        currentDate={selectedDate}
        onTransactionsAdded={handleTransactionsAddedFromBatchManual}
      />
    </div>
  );
}
