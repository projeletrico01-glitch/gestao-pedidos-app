import React, { useState, useEffect } from 'react';
import { FilePlus, X, Calendar, User, Hash, FileText, Sparkles } from 'lucide-react';
import { Order } from '../types';
import { getRelativeDate } from '../data/initialData';

export interface NewOrderInitialData {
  orderNumber?: string;
  customer?: string;
  deliveryDate?: string;
  notes?: string;
  environments?: string[];
  fromEmail?: {
    sender: string;
    subject: string;
    rawDate?: string;
  };
}

interface NewOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateOrder: (order: Order) => void;
  initialData?: NewOrderInitialData | null;
}

export const NewOrderModal: React.FC<NewOrderModalProps> = ({
  isOpen,
  onClose,
  onCreateOrder,
  initialData
}) => {
  const [orderNumber, setOrderNumber] = useState(`PV-${Math.floor(1000 + Math.random() * 9000)}`);
  const [customer, setCustomer] = useState('');
  const [appSheet, setAppSheet] = useState<'SIM' | 'NÃO'>('NÃO');
  const [supervisory, setSupervisory] = useState<'SIM' | 'NÃO'>('NÃO');
  const [deliveryDate, setDeliveryDate] = useState(getRelativeDate(7));
  const [notes, setNotes] = useState('');

  // Synchronize fields when modal opens or initialData changes
  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        if (initialData.orderNumber) setOrderNumber(initialData.orderNumber);
        if (initialData.customer) setCustomer(initialData.customer);
        if (initialData.deliveryDate) setDeliveryDate(initialData.deliveryDate);
        if (initialData.notes) setNotes(initialData.notes);
        setAppSheet('NÃO');
        setSupervisory('NÃO');
      } else {
        setOrderNumber(`PV-${Math.floor(1000 + Math.random() * 9000)}`);
        setCustomer('');
        setAppSheet('NÃO');
        setSupervisory('NÃO');
        setDeliveryDate(getRelativeDate(7));
        setNotes('');
      }
    }
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderNumber.trim() || !customer.trim()) return;

    const initialEnvironments = (initialData?.environments && initialData.environments.length > 0)
      ? initialData.environments.map((envName, idx) => ({
          id: 'env-' + Date.now() + '-' + idx,
          name: envName,
          operatingTemperature: '',
          evaporatorDistance: '',
          machines: [],
          panel: { description: '', items: [] },
          accessories: []
        }))
      : [
          {
            id: 'env-' + Date.now(),
            name: 'Ambiente 1',
            operatingTemperature: '',
            evaporatorDistance: '',
            machines: [],
            panel: { description: '', items: [] },
            accessories: []
          }
        ];

    const newOrder: Order = {
      id: 'ord-' + Date.now(),
      orderNumber: orderNumber.trim(),
      customer: customer.trim(),
      appSheet,
      supervisory,
      status: 'Pendente',
      deliveryDate,
      notes: notes.trim(),
      createdAt: new Date().toISOString(),
      environments: initialEnvironments
    };

    onCreateOrder(newOrder);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-[#0F1E31]/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[#F3F5F8] dark:bg-[#132338] backdrop-blur-2xl w-full max-w-md rounded-2xl shadow-2xl border border-[#132338]/15 dark:border-[#E3E8EE]/15 overflow-hidden text-[#132338] dark:text-[#E3E8EE]">
        {/* Header */}
        <div className="bg-[#E3E8EE]/90 dark:bg-[#0D1A2B] px-6 py-4 flex items-center justify-between border-b border-[#132338]/12 dark:border-[#E3E8EE]/12">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[#132338] dark:bg-[#E0A24A]/15 rounded-xl text-[#E0A24A] border border-[#E0A24A]/30">
              <FilePlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-[#132338] dark:text-white">
                Criar Novo Pedido
              </h3>
              <p className="text-xs text-slate-600 dark:text-[#B4C1D1]">
                Inicie a ficha de confecção e montagem
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-500 hover:text-[#132338] dark:text-[#B4C1D1] dark:hover:text-white p-1.5 rounded-lg hover:bg-[#132338]/10 dark:hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Email Auto-fill Notification Badge */}
          {initialData?.fromEmail && (
            <div className="bg-[#E0A24A]/15 dark:bg-[#E0A24A]/15 border border-[#E0A24A]/45 p-3 rounded-xl flex items-start gap-2.5 text-xs text-[#132338] dark:text-[#E3E8EE]">
              <Sparkles className="w-4 h-4 text-[#9E6614] dark:text-[#E0A24A] mt-0.5 shrink-0" />
              <div>
                <div className="font-bold flex items-center gap-1.5 flex-wrap">
                  <span>Importado Automaticamente do Gmail</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#E0A24A] text-[#132338] font-bold">
                    PV · Cliente · Prazo
                  </span>
                </div>
                <p className="text-[11px] text-slate-700 dark:text-[#B4C1D1] mt-0.5">
                  Campos extraídos do e-mail de <strong>{initialData.fromEmail.sender}</strong>.
                </p>
              </div>
            </div>
          )}

          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-[#132338] dark:text-[#E3E8EE] mb-1">
              <Hash className="w-3.5 h-3.5 text-[#9E6614] dark:text-[#E0A24A]" />
              Pedido de Venda (Número / Código) *
            </label>
            <input
              type="text"
              required
              value={orderNumber}
              onChange={e => setOrderNumber(e.target.value)}
              placeholder="Ex: PV-2026-004"
              className="w-full border border-[#132338]/15 dark:border-[#E3E8EE]/15 rounded-xl p-2.5 text-sm font-mono font-bold text-[#9E6614] dark:text-[#E0A24A] bg-white dark:bg-[#0D1A2B] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-[#E0A24A] focus:outline-none"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-[#132338] dark:text-[#E3E8EE] mb-1">
              <User className="w-3.5 h-3.5 text-[#9E6614] dark:text-[#E0A24A]" />
              Cliente / Razão Social *
            </label>
            <input
              type="text"
              required
              value={customer}
              onChange={e => setCustomer(e.target.value)}
              placeholder="Ex: Indústria Clima Total Ltda"
              className="w-full border border-[#132338]/15 dark:border-[#E3E8EE]/15 rounded-xl p-2.5 text-sm font-medium text-[#132338] dark:text-white bg-white dark:bg-[#0D1A2B] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-[#E0A24A] focus:outline-none"
            />
          </div>

          {/* AppSheet & Supervisório: Somente SIM ou NÃO (Controle Pessoal) */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#132338] dark:text-[#E3E8EE] mb-1">
                AppSheet <span className="text-[10px] font-normal text-slate-500 dark:text-[#B4C1D1]">(Controle)</span>
              </label>
              <div className="grid grid-cols-2 p-1 rounded-xl bg-[#E3E8EE] dark:bg-[#0D1A2B] border border-[#132338]/15 dark:border-[#E3E8EE]/15 gap-1">
                {(['SIM', 'NÃO'] as const).map(opt => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setAppSheet(opt)}
                    className={`py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
                      appSheet === opt
                        ? opt === 'SIM'
                          ? 'bg-[#132338] text-[#E0A24A] dark:bg-[#E0A24A] dark:text-[#132338] shadow-xs'
                          : 'bg-white dark:bg-white/15 text-[#132338] dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-[#B4C1D1] hover:text-[#132338] dark:hover:text-white'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#132338] dark:text-[#E3E8EE] mb-1">
                Supervisório <span className="text-[10px] font-normal text-slate-500 dark:text-[#B4C1D1]">(Controle)</span>
              </label>
              <div className="grid grid-cols-2 p-1 rounded-xl bg-[#E3E8EE] dark:bg-[#0D1A2B] border border-[#132338]/15 dark:border-[#E3E8EE]/15 gap-1">
                {(['SIM', 'NÃO'] as const).map(opt => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setSupervisory(opt)}
                    className={`py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
                      supervisory === opt
                        ? opt === 'SIM'
                          ? 'bg-[#132338] text-[#E0A24A] dark:bg-[#E0A24A] dark:text-[#132338] shadow-xs'
                          : 'bg-white dark:bg-white/15 text-[#132338] dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-[#B4C1D1] hover:text-[#132338] dark:hover:text-white'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="flex items-center gap-1 text-xs font-semibold text-[#132338] dark:text-[#E3E8EE] mb-1">
              <Calendar className="w-3.5 h-3.5 text-[#9E6614] dark:text-[#E0A24A]" />
              Data de Entrega *
            </label>
            <input
              type="date"
              required
              value={deliveryDate}
              onChange={e => setDeliveryDate(e.target.value)}
              className="w-full border border-[#132338]/15 dark:border-[#E3E8EE]/15 rounded-xl p-2 text-sm font-mono font-semibold text-[#132338] dark:text-white bg-white dark:bg-[#0D1A2B] focus:ring-2 focus:ring-[#E0A24A] focus:outline-none"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-[#132338] dark:text-[#E3E8EE] mb-1">
              <FileText className="w-3.5 h-3.5 text-slate-500 dark:text-[#B4C1D1]" />
              Observações Gerais (Opcional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Será preenchido automaticamente ao adicionar ambientes e máquinas..."
              className="w-full border border-[#132338]/15 dark:border-[#E3E8EE]/15 rounded-xl p-2.5 text-xs text-[#132338] dark:text-white bg-white dark:bg-[#0D1A2B] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-[#E0A24A] focus:outline-none"
            />
          </div>

          <div className="pt-3 flex items-center justify-end gap-2 border-t border-[#132338]/12 dark:border-[#E3E8EE]/12">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-[#B4C1D1] hover:bg-[#E3E8EE] dark:hover:bg-white/10 rounded-xl transition cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-bold bg-[#E0A24A] hover:bg-[#EBB364] text-[#132338] rounded-xl shadow-[0_6px_20px_-6px_rgba(224,162,74,0.65)] transition active:scale-95 cursor-pointer"
            >
              Criar e Detalhar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
