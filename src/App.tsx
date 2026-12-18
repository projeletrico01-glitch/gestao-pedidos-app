import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Order,
  CatalogItem,
  ViewMode,
  OrderStatus,
  ToastMessage,
  LayoutMode,
  ThemeMode,
  DensityMode,
  FontMode
} from './types';
import {
  initialCatalogData,
  initialOrdersData,
  getRelativeDate
} from './data/initialData';
import {
  calculateRemainingDays,
  exportOrdersToExcel,
  downloadOrdersTemplate,
  readOrdersFromExcel
} from './utils/excel';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { OrderTable } from './components/OrderTable';
import { OrderKanban } from './components/OrderKanban';
import { OrderResultsMatrix } from './components/OrderResultsMatrix';
import { OrderCalendar } from './components/OrderCalendar';
import { OrderDetailView } from './components/OrderDetailView';
import { DropletView } from './components/DropletMotion';
import { CatalogModal } from './components/CatalogModal';
import { NewOrderModal, NewOrderInitialData } from './components/NewOrderModal';
import { PrintProductionSheet } from './components/PrintProductionSheet';
import { Toast } from './components/Toast';
import { NomenclatureDecoder } from './components/NomenclatureDecoder';
import { GmailAlertModal } from './components/GmailAlertModal';
import { User } from 'firebase/auth';
import {
  initAuth,
  getAccessToken,
  getRegisteredSenders,
  getAcknowledgedAlerts,
  acknowledgeAlert,
  fetchRecentEmailsFromSenders,
  GmailAlertItem,
  playAlertSound
} from './services/gmailService';
import {
  Search,
  Plus,
  RotateCcw,
  LayoutGrid,
  Sun,
  Moon,
  Sliders,
  Trash2,
  Mail,
  AlertTriangle,
  CheckCircle2,
  Bell,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Type
} from 'lucide-react';

