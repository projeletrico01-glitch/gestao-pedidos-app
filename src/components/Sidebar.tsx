import React, { useRef } from 'react';
import { motion } from 'motion/react';
import {
  ListOrdered,
  Columns3,
  Calendar,
  BarChart3,
  Layers,
  Clock,
  CheckCircle2,
  Truck,
  AlertTriangle,
  Plus,
  BookMarked,
  FileSpreadsheet,
  Download,
  FileDown,
  LayoutGrid,
  Sun,
  Moon,
  Sliders,
  PanelLeftClose,
  PanelLeft,
  Mail,
  Type
} from 'lucide-react';
import { Order, ViewMode, FontMode } from '../types';
import { calculateRemainingDays } from '../utils/excel';
import { TermoprolLogo } from './TermoprolLogo';

interface SidebarProps {
  orders: Order[];
  catalogCount: number;
  currentView: 'dashboard' | 'detail';
  dashboardTab: ViewMode;
  statusFilter: string;
  isCollapsed: boolean;
  themeMode?: 'light' | 'dark';
  layoutMode?: 'sidebar' | 'topbar';
  density?: 'comfortable' | 'compact';
  fontMode?: FontMode;
  gmailAlertCount?: number;
  isGmailConnected?: boolean;
  userInitials?: string;
  onOpenGmailModal?: () => void;
  onToggleCollapse: () => void;
  onSelectTab: (tab: ViewMode) => void;
  onSelectStatusFilter: (status: string) => void;
  onOpenCatalog: () => void;
  onOpenNomenclature?: () => void;
  onOpenNewOrder: () => void;
  onImportOrdersExcel: (file: File) => void;
  onExportOrdersExcel: () => void;
  onDownloadOrdersTemplate: () => void;
  onExportJsonBackup: () => void;
  onToggleTheme: (e?: React.MouseEvent) => void;
  onToggleLayout: (e?: React.MouseEvent) => void;
  onToggleDensity: () => void;
  onCycleFont?: () => void;
  onNavigateHome: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  orders,
  catalogCount,
  currentView,
  dashboardTab,
  statusFilter,
  isCollapsed,
  themeMode = 'dark',
  layoutMode = 'sidebar',
  density = 'comfortable',
  fontMode = 'jakarta',
  gmailAlertCount = 0,
  isGmailConnected = false,
  userInitials = 'TP',
  onOpenGmailModal,
  onToggleCollapse,
  onSelectTab,
  onSelectStatusFilter,
  onOpenCatalog,
  onOpenNomenclature,
  onOpenNewOrder,
  onImportOrdersExcel,
  onExportOrdersExcel,
  onDownloadOrdersTemplate,
  onExportJsonBackup,
  onToggleTheme,
  onToggleLayout,
  onToggleDensity,
  onCycleFont,
  onNavigateHome
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isDark = themeMode === 'dark';

  const totalOrders = orders.length;
  const pendingOrders = orders.filter(o => o.status === 'Pendente').length;
  const inProgressOrders = orders.filter(
    o => o.status === 'Em Andamento' || (o.status as any) === 'Pronto'
  ).length;
  const deliveredOrders = orders.filter(o => o.status === 'Entregue').length;
  const overdueOrders = orders.filter(
    o => calculateRemainingDays(o.deliveryDate, o.status).isOverdue
  ).length;
  const under15DaysOrders = orders.filter(
    o => calculateRemainingDays(o.deliveryDate, o.status).isUnder15Days
  ).length;

