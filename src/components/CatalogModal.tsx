import React, { useState, useRef } from 'react';
import { 
  BookMarked, 
  X, 
  FileSpreadsheet, 
  Download, 
  Upload, 
  Plus, 
  Search, 
  Trash2, 
  RotateCcw,
  Tag,
  Check,
  AlertCircle
} from 'lucide-react';
import { CatalogItem } from '../types';
import { 
  readCatalogFromExcel, 
  downloadCatalogTemplate, 
  exportCatalogToExcel 
} from '../utils/excel';
import { initialCatalogData } from '../data/initialData';

interface CatalogModalProps {
  isOpen: boolean;
  catalog: CatalogItem[];
  onClose: () => void;
  onUpdateCatalog: (newCatalog: CatalogItem[]) => void;
  onShowToast: (msg: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
}

export const CatalogModal: React.FC<CatalogModalProps> = ({
  isOpen,
  catalog,
  onClose,
  onUpdateCatalog,
  onShowToast
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Componentes');
  const [unit, setUnit] = useState('UN');
  const [price, setPrice] = useState('');

  const excelInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const categories = Array.from(new Set(['Máquinas', 'Quadros', 'Componentes', 'Acessórios', ...catalog.map(c => c.category || 'Geral')]));

  const filteredCatalog = catalog.filter(item => {
    const matchesSearch = 
      item.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.category && item.category.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesCategory = selectedCategory === 'ALL' || item.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = code.trim().toUpperCase();
    const cleanName = name.trim();

    if (!cleanCode || !cleanName) {
      onShowToast('Informe o código e a descrição do item.', 'warning');
      return;
    }

    const existingIdx = catalog.findIndex(c => c.code.toUpperCase() === cleanCode);
    const newItem: CatalogItem = {
      code: cleanCode,
      name: cleanName,
      category: category || 'Geral',
      unit: unit || 'UN',
      price: price ? parseFloat(price) : undefined
    };

    if (existingIdx >= 0) {
      const updated = [...catalog];
      updated[existingIdx] = newItem;
      onUpdateCatalog(updated);
      onShowToast(`Item ${cleanCode} atualizado no catálogo!`, 'success');
    } else {
      onUpdateCatalog([...catalog, newItem]);
      onShowToast(`Item ${cleanCode} adicionado com sucesso!`, 'success');
    }

    setCode('');
    setName('');
    setPrice('');
  };

  const handleRemoveItem = (itemCode: string) => {
    const updated = catalog.filter(c => c.code !== itemCode);
    onUpdateCatalog(updated);
    onShowToast(`Item ${itemCode} removido do catálogo.`, 'info');
  };

  const handleClearCatalog = () => {
    if (window.confirm('Tem certeza de que deseja apagar TODOS os itens do catálogo?')) {
      onUpdateCatalog([]);
      onShowToast('Catálogo limpo com sucesso.', 'info');
    }
  };

  const handleResetDefault = () => {
    if (window.confirm('Restaurar o catálogo técnico padrão de fábrica?')) {
      onUpdateCatalog([...initialCatalogData]);
      onShowToast('Catálogo padrão restaurado com sucesso!', 'success');
    }
  };

  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const result = await readCatalogFromExcel(file);
    if (result.error) {
      onShowToast(result.error, 'error');
      e.target.value = '';
      return;
    }

    if (result.items.length === 0) {
      onShowToast('Nenhum item válido encontrado na planilha.', 'warning');
      e.target.value = '';
      return;
    }

    // Merge or update catalog
    const updated = [...catalog];
    let added = 0;
    let updatedCount = 0;

    result.items.forEach(newItem => {
      const idx = updated.findIndex(c => c.code.toUpperCase() === newItem.code.toUpperCase());
      if (idx >= 0) {
        updated[idx] = { ...updated[idx], ...newItem };
        updatedCount++;
      } else {
        updated.push(newItem);
        added++;
      }
    });

    onUpdateCatalog(updated);
    onShowToast(`Importação Excel: ${added} novos itens, ${updatedCount} atualizados!`, 'success');
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 bg-[#0F1E31]/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#F3F5F8] dark:bg-[#132338] backdrop-blur-2xl w-full max-w-4xl rounded-2xl shadow-2xl border border-[#132338]/15 dark:border-[#E3E8EE]/15 overflow-hidden flex flex-col max-h-[92vh] text-[#132338] dark:text-[#E3E8EE]">
        
        {/* Header */}
        <div className="bg-[#E3E8EE]/90 dark:bg-[#0D1A2B] px-6 py-4 flex items-center justify-between border-b border-[#132338]/12 dark:border-[#E3E8EE]/12">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[#132338] dark:bg-[#E0A24A]/15 rounded-xl text-[#E0A24A] border border-[#E0A24A]/30">
              <BookMarked className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-[#132338] dark:text-white">Catálogo de Itens &amp; Códigos</h3>
              <p className="text-xs text-slate-600 dark:text-[#B4C1D1]">Banco de peças para autopreenchimento por código</p>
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

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-6">
          
          {/* Excel Integration Banner */}
          <div className="bg-emerald-50/80 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-400/25 p-4 rounded-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-emerald-950 dark:text-emerald-200 flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                Importar e Exportar Catálogo com Excel
              </h4>
              <p className="text-xs text-emerald-800 dark:text-emerald-300/90 leading-relaxed">
                Carregue arquivos <strong>.xlsx</strong> ou <strong>.xls</strong> contendo colunas como <code>Código</code>, <code>Nome / Descrição</code>, <code>Categoria</code> e <code>Unidade</code>.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
              <button
                type="button"
                onClick={downloadCatalogTemplate}
                className="px-3 py-2 bg-white hover:bg-emerald-100 dark:bg-white/[0.06] dark:hover:bg-white/10 text-emerald-800 dark:text-emerald-200 text-xs font-semibold rounded-lg border border-emerald-300 dark:border-emerald-400/30 transition flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Download className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                <span>Modelo Excel</span>
              </button>

              <button
                type="button"
                onClick={() => exportCatalogToExcel(catalog)}
                className="px-3 py-2 bg-white hover:bg-emerald-100 dark:bg-white/[0.06] dark:hover:bg-white/10 text-emerald-800 dark:text-emerald-200 text-xs font-semibold rounded-lg border border-emerald-300 dark:border-emerald-400/30 transition flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                <span>Exportar (.xlsx)</span>
              </button>

              <input
                type="file"
                ref={excelInputRef}
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={handleExcelImport}
              />
              <button
                type="button"
                onClick={() => excelInputRef.current?.click()}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg shadow-sm transition flex items-center gap-1.5 active:scale-95 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>Carregar Excel</span>
              </button>
            </div>
          </div>

          {/* Quick Manual Item Add Form */}
          <div className="bg-[#E3E8EE]/70 dark:bg-[#0D1A2B]/65 border border-[#132338]/12 dark:border-[#E3E8EE]/12 p-4 rounded-xl space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#132338] dark:text-[#E3E8EE] flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-[#9E6614] dark:text-[#E0A24A]" />
              <span>Cadastrar Novo Item Manualmente</span>
            </h4>
            
            <form onSubmit={handleAddItem} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-3">
                <input
                  type="text"
                  placeholder="Código (ex: COMP-01)"
                  value={code}
                  onChange={e => setCode(e.target.value.toUpperCase())}
                  required
                  className="w-full border border-[#132338]/15 dark:border-[#E3E8EE]/15 rounded-lg p-2 text-xs font-mono font-bold uppercase text-[#9E6614] dark:text-[#E0A24A] bg-white dark:bg-[#0F1E31] focus:ring-2 focus:ring-[#E0A24A] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-4">
                <input
                  type="text"
                  placeholder="Nome / Descrição da Peça"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  required
                  className="w-full border border-[#132338]/15 dark:border-[#E3E8EE]/15 rounded-lg p-2 text-xs text-[#132338] dark:text-white bg-white dark:bg-[#0F1E31] focus:ring-2 focus:ring-[#E0A24A] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <select
                  value={category}
                  onChange={e => setCategory(e.target.value)}
                  className="w-full border border-[#132338]/15 dark:border-[#E3E8EE]/15 rounded-lg p-2 text-xs bg-white dark:bg-[#0F1E31] text-[#132338] dark:text-[#E3E8EE] focus:ring-2 focus:ring-[#E0A24A] focus:outline-none"
                >
                  <option value="Máquinas">Máquinas</option>
                  <option value="Quadros">Quadros</option>
                  <option value="Componentes">Componentes</option>
                  <option value="Acessórios">Acessórios</option>
                  <option value="Geral">Geral</option>
                </select>
              </div>

              <div className="sm:col-span-1">
                <input
                  type="text"
                  placeholder="Unidade"
                  value={unit}
                  onChange={e => setUnit(e.target.value.toUpperCase())}
                  className="w-full border border-[#132338]/15 dark:border-[#E3E8EE]/15 rounded-lg p-2 text-xs text-center uppercase bg-white dark:bg-[#0F1E31] text-[#132338] dark:text-white focus:ring-2 focus:ring-[#E0A24A] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="w-full py-2 bg-[#E0A24A] hover:bg-[#EBB364] text-[#132338] font-bold text-xs rounded-lg transition shadow-sm flex items-center justify-center gap-1 active:scale-95 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Salvar</span>
                </button>
              </div>
            </form>
          </div>

          {/* Catalog Items Table */}
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#132338] dark:text-[#E3E8EE]">
                  Itens Cadastrados no Banco
                </h4>
                <span className="bg-[#E3E8EE] dark:bg-white/10 text-[#132338] dark:text-[#E3E8EE] text-xs px-2 py-0.5 rounded-full font-bold font-mono tabular-nums">
                  {filteredCatalog.length} de {catalog.length}
                </span>
              </div>

              {/* Filters */}
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    placeholder="Filtrar código, nome..."
                    className="border border-[#132338]/15 dark:border-[#E3E8EE]/15 rounded-lg pl-8 pr-3 py-1 text-xs bg-white dark:bg-[#0D1A2B] text-[#132338] dark:text-white focus:ring-2 focus:ring-[#E0A24A] focus:outline-none w-44"
                  />
                </div>

                <select
                  value={selectedCategory}
                  onChange={e => setSelectedCategory(e.target.value)}
                  className="border border-[#132338]/15 dark:border-[#E3E8EE]/15 rounded-lg px-2.5 py-1 text-xs bg-white dark:bg-[#0D1A2B] text-[#132338] dark:text-[#E3E8EE] focus:ring-2 focus:ring-[#E0A24A] focus:outline-none"
                >
                  <option value="ALL">Todas Categorias</option>
                  {categories.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="border border-[#132338]/12 dark:border-[#E3E8EE]/12 rounded-xl overflow-hidden max-h-64 overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#E3E8EE] dark:bg-[#0D1A2B] text-[#132338] dark:text-[#E3E8EE] font-semibold uppercase border-b border-[#132338]/12 dark:border-[#E3E8EE]/12 sticky top-0 z-10">
                  <tr>
                    <th className="p-2.5 w-32">Código</th>
                    <th className="p-2.5">Descrição / Nome do Item</th>
                    <th className="p-2.5 w-28">Categoria</th>
                    <th className="p-2.5 text-center w-16">Unidade</th>
                    <th className="p-2.5 text-right w-16">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#132338]/10 dark:divide-white/[0.06] bg-white dark:bg-[#132338]">
                  {filteredCatalog.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-slate-400">
                        Nenhum item localizado com os filtros informados.
                      </td>
                    </tr>
                  ) : (
                    filteredCatalog.map(item => (
                      <tr key={item.code} className="hover:bg-[#E0A24A]/[0.08] dark:hover:bg-white/[0.04] transition">
                        <td className="p-2.5 font-mono font-bold text-[#9E6614] dark:text-[#E0A24A]">
                          {item.code}
                        </td>
                        <td className="p-2.5 text-[#132338] dark:text-[#E3E8EE] font-medium">
                          {item.name}
                        </td>
                        <td className="p-2.5">
                          <span className="px-2 py-0.5 bg-[#E3E8EE]/80 dark:bg-white/10 text-[#132338] dark:text-[#E3E8EE] rounded text-[11px] font-medium border border-[#132338]/10 dark:border-white/10">
                            {item.category || 'Geral'}
                          </span>
                        </td>
                        <td className="p-2.5 text-center text-slate-500 dark:text-[#B4C1D1] font-mono text-[11px]">
                          {item.unit || 'UN'}
                        </td>
                        <td className="p-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item.code)}
                            className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/15 rounded transition cursor-pointer"
                            title="Excluir do catálogo"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="bg-[#E3E8EE]/90 dark:bg-[#0D1A2B] px-6 py-3 border-t border-[#132338]/12 dark:border-[#E3E8EE]/12 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleClearCatalog}
              className="text-xs text-red-600 dark:text-red-400 hover:underline font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Limpar Catálogo</span>
            </button>
            <span className="text-slate-300 dark:text-white/20">|</span>
            <button
              type="button"
              onClick={handleResetDefault}
              className="text-xs text-slate-600 dark:text-[#B4C1D1] hover:text-[#132338] dark:hover:text-white hover:underline font-medium flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restaurar Padrão</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-bold bg-[#132338] dark:bg-[#E0A24A] text-[#E0A24A] dark:text-[#132338] rounded-lg hover:bg-[#192F4B] dark:hover:bg-[#EBB364] transition cursor-pointer"
          >
            Concluir
          </button>
        </div>

      </div>
    </div>
  );
};
