import React, { useRef } from 'react';
import { motion } from 'motion/react';
import {
  BookMarked,
  FileSpreadsheet,
  Download,
  Plus,
  Layers,
  CheckCircle2,
  Clock,
  Truck,
  AlertTriangle,
  FileDown,
  LayoutGrid,
  Sun,
  Moon,
  Sliders,
  Mail,
  Type
} from 'lucide-react';
import { Order, FontMode } from '../types';
import { calculateRemainingDays } from '../utils/excel';
import { TermoprolLogo } from './TermoprolLogo';

interface HeaderProps {
  orders: Order[];
  catalogCount: number;
  layoutMode?: 'sidebar' | 'topbar';
  themeMode?: 'light' | 'dark';
  density?: 'comfortable' | 'compact';
  fontMode?: FontMode;
  gmailAlertCount?: number;
  isGmailConnected?: boolean;
  onOpenGmailModal?: () => void;
  onToggleLayout?: (e?: React.MouseEvent) => void;
  onToggleTheme?: (e?: React.MouseEvent) => void;
  onToggleDensity?: () => void;
  onCycleFont?: () => void;
  onOpenCatalog: () => void;
  onOpenNomenclature?: () => void;
  onOpenNewOrder: () => void;
  onImportOrdersExcel: (file: File) => void;
  onExportOrdersExcel: () => void;
  onExportJsonBackup: () => void;
  onDownloadOrdersTemplate: () => void;
  onNavigateHome: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  orders,
  catalogCount,
  themeMode = 'dark',
  fontMode = 'jakarta',
  gmailAlertCount = 0,
  isGmailConnected = false,
  onOpenGmailModal,
  onToggleLayout,
  onToggleTheme,
  onCycleFont,
  onOpenCatalog,
  onOpenNomenclature,
  onOpenNewOrder,
  onImportOrdersExcel,
  onExportOrdersExcel,
  onExportJsonBackup,
  onDownloadOrdersTemplate,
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

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportOrdersExcel(file);
      e.target.value = '';
    }
  };

  return (
    <header
      className={`sticky top-0 z-30 no-print border-b backdrop-blur-2xl transition-colors ${
        isDark
          ? 'bg-[#0D1A2B]/85 text-[#E3E8EE] border-[#E3E8EE]/[0.1]'
          : 'bg-[#F3F5F8]/90 text-[#132338] border-[#132338]/12 shadow-xs'
      }`}
    >
      <div className="max-w-full mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-3">
          {/* Logo & Brand */}
          <div
            onClick={onNavigateHome}
            className="flex items-center gap-3 cursor-pointer group select-none flex-shrink-0"
          >
            <TermoprolLogo variant="horizontal" theme={isDark ? 'dark' : 'light'} size="md" />
          </div>

          {/* Quick Metrics Strip */}
          <div
            className={`hidden xl:flex items-center gap-2.5 px-3.5 py-1.5 rounded-xl border text-xs tabular-nums ${
              isDark
                ? 'bg-white/[0.04] border-[#E3E8EE]/[0.1] text-[#C8D3E0]'
                : 'bg-[#E3E8EE]/75 border-[#132338]/12 text-[#132338]'
            }`}
          >
            <div className="flex items-center gap-1.5 font-semibold" title="Total de Pedidos">
              <Layers className="w-3.5 h-3.5 text-[#9E6614] dark:text-[#E0A24A]" />
              <span>
                Total: <strong className="font-mono">{totalOrders}</strong>
              </span>
            </div>
            <span className="opacity-30">·</span>
            <div className="flex items-center gap-1.5 font-semibold text-red-600 dark:text-red-300">
              <Clock className="w-3.5 h-3.5" />
              <span>
                Pendentes: <strong className="font-mono">{pendingOrders}</strong>
              </span>
            </div>
            <span className="opacity-30">·</span>
            <div className="flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-300">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>
                Andamento: <strong className="font-mono">{inProgressOrders}</strong>
              </span>
            </div>
            <span className="opacity-30">·</span>
            <div className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
              <Truck className="w-3.5 h-3.5" />
              <span>
                Entregues: <strong className="font-mono">{deliveredOrders}</strong>
              </span>
            </div>
            {under15DaysOrders > 0 && (
              <>
                <span className="opacity-30">·</span>
                <div className="flex items-center gap-1 font-bold text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="w-3.5 h-3.5 animate-pulse" />
                  <span>&lt;15d: {under15DaysOrders}</span>
                </div>
              </>
            )}
            {overdueOrders > 0 && (
              <>
                <span className="opacity-30">·</span>
                <div className="flex items-center gap-1 font-bold text-red-600 dark:text-red-300">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Atraso: {overdueOrders}</span>
                </div>
              </>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2">
            {onOpenGmailModal && (
              <button
                type="button"
                onClick={onOpenGmailModal}
                className={`px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-xl transition border flex items-center gap-1.5 cursor-pointer ${
                  gmailAlertCount > 0
                    ? 'bg-red-600 hover:bg-red-500 text-white border-red-400 animate-pulse'
                    : isGmailConnected
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                      : isDark
                        ? 'bg-white/[0.05] hover:bg-white/[0.09] text-slate-200 border-white/10'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-900 border-slate-200'
                }`}
                title="Monitor de E-mails do Gmail"
              >
                {isGmailConnected && gmailAlertCount === 0 ? (
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                ) : (
                  <Mail className="w-3.5 h-3.5" />
                )}
                <span className="hidden md:inline">
                  {gmailAlertCount > 0 ? `Alerta (${gmailAlertCount})` : isGmailConnected ? 'Live' : 'Gmail'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenCatalog}
              className={`px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-xl transition border flex items-center gap-1.5 cursor-pointer ${
                isDark
                  ? 'bg-white/[0.05] hover:bg-white/[0.09] text-amber-300 border-white/10'
                  : 'bg-slate-100 hover:bg-amber-50 text-slate-900 border-slate-200'
              }`}
              title="Catálogo de Peças"
            >
              <BookMarked className="w-3.5 h-3.5 text-amber-500" />
              <span className="hidden sm:inline">Catálogo</span>
              <span className="font-mono text-[10px] opacity-75">{catalogCount}</span>
            </button>

            {onOpenNomenclature && (
              <button
                type="button"
                onClick={onOpenNomenclature}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-xl transition border flex items-center gap-1.5 cursor-pointer ${
                  isDark
                    ? 'bg-white/[0.05] hover:bg-white/[0.09] text-blue-300 border-white/10'
                    : 'bg-slate-100 hover:bg-blue-50 text-slate-900 border-slate-200'
                }`}
                title="Nomenclaturas Termoprol"
              >
                <Sliders className="w-3.5 h-3.5 text-blue-500" />
                <span className="hidden md:inline">Nomenclaturas</span>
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
              title="Importar Planilha Excel"
              className={`px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-xl transition border flex items-center gap-1.5 cursor-pointer ${
                isDark
                  ? 'bg-white/[0.05] hover:bg-white/[0.09] text-emerald-300 border-white/10'
                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-200'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Importar</span>
            </button>

            <div className="relative group">
              <button
                type="button"
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-xl transition border flex items-center gap-1.5 cursor-pointer ${
                  isDark
                    ? 'bg-white/[0.05] hover:bg-white/[0.09] text-slate-200 border-white/10'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200'
                }`}
                title="Exportar"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Exportar</span>
              </button>

              <div
                className={`absolute right-0 mt-1 w-56 rounded-xl shadow-2xl py-1 hidden group-hover:block hover:block z-50 border ${
                  isDark
                    ? 'bg-[#132338] border-[#E3E8EE]/15 text-[#E3E8EE]'
                    : 'bg-white border-[#132338]/15 text-[#132338]'
                }`}
              >
                <button
                  type="button"
                  onClick={onExportOrdersExcel}
                  className="w-full text-left px-4 py-2 text-xs font-semibold flex items-center gap-2 hover:bg-blue-500/10 cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
                  <span>Exportar Pedidos (.xlsx)</span>
                </button>
                <button
                  type="button"
                  onClick={onDownloadOrdersTemplate}
                  className="w-full text-left px-4 py-2 text-xs font-semibold flex items-center gap-2 hover:bg-blue-500/10 cursor-pointer"
                >
                  <FileDown className="w-4 h-4 text-blue-500" />
                  <span>Baixar Modelo (.xlsx)</span>
                </button>
                <button
                  type="button"
                  onClick={onExportJsonBackup}
                  className="w-full text-left px-4 py-2 text-xs font-semibold flex items-center gap-2 hover:bg-blue-500/10 cursor-pointer"
                >
                  <Download className="w-4 h-4 text-amber-500" />
                  <span>Backup (.json)</span>
                </button>
              </div>
            </div>

            {onCycleFont && (
              <motion.button
                type="button"
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.92 }}
                onClick={onCycleFont}
                className={`px-2.5 py-2 rounded-xl transition border flex items-center gap-1.5 text-xs font-semibold cursor-pointer ${
                  isDark
                    ? 'bg-white/[0.05] hover:bg-white/[0.09] text-[#E3E8EE] border-white/10'
                    : 'bg-[#E3E8EE] hover:bg-[#D5DDE7] text-[#132338] border-[#132338]/15'
                }`}
                title="Alternar fonte para melhorar leitura"
              >
                <Type className="w-3.5 h-3.5 text-[#9E6614] dark:text-[#E0A24A]" />
                <span className="hidden lg:inline">
                  {fontMode === 'dmsans' ? 'DM Sans' : fontMode === 'ibmplex' ? 'IBM Plex' : 'Jakarta'}
                </span>
              </motion.button>
            )}

            {onToggleLayout && (
              <motion.button
                type="button"
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.92 }}
                onClick={e => onToggleLayout(e)}
                className={`p-2 rounded-xl transition border cursor-pointer ${
                  isDark
                    ? 'bg-white/[0.05] hover:bg-white/[0.09] text-[#E0A24A] border-white/10'
                    : 'bg-[#E3E8EE] hover:bg-[#D5DDE7] text-[#132338] border-[#132338]/15'
                }`}
                title="Alternar para Barra Lateral Glass"
              >
                <LayoutGrid className="w-4 h-4" />
              </motion.button>
            )}

            {onToggleTheme && (
              <motion.button
                type="button"
                whileHover={{ scale: 1.08, rotate: 18 }}
                whileTap={{ scale: 0.9 }}
                onClick={e => onToggleTheme(e)}
                className={`p-2 rounded-xl transition border cursor-pointer ${
                  isDark
                    ? 'bg-white/[0.05] hover:bg-white/[0.09] text-[#E0A24A] border-white/10'
                    : 'bg-[#E0A24A]/20 hover:bg-[#E0A24A]/35 text-[#132338] border-[#E0A24A]/50'
                }`}
                title={isDark ? 'Ativar Modo Claro (Névoa de Aço)' : 'Ativar Glass Escuro (Azul Comando)'}
              >
                {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </motion.button>
            )}

            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.95 }}
              onClick={onOpenNewOrder}
              className="px-3.5 py-2 text-xs font-bold bg-[#E0A24A] hover:bg-[#EBB364] text-[#132338] rounded-xl shadow-[0_6px_22px_-6px_rgba(224,162,74,0.55)] transition flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Novo Pedido</span>
            </motion.button>
          </div>
        </div>
      </div>
    </header>
  );
};