  const completionPercent = totalOrders > 0 ? Math.round((deliveredOrders / totalOrders) * 100) : 0;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportOrdersExcel(file);
      e.target.value = '';
    }
  };

  const activeNavClass = isDark
    ? 'bg-[#E0A24A]/15 text-[#E0A24A] border border-[#E0A24A]/40 shadow-[0_0_18px_-4px_rgba(224,162,74,0.35)]'
    : 'bg-[#132338] text-[#E0A24A] border border-[#132338] shadow-xs';

  const idleNavClass = isDark
    ? 'text-[#B4C1D1] hover:text-white hover:bg-white/[0.06] border border-transparent'
    : 'text-[#132338]/80 hover:text-[#132338] hover:bg-[#132338]/[0.06] border border-transparent';

  return (
    <aside
      className={`no-print flex-shrink-0 transition-all duration-300 ease-out border-r z-30 flex flex-col backdrop-blur-2xl h-screen sticky top-0 ${
        isDark
          ? 'bg-[#0D1A2B]/85 border-[#E3E8EE]/[0.1] text-[#E3E8EE]'
          : 'bg-[#F3F5F8]/90 border-[#132338]/12 text-[#132338] shadow-xs'
      } ${isCollapsed ? 'w-[68px]' : 'w-64'}`}
    >
      {/* Top Brand + Collapse Control */}
      <div
        className={`flex flex-col items-center pt-3.5 pb-2.5 px-2.5 border-b ${
          isDark ? 'border-[#E3E8EE]/[0.09]' : 'border-[#132338]/10'
        }`}
      >
        {isCollapsed ? (
          <>
            <button
              type="button"
              onClick={onNavigateHome}
              title="Termoprol · Início"
              className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#E0A24A] to-[#C8882F] text-[#132338] flex items-center justify-center shadow-[0_0_24px_-4px_rgba(224,162,74,0.55)] hover:brightness-110 transition cursor-pointer"
            >
              <TermoprolLogo variant="icon" theme="dark" size="sm" />
            </button>
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Expandir barra lateral"
              className={`mt-2.5 p-1.5 rounded-lg transition cursor-pointer ${
                isDark
                  ? 'text-[#B4C1D1] hover:text-white hover:bg-white/[0.07]'
                  : 'text-[#132338]/70 hover:text-[#132338] hover:bg-[#132338]/10'
              }`}
            >
              <PanelLeft className="w-4 h-4" />
            </button>
          </>
        ) : (
          <div className="w-full flex items-center justify-between px-1.5 h-10">
            <div onClick={onNavigateHome} className="cursor-pointer flex items-center overflow-hidden">
              <TermoprolLogo variant="horizontal" theme={isDark ? 'dark' : 'light'} size="md" />
            </div>
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Recolher barra lateral"
              className={`p-1.5 rounded-lg transition cursor-pointer ${
                isDark
                  ? 'text-[#B4C1D1] hover:text-white hover:bg-white/[0.07]'
                  : 'text-[#132338]/70 hover:text-[#132338] hover:bg-[#132338]/10'
              }`}
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Main Scrollable Navigation */}
      <div className="flex-grow overflow-y-auto px-2.5 py-3 space-y-4">
        {/* Quick New Order when expanded */}
        {!isCollapsed && (
          <button
            type="button"
            onClick={onOpenNewOrder}
            className="w-full py-2.5 px-3 rounded-xl bg-[#E0A24A] hover:bg-[#EBB364] text-[#132338] font-bold text-xs transition shadow-[0_6px_22px_-6px_rgba(224,162,74,0.55)] flex items-center justify-center gap-2 active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Novo Pedido</span>
          </button>
        )}

        {/* Section 1: Dashboard Views */}
        <div>
          {!isCollapsed && (
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 block mb-1.5 text-slate-500 dark:text-slate-400">
              Visualizações
            </span>
          )}
          <div className="space-y-1">
            <motion.button
              type="button"
              whileHover={{ x: isCollapsed ? 0 : 2 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                onNavigateHome();
                onSelectTab('kanban');
              }}
              title="Quadro Kanban"
              className={`group w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                currentView === 'dashboard' && dashboardTab === 'kanban' ? activeNavClass : idleNavClass
              } ${isCollapsed ? 'justify-center px-0' : ''}`}
            >
              <motion.span className="inline-flex flex-shrink-0" whileHover={{ scale: 1.16, rotate: -6 }}>
                <Columns3 className="w-4 h-4" />
              </motion.span>
              {!isCollapsed && <span>Quadro</span>}
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ x: isCollapsed ? 0 : 2 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                onNavigateHome();
                onSelectTab('table');
              }}
              title="Tabela de Pedidos"
              className={`group w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                currentView === 'dashboard' && dashboardTab === 'table' ? activeNavClass : idleNavClass
              } ${isCollapsed ? 'justify-center px-0' : ''}`}
            >
              <motion.span className="inline-flex flex-shrink-0" whileHover={{ scale: 1.16 }}>
                <ListOrdered className="w-4 h-4" />
              </motion.span>
              {!isCollapsed && <span>Tabela</span>}
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ x: isCollapsed ? 0 : 2 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                onNavigateHome();
                onSelectTab('results');
              }}
              title="Resultados & Matriz de Etapas"
              className={`group w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                currentView === 'dashboard' && dashboardTab === 'results' ? activeNavClass : idleNavClass
              } ${isCollapsed ? 'justify-center px-0' : ''}`}
            >
              <motion.span className="inline-flex flex-shrink-0" whileHover={{ scale: 1.16, y: -1 }}>
                <BarChart3 className="w-4 h-4" />
              </motion.span>
              {!isCollapsed && <span>Resultados</span>}
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ x: isCollapsed ? 0 : 2 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                onNavigateHome();
                onSelectTab('calendar');
              }}
              title="Agenda de Entregas"
              className={`group w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                currentView === 'dashboard' && dashboardTab === 'calendar' ? activeNavClass : idleNavClass
              } ${isCollapsed ? 'justify-center px-0' : ''}`}
            >
              <motion.span className="inline-flex flex-shrink-0" whileHover={{ scale: 1.16, rotate: 6 }}>
                <Calendar className="w-4 h-4" />
              </motion.span>
              {!isCollapsed && <span>Agenda</span>}
            </motion.button>
          </div>
        </div>

        <div className={`border-t ${isDark ? 'border-white/[0.07]' : 'border-slate-200/80'}`} />

        {/* Section 2: Quick Status Filters */}
        <div>
          {!isCollapsed && (
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 block mb-1.5 text-slate-500 dark:text-slate-400">
              Status e Prazos
            </span>
          )}
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => {
                onNavigateHome();
                onSelectStatusFilter('ALL');
              }}
              title={`Todos (${totalOrders})`}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                statusFilter === 'ALL' ? activeNavClass : idleNavClass
              } ${isCollapsed ? 'justify-center px-0' : ''}`}
            >
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-blue-500 flex-shrink-0" />
                {!isCollapsed && <span>Todos</span>}
              </div>
              {!isCollapsed && <span className="text-[11px] font-mono tabular-nums opacity-80">{totalOrders}</span>}
            </button>

            <button
              type="button"
              onClick={() => {
                onNavigateHome();
                onSelectStatusFilter('Pendente');
              }}
              title={`Pendentes (${pendingOrders})`}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                statusFilter === 'Pendente'
                  ? 'bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30'
                  : idleNavClass
              } ${isCollapsed ? 'justify-center px-0' : ''}`}
            >
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-red-500 flex-shrink-0" />
                {!isCollapsed && <span>Pendentes</span>}
              </div>
              {!isCollapsed && <span className="text-[11px] font-mono tabular-nums opacity-80">{pendingOrders}</span>}
            </button>

            <button
              type="button"
              onClick={() => {
                onNavigateHome();
                onSelectStatusFilter('Em Andamento');
              }}
              title={`Em Andamento (${inProgressOrders})`}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                statusFilter === 'Em Andamento' || statusFilter === 'Pronto'
                  ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30'
                  : idleNavClass
              } ${isCollapsed ? 'justify-center px-0' : ''}`}
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-amber-500 flex-shrink-0" />
                {!isCollapsed && <span>Em Andamento</span>}
              </div>
              {!isCollapsed && <span className="text-[11px] font-mono tabular-nums opacity-80">{inProgressOrders}</span>}
            </button>

            <button
              type="button"
              onClick={() => {
                onNavigateHome();
                onSelectStatusFilter('Entregue');
              }}
              title={`Entregues (${deliveredOrders})`}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                statusFilter === 'Entregue'
                  ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30'
                  : idleNavClass
              } ${isCollapsed ? 'justify-center px-0' : ''}`}
            >
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                {!isCollapsed && <span>Entregues</span>}
              </div>
              {!isCollapsed && <span className="text-[11px] font-mono tabular-nums opacity-80">{deliveredOrders}</span>}
            </button>

            {under15DaysOrders > 0 && (
              <button
                type="button"
                onClick={() => {
                  onNavigateHome();
                  onSelectStatusFilter('Under15Days');
                }}
                title={`Prazo Inferior a 15 Dias (${under15DaysOrders})`}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer relative ${
                  statusFilter === 'Under15Days'
                    ? 'bg-amber-500/20 text-amber-800 dark:text-amber-200 border border-amber-400/50'
                    : 'text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 border border-transparent'
                } ${isCollapsed ? 'justify-center px-0' : ''}`}
              >
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500 animate-pulse flex-shrink-0" />
                  {!isCollapsed && <span>&lt; 15 Dias</span>}
                </div>
                {!isCollapsed ? (
                  <span className="text-[11px] font-mono tabular-nums">{under15DaysOrders}</span>
                ) : (
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-amber-400" />
                )}
              </button>
            )}

            {overdueOrders > 0 && (
              <button
                type="button"
                onClick={() => {
                  onNavigateHome();
                  onSelectStatusFilter('Atrasado');
                }}
                title={`Pedidos Atrasados (${overdueOrders})`}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer relative ${
                  statusFilter === 'Atrasado'
                    ? 'bg-red-500/20 text-red-700 dark:text-red-200 border border-red-400/50'
                    : 'text-red-700 dark:text-red-300 hover:bg-red-500/10 border border-transparent'
                } ${isCollapsed ? 'justify-center px-0' : ''}`}
              >
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-500 flex-shrink-0" />
                  {!isCollapsed && <span>Atrasados</span>}
                </div>
                {!isCollapsed ? (
                  <span className="text-[11px] font-mono tabular-nums">{overdueOrders}</span>
                ) : (
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-red-500" />
                )}
              </button>
            )}
          </div>
        </div>

        <div className={`border-t ${isDark ? 'border-white/[0.07]' : 'border-slate-200/80'}`} />

        {/* Section 3: Tools & Integrations */}
        <div>
          {!isCollapsed && (
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 block mb-1.5 text-slate-500 dark:text-slate-400">
              Integrações & Dados
            </span>
          )}
          <div className="space-y-1">
            {onOpenGmailModal && (
              <button
                type="button"
                onClick={onOpenGmailModal}
                title="Monitor Gmail"
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer relative ${
                  gmailAlertCount > 0
                    ? 'bg-red-600 text-white animate-pulse shadow-md shadow-red-600/30'
                    : idleNavClass
                } ${isCollapsed ? 'justify-center px-0' : ''}`}
              >
                <div className="flex items-center gap-2">
                  <Mail className={`w-4 h-4 flex-shrink-0 ${gmailAlertCount > 0 ? 'text-white' : 'text-red-500'}`} />
                  {!isCollapsed && <span>Monitor Gmail</span>}
                </div>
                {!isCollapsed && gmailAlertCount > 0 && (
                  <span className="text-[10px] font-bold px-1.5 rounded-full bg-white text-red-700">
                    {gmailAlertCount}
                  </span>
                )}
                {isCollapsed && (gmailAlertCount > 0 || isGmailConnected) && (
                  <span
                    className={`absolute top-1.5 right-1.5 w-2 h-2 rounded-full ${
                      gmailAlertCount > 0 ? 'bg-red-400 animate-ping' : 'bg-emerald-400'
                    }`}
                  />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onOpenCatalog}
              title={`Catálogo de Peças (${catalogCount})`}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${idleNavClass} ${
                isCollapsed ? 'justify-center px-0' : ''
              }`}
            >
              <div className="flex items-center gap-2">
                <BookMarked className="w-4 h-4 text-amber-500 flex-shrink-0" />
                {!isCollapsed && <span>Catálogo</span>}
              </div>
              {!isCollapsed && (
                <span className="text-[11px] font-mono tabular-nums opacity-75">{catalogCount}</span>
              )}
            </button>

            {onOpenNomenclature && (
              <button
                type="button"
                onClick={onOpenNomenclature}
                title="Nomenclaturas Termoprol"
                className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${idleNavClass} ${
                  isCollapsed ? 'justify-center px-0' : ''
                }`}
              >
                <Sliders className="w-4 h-4 text-blue-500 flex-shrink-0" />
                {!isCollapsed && <span>Nomenclaturas</span>}
              </button>
            )}

            <input
              type="file"
              ref={fileInputRef}
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={handleFileChange}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Importar Excel (.xlsx)"
              className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${idleNavClass} ${
                isCollapsed ? 'justify-center px-0' : ''
              }`}
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-500 flex-shrink-0" />
              {!isCollapsed && <span>Importar Excel</span>}
            </button>

            <button
              type="button"
              onClick={onExportOrdersExcel}
              title="Exportar Excel (.xlsx)"
              className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${idleNavClass} ${
                isCollapsed ? 'justify-center px-0' : ''
              }`}
            >
              <Download className="w-4 h-4 text-slate-400 flex-shrink-0" />
              {!isCollapsed && <span>Exportar Excel</span>}
            </button>

            {!isCollapsed && (
              <>
                <button
                  type="button"
                  onClick={onDownloadOrdersTemplate}
                  className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${idleNavClass}`}
                >
                  <FileDown className="w-4 h-4 text-blue-500 flex-shrink-0" />
                  <span>Modelo de Planilha</span>
                </button>

                <button
                  type="button"
                  onClick={onExportJsonBackup}
                  className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${idleNavClass}`}
                >
                  <Download className="w-4 h-4 text-amber-500 flex-shrink-0" />
                  <span>Backup JSON</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Completion Progress Card when expanded */}
        {!isCollapsed && (
          <div className="glass-card rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#132338]/80 dark:text-[#C8D3E0]">
              <span>Conclusão Geral</span>
              <strong className="font-mono text-[#132338] dark:text-[#E0A24A] tabular-nums">
                {completionPercent}%
              </strong>
            </div>
            <div className="w-full rounded-full h-1.5 overflow-hidden bg-[#132338]/12 dark:bg-white/10">
              <div
                className="bg-gradient-to-r from-[#C8882F] to-[#E0A24A] h-1.5 rounded-full transition-all duration-500"
                style={{ width: `${completionPercent}%` }}
              />
            </div>
            <p className="text-[10px] text-[#132338]/65 dark:text-[#9AA9BD]">
              {deliveredOrders} de {totalOrders} pedidos entregues
            </p>
          </div>
        )}
      </div>

      {/* Bottom Controls & User Avatar */}
      <div
        className={`p-2.5 border-t flex flex-col gap-2 ${
          isDark ? 'border-white/[0.07]' : 'border-slate-200/80'
        }`}
      >
        {!isCollapsed ? (
          <>
            <div className="flex items-center justify-between gap-1.5">
              <button
                type="button"
                onClick={onToggleLayout}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-semibold transition cursor-pointer ${idleNavClass}`}
                title="Alternar para Layout Topbar"
              >
                <LayoutGrid className="w-3.5 h-3.5 text-blue-500" />
                <span>Topbar</span>
              </button>

              <button
                type="button"
                onClick={onToggleDensity}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-semibold transition cursor-pointer ${idleNavClass}`}
                title="Alternar densidade"
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>{density === 'compact' ? 'Compacto' : 'Padrão'}</span>
              </button>
            </div>

            {onCycleFont && (
              <button
                type="button"
                onClick={onCycleFont}
                className={`w-full flex items-center justify-between gap-1.5 py-1.5 px-2.5 rounded-lg text-[11px] font-semibold transition cursor-pointer ${idleNavClass}`}
                title="Trocar fonte para melhor leitura"
              >
                <span className="flex items-center gap-1.5">
                  <Type className="w-3.5 h-3.5 text-blue-500" />
                  <span>Fonte</span>
                </span>
                <span className="text-[10px] font-mono opacity-80">
                  {fontMode === 'dmsans' ? 'DM Sans' : fontMode === 'ibmplex' ? 'IBM Plex' : 'Jakarta'}
                </span>
              </button>
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2 min-w-0">
                <div className="relative shrink-0">
                  <div className="w-8 h-8 rounded-full bg-[#132338]/10 dark:bg-white/10 text-[#132338] dark:text-[#E3E8EE] text-xs font-bold flex items-center justify-center border border-[#132338]/15 dark:border-white/15">
                    {userInitials}
                  </div>
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ${
                      isDark ? 'ring-[#0D1A2B]' : 'ring-[#F3F5F8]'
                    } ${isGmailConnected ? 'bg-emerald-400' : 'bg-slate-400'}`}
                  />
                </div>
                <span className="text-xs font-semibold truncate text-[#132338] dark:text-[#E3E8EE]">
                  Termoprol
                </span>
              </div>

              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                whileHover={{ rotate: 18 }}
                onClick={e => onToggleTheme(e)}
                className={`p-1.5 rounded-lg border transition cursor-pointer ${
                  isDark
                    ? 'bg-white/[0.06] text-[#E0A24A] border-white/10 hover:bg-white/10'
                    : 'bg-[#E0A24A]/20 text-[#132338] border-[#E0A24A]/50 hover:bg-[#E0A24A]/35'
                }`}
                title={isDark ? 'Ativar Modo Claro (Névoa de Aço)' : 'Ativar Glass Escuro (Azul Comando)'}
              >
                {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              </motion.button>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center gap-2 py-1">
            {onCycleFont && (
              <button
                type="button"
                onClick={onCycleFont}
                title={`Fonte atual: ${fontMode === 'dmsans' ? 'DM Sans' : fontMode === 'ibmplex' ? 'IBM Plex' : 'Jakarta'} (clique para alternar)`}
                className={`p-2 rounded-xl transition cursor-pointer ${idleNavClass}`}
              >
                <Type className="w-4 h-4 text-[#9E6614] dark:text-[#E0A24A]" />
              </button>
            )}

            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              whileHover={{ rotate: 18 }}
              onClick={e => onToggleTheme(e)}
              title={isDark ? 'Ativar Modo Claro (Névoa de Aço)' : 'Ativar Glass Escuro (Azul Comando)'}
              className={`p-2 rounded-xl transition cursor-pointer ${idleNavClass}`}
            >
              {isDark ? (
                <Sun className="w-4 h-4 text-[#E0A24A]" />
              ) : (
                <Moon className="w-4 h-4 text-[#132338]" />
              )}
            </motion.button>

            <button
              type="button"
              onClick={onOpenGmailModal}
              title={isGmailConnected ? 'Conta Gmail Conectada' : 'Conectar Conta'}
              className="relative cursor-pointer"
            >
              <div className="w-8 h-8 rounded-full bg-[#132338]/10 dark:bg-white/15 text-[#132338] dark:text-[#E3E8EE] text-[11px] font-bold flex items-center justify-center border border-[#132338]/15 dark:border-white/15">
                {userInitials}
              </div>
              <span
                className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ${
                  isDark ? 'ring-[#0D1A2B]' : 'ring-[#F3F5F8]'
                } ${isGmailConnected ? 'bg-emerald-400' : 'bg-slate-400'}`}
              />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};
