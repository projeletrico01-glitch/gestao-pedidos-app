import React from 'react';
import { Order } from '../types';
import { formatDateBR, calculateRemainingDays, getOrderTotals } from '../utils/excel';
import { CalendarCheck, ChevronRight, AlertTriangle } from 'lucide-react';

interface OrderCalendarProps {
  orders: Order[];
  onOpenOrder: (order: Order) => void;
}

export const OrderCalendar: React.FC<OrderCalendarProps> = ({
  orders,
  onOpenOrder
}) => {
  if (orders.length === 0) {
    return (
      <div className="glass-surface rounded-2xl p-12 text-center text-slate-500 dark:text-slate-400">
        <CalendarCheck className="w-12 h-12 mx-auto mb-3 text-slate-400 dark:text-slate-600" />
        <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1">
          Nenhum cronograma para exibir
        </h4>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Não há pedidos cadastrados correspondentes aos filtros aplicados.
        </p>
      </div>
    );
  }

  const grouped: Record<string, Order[]> = {};
  orders.forEach(order => {
    const key = order.deliveryDate || 'Sem Data';
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(order);
  });

  const sortedDates = Object.keys(grouped).sort();

  return (
    <div className="glass-surface p-5 sm:p-6 rounded-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#132338]/12 dark:border-[#E3E8EE]/10 pb-4">
        <div>
          <h3 className="text-base font-bold text-[#132338] dark:text-white flex items-center gap-2">
            <CalendarCheck className="w-5 h-5 text-[#9E6614] dark:text-[#E0A24A]" />
            Cronograma de Entregas e Prazos
          </h3>
          <p className="text-xs text-slate-600 dark:text-[#B4C1D1] mt-0.5">
            Pedidos agrupados cronologicamente pela data de entrega acordada com o cliente
          </p>
        </div>
        <span className="text-xs font-semibold text-[#132338] dark:text-[#E3E8EE] bg-[#E3E8EE]/80 dark:bg-white/[0.06] border border-[#132338]/12 dark:border-white/10 px-3 py-1 rounded-full font-mono tabular-nums">
          {sortedDates.length} data(s) agendada(s)
        </span>
      </div>

      <div className="space-y-4">
        {sortedDates.map(dateKey => {
          const list = grouped[dateKey];
          const remaining = calculateRemainingDays(dateKey);

          return (
            <div
              key={dateKey}
              className="glass-card rounded-xl overflow-hidden"
            >
              <div className="bg-[#E3E8EE]/70 dark:bg-[#0D1A2B]/65 px-4 py-3 border-b border-[#132338]/10 dark:border-[#E3E8EE]/[0.08] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-sm text-[#132338] dark:text-white">
                    {formatDateBR(dateKey)}
                  </span>
                  <span className="text-xs text-slate-600 dark:text-[#B4C1D1]">
                    ({list.length} {list.length === 1 ? 'pedido' : 'pedidos'})
                  </span>
                </div>
                <span className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${remaining.badgeClass}`}>
                  {remaining.text}
                </span>
              </div>

              <div className="divide-y divide-[#132338]/10 dark:divide-white/[0.06]">
                {list.map(order => {
                  const orderRem = calculateRemainingDays(order.deliveryDate, order.status);
                  const { totalEnvironments, totalMachines } = getOrderTotals(order);

                  return (
                    <div
                      key={order.id}
                      onClick={() => onOpenOrder(order)}
                      className="p-3.5 px-4 hover:bg-[#E0A24A]/[0.08] dark:hover:bg-[#E0A24A]/[0.06] transition-colors flex items-center justify-between gap-3 cursor-pointer group"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-mono font-bold text-sm text-[#9E6614] dark:text-[#E0A24A] group-hover:underline">
                            {order.orderNumber}
                          </span>
                          <span className="font-semibold text-sm text-[#132338] dark:text-white truncate">
                            {order.customer}
                          </span>
                          {order.appSheet === 'SIM' && (
                            <span className="text-[10px] bg-[#132338] text-[#E0A24A] dark:bg-[#E0A24A]/20 dark:text-[#E0A24A] font-bold px-1.5 py-0.5 rounded border border-[#132338] dark:border-[#E0A24A]/40">
                              AppSheet
                            </span>
                          )}
                          {orderRem.isUnder15Days && (
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-500 animate-pulse" />
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
                          <span className="font-mono tabular-nums">
                            {totalEnvironments} amb · {totalMachines} máq
                          </span>
                          {order.notes && (
                            <span className="line-clamp-1 italic text-slate-500 dark:text-slate-400">
                              "{order.notes}"
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span
                          className={`text-xs px-2.5 py-1 rounded-full font-bold ${
                            order.status === 'Pendente'
                              ? 'bg-red-100 text-red-800 border border-red-200 dark:bg-red-500/15 dark:text-red-200 dark:border-red-500/30'
                              : order.status === 'Entregue'
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-200 dark:border-emerald-500/30'
                                : 'bg-amber-100 text-amber-900 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-200 dark:border-amber-500/30'
                          }`}
                        >
                          {order.status === 'Pronto' ? 'Em Andamento' : order.status}
                        </span>
                        <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#9E6614] dark:group-hover:text-[#E0A24A] group-hover:translate-x-0.5 transition" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
