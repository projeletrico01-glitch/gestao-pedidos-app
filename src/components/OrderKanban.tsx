import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Order,
  OrderStatus
} from '../types';
import { calculateRemainingDays, formatDateBR, getOrderTotals } from '../utils/excel';
import {
  Clock,
  CheckCircle2,
  Truck,
  Calendar,
  MoreHorizontal,
  AlertTriangle,
  ExternalLink,
  Printer,
  Copy,
  Trash2,
  Smartphone,
  Radio,
  Wrench
} from 'lucide-react';

interface OrderKanbanProps {
  orders: Order[];
  onOpenOrder: (order: Order) => void;
  onUpdateStatus: (orderId: string, status: OrderStatus) => void;
  onDeleteOrder?: (orderId: string) => void;
  onDuplicateOrder?: (order: Order) => void;
  onPrintOrder?: (order: Order) => void;
}

const getInitials = (name: string) => {
  const parts = (name || 'TP')
    .trim()
    .split(/\s+/)
    .filter(p => p.length > 1 || partsCountFallback(name));
  if (parts.length === 0) return 'TP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
};

const partsCountFallback = (name: string) => name.trim().length <= 2;

const getOrderCompletionMetrics = (order: Order) => {
  const envs = order.environments || [];
  const totalEnvs = envs.length;
  const { totalMachines } = getOrderTotals(order);

  if (order.status === 'Entregue') {
    return { specPct: 100, statusPct: 100 };
  }

  let points = 0;
  let maxPoints = 0;

  if (totalEnvs > 0) {
    maxPoints += totalEnvs * 3;
    envs.forEach(env => {
      if ((env.machines?.length || 0) > 0) points += 1;
      if ((env.panel?.items?.length || 0) > 0 || env.panel?.description?.trim()) points += 1;
      if ((env.accessories?.length || 0) > 0 || env.machines?.some(m => (m.items?.length || 0) > 0)) {
        points += 1;
      }
    });
  } else {
    maxPoints = 1;
  }

  const specPct = maxPoints > 0 ? Math.min(100, Math.round((points / maxPoints) * 100)) : 15;
  const statusPct =
    order.status === 'Em Andamento' || (order.status as any) === 'Pronto'
      ? Math.max(55, Math.round(specPct * 0.85))
      : Math.max(15, Math.round(specPct * 0.35));

  return {
    specPct: totalMachines > 0 ? Math.max(25, specPct) : specPct,
    statusPct
  };
};

