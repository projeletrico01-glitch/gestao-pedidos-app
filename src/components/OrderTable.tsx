import React from 'react';
import {
  Edit3,
  Trash2,
  Copy,
  Printer,
  Calendar,
  FolderOpen,
  Layers,
  Fan,
  ExternalLink,
  AlertTriangle
} from 'lucide-react';
import { Order, OrderStatus } from '../types';
import { formatDateBR, calculateRemainingDays, getOrderTotals } from '../utils/excel';

interface OrderTableProps {
  orders: Order[];
  onOpenOrder: (order: Order) => void;
  onDeleteOrder: (orderId: string) => void;
  onDuplicateOrder: (order: Order) => void;
  onPrintOrder: (order: Order) => void;
  onUpdateStatus: (orderId: string, newStatus: OrderStatus) => void;
}

export const OrderTable: React.FC<OrderTableProps> = ({
  orders,
  onOpenOrder,
  onDeleteOrder,
  onDuplicateOrder,
  onPrintOrder,
  onUpdateStatus
}) => {
  if (orders.length === 0) {
    return (
      <div className="glass-surface rounded-2xl p-12 text-center text-slate-500 dark:text-slate-400">
        <FolderOpen className="w-12 h-12 mx-auto mb-3 text-slate-400 dark:text-slate-600" />
        <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1">
          Nenhum pedido encontrado
        </h4>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
          Tente ajustar os filtros de busca ou crie um novo pedido / importe do Excel.
        </p>
      </div>
    );
  }

  const getStatusBadgeStyle = (status: OrderStatus) => {
    switch (status) {
      case 'Pendente':
        return 'bg-red-100 text-red-950 border-red-300 dark:bg-red-500/15 dark:text-red-200 dark:border-red-500/35';
      case 'Em Andamento':
      case 'Pronto':
        return 'bg-amber-100 text-amber-950 border-amber-300 dark:bg-amber-500/15 dark:text-amber-200 dark:border-amber-500/35';
      case 'Entregue':
        return 'bg-emerald-100 text-emerald-950 border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-200 dark:border-emerald-500/35';
      default:
        return 'bg-slate-100 text-slate-900 border-slate-200 dark:bg-white/10 dark:text-slate-200 dark:border-white/10';
    }
  };

  return (
    <div className="glass-surface rounded-2xl overflow-hidden transition-colors w-full">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="bg-[#E3E8EE]/70 dark:bg-[#0D1A2B]/65 border-b border-[#132338]/12 dark:border-[#E3E8EE]/10 text-[11px] font-bold text-[#132338] dark:text-[#E3E8EE] uppercase tracking-wider">
              <th className="py-3.5 px-3 sm:px-4 whitespace-nowrap">Pedido de Venda</th>
              <th className="py-3.5 px-3 sm:px-4 min-w-[190px]">Cliente / Razão Social</th>
              <th className="py-3.5 px-3 sm:px-4 text-center whitespace-nowrap">AppSheet</th>
              <th className="py-3.5 px-3 sm:px-4 text-center whitespace-nowrap">Supervisório</th>
              <th className="py-3.5 px-3 sm:px-4 whitespace-nowrap">Status</th>
              <th className="py-3.5 px-3 sm:px-4 whitespace-nowrap">Data de Entrega</th>
              <th className="py-3.5 px-3 sm:px-4 text-center whitespace-nowrap">Prazo Restante</th>
              <th className="py-3.5 px-3 sm:px-4 text-center whitespace-nowrap">Escopo</th>
              <th className="py-3.5 px-3 sm:px-4 text-right whitespace-nowrap">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#132338]/10 dark:divide-[#E3E8EE]/[0.07] text-sm">
            {orders.map(order => {
              const remaining = calculateRemainingDays(order.deliveryDate, order.status);
              const { totalEnvironments, totalMachines } = getOrderTotals(order);

              return (
                <tr
                  key={order.id}
                  onClick={() => onOpenOrder(order)}
                  className="hover:bg-[#E0A24A]/[0.08] dark:hover:bg-[#E0A24A]/[0.06] transition-colors cursor-pointer group"
                >
                  {/* Order Number */}
                  <td className="py-3.5 px-3 sm:px-4 font-bold font-mono text-xs sm:text-sm text-[#9E6614] dark:text-[#E0A24A] group-hover:text-[#132338] dark:group-hover:text-[#EBB364] whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      <span>{order.orderNumber}</span>
                      <ExternalLink className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 group-hover:text-[#9E6614] dark:group-hover:text-[#E0A24A] transition opacity-0 group-hover:opacity-100" />
                    </div>
                  </td>

                  {/* Customer */}
                  <td className="py-3.5 px-3 sm:px-4 font-semibold text-[#132338] dark:text-white">
                    <div className="text-[#132338] dark:text-white font-semibold">{order.customer}</div>
                    {order.notes && (
                      <p className="text-xs text-slate-600 dark:text-[#B4C1D1] font-normal line-clamp-1 mt-0.5">
                        {order.notes}
                      </p>
                    )}
                  </td>

                  {/* AppSheet */}
                  <td className="py-3.5 px-3 sm:px-4 text-center whitespace-nowrap">
                    {order.appSheet === 'SIM' ? (
                      <span className="inline-block px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-[#132338] text-[#E0A24A] border border-[#132338] dark:bg-[#E0A24A]/20 dark:text-[#E0A24A] dark:border-[#E0A24A]/40">
                        SIM
                      </span>
                    ) : (
                      <span className="inline-block px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-[#E3E8EE]/70 text-slate-600 border border-[#132338]/10 dark:bg-white/[0.04] dark:text-[#B4C1D1] dark:border-white/[0.08]">
                        NÃO
                      </span>
                    )}
                  </td>

                  {/* Supervisório */}
                  <td className="py-3.5 px-3 sm:px-4 text-center whitespace-nowrap">
                    {order.supervisory === 'SIM' ? (
                      <span className="inline-block px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-[#E0A24A] text-[#132338] border border-[#C8882F]/40 dark:bg-[#E0A24A] dark:text-[#132338]">
                        SIM
                      </span>
                    ) : (
                      <span className="inline-block px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-[#E3E8EE]/70 text-slate-600 border border-[#132338]/10 dark:bg-white/[0.04] dark:text-[#B4C1D1] dark:border-white/[0.08]">
                        NÃO
                      </span>
                    )}
                  </td>

                  {/* Status selector */}
                  <td className="py-3.5 px-3 sm:px-4 whitespace-nowrap" onClick={e => e.stopPropagation()}>
                    <select
                      value={order.status === 'Pronto' ? 'Em Andamento' : order.status}
                      onChange={e => onUpdateStatus(order.id, e.target.value as OrderStatus)}
                      className={`text-xs font-bold cursor-pointer rounded-lg px-2.5 py-1 border shadow-xs transition focus:outline-none focus:ring-2 focus:ring-[#E0A24A] ${getStatusBadgeStyle(order.status)}`}
                      title="Clique para alterar status rapidamente"
                    >
                      <option value="Pendente" className="bg-white dark:bg-[#132338] text-red-900 dark:text-red-200 font-bold">
                        🔴 Pendente
                      </option>
                      <option value="Em Andamento" className="bg-white dark:bg-[#132338] text-amber-900 dark:text-amber-200 font-bold">
                        🟡 Em Andamento
                      </option>
                      <option value="Entregue" className="bg-white dark:bg-[#132338] text-emerald-900 dark:text-emerald-200 font-bold">
                        🟢 Entregue
                      </option>
                    </select>
                  </td>

                  {/* Delivery Date */}
                  <td className="py-3.5 px-3 sm:px-4 text-[#132338] dark:text-[#E3E8EE] font-semibold whitespace-nowrap font-mono tabular-nums">
                    <div className="flex items-center gap-1.5 text-xs">
                      <Calendar className="w-3.5 h-3.5 text-[#9E6614] dark:text-[#E0A24A]" />
                      <span>{formatDateBR(order.deliveryDate)}</span>
                    </div>
                  </td>

                  {/* Remaining Days */}
                  <td className="py-3.5 px-3 sm:px-4 text-center whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5 justify-center font-semibold">
                      {remaining.isUnder15Days && (
                        <span
                          className="inline-flex items-center justify-center p-1 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-400/60 animate-pulse"
                          title="Atenção: Prazo de entrega inferior a 15 dias!"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                        </span>
                      )}
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold ${remaining.badgeClass}`}>
                        {remaining.text}
                      </span>
                    </div>
                  </td>

                  {/* Environments & Machines Count */}
                  <td className="py-3.5 px-3 sm:px-4 text-center whitespace-nowrap font-mono tabular-nums">
                    <div
                      className="inline-flex items-center gap-2 justify-center text-xs font-semibold text-slate-700 dark:text-slate-300"
                      title={`${totalEnvironments} ambiente(s) e ${totalMachines} máquina(s) no total`}
                    >
                      <span className="inline-flex items-center gap-1 text-[#132338] dark:text-[#E3E8EE]">
                        <Layers className="w-3.5 h-3.5 text-[#9E6614] dark:text-[#E0A24A]" />
                        <span>{totalEnvironments} amb</span>
                      </span>
                      <span className="text-slate-400 dark:text-slate-600">·</span>
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                        <Fan className="w-3.5 h-3.5" />
                        <span>{totalMachines} máq</span>
                      </span>
                    </div>
                  </td>

                  {/* Actions */}
                  <td className="py-3 px-3 sm:py-3.5 sm:px-4 text-right whitespace-nowrap" onClick={e => e.stopPropagation()}>
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => onPrintOrder(order)}
                        title="Imprimir Ficha de Confecção / PDF"
                        className="p-1.5 text-slate-500 hover:text-[#132338] dark:text-[#B4C1D1] dark:hover:text-white hover:bg-[#132338]/10 dark:hover:bg-white/[0.08] rounded-lg transition cursor-pointer"
                      >
                        <Printer className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onDuplicateOrder(order)}
                        title="Duplicar Pedido"
                        className="p-1.5 text-slate-500 hover:text-[#9E6614] dark:text-[#B4C1D1] dark:hover:text-[#E0A24A] hover:bg-[#E0A24A]/15 rounded-lg transition cursor-pointer"
                      >
                        <Copy className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenOrder(order)}
                        title="Editar e Especificar Confecção"
                        className="p-1.5 text-slate-500 hover:text-[#9E6614] dark:text-[#B4C1D1] dark:hover:text-[#E0A24A] hover:bg-[#E0A24A]/15 rounded-lg transition cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteOrder(order.id)}
                        title="Excluir Pedido"
                        className="p-1.5 text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 hover:bg-red-500/10 rounded-lg transition cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