export default function App() {
  const searchInputRef = useRef<HTMLInputElement>(null);
  const quickImportRef = useRef<HTMLInputElement>(null);

  // State for Catalog
  const [catalog, setCatalog] = useState<CatalogItem[]>(() => {
    try {
      const saved = localStorage.getItem('orderflow_catalog_data');
      return saved ? JSON.parse(saved) : initialCatalogData;
    } catch {
      return initialCatalogData;
    }
  });

  // State for Orders
  const [orders, setOrders] = useState<Order[]>(() => {
    try {
      const saved = localStorage.getItem('orderflow_orders_data');
      if (saved) {
        const parsed: Order[] = JSON.parse(saved);
        return parsed.map(o => ({
          ...o,
          status: o.status === ('Pronto' as any) ? 'Em Andamento' : o.status
        }));
      }
      return initialOrdersData;
    } catch {
      return initialOrdersData;
    }
  });

  // Navigation & View mode
  const [currentView, setCurrentView] = useState<'dashboard' | 'detail'>('dashboard');
  const [dashboardTab, setDashboardTab] = useState<ViewMode>('kanban');
  const [matrixMode, setMatrixMode] = useState<'stages' | 'timeline'>('stages');
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);

  // Layout, Theme, Density & Font Preferences
  const [layoutMode, setLayoutMode] = useState<LayoutMode>(() => {
    try {
      const saved = localStorage.getItem('orderflow_layout_mode');
      return saved === 'topbar' || saved === 'sidebar' ? saved : 'sidebar';
    } catch {
      return 'sidebar';
    }
  });

  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('orderflow_theme_mode_v2');
      return saved === 'dark' || saved === 'light' ? saved : 'dark';
    } catch {
      return 'dark';
    }
  });

  const [density, setDensity] = useState<DensityMode>(() => {
    try {
      const saved = localStorage.getItem('orderflow_density');
      return saved === 'compact' || saved === 'comfortable' ? saved : 'comfortable';
    } catch {
      return 'comfortable';
    }
  });

  const [fontMode, setFontMode] = useState<FontMode>(() => {
    try {
      const saved = localStorage.getItem('orderflow_font_mode');
      return saved === 'jakarta' || saved === 'dmsans' || saved === 'ibmplex' ? saved : 'jakarta';
    } catch {
      return 'jakarta';
    }
  });

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('orderflow_sidebar_collapsed');
      return saved !== null ? saved === 'true' : true;
    } catch {
      return true;
    }
  });

  // Search & Filtering
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [appSheetFilter, setAppSheetFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'status' | 'urgency' | 'orderNumber' | 'customer' | 'newest'>('status');

  // Modals
  const [isCatalogModalOpen, setIsCatalogModalOpen] = useState(false);
  const [isNewOrderModalOpen, setIsNewOrderModalOpen] = useState(false);
  const [newOrderInitialData, setNewOrderInitialData] = useState<NewOrderInitialData | null>(null);
  const [orderToDelete, setOrderToDelete] = useState<Order | null>(null);
  const [orderToPrint, setOrderToPrint] = useState<Order | null>(null);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [isNomenclatureModalOpen, setIsNomenclatureModalOpen] = useState(false);
  const [isGmailModalOpen, setIsGmailModalOpen] = useState(false);

  // Gmail Integration States & Active Visual Alert
  const [gmailUser, setGmailUser] = useState<User | null>(null);
  const [activeGmailAlert, setActiveGmailAlert] = useState<GmailAlertItem | null>(null);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = (message: string, type: 'success' | 'info' | 'warning' | 'error' = 'success') => {
    const id = Date.now().toString() + Math.random().toString(36).substring(2, 6);
    setToasts(prev => [...prev, { id, message, type }]);

    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3500);
  };

  const handleDismissToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  // Global Cmd+K / Ctrl+K or '/' search shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Handlers for starting new orders
  const handleOpenNewOrder = () => {
    setNewOrderInitialData(null);
    setIsNewOrderModalOpen(true);
  };

  const handleStartOrderFromEmail = (parsed: any, emailItem: GmailAlertItem) => {
    setNewOrderInitialData({
      orderNumber: parsed?.orderNumber || '',
      customer: parsed?.customer || '',
      deliveryDate: parsed?.deliveryDate || '',
      notes: parsed?.notes || '',
      environments: parsed?.detectedEnvironments || [],
      fromEmail: {
        sender: emailItem.sender,
        subject: emailItem.subject,
        rawDate: parsed?.formattedDeliveryDate || parsed?.deliveryDate || ''
      }
    });
    setIsNewOrderModalOpen(true);
    showToast(
      `Dados extraídos do e-mail (${parsed?.orderNumber || 'Novo PV'} - ${parsed?.customer || 'Cliente'}) prontos para cadastro!`,
      'success'
    );
  };

  // Background Gmail check for registered senders
  const checkGmailAlerts = async (tokenOverride?: string) => {
    try {
      const token = tokenOverride || (await getAccessToken());
      if (!token) return;
      const senders = getRegisteredSenders();
      if (senders.length === 0) return;
      const emails = await fetchRecentEmailsFromSenders(token, senders);
      const acked = getAcknowledgedAlerts();
      const unacked = emails.filter(e => !acked.includes(e.id));
      if (unacked.length > 0) {
        const newest = unacked[0];
        setActiveGmailAlert(newest);
        playAlertSound();
      } else {
        setActiveGmailAlert(null);
      }
    } catch (err) {
      console.warn('Gmail background check error:', err);
    }
  };

  // Initialize Firebase Auth listener for Google Workspace
  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setGmailUser(user);
        checkGmailAlerts(token);
      },
      () => {
        setGmailUser(null);
      }
    );
    return () => unsubscribe();
  }, []);

  // Periodic polling every 45 seconds when browser tab is open
  useEffect(() => {
    const interval = setInterval(() => {
      checkGmailAlerts();
    }, 45000);
    return () => clearInterval(interval);
  }, []);

  const handleAcknowledgeGmailAlert = (alertId: string) => {
    acknowledgeAlert(alertId);
    setActiveGmailAlert(null);
    showToast('Alerta de e-mail confirmado e parado com sucesso!', 'success');
  };

  // Persist Preferences
  useEffect(() => {
    localStorage.setItem('orderflow_layout_mode', layoutMode);
  }, [layoutMode]);

  useEffect(() => {
    localStorage.setItem('orderflow_theme_mode_v2', themeMode);
    if (themeMode === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [themeMode]);

  useEffect(() => {
    localStorage.setItem('orderflow_density', density);
  }, [density]);

  useEffect(() => {
    localStorage.setItem('orderflow_sidebar_collapsed', String(isSidebarCollapsed));
  }, [isSidebarCollapsed]);

  useEffect(() => {
    localStorage.setItem('orderflow_font_mode', fontMode);
    document.documentElement.dataset.font = fontMode;
  }, [fontMode]);

  // Persist Catalog & Orders
  useEffect(() => {
    localStorage.setItem('orderflow_catalog_data', JSON.stringify(catalog));
  }, [catalog]);

  useEffect(() => {
    localStorage.setItem('orderflow_orders_data', JSON.stringify(orders));
  }, [orders]);

  const toggleLayout = () => {
    setLayoutMode(prev => {
      const next = prev === 'sidebar' ? 'topbar' : 'sidebar';
      showToast(
        next === 'sidebar'
          ? 'Layout alterado para Barra Lateral Glass'
          : 'Layout alterado para Cabeçalho Superior',
        'info'
      );
      return next;
    });
  };

  const toggleTheme = () => {
    setThemeMode(prev => {
      const next = prev === 'dark' ? 'light' : 'dark';
      showToast(next === 'dark' ? 'Tema Glass Escuro ativado' : 'Tema Claro (escrita escura) ativado', 'info');
      return next;
    });
  };

  const toggleDensity = () => {
    setDensity(prev => {
      const next = prev === 'compact' ? 'comfortable' : 'compact';
      showToast(
        next === 'compact' ? 'Densidade compacta ativada' : 'Densidade confortável ativada',
        'info'
      );
      return next;
    });
  };

  const cycleFontMode = () => {
    const order: FontMode[] = ['jakarta', 'dmsans', 'ibmplex'];
    const labels: Record<FontMode, string> = {
      jakarta: 'Plus Jakarta Sans (Padrão)',
      dmsans: 'DM Sans (Leitura Suave)',
      ibmplex: 'IBM Plex Sans (Alta Nitidez)'
    };
    const next = order[(order.indexOf(fontMode) + 1) % order.length];
    setFontMode(next);
    showToast(`Fonte alterada para ${labels[next]}`, 'info');
  };

  // Live Summary Metrics for Header
  const dashboardStats = useMemo(() => {
    const total = orders.length;
    const delivered = orders.filter(o => o.status === 'Entregue').length;
    const pending = orders.filter(o => o.status === 'Pendente').length;
    const inProgress = orders.filter(
      o => o.status === 'Em Andamento' || (o.status as any) === 'Pronto'
    ).length;
    const under15 = orders.filter(
      o => calculateRemainingDays(o.deliveryDate, o.status).isUnder15Days
    ).length;
    const overdue = orders.filter(
      o => calculateRemainingDays(o.deliveryDate, o.status).isOverdue
    ).length;
    const active = pending + inProgress;
    const completionPct = total > 0 ? Math.round((delivered / total) * 100) : 0;

    return { total, delivered, pending, inProgress, under15, overdue, active, completionPct };
  }, [orders]);

  // Selected Order for Detail View
  const activeOrder = useMemo(() => {
    return orders.find(o => o.id === activeOrderId) || orders[0] || null;
  }, [orders, activeOrderId]);

  // Filtered & Sorted Orders
  const filteredOrders = useMemo(() => {
    return orders
      .filter(order => {
        const query = searchTerm.toLowerCase().trim();
        const matchesSearch =
          !query ||
          order.orderNumber.toLowerCase().includes(query) ||
          order.customer.toLowerCase().includes(query) ||
          (order.notes && order.notes.toLowerCase().includes(query)) ||
          order.environments?.some(
            env =>
              env.name.toLowerCase().includes(query) ||
              env.machines?.some(
                m =>
                  m.name.toLowerCase().includes(query) ||
                  m.items?.some(
                    i =>
                      i.code?.toLowerCase().includes(query) || i.name?.toLowerCase().includes(query)
                  )
              ) ||
              env.panel?.items?.some(
                i => i.code?.toLowerCase().includes(query) || i.name?.toLowerCase().includes(query)
              ) ||
              env.accessories?.some(
                a => a.code?.toLowerCase().includes(query) || a.name?.toLowerCase().includes(query)
              )
          );

        const remaining = calculateRemainingDays(order.deliveryDate, order.status);
        let matchesStatus = true;
        if (statusFilter === 'Atrasado') {
          matchesStatus = Boolean(remaining.isOverdue);
        } else if (statusFilter === 'Under15Days' || statusFilter === '< 15 dias') {
          matchesStatus = Boolean(remaining.isUnder15Days);
        } else if (statusFilter === 'Em Andamento' || statusFilter === 'Pronto') {
          matchesStatus = order.status === 'Em Andamento' || (order.status as any) === 'Pronto';
        } else if (statusFilter !== 'ALL') {
          matchesStatus = order.status === statusFilter;
        }

        let matchesAppSheet = true;
        if (appSheetFilter !== 'ALL') {
          matchesAppSheet = order.appSheet === appSheetFilter;
        }

        return matchesSearch && matchesStatus && matchesAppSheet;
      })
      .sort((a, b) => {
        const getStatusRank = (status: OrderStatus | string) => {
          if (status === 'Pendente') return 1;
          if (status === 'Em Andamento' || status === 'Pronto') return 2;
          if (status === 'Entregue') return 3;
          return 4;
        };

        if (sortBy === 'status') {
          const rankA = getStatusRank(a.status);
          const rankB = getStatusRank(b.status);
          if (rankA !== rankB) return rankA - rankB;

          const remA = calculateRemainingDays(a.deliveryDate, a.status).days;
          const remB = calculateRemainingDays(b.deliveryDate, b.status).days;
          return remA - remB;
        } else if (sortBy === 'urgency') {
          const isEntregueA = a.status === 'Entregue' ? 1 : 0;
          const isEntregueB = b.status === 'Entregue' ? 1 : 0;
          if (isEntregueA !== isEntregueB) return isEntregueA - isEntregueB;

          const remA = calculateRemainingDays(a.deliveryDate, a.status).days;
          const remB = calculateRemainingDays(b.deliveryDate, b.status).days;
          return remA - remB;
        } else if (sortBy === 'orderNumber') {
          return a.orderNumber.localeCompare(b.orderNumber);
        } else if (sortBy === 'customer') {
          return a.customer.localeCompare(b.customer);
        } else if (sortBy === 'newest') {
          return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
        }
        return 0;
      });
  }, [orders, searchTerm, statusFilter, appSheetFilter, sortBy]);

  // Order Handlers
  const handleOpenOrder = (order: Order) => {
    setActiveOrderId(order.id);
    setCurrentView('detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCreateOrder = (newOrder: Order) => {
    setOrders(prev => [newOrder, ...prev]);
    setActiveOrderId(newOrder.id);
    setCurrentView('detail');
    showToast(`Pedido ${newOrder.orderNumber} criado com sucesso!`, 'success');
  };

  const handleSaveOrder = useCallback((updatedOrder: Order) => {
    setOrders(prev => {
      const idx = prev.findIndex(o => o.id === updatedOrder.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = updatedOrder;
        return copy;
      }
      return [updatedOrder, ...prev];
    });
  }, []);

  const handleDeleteOrder = (orderId: string) => {
    const target = orders.find(o => o.id === orderId);
    if (target) {
      setOrderToDelete(target);
    }
  };

  const confirmDeleteOrder = () => {
    if (!orderToDelete) return;
    const targetId = orderToDelete.id;
    const targetNumber = orderToDelete.orderNumber;
    setOrders(prev => prev.filter(o => o.id !== targetId));
    if (activeOrderId === targetId) {
      setCurrentView('dashboard');
      setActiveOrderId(null);
    }
    showToast(`Pedido ${targetNumber} excluído com sucesso.`, 'info');
    setOrderToDelete(null);
  };

  const handleDuplicateOrder = (sourceOrder: Order) => {
    const cloned: Order = JSON.parse(JSON.stringify(sourceOrder));
    cloned.id = 'ord-' + Date.now();
    cloned.orderNumber = `${sourceOrder.orderNumber}-COP`;
    cloned.customer = `${sourceOrder.customer} (Cópia)`;
    cloned.status = 'Pendente';
    cloned.createdAt = new Date().toISOString();

    setOrders(prev => [cloned, ...prev]);
    showToast(`Pedido ${cloned.orderNumber} duplicado!`, 'success');
  };

  const handleUpdateStatus = (orderId: string, newStatus: OrderStatus) => {
    setOrders(prev => prev.map(o => (o.id === orderId ? { ...o, status: newStatus } : o)));
    showToast(`Status atualizado para "${newStatus}"`, 'info');
  };

  const handlePrintOrder = (order: Order) => {
    setActiveOrderId(order.id);
    setOrderToPrint(order);
    setIsPrintModalOpen(true);
  };

  const handleSaveItemToCatalog = (itemCode: string, itemName: string) => {
    const code = itemCode.trim().toUpperCase();
    const name = itemName.trim();
    if (!code || !name) return;

    setCatalog(prev => {
      const existing = prev.findIndex(c => c.code.toUpperCase() === code);
      if (existing >= 0) {
        const updated = [...prev];
        updated[existing] = { ...updated[existing], name };
        return updated;
      }
      return [...prev, { code, name, category: 'Componentes', unit: 'UN' }];
    });
  };

  // Excel handlers
  const handleImportOrdersExcel = async (file: File) => {
    const result = await readOrdersFromExcel(file);
    if (result.error) {
      showToast(result.error, 'error');
      return;
    }

    if (!result.orders || result.orders.length === 0) {
      showToast('Nenhum pedido válido encontrado na planilha.', 'warning');
      return;
    }

    const newOrders: Order[] = result.orders.map((partial, idx) => ({
      id: partial.id || 'ord-' + Date.now() + '-' + idx,
      orderNumber: partial.orderNumber || `PV-IMP-${idx + 1}`,
      customer: partial.customer || 'Cliente Importado',
      appSheet: partial.appSheet || 'NÃO',
      supervisory: partial.supervisory || 'NÃO',
      status: partial.status || 'Pendente',
      deliveryDate: partial.deliveryDate || getRelativeDate(7),
      notes: partial.notes || 'Importado via planilha Excel',
      createdAt: new Date().toISOString(),
      environments:
        partial.environments && partial.environments.length > 0
          ? partial.environments
          : [
              {
                id: 'env-' + Date.now() + '-' + idx,
                name: 'Ambiente Padrão',
                machines: [],
                panel: { description: '', items: [] },
                accessories: []
              }
            ]
    }));

    setOrders(prev => [...newOrders, ...prev]);
    showToast(`${newOrders.length} pedido(s) importado(s) do Excel com sucesso!`, 'success');
  };

  const handleExportOrdersExcel = () => {
    if (orders.length === 0) {
      showToast('Não há pedidos cadastrados para exportar.', 'warning');
      return;
    }
    exportOrdersToExcel(orders);
    showToast('Planilha Excel de pedidos exportada com sucesso!', 'success');
  };

  const handleExportJsonBackup = () => {
    const backupData = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      orders,
      catalog
    };

    const dataStr =
      'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(backupData, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute(
      'download',
      `backup_pedidos_confeccao_${new Date().toISOString().split('T')[0]}.json`
    );
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();

    showToast('Backup JSON completo exportado com sucesso!', 'success');
  };

  const handleResetData = () => {
    if (
      window.confirm(
        'Deseja recarregar os dados de exemplo de demonstração? Isso substituirá os dados atuais.'
      )
    ) {
      setOrders(initialOrdersData);
      setCatalog(initialCatalogData);
      setCurrentView('dashboard');
      showToast('Dados de demonstração restaurados.', 'info');
    }
  };

  const tabLabels: Record<ViewMode, string> = {
    kanban: 'Quadro',
    table: 'Tabela',
    results: 'Resultados',
    calendar: 'Agenda'
  };

  const userInitials = useMemo(() => {
    const raw = gmailUser?.displayName || gmailUser?.email || 'Termoprol';
    const clean = raw.split('@')[0].trim();
    const parts = clean.split(/[\s._-]+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return clean.slice(0, 2).toUpperCase() || 'TP';
  }, [gmailUser]);

  const urgentBellCount = dashboardStats.under15 + dashboardStats.overdue + (activeGmailAlert ? 1 : 0);

  const renderDashboardContent = () => (
    <div className="space-y-6">
      {/* Hero Page Title + Primary Right Actions (Screenshots 1-3 Layout) */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#132338] dark:text-[#E3E8EE]">
            {dashboardTab === 'results' ? (
              <>
                Resultados da <span className="text-[#9E6614] dark:text-[#E0A24A]">Confecção</span>
              </>
            ) : (
              <>
                Pedidos de <span className="text-[#9E6614] dark:text-[#E0A24A]">Confecção</span>
              </>
            )}
          </h1>
          <p className="text-xs sm:text-sm text-[#132338]/75 dark:text-[#B4C1D1] mt-1 tabular-nums">
            {dashboardStats.active} em produção · {dashboardStats.pending} pendentes ·{' '}
            {dashboardStats.under15} prazo &lt; 15 dias · {dashboardStats.completionPct}% entregues
          </p>
        </div>

        {/* Context-aware Header Toolbar Right */}
        <div className="flex flex-wrap items-center gap-2.5">
          {dashboardTab === 'results' ? (
            <>
              {/* Segmented Toggle */}
              <div className="inline-flex p-1 rounded-xl bg-[#D6DEE8]/90 dark:bg-white/[0.06] border border-[#132338]/15 dark:border-[#E3E8EE]/[0.1] text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setMatrixMode('stages')}
                  className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                    matrixMode === 'stages'
                      ? 'bg-[#132338] text-[#E0A24A] dark:bg-[#E0A24A] dark:text-[#132338] font-bold shadow-xs'
                      : 'text-[#132338]/75 dark:text-[#B4C1D1] hover:text-[#132338] dark:hover:text-white'
                  }`}
                >
                  Etapas
                </button>
                <button
                  type="button"
                  onClick={() => setMatrixMode('timeline')}
                  className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                    matrixMode === 'timeline'
                      ? 'bg-[#132338] text-[#E0A24A] dark:bg-[#E0A24A] dark:text-[#132338] font-bold shadow-xs'
                      : 'text-[#132338]/75 dark:text-[#B4C1D1] hover:text-[#132338] dark:hover:text-white'
                  }`}
                >
                  Prazos
                </button>
              </div>

              <button
                type="button"
                onClick={handleExportOrdersExcel}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-[#132338]/15 dark:border-[#E3E8EE]/[0.12] bg-white/85 dark:bg-white/[0.05] text-[#132338] dark:text-[#E3E8EE] hover:bg-white dark:hover:bg-white/[0.1] transition flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
            </>
          ) : (
            <>
              <input
                type="file"
                ref={quickImportRef}
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (file) {
                    handleImportOrdersExcel(file);
                    e.target.value = '';
                  }
                }}
              />
              <button
                type="button"
                onClick={() => quickImportRef.current?.click()}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-[#132338]/15 dark:border-[#E3E8EE]/[0.12] bg-white/85 dark:bg-white/[0.05] text-[#132338] dark:text-[#E3E8EE] hover:bg-white dark:hover:bg-white/[0.1] transition flex items-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span className="hidden sm:inline">Importar Excel</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleOpenNewOrder}
            className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-[#E0A24A] hover:bg-[#EBB364] text-[#132338] shadow-[0_6px_22px_-6px_rgba(224,162,74,0.55)] transition flex items-center gap-1.5 active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Novo Pedido</span>
          </button>
        </div>
      </div>

      {/* Animated Underline Tabs + Compact Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[#132338]/12 dark:border-[#E3E8EE]/[0.1] pb-2.5 no-print">
        {/* Underline Tabs with Framer Motion layoutId */}
        <nav className="flex items-center gap-5 overflow-x-auto">
          {(['kanban', 'table', 'results', 'calendar'] as ViewMode[]).map(tab => {
            const isActive = dashboardTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setDashboardTab(tab)}
                className={`relative pb-2.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap flex items-center gap-2 cursor-pointer ${
                  isActive
                    ? 'text-[#132338] dark:text-white'
                    : 'text-[#132338]/60 dark:text-[#9AA9BD] hover:text-[#132338] dark:hover:text-[#E3E8EE]'
                }`}
              >
                <span>{tabLabels[tab]}</span>
                {tab === 'kanban' && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono tabular-nums font-bold ${
                      isActive
                        ? 'bg-[#132338] text-[#E0A24A] dark:bg-[#E0A24A]/20 dark:text-[#E0A24A]'
                        : 'bg-[#132338]/10 text-[#132338]/70 dark:bg-white/[0.08] dark:text-[#B4C1D1]'
                    }`}
                  >
                    {filteredOrders.length}
                  </span>
                )}
                {isActive && (
                  <motion.div
                    layoutId="dashboardActiveTab"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute left-0 right-0 -bottom-[1px] h-[2.5px] bg-[#E0A24A] rounded-full shadow-[0_0_12px_rgba(224,162,74,0.7)]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Quiet Frosted Filter Bar */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="rounded-xl px-2.5 py-1.5 text-xs font-semibold bg-white/85 dark:bg-white/[0.05] border border-[#132338]/15 dark:border-[#E3E8EE]/[0.12] text-[#132338] dark:text-[#E3E8EE] focus:outline-none focus:ring-2 focus:ring-[#E0A24A] cursor-pointer"
          >
            <option value="ALL" className="bg-white dark:bg-[#132338]">
              Status: Todos
            </option>
            <option value="Pendente" className="bg-white dark:bg-[#132338]">
              🔴 Pendente
            </option>
            <option value="Em Andamento" className="bg-white dark:bg-[#132338]">
              🟡 Em Andamento
            </option>
            <option value="Entregue" className="bg-white dark:bg-[#132338]">
              🟢 Entregue
            </option>
            <option value="Under15Days" className="bg-white dark:bg-[#132338]">
              ⏰ Prazo &lt; 15 Dias
            </option>
            <option value="Atrasado" className="bg-white dark:bg-[#132338]">
              ⚠️ Atrasados
            </option>
          </select>

          <select
            value={appSheetFilter}
            onChange={e => setAppSheetFilter(e.target.value)}
            className="rounded-xl px-2.5 py-1.5 text-xs font-semibold bg-white/85 dark:bg-white/[0.05] border border-[#132338]/15 dark:border-[#E3E8EE]/[0.12] text-[#132338] dark:text-[#E3E8EE] focus:outline-none focus:ring-2 focus:ring-[#E0A24A] cursor-pointer"
          >
            <option value="ALL" className="bg-white dark:bg-[#132338]">
              AppSheet: Todos
            </option>
            <option value="SIM" className="bg-white dark:bg-[#132338]">
              AppSheet: SIM
            </option>
            <option value="NÃO" className="bg-white dark:bg-[#132338]">
              AppSheet: NÃO
            </option>
          </select>

          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as any)}
            className="rounded-xl px-2.5 py-1.5 text-xs font-semibold bg-white/85 dark:bg-white/[0.05] border border-[#132338]/15 dark:border-[#E3E8EE]/[0.12] text-[#132338] dark:text-[#E3E8EE] focus:outline-none focus:ring-2 focus:ring-[#E0A24A] cursor-pointer"
          >
            <option value="status" className="bg-white dark:bg-[#132338]">
              Ordem: Pendentes → Entregues
            </option>
            <option value="urgency" className="bg-white dark:bg-[#132338]">
              Ordem: Mais Urgentes
            </option>
            <option value="orderNumber" className="bg-white dark:bg-[#132338]">
              Ordem: Nº Pedido
            </option>
            <option value="customer" className="bg-white dark:bg-[#132338]">
              Ordem: Cliente
            </option>
            <option value="newest" className="bg-white dark:bg-[#132338]">
              Ordem: Mais Recentes
            </option>
          </select>

          {(searchTerm || statusFilter !== 'ALL' || appSheetFilter !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setStatusFilter('ALL');
                setAppSheetFilter('ALL');
              }}
              className="px-2.5 py-1.5 text-xs font-semibold text-[#9E6614] dark:text-[#E0A24A] hover:underline cursor-pointer"
            >
              Limpar filtros
            </button>
          )}

          <motion.button
            type="button"
            whileHover={{ rotate: -90, scale: 1.08 }}
            whileTap={{ scale: 0.9 }}
            onClick={handleResetData}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.08] transition cursor-pointer"
            title="Restaurar dados de exemplo iniciais"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </motion.button>
        </div>
      </div>

      {/* Clean Fitted Tab Transition Container */}
      <AnimatePresence mode="wait">
        <DropletView key={dashboardTab}>
          {dashboardTab === 'kanban' && (
            <OrderKanban
              orders={filteredOrders}
              onOpenOrder={handleOpenOrder}
              onUpdateStatus={handleUpdateStatus}
              onDeleteOrder={handleDeleteOrder}
              onDuplicateOrder={handleDuplicateOrder}
              onPrintOrder={handlePrintOrder}
            />
          )}

          {dashboardTab === 'table' && (
            <OrderTable
              orders={filteredOrders}
              onOpenOrder={handleOpenOrder}
              onDeleteOrder={handleDeleteOrder}
              onDuplicateOrder={handleDuplicateOrder}
              onPrintOrder={handlePrintOrder}
              onUpdateStatus={handleUpdateStatus}
            />
          )}

          {dashboardTab === 'results' && (
            <OrderResultsMatrix
              orders={filteredOrders}
              matrixMode={matrixMode}
              onOpenOrder={handleOpenOrder}
              onSelectUrgentFilter={() => {
                setStatusFilter('Under15Days');
                setDashboardTab('table');
              }}
            />
          )}

          {dashboardTab === 'calendar' && (
            <OrderCalendar orders={filteredOrders} onOpenOrder={handleOpenOrder} />
          )}
        </DropletView>
      </AnimatePresence>
    </div>
  );

  const appSurfaceClass =
    themeMode === 'dark'
      ? 'bg-[#0F1E31] text-[#E3E8EE]'
      : 'bg-[#E3E8EE] text-[#132338]';

  return (
    <div
      className={`min-h-screen relative overflow-x-clip antialiased transition-colors duration-300 ${appSurfaceClass} ${
        density === 'compact' ? 'text-xs' : 'text-sm'
      }`}
    >

      {/* Ambient Radial Mesh Backdrop — Azul Comando + Névoa de Aço + Âmbar Latão */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden no-print">
        <div
          className={`absolute -top-36 -left-24 w-[620px] h-[620px] rounded-full blur-[130px] transition-opacity duration-500 ${
            themeMode === 'dark' ? 'bg-[#1D3B60]/45 opacity-100' : 'bg-[#B7C7DB]/35 opacity-80'
          }`}
        />
        <div
          className={`absolute top-1/3 right-[-120px] w-[520px] h-[520px] rounded-full blur-[140px] transition-opacity duration-500 ${
            themeMode === 'dark' ? 'bg-[#E0A24A]/10 opacity-100' : 'bg-[#E0A24A]/15 opacity-75'
          }`}
        />
        <div
          className={`absolute -bottom-32 left-1/3 w-[560px] h-[560px] rounded-full blur-[140px] transition-opacity duration-500 ${
            themeMode === 'dark' ? 'bg-[#183150]/45 opacity-100' : 'bg-[#CED8E5]/45 opacity-75'
          }`}
        />
      </div>

      {/* Autocomplete Datalist */}
      <datalist id="catalogDatalist">
        {catalog.map(item => (
          <option key={item.code} value={item.code}>
            {item.code} - {item.name} ({item.category})
          </option>
        ))}
      </datalist>

      {/* Main Shell */}
      <div className="relative z-10 min-h-screen flex">
        {layoutMode === 'sidebar' && (
          <Sidebar
            orders={orders}
            catalogCount={catalog.length}
            currentView={currentView}
            dashboardTab={dashboardTab}
            statusFilter={statusFilter}
            isCollapsed={isSidebarCollapsed}
            themeMode={themeMode}
            layoutMode={layoutMode}
            density={density}
            fontMode={fontMode}
            gmailAlertCount={activeGmailAlert ? 1 : 0}
            isGmailConnected={Boolean(gmailUser)}
            userInitials={userInitials}
            onOpenGmailModal={() => setIsGmailModalOpen(true)}
            onToggleCollapse={() => setIsSidebarCollapsed(prev => !prev)}
            onSelectTab={setDashboardTab}
            onSelectStatusFilter={setStatusFilter}
            onOpenCatalog={() => setIsCatalogModalOpen(true)}
            onOpenNomenclature={() => setIsNomenclatureModalOpen(true)}
            onOpenNewOrder={handleOpenNewOrder}
            onImportOrdersExcel={handleImportOrdersExcel}
            onExportOrdersExcel={handleExportOrdersExcel}
            onDownloadOrdersTemplate={downloadOrdersTemplate}
            onExportJsonBackup={handleExportJsonBackup}
            onToggleTheme={toggleTheme}
            onToggleLayout={toggleLayout}
            onToggleDensity={toggleDensity}
            onCycleFont={cycleFontMode}
            onNavigateHome={() => setCurrentView('dashboard')}
          />
        )}

        <div className="flex-1 flex flex-col min-w-0 min-h-screen">
          {layoutMode === 'topbar' ? (
            <Header
              orders={orders}
              catalogCount={catalog.length}
              layoutMode={layoutMode}
              themeMode={themeMode}
              density={density}
              fontMode={fontMode}
              gmailAlertCount={activeGmailAlert ? 1 : 0}
              isGmailConnected={Boolean(gmailUser)}
              onOpenGmailModal={() => setIsGmailModalOpen(true)}
              onToggleLayout={toggleLayout}
              onToggleTheme={toggleTheme}
              onToggleDensity={toggleDensity}
              onCycleFont={cycleFontMode}
              onOpenCatalog={() => setIsCatalogModalOpen(true)}
              onOpenNomenclature={() => setIsNomenclatureModalOpen(true)}
              onOpenNewOrder={handleOpenNewOrder}
              onImportOrdersExcel={handleImportOrdersExcel}
              onExportOrdersExcel={handleExportOrdersExcel}
              onExportJsonBackup={handleExportJsonBackup}
              onDownloadOrdersTemplate={downloadOrdersTemplate}
              onNavigateHome={() => setCurrentView('dashboard')}
            />
          ) : (
            /* Sleek Glass Top Utility Bar matching Screenshots 1-3 */
            <header
              className={`h-16 px-4 sm:px-6 border-b flex items-center justify-between gap-4 no-print sticky top-0 z-20 backdrop-blur-2xl ${
                themeMode === 'dark'
                  ? 'bg-[#0D1A2B]/80 border-[#E3E8EE]/[0.1] text-[#E3E8EE]'
                  : 'bg-[#F3F5F8]/85 border-[#132338]/12 text-[#132338]'
              }`}
            >
              {/* Left: Breadcrumb + Search Input */}
              <div className="flex items-center gap-4 min-w-0 flex-1">
                <div className="hidden md:flex items-center gap-1.5 text-xs text-[#132338]/60 dark:text-[#9AA9BD] shrink-0">
                  <button
                    type="button"
                    onClick={() => setCurrentView('dashboard')}
                    className="hover:text-[#132338] dark:hover:text-white transition cursor-pointer"
                  >
                    Termoprol
                  </button>
                  <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                  <span className="hover:text-[#132338] dark:hover:text-white transition">
                    Produção
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                  <span className="font-semibold text-[#132338] dark:text-[#E0A24A]">
                    {currentView === 'detail'
                      ? activeOrder?.orderNumber || 'Pedido'
                      : tabLabels[dashboardTab]}
                  </span>
                </div>

                {/* Frosted Search Input with ⌘K hint */}
                {currentView === 'dashboard' && (
                  <div className="relative w-full max-w-xs sm:max-w-sm">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#132338]/50 dark:text-[#9AA9BD]" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchTerm}
                      onChange={e => setSearchTerm(e.target.value)}
                      placeholder="Buscar PV, cliente, máquina..."
                      className="w-full pl-8 pr-12 py-1.5 rounded-xl text-xs font-medium bg-white/85 dark:bg-white/[0.05] border border-[#132338]/15 dark:border-[#E3E8EE]/[0.12] text-[#132338] dark:text-white placeholder:text-[#132338]/45 dark:placeholder:text-[#8E9EB2] focus:outline-none focus:ring-2 focus:ring-[#E0A24A]/70 transition"
                    />
                    {searchTerm ? (
                      <button
                        type="button"
                        onClick={() => setSearchTerm('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#132338]/50 hover:text-[#132338] dark:hover:text-white cursor-pointer"
                      >
                        ×
                      </button>
                    ) : (
                      <kbd className="hidden sm:inline-block absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-mono rounded bg-[#E3E8EE] dark:bg-white/[0.08] text-[#132338]/75 dark:text-[#B4C1D1] border border-[#132338]/15 dark:border-white/10">
                        ⌘K
                      </kbd>
                    )}
                  </div>
                )}
              </div>

              {/* Right Utility Controls */}
              <div className="flex items-center gap-2 shrink-0">
                {/* Gmail Live Status Pill */}
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={() => setIsGmailModalOpen(true)}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-full border transition flex items-center gap-1.5 cursor-pointer ${
                    activeGmailAlert
                      ? 'bg-red-600 hover:bg-red-500 text-white border-red-400 animate-pulse'
                      : gmailUser
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20'
                        : themeMode === 'dark'
                          ? 'bg-white/[0.05] text-[#E3E8EE] border-white/10 hover:bg-white/10'
                          : 'bg-[#E3E8EE] text-[#132338] border-[#132338]/15 hover:bg-[#D5DDE7]'
                  }`}
                  title="Monitor de E-mails Gmail"
                >
                  {gmailUser && !activeGmailAlert ? (
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  ) : (
                    <motion.span
                      animate={activeGmailAlert ? { rotate: [0, -14, 14, -10, 0] } : undefined}
                      transition={{ duration: 0.8, repeat: Infinity, repeatDelay: 1 }}
                      className="inline-flex"
                    >
                      <Mail className="w-3.5 h-3.5 text-red-500" />
                    </motion.span>
                  )}
                  <span className="hidden sm:inline">
                    {activeGmailAlert ? 'Novo E-mail!' : gmailUser ? 'Live' : 'Gmail'}
                  </span>
                </motion.button>

                {/* Sun / Moon Theme Toggle */}
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.08, rotate: 20 }}
                  whileTap={{ scale: 0.88 }}
                  onClick={toggleTheme}
                  className={`p-2 rounded-xl border transition cursor-pointer ${
                    themeMode === 'dark'
                      ? 'bg-white/[0.05] hover:bg-white/[0.1] text-[#E0A24A] border-white/10'
                      : 'bg-[#E0A24A]/25 hover:bg-[#E0A24A]/40 text-[#132338] border-[#E0A24A]/50'
                  }`}
                  title={
                    themeMode === 'dark'
                      ? 'Ativar Layout Claro (Névoa de Aço)'
                      : 'Ativar Azul Comando (Escuro)'
                  }
                >
                  {themeMode === 'dark' ? (
                    <Sun className="w-4 h-4" />
                  ) : (
                    <Moon className="w-4 h-4" />
                  )}
                </motion.button>

                {/* Font Readability Switcher */}
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={cycleFontMode}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold transition cursor-pointer ${
                    themeMode === 'dark'
                      ? 'bg-white/[0.05] hover:bg-white/[0.1] text-[#E3E8EE] border-white/10'
                      : 'bg-white/85 hover:bg-[#E3E8EE] text-[#132338] border-[#132338]/15'
                  }`}
                  title="Alternar Fonte de Leitura (Jakarta / DM Sans / IBM Plex)"
                >
                  <Type className="w-3.5 h-3.5 text-[#9E6614] dark:text-[#E0A24A]" />
                  <span className="hidden sm:inline">{fontMode === 'jakarta' ? 'Jakarta' : fontMode === 'dmsans' ? 'DM Sans' : 'IBM Plex'}</span>
                </motion.button>

                {/* Urgent Deadlines Bell */}
                <motion.button
                  type="button"
                  whileHover={{ rotate: [0, -14, 14, -8, 0] }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => {
                    setCurrentView('dashboard');
                    setStatusFilter(prev => (prev === 'Under15Days' ? 'ALL' : 'Under15Days'));
                  }}
                  className={`relative p-2 rounded-xl border transition cursor-pointer ${
                    statusFilter === 'Under15Days'
                      ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-400/50'
                      : themeMode === 'dark'
                        ? 'bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 border-white/10'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200'
                  }`}
                  title="Filtrar alertas (< 15 dias / atrasados)"
                >
                  <Bell className="w-4 h-4" />
                  {urgentBellCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#E0A24A] text-[#132338] text-[10px] font-mono font-bold flex items-center justify-center shadow-sm">
                      {urgentBellCount}
                    </span>
                  )}
                </motion.button>

                {/* Layout Switcher */}
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={toggleLayout}
                  className={`hidden sm:flex p-2 rounded-xl border transition cursor-pointer ${
                    themeMode === 'dark'
                      ? 'bg-[#132338]/75 hover:bg-[#132338] text-[#E3E8EE] border-[#E3E8EE]/12'
                      : 'bg-[#E3E8EE]/85 hover:bg-[#D5DEE8] text-[#132338] border-[#132338]/12'
                  }`}
                  title="Alternar para Cabeçalho Superior"
                >
                  <LayoutGrid className="w-4 h-4" />
                </motion.button>

                {/* Compact "+ Novo" Topbar Button */}
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={handleOpenNewOrder}
                  className="px-3 py-1.5 text-xs font-bold bg-[#E0A24A] hover:bg-[#EBB364] text-[#132338] rounded-xl shadow-[0_6px_20px_-6px_rgba(224,162,74,0.65)] transition flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Novo</span>
                </motion.button>

                {/* User Initials Circle */}
                <button
                  type="button"
                  onClick={() => setIsGmailModalOpen(true)}
                  className="relative hidden sm:flex cursor-pointer"
                  title={gmailUser?.email || 'Conta Termoprol'}
                >
                  <div className="w-8 h-8 rounded-full bg-[#132338] dark:bg-[#E3E8EE]/15 text-[#E0A24A] dark:text-[#E3E8EE] text-[11px] font-bold flex items-center justify-center border border-[#132338]/20 dark:border-[#E3E8EE]/20">
                    {userInitials}
                  </div>
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ${
                      themeMode === 'dark' ? 'ring-[#0F1E31]' : 'ring-[#F3F5F8]'
                    } ${gmailUser ? 'bg-emerald-400' : 'bg-slate-400'}`}
                  />
                </button>
              </div>
            </header>
          )}

          {/* Main Content Area */}
          <main className="flex-grow p-3 sm:p-5 lg:px-6 w-full max-w-full min-w-0">
            {currentView === 'dashboard' && layoutMode === 'topbar' && (
              <div className="mb-4 max-w-md no-print">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    placeholder="Buscar PV, cliente, máquina... (⌘K)"
                    className="w-full pl-8 pr-8 py-2 rounded-xl text-xs font-medium bg-[#F3F5F8]/90 dark:bg-[#132338]/75 border border-[#132338]/15 dark:border-[#E3E8EE]/15 text-[#132338] dark:text-[#E3E8EE] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#E0A24A]/65"
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => setSearchTerm('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>
            )}

            <AnimatePresence mode="wait">
              {currentView === 'dashboard' ? (
                <DropletView key="dashboard-view">
                  {renderDashboardContent()}
                </DropletView>
              ) : (
                activeOrder && (
                  <DropletView key={`detail-${activeOrder.id}`}>
                    <OrderDetailView
                      order={activeOrder}
                      catalog={catalog}
                      onBack={() => {
                        setCurrentView('dashboard');
                      }}
                      onSaveOrder={handleSaveOrder}
                      onOpenCatalog={() => setIsCatalogModalOpen(true)}
                      onSaveItemToCatalog={handleSaveItemToCatalog}
                      onPrintOrder={handlePrintOrder}
                      onShowToast={showToast}
                    />
                  </DropletView>
                )
              )}
            </AnimatePresence>
          </main>
        </div>
      </div>

      {/* Printable Sheet */}
      {(orderToPrint || activeOrder) && (
        <PrintProductionSheet
          order={orderToPrint || activeOrder!}
          isOpen={isPrintModalOpen}
          onClose={() => {
            setIsPrintModalOpen(false);
            setOrderToPrint(null);
          }}
          onShowToast={showToast}
        />
      )}

      {/* Catalog Modal */}
      <CatalogModal
        isOpen={isCatalogModalOpen}
        catalog={catalog}
        onClose={() => setIsCatalogModalOpen(false)}
        onUpdateCatalog={setCatalog}
        onShowToast={showToast}
      />

      {/* Nomenclature Consultation Modal */}
      {isNomenclatureModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0F1E31]/70 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
          <div className="bg-[#F3F5F8] dark:bg-[#132338] border border-[#132338]/15 dark:border-[#E3E8EE]/15 max-w-5xl w-full max-h-[92vh] flex flex-col rounded-2xl shadow-2xl overflow-hidden text-[#132338] dark:text-[#E3E8EE]">
            <div className="px-5 py-4 bg-[#E3E8EE]/90 dark:bg-[#0D1A2B] border-b border-[#132338]/12 dark:border-[#E3E8EE]/12 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-[#132338] dark:bg-[#E0A24A]/15 text-[#E0A24A] rounded-xl border border-[#E0A24A]/30">
                  <Sliders className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-[#132338] dark:text-white flex items-center gap-2">
                    <span>Consulta de Nomenclaturas Termoprol</span>
                    <span className="text-[10px] bg-[#E0A24A]/20 text-[#9E6614] dark:text-[#E0A24A] border border-[#E0A24A]/40 px-2 py-0.5 rounded-full font-mono font-bold">
                      Linha T (Rev-12) &amp; QC/QF (Rev-07)
                    </span>
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-[#B4C1D1]">
                    Consulte o significado de cada sigla do modelo da máquina ou do quadro de comando
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsNomenclatureModalOpen(false)}
                className="p-1.5 text-slate-500 dark:text-[#B4C1D1] hover:text-[#132338] dark:hover:text-white hover:bg-[#132338]/10 dark:hover:bg-white/10 rounded-lg transition text-base font-bold cursor-pointer"
                title="Fechar Consulta"
              >
                ✕
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto flex-1">
              <NomenclatureDecoder hideHeader={true} />
            </div>
          </div>
        </div>
      )}

      {/* New Order Modal */}
      <NewOrderModal
        isOpen={isNewOrderModalOpen}
        onClose={() => {
          setIsNewOrderModalOpen(false);
          setNewOrderInitialData(null);
        }}
        onCreateOrder={handleCreateOrder}
        initialData={newOrderInitialData}
      />

      {/* Modal Confirmation for Order Deletion */}
      {orderToDelete && (
        <div className="fixed inset-0 z-50 bg-[#0F1E31]/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#F3F5F8] dark:bg-[#132338] rounded-2xl max-w-md w-full p-6 shadow-2xl border border-[#132338]/15 dark:border-[#E3E8EE]/15">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400 mb-3">
              <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-500/15 flex items-center justify-center flex-shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-base font-bold text-slate-900 dark:text-white">
                  Excluir Pedido?
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Esta ação não pode ser desfeita
                </p>
              </div>
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-300 mb-6 leading-relaxed">
              Tem certeza de que deseja excluir o pedido{' '}
              <strong className="text-slate-900 dark:text-white font-bold">
                {orderToDelete.orderNumber}
              </strong>{' '}
              ({orderToDelete.customer})? Todos os ambientes, máquinas e apontamentos deste pedido
              serão removidos.
            </p>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setOrderToDelete(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 rounded-xl transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmDeleteOrder}
                className="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-500 rounded-xl transition flex items-center gap-1.5 shadow-sm shadow-red-500/20 active:scale-95 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Sim, Excluir Pedido</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Persistent Visual Alert Banner when an email from registered sender arrives */}
      {activeGmailAlert && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-full max-w-3xl px-4">
          <div className="bg-gradient-to-r from-red-600 via-amber-600 to-red-700 text-white p-4 rounded-2xl shadow-2xl border-2 border-amber-300 ring-4 ring-red-500/30 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center font-bold text-white shrink-0 shadow-inner mt-0.5">
                <AlertTriangle className="w-6 h-6 text-amber-200 animate-bounce" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-black uppercase tracking-wider bg-white/20 px-2.5 py-0.5 rounded-full text-white">
                    E-mail de Remetente Cadastrado!
                  </span>
                  <span className="text-xs text-amber-100 font-semibold truncate max-w-[220px]">
                    {activeGmailAlert.sender}
                  </span>
                </div>
                <p className="text-xs font-bold text-white mt-1 line-clamp-1">
                  {activeGmailAlert.subject}
                </p>

                {activeGmailAlert.parsedOrder && (
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                    <span className="px-2 py-0.5 rounded-md bg-white/25 text-white text-[10px] font-extrabold shadow-xs">
                      PV: {activeGmailAlert.parsedOrder.orderNumber}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-white/20 text-white text-[10px] font-semibold truncate max-w-[150px]">
                      {activeGmailAlert.parsedOrder.customer}
                    </span>
                    {activeGmailAlert.parsedOrder.deliveryDate && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-300 text-slate-950 text-[10px] font-black shadow-xs">
                        Embarque:{' '}
                        {activeGmailAlert.parsedOrder.formattedDeliveryDate ||
                          activeGmailAlert.parsedOrder.deliveryDate}
                      </span>
                    )}
                  </div>
                )}

                <p className="text-[11px] text-amber-100/90 italic line-clamp-1 mt-1">
                  "{activeGmailAlert.snippet}"
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
              {activeGmailAlert.parsedOrder && (
                <button
                  type="button"
                  onClick={() =>
                    handleStartOrderFromEmail(activeGmailAlert.parsedOrder!, activeGmailAlert)
                  }
                  className="px-3.5 py-2 text-xs font-black bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-xl transition shadow-lg flex items-center gap-1.5 active:scale-95 cursor-pointer ring-2 ring-white/50"
                  title="Iniciar preenchimento do Pedido de Venda com PV, Cliente e Prazo de Embarque deste e-mail"
                >
                  <Plus className="w-4 h-4 stroke-[3]" />
                  <span>Iniciar Pedido</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsGmailModalOpen(true)}
                className="px-3 py-2 text-xs font-semibold bg-white/20 hover:bg-white/30 text-white rounded-xl transition cursor-pointer"
              >
                Ver
              </button>
              <button
                type="button"
                onClick={() => handleAcknowledgeGmailAlert(activeGmailAlert.id)}
                className="px-3.5 py-2 bg-white text-red-900 hover:bg-red-50 font-black text-xs rounded-xl shadow-lg transition flex items-center gap-1.5 active:scale-95 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>PARAR</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Gmail Integration & Registered Senders Modal */}
      <GmailAlertModal
        isOpen={isGmailModalOpen}
        onClose={() => setIsGmailModalOpen(false)}
        user={gmailUser}
        onUserChange={setGmailUser}
        activeAlert={activeGmailAlert}
        onAcknowledgeAlert={handleAcknowledgeGmailAlert}
        onStartOrderFromEmail={handleStartOrderFromEmail}
        onShowToast={showToast}
      />

      {/* Toast Notifications */}
      <Toast toasts={toasts} onDismiss={handleDismissToast} />
    </div>
  );
}
