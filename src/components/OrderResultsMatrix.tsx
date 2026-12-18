import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  Clock,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  ExternalLink,
  Layers,
  Fan
} from 'lucide-react';
import { Order } from '../types';
import { calculateRemainingDays, formatDateBR, getOrderTotals } from '../utils/excel';

interface OrderResultsMatrixProps {
  orders: Order[];
  matrixMode: 'stages' | 'timeline';
  onOpenOrder: (order: Order) => void;
  onSelectUrgentFilter?: () => void;
}

export const OrderResultsMatrix: React.FC<OrderResultsMatrixProps> = ({
  orders,
  matrixMode,
  onOpenOrder,
  onSelectUrgentFilter
}) => {
  const [tracedOrderId, setTracedOrderId] = useState<string | null>(() => orders[0]?.id || null);

  const metrics = useMemo(() => {
    const total = orders.length;
    const delivered = orders.filter(o => o.status === 'Entregue').length;
    const active = total - delivered;
    const under15 = orders.filter(o => calculateRemainingDays(o.deliveryDate, o.status).isUnder15Days);
    const completionRate = total > 0 ? ((delivered / total) * 100).toFixed(1) : '0.0';

    let totalMachines = 0;
    let totalEnvs = 0;
    let topOrder: { order: Order; machines: number; envs: number } | null = null;

    for (const o of orders) {
      const { totalEnvironments, totalMachines: mCount } = getOrderTotals(o);
      totalMachines += mCount;
      totalEnvs += totalEnvironments;
      if (!topOrder || mCount > topOrder.machines) {
        topOrder = { order: o, machines: mCount, envs: totalEnvironments };
      }
    }

    const earliestUrgent = [...under15]
      .sort((a, b) => (a.deliveryDate || '').localeCompare(b.deliveryDate || ''))[0];

    return {
      total,
      delivered,
      active,
      under15Count: under15.length,
      completionRate,
      totalMachines,
      totalEnvs,
      topOrder,
      earliestUrgent
    };
  }, [orders]);

  const tracedOrder = useMemo(
    () => orders.find(o => o.id === tracedOrderId) || orders[0] || null,
    [orders, tracedOrderId]
  );

  const getStageScores = (order: Order) => {
    const envs = order.environments || [];
    const totalEnvs = envs.length;
    const { totalMachines } = getOrderTotals(order);

    const hasMachines = totalMachines > 0;
    const machinesWithItems = envs.reduce(
      (acc, e) => acc + (e.machines?.filter(m => (m.items?.length || 0) > 0).length || 0),
      0
    );
    const totalMachineBlocks = envs.reduce((acc, e) => acc + (e.machines?.length || 0), 0);
    const machinePct = totalMachineBlocks > 0 ? Math.round((machinesWithItems / totalMachineBlocks) * 100) : 0;

    const panelsConfigured = envs.filter(e => (e.panel?.items?.length || 0) > 0 || Boolean(e.panel?.description?.trim())).length;
    const panelPct = totalEnvs > 0 ? Math.round((panelsConfigured / totalEnvs) * 100) : 0;

    const accConfigured = envs.filter(e => (e.accessories?.length || 0) > 0).length;
    const accPct = totalEnvs > 0 ? Math.round((accConfigured / totalEnvs) * 100) : 0;

    const statusPct =
      order.status === 'Entregue' ? 100 : order.status === 'Em Andamento' || (order.status as any) === 'Pronto' ? 65 : 20;

    return [
      { key: 'cadastro', label: 'Cadastro', active: true, score: 100, text: '100' },
      { key: 'ambientes', label: 'Ambientes', active: totalEnvs > 0, score: totalEnvs > 0 ? 100 : 0, text: totalEnvs > 0 ? `${totalEnvs} amb` : '—' },
      { key: 'maquinas', label: 'Máquinas', active: hasMachines, score: machinePct || (hasMachines ? 50 : 0), text: hasMachines ? `${machinePct || 50}%` : '—' },
      { key: 'quadros', label: 'Quadros', active: panelsConfigured > 0, score: panelPct, text: panelsConfigured > 0 ? `${panelPct}%` : '—' },
      { key: 'acessorios', label: 'Acessórios', active: accConfigured > 0, score: accPct, text: accConfigured > 0 ? `${accPct}%` : '—' },
      { key: 'appsheet', label: 'AppSheet', active: order.appSheet === 'SIM', score: order.appSheet === 'SIM' ? 90 : 0, text: order.appSheet === 'SIM' ? 'SIM' : '—' },
      { key: 'supervisorio', label: 'Superv.', active: order.supervisory === 'SIM', score: order.supervisory === 'SIM' ? 90 : 0, text: order.supervisory === 'SIM' ? 'SIM' : '—' },
      { key: 'embarque', label: 'Embarque', active: order.status !== 'Pendente', score: statusPct, text: `${statusPct}%` }
    ];
  };

  const getTimelineBucket = (order: Order) => {
    if (order.status === 'Entregue') return 'entregue';
    const rem = calculateRemainingDays(order.deliveryDate, order.status);
    if (rem.days < 0) return 'atrasado';
    if (rem.days === 0) return 'hoje';
    if (rem.days <= 3) return '3d';
    if (rem.days <= 7) return '7d';
    if (rem.days <= 15) return '15d';
    if (rem.days <= 30) return '30d';
    return 'futuro';
  };

  const timelineCols = [
    { id: 'atrasado', label: 'Atrasado' },
    { id: 'hoje', label: 'Hoje' },
    { id: '3d', label: '≤ 3 dias' },
    { id: '7d', label: '≤ 7 dias' },
    { id: '15d', label: '≤ 15 dias' },
    { id: '30d', label: '≤ 30 dias' },
    { id: 'futuro', label: '> 30 dias' },
    { id: 'entregue', label: 'Entregue' }
  ];

  const getScoreBlockClass = (score: number, active: boolean) => {
    if (!active || score === 0) {
      return 'glass-hatch border border-[#132338]/10 dark:border-[#E3E8EE]/[0.06] text-slate-400 dark:text-slate-500';
    }
    if (score >= 95) {
      return 'bg-[#E0A24A] text-[#132338] font-extrabold shadow-[0_0_18px_-4px_rgba(224,162,74,0.55)] border border-[#EBB364]/70';
    }
    if (score >= 70) {
      return 'bg-[#132338] text-[#E0A24A] dark:bg-[#E0A24A]/75 dark:text-[#132338] border border-[#E0A24A]/40';
    }
    if (score >= 45) {
      return 'bg-[#132338]/80 dark:bg-[#1E3554] text-[#E3E8EE] border border-[#E0A24A]/25';
    }
    return 'bg-[#132338]/20 dark:bg-[#162942] text-[#132338] dark:text-[#B4C1D1] border border-[#132338]/15 dark:border-[#E3E8EE]/10';
  };

  return (
    <div className="space-y-5">
      {/* Top 4 Glass KPI Summary Cards (Adapted from Screenshot 3) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.02, ease: [0.16, 1, 0.3, 1] }}
          className="glass-card rounded-2xl p-5"
        >
          <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-[#B4C1D1]">
            <Clock className="w-3.5 h-3.5 text-[#9E6614] dark:text-[#E0A24A]" />
            <span>Em Produção</span>
          </div>
          <div className="mt-2.5 text-2xl sm:text-3xl font-bold tracking-tight text-[#132338] dark:text-white tabular-nums">
            {metrics.active} {metrics.active === 1 ? 'pedido' : 'pedidos'}
          </div>
          <p className="mt-1.5 text-xs text-slate-600 dark:text-[#B4C1D1]">
            {metrics.totalMachines} máquinas · {metrics.totalEnvs} ambientes
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
          className="glass-card rounded-2xl p-5"
        >
          <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            <span>Taxa de Conclusão</span>
          </div>
          <div className="mt-2.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white font-mono tabular-nums">
            {metrics.completionRate}%
          </div>
          <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
            {metrics.delivered} de {metrics.total} pedidos entregues
          </p>
        </motion.div>

        <motion.button
          type="button"
          onClick={onSelectUrgentFilter}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
          className="glass-card rounded-2xl p-5 text-left cursor-pointer group"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-[#B4C1D1]">
            <span className="flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
              <span>Prazo Inferior a 15 Dias</span>
            </span>
            <span className="text-[11px] font-semibold text-[#9E6614] dark:text-[#E0A24A] opacity-0 group-hover:opacity-100 transition-opacity">
              Filtrar →
            </span>
          </div>
          <div className="mt-2.5 text-2xl sm:text-3xl font-bold tracking-tight text-amber-700 dark:text-amber-300 tabular-nums">
            {metrics.under15Count} {metrics.under15Count === 1 ? 'alerta' : 'alertas'}
          </div>
          <p className="mt-1.5 text-xs text-slate-600 dark:text-[#B4C1D1] truncate">
            {metrics.earliestUrgent
              ? `Próximo: ${metrics.earliestUrgent.orderNumber} (${formatDateBR(metrics.earliestUrgent.deliveryDate)})`
              : 'Nenhum prazo crítico aberto'}
          </p>
        </motion.button>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
          className="glass-card rounded-2xl p-5"
        >
          <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-[#B4C1D1]">
            <Sparkles className="w-3.5 h-3.5 text-[#9E6614] dark:text-[#E0A24A]" />
            <span>Maior Volume</span>
          </div>
          <div className="mt-2.5 text-2xl sm:text-3xl font-bold tracking-tight text-[#132338] dark:text-white truncate">
            {metrics.topOrder ? metrics.topOrder.order.orderNumber : '—'}
          </div>
          <p className="mt-1.5 text-xs text-slate-600 dark:text-[#B4C1D1] truncate">
            {metrics.topOrder
              ? `${metrics.topOrder.machines} máquinas em ${metrics.topOrder.envs} amb.`
              : 'Cadastre um pedido para analisar'}
          </p>
        </motion.div>
      </div>

      {/* Interactive Matrix Container */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.26, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
        className="glass-surface rounded-2xl p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-[#132338] dark:text-white">
              {matrixMode === 'stages' ? 'Rastreamento de Confecção por Pedido' : 'Horizonte de Entregas e Prazos'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-[#B4C1D1] mt-0.5">
              {matrixMode === 'stages'
                ? 'Linhas representam os pedidos; colunas acompanham cada etapa técnica. Clique em uma linha para destacar.'
                : 'Distribuição dos pedidos por janela de embarque. Clique em uma linha para inspecionar.'}
            </p>
          </div>

          {/* Intensity Bar Legend */}
          <div className="flex items-center gap-2.5 text-[11px] font-mono text-slate-600 dark:text-[#B4C1D1] shrink-0">
            <span>0%</span>
            <div className="w-24 h-2 rounded-full bg-gradient-to-r from-[#132338] via-[#C8882F] to-[#E0A24A] shadow-inner" />
            <span>100%</span>
          </div>
        </div>

        {/* Matrix Grid */}
        {orders.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-300 dark:border-white/10 rounded-xl">
            Nenhum pedido disponível para exibir na matriz.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-1.5 text-xs min-w-[820px]">
              <thead>
                <tr className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="text-left px-2.5 py-1.5 w-[210px]">Pedido / Cliente</th>
                  <th className="text-right px-2 py-1.5 w-[70px]">
                    {matrixMode === 'stages' ? 'Máq.' : 'Entrega'}
                  </th>
                  {(matrixMode === 'stages'
                    ? ['Cadastro', 'Ambientes', 'Máquinas', 'Quadros', 'Acessórios', 'AppSheet', 'Superv.', 'Embarque']
                    : timelineCols.map(c => c.label)
                  ).map(col => (
                    <th key={col} className="text-center px-1.5 py-1.5 font-medium">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {orders.map(order => {
                  const isTraced = tracedOrder?.id === order.id;
                  const { totalMachines, totalEnvironments } = getOrderTotals(order);
                  const stages = matrixMode === 'stages' ? getStageScores(order) : [];
                  const activeBucket = matrixMode === 'timeline' ? getTimelineBucket(order) : '';

                  return (
                    <tr
                      key={order.id}
                      onClick={() => setTracedOrderId(order.id)}
                      onDoubleClick={() => onOpenOrder(order)}
                      className="group cursor-pointer"
                    >
                      {/* Row Label (Highlighted pill-box like Feb 2026 in Screenshot 3 when traced) */}
                      <td className="p-0">
                        <div
                          className={`px-3 py-2 rounded-xl transition-all flex items-center justify-between gap-2 ${
                            isTraced
                              ? 'bg-[#132338] dark:bg-[#E0A24A]/15 border border-[#E0A24A]/55 text-[#E0A24A] dark:text-white shadow-sm'
                              : 'hover:bg-[#E3E8EE]/70 dark:hover:bg-white/[0.04] border border-transparent text-[#132338] dark:text-[#E3E8EE]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-mono font-bold text-xs truncate">
                              {order.orderNumber}
                            </div>
                            <div className={`text-[11px] truncate max-w-[140px] ${isTraced ? 'text-[#E3E8EE]/80 dark:text-[#B4C1D1]' : 'text-slate-600 dark:text-[#B4C1D1]'}`}>
                              {order.customer}
                            </div>
                          </div>
                          <ExternalLink
                            onClick={e => {
                              e.stopPropagation();
                              onOpenOrder(order);
                            }}
                            className={`w-3.5 h-3.5 shrink-0 transition-opacity ${
                              isTraced
                                ? 'opacity-100 text-[#E0A24A]'
                                : 'opacity-0 group-hover:opacity-70 text-slate-400'
                            }`}
                          />
                        </div>
                      </td>

                      {/* Numeric Metric Column */}
                      <td className="text-right px-2 py-2 font-mono font-semibold text-slate-700 dark:text-[#B4C1D1] tabular-nums whitespace-nowrap">
                        {matrixMode === 'stages'
                          ? `${totalMachines} / ${totalEnvironments}`
                          : formatDateBR(order.deliveryDate).slice(0, 5)}
                      </td>

                      {/* Matrix Cells */}
                      {matrixMode === 'stages'
                        ? stages.map(st => (
                            <td key={st.key} className="p-0">
                              <div
                                className={`h-9 rounded-lg flex items-center justify-center font-mono text-[11px] font-bold transition-all ${getScoreBlockClass(
                                  st.score,
                                  st.active
                                )} ${isTraced && st.active ? 'ring-1 ring-[#E0A24A]/70 scale-[1.02]' : ''}`}
                                title={`${order.orderNumber} · ${st.label}: ${st.text}`}
                              >
                                {st.text}
                              </div>
                            </td>
                          ))
                        : timelineCols.map(col => {
                            const isMatch = activeBucket === col.id;
                            let bucketClass =
                              'glass-hatch border border-[#132338]/10 dark:border-[#E3E8EE]/[0.06] text-transparent';
                            if (isMatch) {
                              if (col.id === 'atrasado' || col.id === 'hoje') {
                                bucketClass =
                                  'bg-red-500 text-white shadow-[0_0_16px_-3px_rgba(239,68,68,0.65)] border border-red-400/60';
                              } else if (col.id === '3d' || col.id === '7d' || col.id === '15d') {
                                bucketClass =
                                  'bg-[#E0A24A] text-[#132338] font-black shadow-[0_0_16px_-3px_rgba(224,162,74,0.6)] border border-[#EBB364]/70';
                              } else if (col.id === 'entregue') {
                                bucketClass =
                                  'bg-emerald-500 text-white shadow-[0_0_16px_-3px_rgba(16,185,129,0.55)] border border-emerald-400/60';
                              } else {
                                bucketClass =
                                  'bg-[#132338] text-[#E0A24A] dark:bg-[#1E3554] dark:text-[#E0A24A] shadow-sm border border-[#E0A24A]/40';
                              }
                            }

                            const rem = calculateRemainingDays(order.deliveryDate, order.status);
                            return (
                              <td key={col.id} className="p-0">
                                <div
                                  className={`h-9 rounded-lg flex items-center justify-center font-mono text-[11px] font-bold transition-all ${bucketClass} ${
                                    isTraced && isMatch ? 'ring-2 ring-[#E0A24A]/65 scale-[1.03]' : ''
                                  }`}
                                >
                                  {isMatch
                                    ? col.id === 'entregue'
                                      ? 'OK'
                                      : `${rem.days}d`
                                    : ''}
                                </div>
                              </td>
                            );
                          })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Selected Row Trace Action Footer */}
        {tracedOrder && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#132338]/12 dark:border-[#E3E8EE]/10 text-xs">
            <div className="flex flex-wrap items-center gap-3 text-slate-700 dark:text-[#B4C1D1]">
              <span className="font-mono font-bold text-[#9E6614] dark:text-[#E0A24A]">
                {tracedOrder.orderNumber}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#132338] dark:text-white">
                {tracedOrder.customer}
              </span>
              <span aria-hidden="true">·</span>
              <span className="flex items-center gap-1 text-slate-600 dark:text-[#B4C1D1]">
                <Layers className="w-3.5 h-3.5 text-[#9E6614] dark:text-[#E0A24A]" />
                {getOrderTotals(tracedOrder).totalEnvironments} amb
              </span>
              <span className="flex items-center gap-1 text-slate-600 dark:text-[#B4C1D1]">
                <Fan className="w-3.5 h-3.5 text-emerald-500" />
                {getOrderTotals(tracedOrder).totalMachines} máq
              </span>
            </div>

            <button
              type="button"
              onClick={() => onOpenOrder(tracedOrder)}
              className="px-3.5 py-1.5 rounded-xl bg-[#E0A24A] hover:bg-[#EBB364] text-[#132338] font-bold text-xs shadow-[0_6px_20px_-6px_rgba(224,162,74,0.65)] transition flex items-center gap-1.5 self-start sm:self-auto cursor-pointer active:scale-95"
            >
              <span>Abrir Ficha do Pedido</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
};