export const OrderKanban: React.FC<OrderKanbanProps> = ({
  orders,
  onOpenOrder,
  onUpdateStatus,
  onDeleteOrder,
  onDuplicateOrder,
  onPrintOrder
}) => {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const columns: {
    status: OrderStatus;
    label: string;
    icon: any;
    iconBoxClass: string;
    countClass: string;
  }[] = [
    {
      status: 'Pendente',
      label: 'Pendentes',
      icon: Clock,
      iconBoxClass:
        'bg-red-500/15 text-red-600 dark:bg-red-500/20 dark:text-red-300 border border-red-500/25',
      countClass:
        'bg-red-500/10 text-red-700 dark:bg-white/[0.06] dark:text-slate-300 border border-red-500/20 dark:border-white/[0.08]'
    },
    {
      status: 'Em Andamento',
      label: 'Em Andamento',
      icon: Wrench,
      iconBoxClass:
        'bg-amber-500/15 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300 border border-amber-500/25',
      countClass:
        'bg-amber-500/10 text-amber-800 dark:bg-white/[0.06] dark:text-slate-300 border border-amber-500/20 dark:border-white/[0.08]'
    },
    {
      status: 'Entregue',
      label: 'Entregues',
      icon: CheckCircle2,
      iconBoxClass:
        'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 border border-emerald-500/25',
      countClass:
        'bg-emerald-500/10 text-emerald-800 dark:bg-white/[0.06] dark:text-slate-300 border border-emerald-500/20 dark:border-white/[0.08]'
    }
  ];

  const getNextAction = (status: OrderStatus): { label: string; target: OrderStatus } => {
    if (status === 'Pendente') return { label: 'Iniciar Confecção', target: 'Em Andamento' };
    if (status === 'Em Andamento' || (status as any) === 'Pronto') {
      return { label: 'Concluir Entrega', target: 'Entregue' };
    }
    return { label: 'Reabrir Pedido', target: 'Pendente' };
  };

  return (
    <div
      className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5 items-start"
      onClick={() => setOpenMenuId(null)}
    >
      {columns.map((col, colIdx) => {
        const colOrders = orders.filter(o => {
          if (col.status === 'Em Andamento') {
            return o.status === 'Em Andamento' || (o.status as any) === 'Pronto';
          }
          return o.status === col.status;
        });
        const Icon = col.icon;

        return (
          <motion.section
            key={col.status}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, delay: colIdx * 0.05, ease: [0.16, 1, 0.3, 1] }}
            className="glass-surface rounded-2xl p-4 flex flex-col min-h-[520px]"
          >
            {/* Column Header */}
            <div className="flex items-center justify-between pb-3.5 mb-3.5 border-b border-slate-200/75 dark:border-white/[0.07]">
              <div className="flex items-center gap-2.5">
                <motion.span
                  whileHover={{ scale: 1.12, rotate: col.status === 'Em Andamento' ? 18 : -8 }}
                  animate={
                    col.status === 'Em Andamento'
                      ? { rotate: [0, 12, -8, 10, 0] }
                      : col.status === 'Pendente'
                        ? { scale: [1, 1.07, 1] }
                        : { y: [0, -1.5, 0] }
                  }
                  transition={{
                    duration: 2.8,
                    repeat: Infinity,
                    repeatDelay: 3,
                    ease: 'easeInOut'
                  }}
                  className={`w-7 h-7 rounded-lg flex items-center justify-center ${col.iconBoxClass}`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </motion.span>
                <h3 className="font-semibold text-sm text-slate-900 dark:text-white tracking-tight">
                  {col.label}
                </h3>
              </div>
              <span
                className={`text-[11px] w-6 h-6 rounded-full flex items-center justify-center font-mono font-bold tabular-nums ${col.countClass}`}
              >
                {colOrders.length}
              </span>
            </div>

            {/* Cards Stack */}
            <div className="space-y-3 flex-grow">
              {colOrders.length === 0 ? (
                <div className="h-44 flex flex-col items-center justify-center text-center text-slate-500 dark:text-slate-400 border border-dashed border-slate-300/80 dark:border-white/[0.08] rounded-xl bg-white/35 dark:bg-white/[0.02]">
                  <motion.div
                    animate={{ y: [0, -4, 0] }}
                    transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                  >
                    <Truck className="w-6 h-6 mb-1.5 text-slate-400 dark:text-slate-600" />
                  </motion.div>
                  <p className="text-xs font-medium">Nenhum pedido nesta etapa</p>
                </div>
              ) : (
                colOrders.map((order, idx) => {
                  const remaining = calculateRemainingDays(order.deliveryDate, order.status);
                  const { totalEnvironments, totalMachines } = getOrderTotals(order);
                  const { specPct, statusPct } = getOrderCompletionMetrics(order);
                  const nextAction = getNextAction(order.status);
                  const isMenuOpen = openMenuId === order.id;

                  const channelParts: string[] = [];
                  if (order.appSheet === 'SIM') channelParts.push('AppSheet');
                  if (order.supervisory === 'SIM') channelParts.push('Supervisório');
                  const channelLine = channelParts.length > 0 ? channelParts.join(' · ') : 'Controle Padrão';

                  const secondaryBarColor =
                    order.status === 'Entregue'
                      ? 'bg-emerald-400'
                      : remaining.isOverdue
                        ? 'bg-red-500'
                        : remaining.isUnder15Days
                          ? 'bg-amber-400'
                          : 'bg-[#E0A24A]';

                  return (
                    <motion.article
                      key={order.id}
                      layout="position"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      whileHover={{ y: -2 }}
                      transition={{
                        duration: 0.2,
                        delay: Math.min(idx * 0.03, 0.18),
                        ease: [0.16, 1, 0.3, 1]
                      }}
                      onClick={() => onOpenOrder(order)}
                      className="glass-card rounded-xl p-4 cursor-pointer relative group"
                    >
                      {/* Top Category Line + "..." Menu */}
                      <div className="flex items-center justify-between gap-2 mb-2.5">
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-[#B4C1D1] truncate">
                          {order.supervisory === 'SIM' ? (
                            <motion.span
                              animate={{ scale: [1, 1.18, 1], opacity: [0.85, 1, 0.85] }}
                              transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                              className="inline-flex shrink-0"
                            >
                              <Radio className="w-3.5 h-3.5 text-[#9E6614] dark:text-[#E0A24A]" />
                            </motion.span>
                          ) : (
                            <motion.span
                              whileHover={{ rotate: -10, scale: 1.12 }}
                              className="inline-flex shrink-0"
                            >
                              <Smartphone className="w-3.5 h-3.5 text-[#132338] dark:text-[#E3E8EE]/75" />
                            </motion.span>
                          )}
                          <span className="truncate">{channelLine}</span>
                          {remaining.isUnder15Days && (
                            <motion.span
                              animate={{ rotate: [0, -10, 10, -6, 0], scale: [1, 1.12, 1] }}
                              transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 1.5 }}
                              className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 font-semibold ml-1"
                              title="Prazo de entrega inferior a 15 dias"
                            >
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                            </motion.span>
                          )}
                        </div>

                        <div className="relative" onClick={e => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => setOpenMenuId(isMenuOpen ? null : order.id)}
                            className="p-1 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.08] transition cursor-pointer"
                            title="Ações do pedido"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>

                          {isMenuOpen && (
                            <div className="absolute right-0 mt-1 w-44 rounded-xl bg-[#F3F5F8] dark:bg-[#132338] border border-[#132338]/15 dark:border-[#E3E8EE]/15 shadow-2xl py-1.5 z-30 text-xs font-medium">
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  onOpenOrder(order);
                                }}
                                className="w-full px-3 py-1.5 text-left flex items-center gap-2 text-[#132338] dark:text-[#E3E8EE] hover:bg-[#132338]/5 dark:hover:bg-white/[0.07] cursor-pointer"
                              >
                                <ExternalLink className="w-3.5 h-3.5 text-[#9E6614] dark:text-[#E0A24A]" />
                                <span>Abrir Ficha</span>
                              </button>
                              {onPrintOrder && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onPrintOrder(order);
                                  }}
                                  className="w-full px-3 py-1.5 text-left flex items-center gap-2 text-[#132338] dark:text-[#E3E8EE] hover:bg-[#132338]/5 dark:hover:bg-white/[0.07] cursor-pointer"
                                >
                                  <Printer className="w-3.5 h-3.5 text-slate-500 dark:text-[#B4C1D1]" />
                                  <span>Imprimir PDF</span>
                                </button>
                              )}
                              {onDuplicateOrder && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onDuplicateOrder(order);
                                  }}
                                  className="w-full px-3 py-1.5 text-left flex items-center gap-2 text-[#132338] dark:text-[#E3E8EE] hover:bg-[#132338]/5 dark:hover:bg-white/[0.07] cursor-pointer"
                                >
                                  <Copy className="w-3.5 h-3.5 text-[#9E6614] dark:text-[#E0A24A]" />
                                  <span>Duplicar Pedido</span>
                                </button>
                              )}
                              {onDeleteOrder && (
                                <>
                                  <div className="my-1 border-t border-[#132338]/10 dark:border-white/10" />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      onDeleteOrder(order.id);
                                    }}
                                    className="w-full px-3 py-1.5 text-left flex items-center gap-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Excluir Pedido</span>
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Title & Subtitle */}
                      <div className="mb-3.5">
                        <h4 className="text-sm font-bold text-[#132338] dark:text-white group-hover:text-[#9E6614] dark:group-hover:text-[#E0A24A] transition-colors flex items-center justify-between gap-2">
                          <span className="truncate">{order.customer}</span>
                          <span className="font-mono text-[11px] font-bold text-[#9E6614] dark:text-[#E0A24A] shrink-0">
                            {order.orderNumber}
                          </span>
                        </h4>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 truncate">
                          {totalEnvironments} amb · {totalMachines} máq
                          {order.notes ? ` · ${order.notes}` : ''}
                        </p>
                      </div>

                      {/* Dual Progress Bars (Screenshots 1 & 2 pattern) */}
                      <div className="space-y-2 mb-3.5">
                        <div className="grid grid-cols-[78px_1fr_38px] items-center gap-2 text-[11px]">
                          <span className="text-slate-600 dark:text-slate-400 font-medium truncate">
                            Especificação
                          </span>
                          <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-400 transition-all duration-500"
                              style={{ width: `${specPct}%` }}
                            />
                          </div>
                          <span className="text-right font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                            {specPct}%
                          </span>
                        </div>

                        <div className="grid grid-cols-[78px_1fr_38px] items-center gap-2 text-[11px]">
                          <span className="text-slate-600 dark:text-slate-400 font-medium truncate">
                            Produção
                          </span>
                          <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${secondaryBarColor}`}
                              style={{ width: `${statusPct}%` }}
                            />
                          </div>
                          <span className="text-right font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                            {statusPct}%
                          </span>
                        </div>
                      </div>

                      {/* Bottom Row: Avatar + Date/Remaining + Quick Stage Action */}
                      <div
                        className="flex items-center justify-between pt-2.5 border-t border-slate-200/70 dark:border-white/[0.07] gap-2"
                        onClick={e => e.stopPropagation()}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-7 h-7 rounded-full bg-slate-200 dark:bg-white/10 text-slate-900 dark:text-white text-[10px] font-bold flex items-center justify-center shrink-0 border border-slate-300/70 dark:border-white/10">
                            {getInitials(order.customer)}
                          </span>
                          <div className="min-w-0">
                            <span
                              className={`text-[11px] font-semibold flex items-center gap-1 truncate ${
                                remaining.isOverdue
                                  ? 'text-red-700 dark:text-red-300'
                                  : remaining.isUnder15Days
                                    ? 'text-amber-700 dark:text-amber-300'
                                    : 'text-emerald-700 dark:text-emerald-300'
                              }`}
                            >
                              <Calendar className="w-3 h-3 shrink-0 opacity-75" />
                              <span className="truncate">{formatDateBR(order.deliveryDate)}</span>
                            </span>
                          </div>
                        </div>

                        <motion.button
                          type="button"
                          whileHover={{ x: 2 }}
                          whileTap={{ scale: 0.94 }}
                          onClick={() => onUpdateStatus(order.id, nextAction.target)}
                          className="text-[11px] font-semibold text-slate-600 hover:text-[#9E6614] dark:text-[#B4C1D1] dark:hover:text-[#E0A24A] transition-colors shrink-0 cursor-pointer"
                          title={`Mover para ${nextAction.target}`}
                        >
                          {nextAction.label} →
                        </motion.button>
                      </div>
                    </motion.article>
                  );
                })
              )}
            </div>
          </motion.section>
        );
      })}
    </div>
  );
};
