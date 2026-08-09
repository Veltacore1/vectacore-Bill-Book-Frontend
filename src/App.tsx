import React, { lazy, Suspense, useCallback, useEffect, useRef, useState, useMemo } from "react";
import Sidebar from "./components/Sidebar";
import Topbar from "./components/Topbar";
import TenantOnboarding from "./components/TenantOnboarding";
import LandingPage from "./components/LandingPage";
import Chatbot from "./components/Chatbot";
import { clearTenantSession, createItem, createParty, createSalesInvoice, getWorkspace, hasTenantSession } from "./api";
import type { PurchaseView } from "./components/Purchases";
import type { SalesRegisterView } from "./components/SalesRegisters";
import type {
  AccountingData,
  Business,
  DashboardData,
  Godown,
  InvoiceItem,
  Item,
  ModulePermissions,
  OnlineOrder,
  Party,
  PurchaseRegisterRow,
  PurchaseViewKey,
  ProviderStatus,
  SMSMarketingData,
  SalesRegisterDataRow,
  SalesRegisterViewKey,
  SalesInvoice,
  SettingsData,
  Staff,
  TransactionRow
} from "./types";

const AccountingSolutions = lazy(() => import("./components/AccountingSolutions"));
const BusinessTools = lazy(() => import("./components/BusinessTools"));
const Dashboard = lazy(() => import("./components/Dashboard"));
const GodownModule = lazy(() => import("./components/Godown"));
const Items = lazy(() => import("./components/Items"));
const Parties = lazy(() => import("./components/Parties"));
const POSBilling = lazy(() => import("./components/POSBilling"));
const PublicSharedLedger = lazy(() => import("./components/PublicSharedLedger"));
const Purchases = lazy(() => import("./components/Purchases"));
const Reports = lazy(() => import("./components/Reports"));
const SalesInvoices = lazy(() => import("./components/SalesInvoices"));
const SalesRegisters = lazy(() => import("./components/SalesRegisters"));
const Settings = lazy(() => import("./components/Settings"));
const SharedLedger = lazy(() => import("./components/SharedLedger"));

const initialBusiness: Business = {
  name: "Loading tenant...",
  phone: "",
  gstin: "",
  prefix: ""
};

const initialParties: Party[] = [];
const initialItems: Item[] = [];
const initialGodowns: Godown[] = [];
const initialStaff: Staff[] = [];
const initialPurchaseRows: Record<PurchaseViewKey, PurchaseRegisterRow[]> = {
  purchases: [],
  "payment-out": [],
  "purchase-return": [],
  "debit-note": [],
  "purchase-orders": []
};
const initialSalesRows: Record<SalesRegisterViewKey, SalesRegisterDataRow[]> = {
  quotation: [],
  "payment-in": [],
  "sales-return": [],
  "credit-note": [],
  "delivery-challan": [],
  "proforma-invoice": []
};
const SALES_REGISTER_VIEWS = Object.keys(initialSalesRows) as SalesRegisterView[];
const initialAccounting: AccountingData = {
  bankAccounts: [],
  bankTransactions: [],
  expenses: [],
  automatedBills: []
};
const initialSmsMarketing: SMSMarketingData = {
  creditBalance: 0,
  templates: [],
  campaigns: []
};
const initialSettingsData: SettingsData | null = null;
const initialProviderStatus: Partial<Record<string, ProviderStatus>> = {};
const initialDashboard: DashboardData = {
  lastUpdated: "",
  stats: {
    totalSales: 0,
    totalPurchases: 0,
    receivable: 0,
    payable: 0,
    inventoryVal: 0,
    bankBalance: 0,
    expenseTotal: 0
  },
  salesTrend: [],
  checklist: []
};

const TAB_MODULES: Record<string, string> = {
  dashboard: "dashboard",
  parties: "parties",
  "shared-ledger": "parties",
  items: "items",
  godown: "stock",
  "sales-invoices": "sales",
  "sales-invoice-create": "sales",
  "sales-invoice-detail": "sales",
  quotation: "sales",
  "payment-in": "payments",
  "sales-return": "sales",
  "credit-note": "sales",
  "delivery-challan": "sales",
  "proforma-invoice": "sales",
  purchases: "purchases",
  "payment-out": "payments",
  "purchase-return": "purchases",
  "debit-note": "purchases",
  "purchase-orders": "purchases",
  reports: "reports",
  "cash-bank": "accounting",
  "e-invoicing": "accounting",
  "automated-bills": "accounting",
  expenses: "accounting",
  "pos-billing": "sales",
  "staff-attendance": "staff",
  "manage-users": "users",
  "online-orders": "business_tools",
  "sms-marketing": "business_tools",
  settings: "settings",
  "settings-reminders": "settings",
  "settings-refer": "settings",
  "settings-help": "settings",
  "settings-account": "settings",
  "settings-business": "settings"
};

