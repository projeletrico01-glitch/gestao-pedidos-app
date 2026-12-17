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
    <div className="fixed inset-0 bg-slate-950/65 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white/95 dark:bg-[#0B1733]/95 backdrop-blur-2xl w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 dark:border-white/15 overflow-hidden text-slate-900 dark:text-slate-100">
        {/* Header */}
        <div className="bg-slate-100/90 dark:bg-[#071126] px-6 py-4 flex items-center justify-between border-b border-slate-200 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-blue-500/15 dark:bg-blue-500/20 rounded-xl text-blue-600 dark:text-blue-300 border border-blue-500/25">
              <FilePlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-slate-950 dark:text-white">
                Criar Novo Pedido
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Inicie a ficha de confecção e montagem
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-500 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Email Auto-fill Notification Badge */}
          {initialData?.fromEmail && (
            <div className="bg-amber-50 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-400/35 p-3 rounded-xl flex items-start gap-2.5 text-xs text-amber-950 dark:text-amber-100">
              <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-300 mt-0.5 shrink-0" />
              <div>
                <div className="font-bold flex items-center gap-1.5 flex-wrap">
                  <span>Importado Automaticamente do Gmail</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-200/80 dark:bg-amber-400/25 text-amber-950 dark:text-amber-200 font-bold">
                    PV · Cliente · Prazo
                  </span>
                </div>
                <p className="text-[11px] text-amber-800 dark:text-amber-200/90 mt-0.5">
                  Campos extraídos do e-mail de <strong>{initialData.fromEmail.sender}</strong>.
                </p>
              </div>
            </div>
          )}

          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
              <Hash className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              Pedido de Venda (Número / Código) *
            </label>
            <input
              type="text"
              required
              value={orderNumber}
              onChange={e => setOrderNumber(e.target.value)}
              placeholder="Ex: PV-2026-004"
              className="w-full border border-slate-300 dark:border-white/15 rounded-xl p-2.5 text-sm font-mono font-bold text-blue-700 dark:text-blue-300 bg-white dark:bg-[#08132B] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
              <User className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              Cliente / Razão Social *
            </label>
            <input
              type="text"
              required
              value={customer}
              onChange={e => setCustomer(e.target.value)}
              placeholder="Ex: Indústria Clima Total Ltda"
              className="w-full border border-slate-300 dark:border-white/15 rounded-xl p-2.5 text-sm font-medium text-slate-950 dark:text-white bg-white dark:bg-[#08132B] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          {/* AppSheet & Supervisório: Somente SIM ou NÃO (Controle Pessoal) */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                AppSheet <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">(Controle)</span>
              </label>
              <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-[#08132B] border border-slate-300/80 dark:border-white/15 gap-1">
                {(['SIM', 'NÃO'] as const).map(opt => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setAppSheet(opt)}
                    className={`py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
                      appSheet === opt
                        ? opt === 'SIM'
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                Supervisório <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">(Controle)</span>
              </label>
              <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-[#08132B] border border-slate-300/80 dark:border-white/15 gap-1">
                {(['SIM', 'NÃO'] as const).map(opt => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setSupervisory(opt)}
                    className={`py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
                      supervisory === opt
                        ? opt === 'SIM'
                          ? 'bg-cyan-600 text-white shadow-xs'
                          : 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="flex items-center gap-1 text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
              <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              Data de Entrega *
            </label>
            <input
              type="date"
              required
              value={deliveryDate}
              onChange={e => setDeliveryDate(e.target.value)}
              className="w-full border border-slate-300 dark:border-white/15 rounded-xl p-2 text-sm font-mono font-semibold text-slate-950 dark:text-white bg-white dark:bg-[#08132B] focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
              <FileText className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              Observações Gerais (Opcional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Será preenchido automaticamente ao adicionar ambientes e máquinas..."
              className="w-full border border-slate-300 dark:border-white/15 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white bg-white dark:bg-[#08132B] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-200 dark:border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 rounded-xl transition cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white rounded-xl shadow-[0_0_20px_-4px_rgba(37,99,235,0.6)] transition active:scale-95 cursor-pointer"
            >
              Criar e Detalhar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