const FALLBACK_TABS = ["dashboard", "items", "parties", "sales-invoices", "purchases", "reports"];
const WORKSPACE_REALTIME_INTERVAL_MS = 15000;
const WORKSPACE_PATH = "/app";
type RealtimeStatus = "connecting" | "live" | "syncing" | "error";
type SettingsDeepView =
  | "account"
  | "business"
  | "invoice"
  | "print"
  | "users"
  | "activity"
  | "reminders"
  | "ca-reports"
  | "pricing"
  | "refer"
  | "help";

const SETTINGS_DEEP_LINKS: Record<string, SettingsDeepView> = {
  "settings-reminders": "reminders",
  "settings-refer": "refer",
  "settings-help": "help",
  "settings-account": "account",
  "settings-business": "business",
  "settings-invoice": "invoice",
  "settings-print": "print",
  "settings-pricing": "pricing",
  "settings-ca-reports": "ca-reports",
  "settings-activity": "activity",
  "settings-users": "users"
};

const labelForModule = (moduleKey: string) => moduleKey.replace(/_/g, " ");
const shouldOpenOnboarding = (message: string) => (
  message.includes("No tenant session")
  || message.includes("session expired")
  || message.includes("Seeded tenant user not found")
  || message.includes("Demo session is disabled")
);

function WorkspaceSuspenseFallback() {
  return (
    <div className="tenant-loading-card">
      <strong>Loading workspace module</strong>
      <span>Preparing the selected production screen.</span>
    </div>
  );
}

const sharedLedgerTokenFromPath = () => {
  const match = window.location.pathname.match(/^\/shared-ledger\/([^/]+)\/?$/);
  return match ? decodeURIComponent(match[1]) : "";
};

const resolveSettingsInitialView = (): SettingsDeepView => {
  const params = new URLSearchParams(window.location.search);
  const tab = params.get("tab");
  return (tab && SETTINGS_DEEP_LINKS[tab]) || "invoice";
};

const resolveWorkspaceTab = () => {
  const params = new URLSearchParams(window.location.search);
  if (params.has("store")) return "online-orders";
  const tab = params.get("tab");
  if (tab && SETTINGS_DEEP_LINKS[tab]) return "settings";
  return tab && TAB_MODULES[tab] ? tab : "dashboard";
};

const syncWorkspaceHistory = (tab: string, mode: "push" | "replace" = "push") => {
  const url = new URL(window.location.href);
  const existingStore = url.searchParams.get("store");
  url.pathname = WORKSPACE_PATH;
  url.search = "";
  url.searchParams.set("tab", tab);
  if (tab === "online-orders" && existingStore) {
    url.searchParams.set("store", existingStore);
  }
  window.history[mode === "replace" ? "replaceState" : "pushState"](null, "", `${url.pathname}${url.search}`);
};

export default function App() {
  const [publicSharedLedgerToken, setPublicSharedLedgerToken] = useState(sharedLedgerTokenFromPath);
  const [showLanding, setShowLanding] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    if (sharedLedgerTokenFromPath()) return false;
    if (window.location.pathname === "/register" || window.location.pathname === "/login" || params.has("register")) return false;
    if (window.location.pathname === WORKSPACE_PATH || params.has("tab") || params.has("store")) return false;
    return !hasTenantSession();
  });
  const [showOnboarding, setShowOnboarding] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return window.location.pathname === "/register"
      || window.location.pathname === "/login"
      || params.has("register");
  });
  const [activeTab, setActiveTab] = useState<string>(() => resolveWorkspaceTab());
  const [salesRegisterCreateToken, setSalesRegisterCreateToken] = useState(0);
  const [business, setBusiness] = useState<Business>(initialBusiness);
  const [parties, setParties] = useState<Party[]>(initialParties);
  const [items, setItems] = useState<Item[]>(initialItems);
  const [godowns, setGodowns] = useState<Godown[]>(initialGodowns);
  const [staff, setStaff] = useState<Staff[]>(initialStaff);
  const [invoices, setInvoices] = useState<SalesInvoice[]>([]);
  const [transactions, setTransactions] = useState<TransactionRow[]>([]);
  const [salesRows, setSalesRows] = useState<Record<SalesRegisterViewKey, SalesRegisterDataRow[]>>(initialSalesRows);
  const [purchaseRows, setPurchaseRows] = useState<Record<PurchaseViewKey, PurchaseRegisterRow[]>>(initialPurchaseRows);
  const [accounting, setAccounting] = useState<AccountingData>(initialAccounting);
  const [onlineOrders, setOnlineOrders] = useState<OnlineOrder[]>([]);
  const [smsMarketing, setSmsMarketing] = useState<SMSMarketingData>(initialSmsMarketing);
  const [settingsData, setSettingsData] = useState<SettingsData | null>(initialSettingsData);
  const [providerStatus, setProviderStatus] = useState<Partial<Record<string, ProviderStatus>>>(initialProviderStatus);
  const [dashboardData, setDashboardData] = useState<DashboardData>(initialDashboard);
  const [users, setUsers] = useState<Array<{ id: string; name: string; mobile: string; role: string; isActive: boolean }>>([]);
  const [modulePermissions, setModulePermissions] = useState<ModulePermissions>({});
  const [counts, setCounts] = useState({ parties: 0, items: 0, salesInvoices: 0, purchaseInvoices: 0, paymentsIn: 0, paymentsOut: 0 });
  const [targetSalesInvoiceId, setTargetSalesInvoiceId] = useState<string | null>(null);
  const [settingsInitialView, setSettingsInitialView] = useState<SettingsDeepView>(() => resolveSettingsInitialView());
  const [isLoadingTenant, setIsLoadingTenant] = useState(true);
  const [apiError, setApiError] = useState("");
  const [realtimeStatus, setRealtimeStatus] = useState<RealtimeStatus>("connecting");
  const [lastSyncedAt, setLastSyncedAt] = useState("");
  const [realtimeError, setRealtimeError] = useState("");
  const realtimeRequestRef = useRef<Promise<void> | null>(null);

  // Modals / Form toggles
  const [showAddItem, setShowAddItem] = useState(false);
  const [newItem, setNewItem] = useState({
    name: "", hsn: "", price: 0, purchasePrice: 0, stock: 0, godown: "", category: "", gstRate: 5, color: "", grn: ""
  });

  const [showAddParty, setShowAddParty] = useState(false);
  const [newParty, setNewParty] = useState({
    name: "", mobile: "", type: "customer" as "customer" | "supplier", balance: 0
  });

  useEffect(() => {
    if (!showAddItem && !showAddParty) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShowAddItem(false);
        setShowAddParty(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [showAddItem, showAddParty]);

  const loadTenantWorkspace = useCallback((options: { silent?: boolean } = {}) => {
    const silent = options.silent === true;
    if (!silent) {
      setIsLoadingTenant(true);
    }
    setRealtimeStatus(silent ? "syncing" : "connecting");
    return getWorkspace()
      .then((workspace) => {
        setBusiness(workspace.business);
        setParties(workspace.parties);
        setItems(workspace.items);
        setGodowns(workspace.godowns);
        setStaff(workspace.staff);
        setInvoices(workspace.invoices);
        setTransactions(workspace.transactions);
        setDashboardData(workspace.dashboard);
        setSalesRows(workspace.salesRows);
        setPurchaseRows(workspace.purchaseRows);
        setAccounting(workspace.accounting);
        setOnlineOrders(workspace.businessTools?.onlineOrders ?? []);
        setSmsMarketing(workspace.businessTools?.smsMarketing ?? initialSmsMarketing);
        setSettingsData(workspace.settings ?? initialSettingsData);
        setProviderStatus(workspace.providerStatus ?? initialProviderStatus);
        setUsers(workspace.users);
        setModulePermissions(workspace.modulePermissions ?? {});
        setCounts(workspace.counts);
        setLastSyncedAt(workspace.realtime?.syncedAt || new Date().toISOString());
        setRealtimeStatus("live");
        setRealtimeError("");
        setApiError("");
      })
      .catch((error) => {
        const message = error instanceof Error ? error.message : "Unable to load tenant data";
        setRealtimeStatus("error");
        setRealtimeError(message);
        setApiError(message);
        if (shouldOpenOnboarding(message)) {
          clearTenantSession();
          window.history.replaceState(null, "", "/login");
          setShowLanding(false);
          setShowOnboarding(true);
        }
      })
      .finally(() => {
        if (!silent) {
          setIsLoadingTenant(false);
        }
      });
  }, []);

  useEffect(() => {
    if (!showLanding && !showOnboarding && !publicSharedLedgerToken) {
      loadTenantWorkspace();
    }
  }, [loadTenantWorkspace, publicSharedLedgerToken, showLanding, showOnboarding]);

  useEffect(() => {
    if (showLanding || showOnboarding || publicSharedLedgerToken) return;
    const params = new URLSearchParams(window.location.search);
    if (window.location.pathname !== WORKSPACE_PATH || params.get("tab") !== activeTab) {
      syncWorkspaceHistory(activeTab, "replace");
    }
  }, [activeTab, publicSharedLedgerToken, showLanding, showOnboarding]);

  useEffect(() => {
    const syncFromLocation = () => {
      const sharedLedgerToken = sharedLedgerTokenFromPath();
      const params = new URLSearchParams(window.location.search);
      const isAuthRoute = window.location.pathname === "/register"
        || window.location.pathname === "/login"
        || params.has("register");
      const requiresWorkspace = window.location.pathname === WORKSPACE_PATH || params.has("tab") || params.has("store");

      setPublicSharedLedgerToken(sharedLedgerToken);

      if (sharedLedgerToken) {
        setShowLanding(false);
        setShowOnboarding(false);
        return;
      }

      if (isAuthRoute) {
        setShowLanding(false);
        setShowOnboarding(true);
        return;
      }

      if (requiresWorkspace || hasTenantSession()) {
        setShowLanding(false);
        setShowOnboarding(false);
        const nextTab = resolveWorkspaceTab();
        const deepView = resolveSettingsInitialView();
        if (deepView !== "invoice" || SETTINGS_DEEP_LINKS[new URLSearchParams(window.location.search).get("tab") || ""]) {
          setSettingsInitialView(deepView);
        }
        setActiveTab(nextTab);
        return;
      }

      setShowOnboarding(false);
      setShowLanding(true);
      setActiveTab("dashboard");
    };

    window.addEventListener("popstate", syncFromLocation);
    return () => window.removeEventListener("popstate", syncFromLocation);
  }, []);

  const runRealtimeWorkspaceSync = useCallback(() => {
    if (realtimeRequestRef.current) return realtimeRequestRef.current;
    const request = loadTenantWorkspace({ silent: true })
      .finally(() => {
        realtimeRequestRef.current = null;
      });
    realtimeRequestRef.current = request;
    return request;
  }, [loadTenantWorkspace]);

  useEffect(() => {
    if (showOnboarding || publicSharedLedgerToken) return;

    const refreshWorkspace = () => {
      if (document.visibilityState === "visible") {
        void runRealtimeWorkspaceSync();
      }
    };
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") {
        void runRealtimeWorkspaceSync();
      }
    };

    const intervalId = window.setInterval(refreshWorkspace, WORKSPACE_REALTIME_INTERVAL_MS);
    window.addEventListener("focus", refreshWorkspace);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshWorkspace);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [publicSharedLedgerToken, runRealtimeWorkspaceSync, showOnboarding]);

  const permissionsLoaded = Object.keys(modulePermissions).length > 0;
  const canViewTab = useCallback((tab: string) => {
    if (!permissionsLoaded) return true;
    const moduleKey = TAB_MODULES[tab];
    if (!moduleKey) return true;
    return modulePermissions[moduleKey]?.view === true;
  }, [modulePermissions, permissionsLoaded]);

  const firstAllowedTab = useCallback(() => {
    return FALLBACK_TABS.find(tab => canViewTab(tab)) || "dashboard";
  }, [canViewTab]);

  const navigateToTab = useCallback((tab: string, options: { history?: "push" | "replace" | "none" } = {}) => {
    const settingsDeepView = SETTINGS_DEEP_LINKS[tab];
    const resolvedTab = settingsDeepView ? "settings" : tab;

    if (canViewTab(resolvedTab)) {
      if (settingsDeepView) {
        setSettingsInitialView(settingsDeepView);
      } else if (resolvedTab === "settings") {
        setSettingsInitialView("invoice");
      }
      setActiveTab(resolvedTab);
      setShowLanding(false);
      setShowOnboarding(false);
      setApiError("");
      if (options.history !== "none") {
        syncWorkspaceHistory(resolvedTab, options.history === "replace" ? "replace" : "push");
      }
      return;
    }

    const moduleKey = TAB_MODULES[resolvedTab] || "this module";
    setApiError(`Your role does not have access to ${labelForModule(moduleKey)}.`);
  }, [canViewTab]);

  useEffect(() => {
    if (permissionsLoaded && !canViewTab(activeTab)) {
      navigateToTab(firstAllowedTab(), { history: "replace" });
    }
  }, [activeTab, canViewTab, firstAllowedTab, navigateToTab, permissionsLoaded]);


  // Calculate high-level stats
  const stats = useMemo(() => {
    const totalSales = invoices.reduce((acc, inv) => acc + inv.total, 0);
    const receivable = parties.filter(p => p.type === "customer").reduce((acc, p) => acc + (p.balance > 0 ? p.balance : 0), 0);
    const payable = parties.filter(p => p.type === "supplier").reduce((acc, p) => acc + Math.abs(p.balance < 0 ? p.balance : 0), 0);
    const inventoryVal = items.reduce((acc, item) => acc + (item.stock * item.purchasePrice), 0);
    return { totalSales, receivable, payable, inventoryVal };
  }, [invoices, parties, items]);

  const handleCreateInvoiceShortcut = useCallback(() => {
    setTargetSalesInvoiceId(null);
    navigateToTab("sales-invoice-create");
  }, [navigateToTab]);

  const handleQuickCreate = useCallback((tab: string) => {
    if (tab === "sales-invoice-create") {
      handleCreateInvoiceShortcut();
      return;
    }
    if (SALES_REGISTER_VIEWS.includes(tab as SalesRegisterView)) {
      setSalesRegisterCreateToken(current => current + 1);
    }
    navigateToTab(tab);
  }, [handleCreateInvoiceShortcut, navigateToTab]);

  const handleDashboardInvoiceOpen = (invoiceId: string) => {
    setTargetSalesInvoiceId(invoiceId);
    navigateToTab("sales-invoice-detail");
  };

  const saveInvoice = async (checkoutData: {
    partyId?: string;
    items: InvoiceItem[];
    subtotal: number;
    total: number;
    paidAmount: number;
    paymentMode: string;
    isPos?: boolean;
    discountAmount?: number;
    additionalCharge?: number;
    additionalChargeLabel?: string;
    taxAmount?: number;
  }): Promise<SalesInvoice | null> => {
    const requiresNamedParty = !checkoutData.isPos || Boolean(checkoutData.partyId);
    const party = checkoutData.partyId ? parties.find(p => p.id === checkoutData.partyId) : null;
    if (requiresNamedParty && !party) {
      return null;
    }

    try {
      const serverInvoice = await createSalesInvoice(checkoutData);
      await loadTenantWorkspace();
      setApiError("");
      return serverInvoice;
    } catch (error) {
      await loadTenantWorkspace();
      setApiError(error instanceof Error ? error.message : "Sales invoice could not be saved to Postgres");
      return null;
    }
  };

  const handlePOSCheckout = async (checkoutData: {
    partyId?: string;
    items: InvoiceItem[];
    subtotal: number;
    total: number;
    paidAmount: number;
    paymentMode: string;
    isPos?: boolean;
    discountAmount?: number;
    additionalCharge?: number;
    additionalChargeLabel?: string;
    taxAmount?: number;
  }) => {
    return saveInvoice(checkoutData);
  };

  const handlePOSCreateItem = async (item: Item): Promise<Item | null> => {
    try {
      const created = await createItem(item);
      await loadTenantWorkspace();
      setApiError("");
      return created;
    } catch (error) {
      await loadTenantWorkspace({ silent: true });
      setApiError(error instanceof Error ? error.message : "POS item could not be saved to Postgres");
      return null;
    }
  };

  const handleAddItemSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const item: Item = {
      id: "",
      name: newItem.name,
      hsn: newItem.hsn,
      price: newItem.price,
      purchasePrice: newItem.purchasePrice,
      stock: newItem.stock,
      godown: newItem.godown,
      category: newItem.category,
      gstRate: newItem.gstRate,
      color: newItem.color,
      grn: newItem.grn
    };
    try {
      await createItem(item);
      await loadTenantWorkspace();
      setShowAddItem(false);
      setNewItem({ name: "", hsn: "", price: 0, purchasePrice: 0, stock: 0, godown: "", category: "", gstRate: 5, color: "", grn: "" });
      setApiError("");
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "Item could not be saved to Postgres");
    }
  };

  const handleAddPartySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newParty.balance < 0) {
      setApiError("Opening balance cannot be negative.");
      return;
    }
    const mobileRaw = newParty.mobile.trim();
    const mobileDigits = mobileRaw.replace(/[\s\-()]/g, "");
    const mobileMatch = /^(?:\+?91|0)?([6-9]\d{9})$/.exec(mobileDigits);
    if (!mobileMatch) {
      setApiError("Enter a valid 10-digit Indian mobile number.");
      return;
    }
    try {
      const party = await createParty({ ...newParty, mobile: mobileMatch[1] });
      setParties([...parties, party]);
      setShowAddParty(false);
      setNewParty({ name: "", mobile: "", type: "customer", balance: 0 });
      setApiError("");
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "Party could not be saved to Postgres");
    }
  };

  const handleAttendanceChange = (staffId: string, date: string, status: "present" | "absent" | "half_day") => {
    const updated = staff.map(member => {
      if (member.id === staffId) {
        return {
          ...member,
          attendance: {
            ...member.attendance,
            [date]: status
          }
        };
      }
      return member;
    });
    setStaff(updated);
  };

  const getPageTitle = () => {
    switch (activeTab) {
      case "dashboard": return "Dashboard";
      case "parties": return "Parties Ledger Workspace";
      case "items": return "Saree Catalog / Inventory";
      case "sales-invoices": return "Sales Invoices";
      case "sales-invoice-create": return "Create Sales Invoice";
      case "sales-invoice-detail": return "Sales Invoice";
      case "pos-billing": return "POS Billing Desk";
      case "staff-attendance": return "Weaver Loom Attendance Register";
      case "settings": return "System Settings";
      default: return business.name || "Business System";
    }
  };

  const salesMode = activeTab === "sales-invoice-create"
    ? "create"
    : activeTab === "sales-invoice-detail"
      ? "detail"
      : "list";
  const isSalesWorkspace = activeTab === "sales-invoices" || activeTab === "sales-invoice-create" || activeTab === "sales-invoice-detail";
  const isSalesRegisterWorkspace = SALES_REGISTER_VIEWS.includes(activeTab as SalesRegisterView);
  const purchaseViews: PurchaseView[] = [
    "purchases",
    "payment-out",
    "purchase-return",
    "debit-note",
    "purchase-orders"
  ];
  const isPurchaseWorkspace = purchaseViews.includes(activeTab as PurchaseView);
  const isAccountingWorkspace = ["cash-bank", "e-invoicing", "automated-bills", "expenses"].includes(activeTab);
  const isBusinessToolsWorkspace = ["staff-attendance", "manage-users", "online-orders", "sms-marketing"].includes(activeTab);
  const isMbbWorkspace =
    activeTab === "dashboard" ||
    activeTab === "parties" ||
    activeTab === "items" ||
    activeTab === "reports" ||
    activeTab === "pos-billing" ||
    activeTab === "settings" ||
    activeTab === "godown" ||
    activeTab === "shared-ledger" ||
    isAccountingWorkspace ||
    isBusinessToolsWorkspace ||
    isSalesWorkspace ||
    isSalesRegisterWorkspace ||
    isPurchaseWorkspace;
  const realtimeTimeLabel = lastSyncedAt
    ? new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date(lastSyncedAt))
    : "pending";
  const realtimeStatusLabel = realtimeStatus === "live"
    ? "Live"
    : realtimeStatus === "syncing"
      ? "Syncing"
      : realtimeStatus === "error"
        ? "Sync issue"
        : "Connecting";

  const handleTenantReady = async () => {
    setShowOnboarding(false);
    navigateToTab("dashboard", { history: "replace" });
    await loadTenantWorkspace();
  };

  const handleLogout = () => {
    clearTenantSession();
    setBusiness(initialBusiness);
    setParties(initialParties);
    setItems(initialItems);
    setGodowns(initialGodowns);
    setStaff(initialStaff);
    setInvoices([]);
    setTransactions([]);
    setSalesRows(initialSalesRows);
    setPurchaseRows(initialPurchaseRows);
    setAccounting(initialAccounting);
    setOnlineOrders([]);
    setSmsMarketing(initialSmsMarketing);
    setSettingsData(initialSettingsData);
    setProviderStatus(initialProviderStatus);
    setDashboardData(initialDashboard);
    setUsers([]);
    setModulePermissions({});
    setCounts({ parties: 0, items: 0, salesInvoices: 0, purchaseInvoices: 0, paymentsIn: 0, paymentsOut: 0 });
    setTargetSalesInvoiceId(null);
    setApiError("");
    setIsLoadingTenant(false);
    setActiveTab("dashboard");
    setShowOnboarding(false);
    setShowLanding(true);
    window.history.replaceState(null, "", "/");
  };

  if (publicSharedLedgerToken) {
    return (
      <Suspense fallback={<WorkspaceSuspenseFallback />}>
        <PublicSharedLedger
          token={publicSharedLedgerToken}
          onExit={() => {
            window.history.pushState({}, "", "/");
            setPublicSharedLedgerToken("");
            navigateToTab("shared-ledger", { history: "replace" });
          }}
        />
      </Suspense>
    );
  }

  if (showLanding) {
    return (
      <LandingPage
        onNavigate={(path) => {
          window.history.pushState(null, "", path);
          const pathname = path.split("?")[0];
          if (pathname === "/login" || pathname === "/register") {
            setShowLanding(false);
            setShowOnboarding(true);
          }
        }}
      />
    );
  }

  if (showOnboarding) {
    return (
      <TenantOnboarding
        initialMode={window.location.pathname === "/register" ? "register" : "login"}
        onReady={handleTenantReady}
        onBackToLanding={() => {
          window.history.pushState(null, "", "/");
          setShowOnboarding(false);
          setShowLanding(true);
        }}
      />
    );
  }

  return (
    <div className={`app-layout ${activeTab === "pos-billing" ? "pos-fullscreen-layout" : ""} ${activeTab === "manage-users" || activeTab === "settings" ? "settings-tools-layout" : ""}`}>
      {/* Sidebar Navigation */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={navigateToTab}
        businessName={business.name}
        businessPhone={business.phone}
        modulePermissions={modulePermissions}
        onCreateInvoice={handleCreateInvoiceShortcut}
        onQuickCreate={handleQuickCreate}
        onLogout={handleLogout}
      />

      {/* Main Workspace Frame */}
      <div className={`main-wrapper ${isMbbWorkspace ? "items-mode" : ""}`}>
        {!isMbbWorkspace && <Topbar title={getPageTitle()} />}

        <div className={`main-content ${isMbbWorkspace ? "items-content" : ""}`}>
          {apiError && (
            <div className="tenant-api-banner">
              <strong>Postgres sync issue</strong>
              <span>{apiError}</span>
            </div>
          )}

          {!isLoadingTenant && (
            <div
              className={`workspace-realtime-chip ${realtimeStatus}`}
              title={realtimeError || `Last backend sync: ${realtimeTimeLabel}`}
            >
              <span aria-hidden="true" />
              <strong>{realtimeStatusLabel}</strong>
              <em>{realtimeStatus === "error" ? "backend retrying" : `synced ${realtimeTimeLabel}`}</em>
            </div>
          )}

          {isLoadingTenant && (
            <div className="tenant-loading-card">
              <strong>Loading tenant data</strong>
              <span>Connecting to the tenant database and preparing the workspace.</span>
            </div>
          )}

          <Suspense fallback={<WorkspaceSuspenseFallback />}>
            {activeTab === "dashboard" && (
            <Dashboard
              stats={stats}
              business={business}
              businessProfile={settingsData?.businessProfile}
              dashboard={dashboardData}
              invoices={invoices}
              parties={parties}
              transactions={transactions}
              counts={counts}
              userCount={users.length}
              onNavigate={navigateToTab}
              onNavigateToInvoice={handleDashboardInvoiceOpen}
              onRefresh={() => loadTenantWorkspace({ silent: true })}
            />
          )}

          {activeTab === "parties" && (
            <Parties
              parties={parties}
              onAddPartyClick={() => setShowAddParty(true)}
              onNavigate={navigateToTab}
              onWorkspaceRefresh={loadTenantWorkspace}
            />
          )}

          {activeTab === "items" && (
            <Items
              godowns={godowns}
              items={items}
              parties={parties}
              modulePermissions={modulePermissions}
              hideZeroStockBarcodes={Boolean(settingsData?.businessProfile.hideZeroStockBarcodes)}
              onNavigate={navigateToTab}
              onWorkspaceRefresh={loadTenantWorkspace}
            />
          )}

          {activeTab === "godown" && (
            <GodownModule godowns={godowns} items={items} onNavigate={navigateToTab} onWorkspaceRefresh={loadTenantWorkspace} />
          )}

          {isSalesWorkspace && (
            <SalesInvoices
              invoices={invoices}
              items={items}
              mode={salesMode}
              openInvoiceId={targetSalesInvoiceId}
              onModeChange={(mode) => {
                if (mode === "create") navigateToTab("sales-invoice-create");
                if (mode === "detail") navigateToTab("sales-invoice-detail");
                if (mode === "list") {
                  setTargetSalesInvoiceId(null);
                  navigateToTab("sales-invoices");
                }
              }}
              onNavigate={navigateToTab}
              onSaveInvoice={saveInvoice}
              onWorkspaceRefresh={loadTenantWorkspace}
              parties={parties}
              business={business}
              modulePermissions={modulePermissions}
            />
          )}

          {isSalesRegisterWorkspace && (
            <SalesRegisters
              view={activeTab as SalesRegisterView}
              items={items}
              parties={parties}
              invoices={invoices}
              initialRows={salesRows}
              autoCreateToken={salesRegisterCreateToken}
              onNavigate={navigateToTab}
              onWorkspaceRefresh={loadTenantWorkspace}
            />
          )}

          {isPurchaseWorkspace && (
            <Purchases
              view={activeTab as PurchaseView}
              items={items}
              parties={parties}
              initialRows={purchaseRows}
              onNavigate={navigateToTab}
              onWorkspaceRefresh={loadTenantWorkspace}
              modulePermissions={modulePermissions}
            />
          )}

          {activeTab === "reports" && (
            <Reports onNavigate={navigateToTab} />
          )}

          {isAccountingWorkspace && (
            <AccountingSolutions
              view={activeTab as "cash-bank" | "e-invoicing" | "automated-bills" | "expenses"}
              accounting={accounting}
              invoices={invoices}
              onNavigate={navigateToTab}
              onWorkspaceRefresh={loadTenantWorkspace}
            />
          )}

          {activeTab === "shared-ledger" && (
            <SharedLedger
              business={business}
              parties={parties}
              onBack={() => navigateToTab("parties")}
              onCreateParty={() => setShowAddParty(true)}
            />
          )}

          {isBusinessToolsWorkspace && (
            <BusinessTools
              view={activeTab as "staff-attendance" | "manage-users" | "online-orders" | "sms-marketing"}
              business={business}
              staffList={staff}
              users={users}
              items={items}
              parties={parties}
              onlineOrders={onlineOrders}
              smsMarketing={smsMarketing}
              settings={settingsData}
              modulePermissions={modulePermissions}
              counts={counts}
              onAttendanceChange={handleAttendanceChange}
              onWorkspaceRefresh={loadTenantWorkspace}
              setActiveTab={navigateToTab}
              onLogout={handleLogout}
            />
          )}

          {activeTab === "pos-billing" && (
            <POSBilling
              items={items}
              parties={parties}
              onCheckout={handlePOSCheckout}
              onCreateItem={handlePOSCreateItem}
              settings={settingsData}
              onExit={() => navigateToTab("dashboard")}
            />
          )}

          {activeTab === "settings" && (
            <Settings
              business={business}
              settings={settingsData}
              providerStatus={providerStatus}
              users={users}
              items={items}
              invoices={invoices}
              initialView={settingsInitialView}
              onWorkspaceRefresh={loadTenantWorkspace}
              onNavigate={navigateToTab}
              onBack={() => navigateToTab("dashboard")}
              onLogout={handleLogout}
              modulePermissions={modulePermissions}
            />
          )}
          </Suspense>
        </div>
      </div>

      {/* Modal - Add Saree Item */}
      {showAddItem && (
        <div className="overlay-backdrop" onClick={() => setShowAddItem(false)}>
          <div className="modal-box" onClick={event => event.stopPropagation()}>
            <div className="modal-header">
              <span className="modal-title">Add Premium Saree Product</span>
              <button className="modal-close" onClick={() => setShowAddItem(false)}>×</button>
            </div>
            <form onSubmit={handleAddItemSubmit}>
              <div className="modal-body form-grid">
                <div className="form-group">
                  <label className="form-label">Saree / Product Name</label>
                  <input
                    type="text"
                    required
                    className="form-input"
                    value={newItem.name}
                    onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
                  />
                </div>
                <div className="form-grid form-grid-2">
                  <div className="form-group">
                    <label className="form-label">HSN Code</label>
                    <input
                      type="text"
                      className="form-input"
                      value={newItem.hsn}
                      onChange={(e) => setNewItem({ ...newItem, hsn: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Category</label>
                    <select
                      className="form-input"
                      value={newItem.category}
                      onChange={(e) => setNewItem({ ...newItem, category: e.target.value })}
                    >
                      <option value="Pure Silk">Pure Silk</option>
                      <option value="Zari Silk">Zari Silk</option>
                      <option value="Cotton Handloom">Cotton Handloom</option>
                    </select>
                  </div>
                </div>
                <div className="form-grid form-grid-2">
                  <div className="form-group">
                    <label className="form-label">Selling Price (₹)</label>
                    <input
                      type="number"
                      className="form-input"
                      value={newItem.price}
                      onChange={(e) => setNewItem({ ...newItem, price: parseInt(e.target.value) || 0 })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Purchase Cost (₹)</label>
                    <input
                      type="number"
                      className="form-input"
                      value={newItem.purchasePrice}
                      onChange={(e) => setNewItem({ ...newItem, purchasePrice: parseInt(e.target.value) || 0 })}
                    />
                  </div>
                </div>
                <div className="form-grid form-grid-2">
                  <div className="form-group">
                    <label className="form-label">Opening Stock (PCS)</label>
                    <input
                      type="number"
                      className="form-input"
                      value={newItem.stock}
                      onChange={(e) => setNewItem({ ...newItem, stock: parseInt(e.target.value) || 0 })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Weaving Godown</label>
                    <select
                      className="form-input"
                      value={newItem.godown}
                      onChange={(e) => setNewItem({ ...newItem, godown: e.target.value })}
                    >
                      {godowns.map(g => (
                        <option key={g.id} value={g.name}>{g.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="form-grid form-grid-2">
                  <div className="form-group">
                    <label className="form-label">Saree Color Tone</label>
                    <input
                      type="text"
                      className="form-input"
                      value={newItem.color}
                      onChange={(e) => setNewItem({ ...newItem, color: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">GRN Reference Code</label>
                    <input
                      type="text"
                      className="form-input"
                      value={newItem.grn}
                      onChange={(e) => setNewItem({ ...newItem, grn: e.target.value })}
                    />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setShowAddItem(false)}>Cancel</button>
                <button type="submit" className="btn btn-green">Save Saree</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal - Add Party */}
      {showAddParty && (
        <div className="overlay-backdrop" onClick={() => setShowAddParty(false)}>
          <div className="modal-box" onClick={event => event.stopPropagation()}>
            <div className="modal-header">
              <span className="modal-title">Register Customer / Supplier Ledger</span>
              <button className="modal-close" onClick={() => setShowAddParty(false)}>×</button>
            </div>
            {apiError && <div className="mbb-modal-notice" role="alert">{apiError}</div>}
            <form onSubmit={handleAddPartySubmit}>
              <div className="modal-body form-grid">
                <div className="form-group">
                  <label className="form-label">Party Name</label>
                  <input
                    type="text"
                    required
                    className="form-input"
                    value={newParty.name}
                    onChange={(e) => setNewParty({ ...newParty, name: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Mobile Number</label>
                  <input
                    type="text"
                    required
                    inputMode="numeric"
                    autoComplete="tel"
                    placeholder="10-digit mobile"
                    pattern="^(?:\+?91|0)?[6-9]\d{9}$"
                    title="Enter a valid 10-digit Indian mobile number"
                    className="form-input"
                    value={newParty.mobile}
                    onChange={(e) => setNewParty({ ...newParty, mobile: e.target.value })}
                  />
                </div>
                <div className="form-grid form-grid-2">
                  <div className="form-group">
                    <label className="form-label">Account Category</label>
                    <select
                      className="form-input"
                      value={newParty.type}
                      onChange={(e) => setNewParty({ ...newParty, type: e.target.value as any })}
                    >
                      <option value="customer">Customer (Receivable)</option>
                      <option value="supplier">Supplier (Payable)</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Opening Account Balance (₹)</label>
                    <input
                      type="number"
                      className="form-input"
                      value={newParty.balance}
                      onChange={(e) => setNewParty({ ...newParty, balance: parseInt(e.target.value) || 0 })}
                    />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setShowAddParty(false)}>Cancel</button>
                <button type="submit" className="btn btn-green">Save Account</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Postgres Chatbot Assistant */}
      <Chatbot
        invoices={invoices}
        parties={parties}
        items={items}
        accounting={accounting}
        staff={staff}
        businessName={business.name}
      />

    </div>
  );
}
