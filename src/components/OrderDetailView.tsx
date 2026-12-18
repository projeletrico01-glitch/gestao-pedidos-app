import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { DropletView } from './DropletMotion';
import { 
  ArrowLeft, 
  Save, 
  Printer, 
  BookMarked, 
  Plus, 
  Trash2, 
  Copy, 
  Fan, 
  Cpu, 
  Plug, 
  Layers, 
  CheckCircle2, 
  Clock, 
  AlertTriangle,
  Info,
  Calendar,
  Sparkles,
  LayoutGrid,
  ListOrdered,
  Minus,
  X,
  Thermometer,
  Ruler,
  SlidersHorizontal,
  Radio,
  Sliders,
  ChevronDown,
  ChevronUp,
  FileCode,
  FileSpreadsheet,
  FileDown,
  Upload,
  Ban,
  ShieldAlert,
  CheckSquare,
  Square,
  Maximize2,
  Minimize2,
  RefreshCw
} from 'lucide-react';
import { Order, OrderStatus, Environment, Machine, CodeItem, CatalogItem, ExcludedComponentItem } from '../types';
import { 
  calculateRemainingDays, 
  getOrderTotals,
  readComponentsFromExcel,
  downloadComponentsTemplate,
  ImportedComponentItem
} from '../utils/excel';
import { NomenclatureDecoder } from './NomenclatureDecoder';
import { buildAutoOrderNotes } from '../utils/orderNotes';

export interface PreviewImportItem extends ImportedComponentItem {
  selected: boolean;
  wasExcluded: boolean;
  excludedFrom?: string;
}
import { 
  getBlockedMemory, 
  saveBlockedMemory, 
  addToBlockedMemory, 
  removeFromBlockedMemory, 
  clearBlockedMemory, 
  checkIsBlocked 
} from '../utils/blockedMemory';
import { decodeMachineNomenclature, decodePanelNomenclature, NomenclatureResult } from '../utils/nomenclature';

interface OrderDetailViewProps {
  order: Order;
  catalog: CatalogItem[];
  onBack: () => void;
  onSaveOrder: (updatedOrder: Order) => void;
  onOpenCatalog: () => void;
  onSaveItemToCatalog?: (code: string, name: string) => void;
  onPrintOrder?: (order: Order) => void;
  onShowToast: (msg: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
}

export const OrderDetailView: React.FC<OrderDetailViewProps> = ({
  order,
  catalog,
  onBack,
  onSaveOrder,
  onOpenCatalog,
  onSaveItemToCatalog,
  onPrintOrder,
  onShowToast
}) => {
  // Local working copy of the order
  const [currentOrder, setCurrentOrder] = useState<Order>(() => JSON.parse(JSON.stringify(order)));
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [envDisplayMode, setEnvDisplayMode] = useState<'tabs' | 'cards'>('tabs');
  const [activeEnvTab, setActiveEnvTab] = useState(0);

  // Focus mode state: when set to an environment ID, that environment occupies full view, hiding the other sections of the order
  const [focusedEnvId, setFocusedEnvId] = useState<string | null>(null);
  const [autoSyncNotes, setAutoSyncNotes] = useState<boolean>(true);

  // Quick Add states for each section
  const [quickMachineCode, setQuickMachineCode] = useState<{ [machineId: string]: string }>({});
  const [quickMachineQty, setQuickMachineQty] = useState<{ [machineId: string]: number }>({});

  const [quickPanelCode, setQuickPanelCode] = useState<{ [envId: string]: string }>({});
  const [quickPanelQty, setQuickPanelQty] = useState<{ [envId: string]: number }>({});

  const [quickAccCode, setQuickAccCode] = useState<{ [envId: string]: string }>({});
  const [quickAccQty, setQuickAccQty] = useState<{ [envId: string]: number }>({});

  // Confirmation modal state for environment deletion
  const [envToDelete, setEnvToDelete] = useState<{ index: number; name: string } | null>(null);

  // Nomenclature decoder modal state
  const [isNomenclatureModalOpen, setIsNomenclatureModalOpen] = useState(false);

  // Collapsed states for Machines, Panels and Accessories (Minimize / Expand)
  const [collapsedMachines, setCollapsedMachines] = useState<{ [machineId: string]: boolean }>({});
  const [collapsedPanels, setCollapsedPanels] = useState<{ [envId: string]: boolean }>({});
  const [collapsedAccessories, setCollapsedAccessories] = useState<{ [envId: string]: boolean }>({});

  // Modal to view/manage excluded components & persistent memory
  const [isExcludedModalOpen, setIsExcludedModalOpen] = useState(false);
  const [newExcludedCode, setNewExcludedCode] = useState('');
  const [newExcludedName, setNewExcludedName] = useState('');
  const [blockedMemoryList, setBlockedMemoryList] = useState<ExcludedComponentItem[]>(getBlockedMemory);
  const [blockedSearchQuery, setBlockedSearchQuery] = useState('');

  // Machine & Panel Component Excel Import preview state
  const [componentImportPreview, setComponentImportPreview] = useState<{
    envIdx: number;
    mIdx?: number;
    isPanel?: boolean;
    targetTitle: string;
    items: PreviewImportItem[];
    filterTab: 'all' | 'ready' | 'excluded';
  } | null>(null);

  const machineFileInputRefs = useRef<{ [key: string]: HTMLInputElement | null }>({});
  const panelFileInputRefs = useRef<{ [key: string]: HTMLInputElement | null }>({});

  useEffect(() => {
    setCurrentOrder(JSON.parse(JSON.stringify(order)));
    setHasUnsavedChanges(false);
    setActiveEnvTab(0);
    setFocusedEnvId(null);
    setAutoSyncNotes(true);
  }, [order.id]);

  // Exit focus mode on Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && focusedEnvId) {
        setFocusedEnvId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [focusedEnvId]);

  const remaining = calculateRemainingDays(currentOrder.deliveryDate, currentOrder.status);

  // Technical Summary Calculations using shared getOrderTotals
  const { totalEnvironments, totalMachines, totalPanelItems, totalAccessories } = getOrderTotals(currentOrder);

  // Auto-sync order state to parent so that table, kanban and local storage always reflect real-time counts
  useEffect(() => {
    if (hasUnsavedChanges) {
      onSaveOrder(currentOrder);
    }
  }, [currentOrder, hasUnsavedChanges, onSaveOrder]);

  // Auto lookup helper: returns item name if code matches in catalog
  const lookupNameByCode = (code: string): string | null => {
    if (!code) return null;
    const match = catalog.find(c => c.code.trim().toUpperCase() === code.trim().toUpperCase());
    return match ? match.name : null;
  };

  const handleFieldChange = (field: keyof Order, value: any) => {
    setCurrentOrder(prev => ({ ...prev, [field]: value }));
    setHasUnsavedChanges(true);
  };

  const handleBack = () => {
    if (hasUnsavedChanges) {
      onSaveOrder(currentOrder);
      setHasUnsavedChanges(false);
    }
    onBack();
  };

  const handleSave = () => {
    if (!currentOrder.orderNumber.trim() || !currentOrder.customer.trim()) {
      onShowToast('Preencha o Número do Pedido e o Nome do Cliente.', 'warning');
      return;
    }
    onSaveOrder(currentOrder);
    setHasUnsavedChanges(false);
    onShowToast(`Pedido ${currentOrder.orderNumber} salvo com sucesso!`, 'success');
  };

  const applyEnvironmentsUpdate = (
    nextEnvs: Environment[],
    extraPatch?: Partial<Order>
  ) => {
    setCurrentOrder(prev => {
      const nextOrder: Order = {
        ...prev,
        ...(extraPatch || {}),
        environments: nextEnvs
      };
      if (autoSyncNotes) {
        nextOrder.notes = buildAutoOrderNotes(nextEnvs);
      }
      return nextOrder;
    });
    setHasUnsavedChanges(true);
  };

  // Environment operations
  const handleAddEnvironment = () => {
    const newIdx = currentOrder.environments?.length || 0;
    const newEnv: Environment = {
      id: 'env-' + Date.now(),
      name: `Ambiente ${newIdx + 1}`,
      operatingTemperature: '',
      evaporatorDistance: '',
      machines: [
        {
          id: 'm-' + Date.now(),
          name: '',
          quantity: 1,
          items: [{ code: '', name: '', quantity: 1 }]
        }
      ],
      panel: {
        description: '',
        items: [{ code: '', name: '', quantity: 1 }]
      },
      accessories: [{ code: '', name: '', quantity: 1 }]
    };

    applyEnvironmentsUpdate([...(currentOrder.environments || []), newEnv]);
    setActiveEnvTab(newIdx);
  };

  const handleDuplicateEnvironment = (envIdx: number) => {
    const sourceEnv = currentOrder.environments[envIdx];
    if (!sourceEnv) return;

    const clonedEnv: Environment = JSON.parse(JSON.stringify(sourceEnv));
    clonedEnv.id = 'env-' + Date.now();
    clonedEnv.name = `${sourceEnv.name} (Cópia)`;

    // Assign new IDs to machines
    clonedEnv.machines = (clonedEnv.machines || []).map(m => ({
      ...m,
      id: 'm-' + Math.random().toString(36).substring(2, 9)
    }));

    const updated = [...currentOrder.environments];
    updated.splice(envIdx + 1, 0, clonedEnv);

    applyEnvironmentsUpdate(updated);
    setActiveEnvTab(envIdx + 1);
    onShowToast('Ambiente duplicado com sucesso!', 'info');
  };

  const handlePromptRemoveEnvironment = (envIdx: number) => {
    const env = currentOrder.environments[envIdx];
    const name = env?.name?.trim() ? env.name : `Ambiente ${envIdx + 1}`;
    setEnvToDelete({ index: envIdx, name });
  };

  const handleConfirmDeleteEnvironment = () => {
    if (!envToDelete) return;
    const { index, name } = envToDelete;
    const updated = [...(currentOrder.environments || [])];
    if (index >= 0 && index < updated.length) {
      const deletedEnv = updated[index];
      updated.splice(index, 1);
      if (focusedEnvId && (focusedEnvId === deletedEnv?.id || updated.length === 0)) {
        setFocusedEnvId(null);
      }
      applyEnvironmentsUpdate(updated);
      setActiveEnvTab(prev => {
        if (updated.length === 0) return 0;
        return Math.min(prev, updated.length - 1);
      });
      onShowToast(`Ambiente "${name}" excluído com sucesso!`, 'info');
    }
    setEnvToDelete(null);
  };

  const handleUpdateEnvName = (envIdx: number, val: string) => {
    const updated = [...currentOrder.environments];
    updated[envIdx] = { ...updated[envIdx], name: val };
    applyEnvironmentsUpdate(updated);
  };

  const handleUpdateEnvField = (
    envIdx: number, 
    field: 'name' | 'operatingTemperature' | 'evaporatorDistance' | 'machineModelCode' | 'panelModelCode', 
    val: string
  ) => {
    const updated = [...currentOrder.environments];
    const envCopy: Environment = { ...updated[envIdx], [field]: val };
    let extraPatch: Partial<Order> | undefined;

    // Auto-detect parameters if typing/pasting nomenclature code
    if (field === 'machineModelCode' && val.trim()) {
      const decoded = decodeMachineNomenclature(val);
      if (decoded.detectedOperatingTemp && !envCopy.operatingTemperature) {
        envCopy.operatingTemperature = decoded.detectedOperatingTemp;
      }
      if (decoded.detectedDistance && !envCopy.evaporatorDistance) {
        envCopy.evaporatorDistance = decoded.detectedDistance;
      }
      if (decoded.detectedSupervisory && currentOrder.supervisory !== 'SIM') {
        extraPatch = { supervisory: 'SIM' };
      }
    } else if (field === 'panelModelCode' && val.trim()) {
      const decoded = decodePanelNomenclature(val);
      if (decoded.detectedSupervisory && currentOrder.supervisory !== 'SIM') {
        extraPatch = { supervisory: 'SIM' };
      }
    }

    updated[envIdx] = envCopy;
    applyEnvironmentsUpdate(updated, extraPatch);
  };

  const handleApplyMachineNomenclature = (envIdx: number, code: string, decoded: NomenclatureResult) => {
    const updated = [...currentOrder.environments];
    const env = updated[envIdx];
    if (!env) return;
    const envCopy: Environment = {
      ...env,
      machineModelCode: code,
      machines: (env.machines || []).map((m, idx) => {
        if (idx === 0 && (!m.name || m.name.startsWith('Ambiente') || m.name.startsWith('Máquina'))) {
          return { ...m, name: code };
        }
        return m;
      })
    };

    if (decoded.detectedOperatingTemp && !envCopy.operatingTemperature) {
      envCopy.operatingTemperature = decoded.detectedOperatingTemp;
    }
    if (decoded.detectedDistance && !envCopy.evaporatorDistance) {
      envCopy.evaporatorDistance = decoded.detectedDistance;
    }
    const extraPatch: Partial<Order> | undefined =
      decoded.detectedSupervisory && currentOrder.supervisory !== 'SIM'
        ? { supervisory: 'SIM' }
        : undefined;

    updated[envIdx] = envCopy;
    applyEnvironmentsUpdate(updated, extraPatch);
    onShowToast(`Nomenclatura da máquina [${code}] aplicada com sucesso!`, 'success');
  };

  const handleApplyPanelNomenclature = (envIdx: number, code: string, decoded: NomenclatureResult) => {
    const updated = [...currentOrder.environments];
    const env = updated[envIdx];
    if (!env) return;
    const panelDesc =
      !env.panel?.description || env.panel.description.startsWith('Quadro de comando não especificado')
        ? `${decoded.typeName} - ${code}`
        : env.panel.description;
    const envCopy: Environment = {
      ...env,
      panelModelCode: code,
      panel: {
        description: panelDesc,
        items: env.panel?.items || []
      }
    };

    const extraPatch: Partial<Order> | undefined =
      decoded.detectedSupervisory && currentOrder.supervisory !== 'SIM'
        ? { supervisory: 'SIM' }
        : undefined;

    updated[envIdx] = envCopy;
    applyEnvironmentsUpdate(updated, extraPatch);
    onShowToast(`Nomenclatura do quadro [${code}] aplicada com sucesso!`, 'success');
  };

  // Machine operations
  const handleAddMachine = (envIdx: number) => {
    const updated = [...currentOrder.environments];
    const env = updated[envIdx];
    const nextMachines = [
      ...(env.machines || []),
      {
        id: 'm-' + Date.now(),
        name: '',
        quantity: 1,
        items: [{ code: '', name: '', quantity: 1 }]
      }
    ];
    updated[envIdx] = { ...env, machines: nextMachines };
    applyEnvironmentsUpdate(updated);
  };

  const handleRemoveMachine = (envIdx: number, mIdx: number) => {
    const updated = [...currentOrder.environments];
    const nextMachines = [...(updated[envIdx].machines || [])];
    nextMachines.splice(mIdx, 1);
    updated[envIdx] = { ...updated[envIdx], machines: nextMachines };
    applyEnvironmentsUpdate(updated);
  };

  const handleUpdateMachine = (envIdx: number, mIdx: number, field: keyof Machine, val: any) => {
    const updated = [...currentOrder.environments];
    const nextMachines = [...(updated[envIdx].machines || [])];
    nextMachines[mIdx] = { ...nextMachines[mIdx], [field]: val };
    updated[envIdx] = { ...updated[envIdx], machines: nextMachines };
    applyEnvironmentsUpdate(updated);
  };

  // Machine Items (Components) operations
  const handleAddMachineItem = (envIdx: number, mIdx: number, defaultQty: number = 1) => {
    const updated = [...currentOrder.environments];
    if (!updated[envIdx].machines[mIdx].items) updated[envIdx].machines[mIdx].items = [];
    updated[envIdx].machines[mIdx].items.push({ code: '', name: '', quantity: defaultQty });
    setCurrentOrder(prev => ({ ...prev, environments: updated }));
    setHasUnsavedChanges(true);
  };

  // Collapsed machines, panels and accessories toggles
  const toggleMachineCollapsed = (machineId: string) => {
    setCollapsedMachines(prev => ({
      ...prev,
      [machineId]: !prev[machineId]
    }));
  };

  const toggleAllMachines = (envIdx: number) => {
    const env = currentOrder.environments[envIdx];
    if (!env?.machines || env.machines.length === 0) return;
    const allCollapsed = env.machines.every(m => !!collapsedMachines[m.id]);
    const next = { ...collapsedMachines };
    env.machines.forEach(m => {
      next[m.id] = !allCollapsed;
    });
    setCollapsedMachines(next);
  };

  const togglePanelCollapsed = (envId: string) => {
    setCollapsedPanels(prev => ({
      ...prev,
      [envId]: !prev[envId]
    }));
  };

  const toggleAccessoryCollapsed = (envId: string) => {
    setCollapsedAccessories(prev => ({
      ...prev,
      [envId]: !prev[envId]
    }));
  };

  // Excluded items & blocked memory management
  const handleUnexcludeItem = (code: string, name: string) => {
    // 1. Remove from global persistent memory
    const updatedGlobal = removeFromBlockedMemory(code, name);
    setBlockedMemoryList(updatedGlobal);

    // 2. Remove from current order's list
    const normCode = (code || '').trim().toUpperCase();
    const normName = (name || '').trim().toLowerCase();
    const updatedOrder = (currentOrder.excludedComponents || []).filter(ex => {
      const exCode = (ex.code || '').trim().toUpperCase();
      const exName = (ex.name || '').trim().toLowerCase();
      if (normCode && exCode && normCode === exCode) return false;
      if (normName && exName && normName === exName) return false;
      return true;
    });
    setCurrentOrder(prev => ({ ...prev, excludedComponents: updatedOrder }));
    setHasUnsavedChanges(true);
    onShowToast(`Item [${code || name}] desbloqueado da memória! Poderá ser importado ou acrescentado novamente.`, 'success');
  };

  const handleClearAllExcluded = () => {
    clearBlockedMemory();
    setBlockedMemoryList([]);
    setCurrentOrder(prev => ({ ...prev, excludedComponents: [] }));
    setHasUnsavedChanges(true);
    onShowToast('Memória de bloqueados totalmente limpa. Todos os itens poderão ser importados.', 'info');
  };

  const handleManualAddExcluded = () => {
    const code = newExcludedCode.trim().toUpperCase();
    const name = newExcludedName.trim();
    if (!code && !name) {
      onShowToast('Informe o código ou descrição do item para bloquear.', 'warning');
      return;
    }
    const check = checkIsBlocked(code, name, currentOrder.excludedComponents);
    if (check.isBlocked) {
      onShowToast('Este item já está gravado na memória de bloqueados.', 'warning');
      return;
    }

    // Add to persistent global memory
    const updatedGlobal = addToBlockedMemory({
      code: code || '',
      name: name || lookupNameByCode(code) || '',
      from: 'Bloqueio Manual'
    });
    setBlockedMemoryList(updatedGlobal);

    // Add to order
    const updatedOrder: ExcludedComponentItem[] = [
      ...(currentOrder.excludedComponents || []),
      {
        code: code || '',
        name: name || lookupNameByCode(code) || '',
        from: 'Bloqueio Manual',
        excludedAt: new Date().toISOString()
      }
    ];
    setCurrentOrder(prev => ({ ...prev, excludedComponents: updatedOrder }));
    setHasUnsavedChanges(true);
    setNewExcludedCode('');
    setNewExcludedName('');
    onShowToast(`Item [${code || name}] gravado na memória de bloqueados!`, 'success');
  };

  // Individual Excel import for Machine Components
  const handleImportMachineExcel = async (envIdx: number, mIdx: number, machineTitle: string, file: File) => {
    const result = await readComponentsFromExcel(file);
    if (result.error || !result.items.length) {
      onShowToast?.(result.error || 'Nenhum componente válido encontrado na planilha.', 'error');
      return;
    }

    const previewItems: PreviewImportItem[] = result.items.map(it => {
      const check = checkIsBlocked(it.code, it.name, currentOrder.excludedComponents);
      return {
        ...it,
        selected: !check.isBlocked, // Blocked items are deselected by default
        wasExcluded: check.isBlocked,
        excludedFrom: check.isBlocked ? (check.blockedItem?.from || 'Memória de Bloqueados') : undefined
      };
    });

    setComponentImportPreview({
      envIdx,
      mIdx,
      isPanel: false,
      targetTitle: machineTitle || `Máquina ${mIdx + 1}`,
      items: previewItems,
      filterTab: 'all'
    });
  };

  // Individual Excel import for Panel Components
  const handleImportPanelExcel = async (envIdx: number, file: File) => {
    const result = await readComponentsFromExcel(file);
    if (result.error || !result.items.length) {
      onShowToast?.(result.error || 'Nenhum componente válido encontrado na planilha.', 'error');
      return;
    }

    const previewItems: PreviewImportItem[] = result.items.map(it => {
      const check = checkIsBlocked(it.code, it.name, currentOrder.excludedComponents);
      return {
        ...it,
        selected: !check.isBlocked,
        wasExcluded: check.isBlocked,
        excludedFrom: check.isBlocked ? (check.blockedItem?.from || 'Memória de Bloqueados') : undefined
      };
    });

    setComponentImportPreview({
      envIdx,
      isPanel: true,
      targetTitle: `Quadro de Comando (${currentOrder.environments[envIdx].name})`,
      items: previewItems,
      filterTab: 'all'
    });
  };

  // Apply imported items from Excel (Append or Replace)
  const applyImportedComponents = (
    envIdx: number,
    mIdx: number | undefined,
    isPanel: boolean | undefined,
    previewItems: PreviewImportItem[],
    replace: boolean
  ) => {
    const updated = [...currentOrder.environments];
    const env = updated[envIdx];
    if (!env) return;

    // Filter only selected items
    const selectedItems = previewItems.filter(it => it.selected);

    // Any items that were not selected in this import are registered into excludedComponents
    // AND into the persistent global blocked memory so they are remembered across orders/lists
    let newExcluded = [...(currentOrder.excludedComponents || [])];
    previewItems.forEach(it => {
      if (!it.selected) {
        const normCode = it.code?.trim().toUpperCase();
        const normName = it.name?.trim();
        if (normCode || normName) {
          addToBlockedMemory({
            code: normCode,
            name: normName,
            from: isPanel ? `Quadro (${env.name})` : `Máquina (${env.name})`
          });

          const already = newExcluded.some(ex => 
            (normCode && ex.code.toUpperCase() === normCode) ||
            (normName && ex.name.toLowerCase() === normName.toLowerCase())
          );
          if (!already) {
            newExcluded.push({
              code: normCode || '',
              name: normName || '',
              from: isPanel ? `Quadro (${env.name})` : `Máquina (${env.name})`,
              excludedAt: new Date().toISOString()
            });
          }
        }
      }
    });
    setBlockedMemoryList(getBlockedMemory());

    const formatted: CodeItem[] = selectedItems.map(it => ({
      code: it.code,
      name: it.name,
      quantity: it.quantity || 1
    }));

    if (isPanel) {
      if (!env.panel) env.panel = { description: '', items: [] };
      if (replace) {
        env.panel.items = formatted;
      } else {
        env.panel.items = [...(env.panel.items || []), ...formatted];
      }
    } else if (mIdx !== undefined && env.machines?.[mIdx]) {
      const machine = env.machines[mIdx];
      if (replace) {
        machine.items = formatted;
      } else {
        machine.items = [...(machine.items || []), ...formatted];
      }
    }

    const blockedCount = previewItems.length - selectedItems.length;
    setCurrentOrder(prev => ({ ...prev, environments: updated, excludedComponents: newExcluded }));
    setHasUnsavedChanges(true);
    setComponentImportPreview(null);

    if (blockedCount > 0) {
      onShowToast(
        `${selectedItems.length} componente(s) importado(s). ${blockedCount} item(ns) excluído(s) foram bloqueados e não entraram na lista.`,
        'success'
      );
    } else {
      onShowToast(`${selectedItems.length} componentes importados com sucesso!`, 'success');
    }
  };

  const handleQuickAddMachineItem = (envIdx: number, mIdx: number, machineId: string) => {
    const rawCode = (quickMachineCode[machineId] || '').trim();
    const qty = quickMachineQty[machineId] || 1;
    if (!rawCode) {
      onShowToast('Digite ou selecione o código do item para adicionar.', 'warning');
      return;
    }
    const upperCode = rawCode.toUpperCase();
    const name = lookupNameByCode(upperCode) || '';

    // Impedir de acrescentar item bloqueado na memória
    const check = checkIsBlocked(upperCode, name, currentOrder.excludedComponents);
    if (check.isBlocked) {
      onShowToast(
        `🚫 Bloqueado: [${upperCode}] está na Memória de Bloqueados e não pode ser acrescentado. Desbloqueie-o na barra superior se desejar utilizá-lo.`,
        'error'
      );
      return;
    }

    const updated = [...currentOrder.environments];
    if (!updated[envIdx].machines[mIdx].items) updated[envIdx].machines[mIdx].items = [];
    updated[envIdx].machines[mIdx].items.push({
      code: upperCode,
      name: name,
      quantity: Math.max(1, qty)
    });

    setCurrentOrder(prev => ({ ...prev, environments: updated }));
    setHasUnsavedChanges(true);
    setQuickMachineCode(prev => ({ ...prev, [machineId]: '' }));
    setQuickMachineQty(prev => ({ ...prev, [machineId]: 1 }));
    onShowToast(`Adicionado: ${qty}x [${upperCode}] ${name || 'item'}`, 'success');
  };

  const handleRemoveMachineItem = (envIdx: number, mIdx: number, iIdx: number) => {
    const updated = [...currentOrder.environments];
    const machine = updated[envIdx].machines[mIdx];
    const item = machine?.items?.[iIdx];
    if (!item) return;

    machine.items.splice(iIdx, 1);

    const code = item.code?.trim().toUpperCase();
    const name = item.name?.trim();

    // 1. Grava na Memória Global Persistente dos Bloqueados (impede futuras adições/importações)
    if (code || name) {
      addToBlockedMemory({
        code: code || '',
        name: name || '',
        from: `${machine.name || `Máquina ${mIdx + 1}`} (${updated[envIdx].name})`
      });
      setBlockedMemoryList(getBlockedMemory());
    }

    // 2. Grava na lista do pedido
    let newExcluded = [...(currentOrder.excludedComponents || [])];
    if (code || name) {
      const exists = newExcluded.some(ex => 
        (code && ex.code.toUpperCase() === code) ||
        (name && ex.name.toLowerCase() === name.toLowerCase())
      );
      if (!exists) {
        newExcluded.push({
          code: code || '',
          name: name || '',
          from: `${machine.name || `Máquina ${mIdx + 1}`} (${updated[envIdx].name})`,
          excludedAt: new Date().toISOString()
        });
      }
    }

    setCurrentOrder(prev => ({ ...prev, environments: updated, excludedComponents: newExcluded }));
    setHasUnsavedChanges(true);
    onShowToast(
      code 
        ? `Item [${code}] excluído e salvo na memória de bloqueados: impedido de ser importado ou acrescentado em outras listas.` 
        : 'Item excluído da lista.',
      'info'
    );
  };

  const handleMachineItemCodeChange = (envIdx: number, mIdx: number, iIdx: number, rawCode: string) => {
    const updated = [...currentOrder.environments];
    const item = updated[envIdx].machines[mIdx].items[iIdx];
    const upperCode = rawCode.toUpperCase();
    item.code = upperCode;

    // Auto lookup name in catalog
    const autoName = lookupNameByCode(upperCode);
    if (autoName) {
      item.name = autoName;
    }

    setCurrentOrder(prev => ({ ...prev, environments: updated }));
    setHasUnsavedChanges(true);
  };

  const handleMachineItemNameChange = (envIdx: number, mIdx: number, iIdx: number, name: string) => {
    const updated = [...currentOrder.environments];
    updated[envIdx].machines[mIdx].items[iIdx].name = name;
    setCurrentOrder(prev => ({ ...prev, environments: updated }));
    setHasUnsavedChanges(true);
  };

  const handleMachineItemQtyChange = (envIdx: number, mIdx: number, iIdx: number, qty: number) => {
    const updated = [...currentOrder.environments];
    updated[envIdx].machines[mIdx].items[iIdx].quantity = Math.max(1, qty || 1);
    setCurrentOrder(prev => ({ ...prev, environments: updated }));
    setHasUnsavedChanges(true);
  };

  // Panel operations
  const handleUpdatePanelDesc = (envIdx: number, desc: string) => {
    const updated = [...currentOrder.environments];
    const currentPanel = updated[envIdx].panel || { description: '', items: [] };
    updated[envIdx] = {
      ...updated[envIdx],
      panel: { ...currentPanel, description: desc }
    };
    applyEnvironmentsUpdate(updated);
  };

  const handleAddPanelItem = (envIdx: number, defaultQty: number = 1) => {
    const updated = [...currentOrder.environments];
    if (!updated[envIdx].panel) updated[envIdx].panel = { description: '', items: [] };
    if (!updated[envIdx].panel.items) updated[envIdx].panel.items = [];
    updated[envIdx].panel.items.push({ code: '', name: '', quantity: defaultQty });
    setCurrentOrder(prev => ({ ...prev, environments: updated }));
    setHasUnsavedChanges(true);
  };

  const handleQuickAddPanelItem = (envIdx: number, envId: string) => {
    const rawCode = (quickPanelCode[envId] || '').trim();
    const qty = quickPanelQty[envId] || 1;
    if (!rawCode) {
      onShowToast('Digite ou selecione o código do componente do quadro.', 'warning');
      return;
    }
    const upperCode = rawCode.toUpperCase();
    const name = lookupNameByCode(upperCode) || '';

    // Impedir de acrescentar item bloqueado na memória
    const check = checkIsBlocked(upperCode, name, currentOrder.excludedComponents);
    if (check.isBlocked) {
      onShowToast(
        `🚫 Bloqueado: [${upperCode}] está na Memória de Bloqueados e não pode ser acrescentado ao quadro. Desbloqueie-o primeiro se desejar utilizá-lo.`,
        'error'
      );
      return;
    }

    const updated = [...currentOrder.environments];
    if (!updated[envIdx].panel) updated[envIdx].panel = { description: '', items: [] };
    if (!updated[envIdx].panel.items) updated[envIdx].panel.items = [];
    updated[envIdx].panel.items.push({
      code: upperCode,
      name: name,
      quantity: Math.max(1, qty)
    });

    setCurrentOrder(prev => ({ ...prev, environments: updated }));
    setHasUnsavedChanges(true);
    setQuickPanelCode(prev => ({ ...prev, [envId]: '' }));
    setQuickPanelQty(prev => ({ ...prev, [envId]: 1 }));
    onShowToast(`Adicionado ao Quadro: ${qty}x [${upperCode}] ${name || 'item'}`, 'success');
  };

  const handleRemovePanelItem = (envIdx: number, pIdx: number) => {
    const updated = [...currentOrder.environments];
    const item = updated[envIdx].panel?.items?.[pIdx];
    if (!item) return;

    updated[envIdx].panel.items.splice(pIdx, 1);

    const code = item.code?.trim().toUpperCase();
    const name = item.name?.trim();

    // 1. Grava na Memória Global Persistente dos Bloqueados
    if (code || name) {
      addToBlockedMemory({
        code: code || '',
        name: name || '',
        from: `Quadro de Comando (${updated[envIdx].name})`
      });
      setBlockedMemoryList(getBlockedMemory());
    }

    // 2. Grava na lista do pedido
    let newExcluded = [...(currentOrder.excludedComponents || [])];
    if (code || name) {
      const exists = newExcluded.some(ex => 
        (code && ex.code.toUpperCase() === code) ||
        (name && ex.name.toLowerCase() === name.toLowerCase())
      );
      if (!exists) {
        newExcluded.push({
          code: code || '',
          name: name || '',
          from: `Quadro de Comando (${updated[envIdx].name})`,
          excludedAt: new Date().toISOString()
        });
      }
    }

    setCurrentOrder(prev => ({ ...prev, environments: updated, excludedComponents: newExcluded }));
    setHasUnsavedChanges(true);
    onShowToast(
      code 
        ? `Componente elétrico [${code}] excluído e salvo na memória de bloqueados.` 
        : 'Componente elétrico excluído.',
      'info'
    );
  };

  const handlePanelItemCodeChange = (envIdx: number, pIdx: number, rawCode: string) => {
    const updated = [...currentOrder.environments];
    const item = updated[envIdx].panel.items[pIdx];
    const upperCode = rawCode.toUpperCase();
    item.code = upperCode;

    const autoName = lookupNameByCode(upperCode);
    if (autoName) {
      item.name = autoName;
    }

    setCurrentOrder(prev => ({ ...prev, environments: updated }));
    setHasUnsavedChanges(true);
  };

  const handlePanelItemNameChange = (envIdx: number, pIdx: number, name: string) => {
    const updated = [...currentOrder.environments];
    updated[envIdx].panel.items[pIdx].name = name;
    setCurrentOrder(prev => ({ ...prev, environments: updated }));
    setHasUnsavedChanges(true);
  };

  const handlePanelItemQtyChange = (envIdx: number, pIdx: number, qty: number) => {
    const updated = [...currentOrder.environments];
    updated[envIdx].panel.items[pIdx].quantity = Math.max(1, qty || 1);
    setCurrentOrder(prev => ({ ...prev, environments: updated }));
    setHasUnsavedChanges(true);
  };

  // Accessories operations
  const handleAddAccessory = (envIdx: number, defaultQty: number = 1) => {
    const updated = [...currentOrder.environments];
    const nextAcc = [...(updated[envIdx].accessories || []), { code: '', name: '', quantity: defaultQty }];
    updated[envIdx] = { ...updated[envIdx], accessories: nextAcc };
    applyEnvironmentsUpdate(updated);
  };

  const handleQuickAddAccessory = (envIdx: number, envId: string) => {
    const rawCode = (quickAccCode[envId] || '').trim();
    const qty = quickAccQty[envId] || 1;
    if (!rawCode) {
      onShowToast('Digite ou selecione o código do acessório.', 'warning');
      return;
    }
    const upperCode = rawCode.toUpperCase();
    const name = lookupNameByCode(upperCode) || '';

    // Impedir de acrescentar item bloqueado na memória
    const check = checkIsBlocked(upperCode, name, currentOrder.excludedComponents);
    if (check.isBlocked) {
      onShowToast(
        `🚫 Bloqueado: [${upperCode}] está na Memória de Bloqueados e não pode ser acrescentado. Desbloqueie-o se desejar utilizá-lo.`,
        'error'
      );
      return;
    }

    const updated = [...currentOrder.environments];
    const nextAcc = [
      ...(updated[envIdx].accessories || []),
      {
        code: upperCode,
        name: name,
        quantity: Math.max(1, qty)
      }
    ];
    updated[envIdx] = { ...updated[envIdx], accessories: nextAcc };

    applyEnvironmentsUpdate(updated);
    setQuickAccCode(prev => ({ ...prev, [envId]: '' }));
    setQuickAccQty(prev => ({ ...prev, [envId]: 1 }));
    onShowToast(`Adicionado aos Acessórios: ${qty}x [${upperCode}] ${name || 'item'}`, 'success');
  };

  const handleRemoveAccessory = (envIdx: number, aIdx: number) => {
    const updated = [...currentOrder.environments];
    const item = updated[envIdx].accessories?.[aIdx];
    if (!item) return;

    const nextAcc = [...(updated[envIdx].accessories || [])];
    nextAcc.splice(aIdx, 1);
    updated[envIdx] = { ...updated[envIdx], accessories: nextAcc };

    const code = item.code?.trim().toUpperCase();
    const name = item.name?.trim();

    // 1. Grava na Memória Global Persistente dos Bloqueados
    if (code || name) {
      addToBlockedMemory({
        code: code || '',
        name: name || '',
        from: `Acessórios (${updated[envIdx].name})`
      });
      setBlockedMemoryList(getBlockedMemory());
    }

    // 2. Grava na lista do pedido
    let newExcluded = [...(currentOrder.excludedComponents || [])];
    if (code || name) {
      const exists = newExcluded.some(ex => 
        (code && ex.code.toUpperCase() === code) ||
        (name && ex.name.toLowerCase() === name.toLowerCase())
      );
      if (!exists) {
        newExcluded.push({
          code: code || '',
          name: name || '',
          from: `Acessórios (${updated[envIdx].name})`,
          excludedAt: new Date().toISOString()
        });
      }
    }

    applyEnvironmentsUpdate(updated, { excludedComponents: newExcluded });
    onShowToast(
      code ? `Acessório [${code}] excluído e salvo na memória de bloqueados.` : 'Acessório excluído.',
      'info'
    );
  };

  const handleAccessoryCodeChange = (envIdx: number, aIdx: number, rawCode: string) => {
    const updated = [...currentOrder.environments];
    const nextAcc = [...(updated[envIdx].accessories || [])];
    const upperCode = rawCode.toUpperCase();
    const autoName = lookupNameByCode(upperCode);
    nextAcc[aIdx] = {
      ...nextAcc[aIdx],
      code: upperCode,
      ...(autoName ? { name: autoName } : {})
    };
    updated[envIdx] = { ...updated[envIdx], accessories: nextAcc };

    applyEnvironmentsUpdate(updated);
  };

  const handleAccessoryNameChange = (envIdx: number, aIdx: number, name: string) => {
    const updated = [...currentOrder.environments];
    const nextAcc = [...(updated[envIdx].accessories || [])];
    nextAcc[aIdx] = { ...nextAcc[aIdx], name };
    updated[envIdx] = { ...updated[envIdx], accessories: nextAcc };
    applyEnvironmentsUpdate(updated);
  };

  const handleAccessoryQtyChange = (envIdx: number, aIdx: number, qty: number) => {
    const updated = [...currentOrder.environments];
    const nextAcc = [...(updated[envIdx].accessories || [])];
    nextAcc[aIdx] = { ...nextAcc[aIdx], quantity: Math.max(1, qty || 1) };
    updated[envIdx] = { ...updated[envIdx], accessories: nextAcc };
    applyEnvironmentsUpdate(updated);
  };

  // Quick save item into catalog if it's new
  const handleQuickSaveCatalog = (code: string, name: string) => {
    if (!code || !name) return;
    if (onSaveItemToCatalog) {
      onSaveItemToCatalog(code, name);
      onShowToast(`Item [${code}] cadastrado no catálogo!`, 'success');
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 glass-surface p-4 rounded-2xl no-print sticky top-16 z-20">
        <div className="flex items-center gap-3">
          <motion.button
            whileHover={{ scale: 1.06, x: -2 }}
            whileTap={{ scale: 0.94 }}
            type="button"
            onClick={handleBack}
            className="p-2 hover:bg-[#E3E8EE] dark:hover:bg-[#192F4B] rounded-xl text-[#132338] dark:text-[#E3E8EE] transition flex items-center justify-center border border-[#132338]/15 dark:border-[#E3E8EE]/15 cursor-pointer"
            title="Voltar para a Lista de Pedidos"
          >
            <ArrowLeft className="w-5 h-5" />
          </motion.button>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl font-bold text-[#132338] dark:text-white tracking-tight">
                Pedido <span className="font-mono text-[#9E6614] dark:text-[#E0A24A]">{currentOrder.orderNumber}</span>
              </h2>
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${remaining.badgeClass}`}>
                {currentOrder.status} ({remaining.text})
              </span>
              {hasUnsavedChanges ? (
                <span className="text-[11px] font-medium text-[#9E6614] dark:text-[#E0A24A] bg-[#E0A24A]/15 px-2.5 py-0.5 rounded-full border border-[#E0A24A]/40 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#E0A24A] animate-ping" />
                  Salvando...
                </span>
              ) : (
                <span className="text-[11px] font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-500/15 px-2.5 py-0.5 rounded-full border border-emerald-300 dark:border-emerald-400/30 flex items-center gap-1.5">
                  <motion.span
                    initial={{ scale: 0.7 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 400, damping: 18 }}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  </motion.span>
                  Sincronizado com a tabela
                </span>
              )}
            </div>
            <p className="text-xs text-[#132338]/70 dark:text-[#B4C1D1] font-medium mt-0.5">
              Cliente: <span className="text-[#132338] dark:text-[#E3E8EE] font-semibold">{currentOrder.customer || 'Não informado'}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <motion.button
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={() => setIsNomenclatureModalOpen(true)}
            className="px-3 py-2 text-xs font-semibold bg-[#E3E8EE] hover:bg-[#D5DEE8] dark:bg-[#0D1A2B] dark:hover:bg-[#192F4B] text-[#132338] dark:text-[#E3E8EE] rounded-xl border border-[#132338]/15 dark:border-[#E3E8EE]/15 transition flex items-center gap-1.5 shadow-xs cursor-pointer group"
            title="Abrir Decodificador de Nomenclaturas Termoprol (Linha T & QC/QF)"
          >
            <Sliders className="w-4 h-4 text-[#9E6614] dark:text-[#E0A24A] group-hover:rotate-12 transition-transform" />
            <span>Nomenclaturas (Linha T & QC)</span>
          </motion.button>

          <motion.button
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={onOpenCatalog}
            className="px-3 py-2 text-xs font-semibold bg-[#E0A24A]/15 hover:bg-[#E0A24A]/25 text-[#9E6614] dark:text-[#E0A24A] rounded-xl border border-[#E0A24A]/35 transition flex items-center gap-1.5 shadow-xs cursor-pointer group"
            title="Abrir Catálogo / Códigos"
          >
            <BookMarked className="w-4 h-4 text-[#9E6614] dark:text-[#E0A24A] group-hover:scale-110 transition-transform" />
            <span>Ver Catálogo</span>
          </motion.button>

          <motion.button
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={() => {
              setBlockedMemoryList(getBlockedMemory());
              setIsExcludedModalOpen(true);
            }}
            className={`px-3 py-2 text-xs font-semibold rounded-xl border transition flex items-center gap-1.5 shadow-xs cursor-pointer group ${
              blockedMemoryList.length > 0 || (currentOrder.excludedComponents || []).length > 0
                ? 'bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/15 dark:hover:bg-rose-500/25 text-rose-900 dark:text-rose-200 border-rose-300 dark:border-rose-400/35 font-bold'
                : 'bg-[#F3F5F8] hover:bg-[#E3E8EE] dark:bg-[#0D1A2B] dark:hover:bg-[#192F4B] text-[#132338] dark:text-[#E3E8EE] border-[#132338]/15 dark:border-[#E3E8EE]/15'
            }`}
            title="Abrir a Memória de Itens Bloqueados (impede que itens excluídos sejam importados ou acrescentados em outras listas)"
          >
            <Ban className="w-4 h-4 text-rose-600 dark:text-rose-400 group-hover:rotate-12 transition-transform" />
            <span>Memória Bloqueados ({Math.max(blockedMemoryList.length, (currentOrder.excludedComponents || []).length)})</span>
          </motion.button>

          <motion.button
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={() => {
              if (onPrintOrder) {
                onPrintOrder(currentOrder);
              } else {
                window.print();
              }
            }}
            className="px-3.5 py-2 text-xs font-semibold bg-[#E3E8EE] hover:bg-[#D5DEE8] dark:bg-[#0D1A2B] dark:hover:bg-[#192F4B] text-[#132338] dark:text-[#E3E8EE] rounded-xl transition flex items-center gap-1.5 shadow-xs border border-[#132338]/15 dark:border-[#E3E8EE]/15 cursor-pointer group"
            title="Imprimir Ficha de Confecção / PDF"
          >
            <Printer className="w-4 h-4 text-[#132338]/75 dark:text-[#B4C1D1] group-hover:-translate-y-0.5 transition-transform" />
            <span>Imprimir / PDF</span>
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.95 }}
            type="button"
            onClick={handleSave}
            className="px-4 py-2 text-xs font-bold bg-[#E0A24A] hover:bg-[#EBB364] text-[#132338] rounded-xl shadow-[0_0_22px_-4px_rgba(224,162,74,0.45)] transition flex items-center gap-1.5 cursor-pointer group"
          >
            <Save className="w-4 h-4 group-hover:scale-110 transition-transform" />
            <span>Salvar Alterações</span>
          </motion.button>
        </div>
      </div>

      {/* General Information & Order Configuration Card (Hidden in Focus Mode) */}
      {!focusedEnvId && (
        <div className="glass-surface p-5 sm:p-6 rounded-2xl space-y-4 no-print">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-[#132338]/12 dark:border-[#E3E8EE]/12 pb-2.5">
            <h3 className="text-xs font-bold text-[#132338] dark:text-white uppercase tracking-wider flex items-center gap-2">
              <motion.span
                animate={{ rotate: [0, 8, -8, 0] }}
                transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
              >
                <SlidersHorizontal className="w-4 h-4 text-[#9E6614] dark:text-[#E0A24A]" />
              </motion.span>
              <span>Configurações Gerais do Pedido</span>
            </h3>
            <span className="text-[11px] text-[#132338]/70 dark:text-[#B4C1D1] font-medium">
              Parâmetros principais, integração AppSheet e sistema supervisório
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#132338] dark:text-[#E3E8EE] mb-1">
                Pedido de Venda *
              </label>
              <input
                type="text"
                required
                value={currentOrder.orderNumber}
                onChange={e => handleFieldChange('orderNumber', e.target.value)}
                className="w-full border border-[#132338]/20 dark:border-[#E3E8EE]/20 rounded-lg p-2 text-sm font-mono font-bold text-[#9E6614] dark:text-[#E0A24A] bg-white dark:bg-[#0D1A2B] focus:ring-2 focus:ring-[#E0A24A] focus:border-[#E0A24A] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#132338] dark:text-[#E3E8EE] mb-1">
                Cliente / Razão Social *
              </label>
              <input
                type="text"
                required
                value={currentOrder.customer}
                onChange={e => handleFieldChange('customer', e.target.value)}
                className="w-full border border-[#132338]/20 dark:border-[#E3E8EE]/20 rounded-lg p-2 text-sm font-semibold text-[#132338] dark:text-white bg-white dark:bg-[#0D1A2B] focus:ring-2 focus:ring-[#E0A24A] focus:border-[#E0A24A] focus:outline-none"
              />
            </div>

            <div>
              <label className="flex items-center justify-between text-xs font-bold text-[#132338] dark:text-[#E3E8EE] mb-1">
                <span>AppSheet</span>
                <span className="text-[10px] font-normal text-[#132338]/60 dark:text-[#B4C1D1]">Controle</span>
              </label>
              <div className="grid grid-cols-2 p-1 rounded-lg border border-[#132338]/15 dark:border-[#E3E8EE]/20 bg-[#E3E8EE]/80 dark:bg-[#0D1A2B] gap-1">
                {(['SIM', 'NÃO'] as const).map(val => {
                  const active = currentOrder.appSheet === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() => handleFieldChange('appSheet', val)}
                      className={`py-1.5 rounded-md text-xs font-bold transition cursor-pointer ${
                        active
                          ? val === 'SIM'
                            ? 'bg-[#E0A24A] text-[#132338] shadow-xs'
                            : 'bg-[#132338] dark:bg-[#192F4B] text-white shadow-xs'
                          : 'text-[#132338]/65 dark:text-[#B4C1D1] hover:text-[#132338] dark:hover:text-white'
                      }`}
                    >
                      {val}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="flex items-center justify-between text-xs font-bold text-[#132338] dark:text-[#E3E8EE] mb-1">
                <span className="flex items-center gap-1">
                  <Radio className={`w-3.5 h-3.5 text-[#9E6614] dark:text-[#E0A24A] ${currentOrder.supervisory === 'SIM' ? 'animate-pulse' : ''}`} />
                  Supervisório
                </span>
                <span className="text-[10px] font-normal text-[#132338]/60 dark:text-[#B4C1D1]">Controle</span>
              </label>
              <div className="grid grid-cols-2 p-1 rounded-lg border border-[#132338]/15 dark:border-[#E3E8EE]/20 bg-[#E3E8EE]/80 dark:bg-[#0D1A2B] gap-1">
                {(['SIM', 'NÃO'] as const).map(val => {
                  const active = (currentOrder.supervisory || 'NÃO') === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() => handleFieldChange('supervisory', val)}
                      className={`py-1.5 rounded-md text-xs font-bold transition cursor-pointer ${
                        active
                          ? val === 'SIM'
                            ? 'bg-[#E0A24A] text-[#132338] shadow-xs'
                            : 'bg-[#132338] dark:bg-[#192F4B] text-white shadow-xs'
                          : 'text-[#132338]/65 dark:text-[#B4C1D1] hover:text-[#132338] dark:hover:text-white'
                      }`}
                    >
                      {val}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#132338] dark:text-[#E3E8EE] mb-1">
                Status do Pedido
              </label>
              <select
                value={currentOrder.status === 'Pronto' ? 'Em Andamento' : currentOrder.status}
                onChange={e => handleFieldChange('status', e.target.value as OrderStatus)}
                className="w-full border border-[#132338]/20 dark:border-[#E3E8EE]/20 rounded-lg p-2 text-sm bg-white dark:bg-[#0D1A2B] font-bold text-[#132338] dark:text-white focus:ring-2 focus:ring-[#E0A24A] focus:border-[#E0A24A] focus:outline-none"
              >
                <option value="Pendente" className="bg-white dark:bg-[#132338] text-red-900 dark:text-red-200 font-bold">🔴 Pendente</option>
                <option value="Em Andamento" className="bg-white dark:bg-[#132338] text-amber-900 dark:text-[#E0A24A] font-bold">🟡 Em Andamento</option>
                <option value="Entregue" className="bg-white dark:bg-[#132338] text-emerald-900 dark:text-emerald-200 font-bold">🟢 Entregue</option>
              </select>
            </div>

            <div>
              <label className="flex items-center gap-1 text-xs font-bold text-[#132338] dark:text-[#E3E8EE] mb-1">
                <Calendar className="w-3.5 h-3.5 text-[#9E6614] dark:text-[#E0A24A]" />
                Data de Entrega *
              </label>
              <input
                type="date"
                required
                value={currentOrder.deliveryDate}
                onChange={e => handleFieldChange('deliveryDate', e.target.value)}
                className="w-full border border-[#132338]/20 dark:border-[#E3E8EE]/20 rounded-lg p-1.5 text-sm font-mono font-bold text-[#132338] dark:text-white bg-white dark:bg-[#0D1A2B] focus:ring-2 focus:ring-[#E0A24A] focus:border-[#E0A24A] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <label className="text-xs font-bold text-[#132338] dark:text-[#E3E8EE]">
                Observações Gerais &amp; Resumo Automático por Ambiente
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = !autoSyncNotes;
                    setAutoSyncNotes(next);
                    if (next) {
                      const generated = buildAutoOrderNotes(currentOrder.environments || []);
                      handleFieldChange('notes', generated);
                      onShowToast('Observações Gerais preenchidas automaticamente pelos ambientes!', 'success');
                    }
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                    autoSyncNotes
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-400/30'
                      : 'bg-[#E3E8EE] dark:bg-[#0D1A2B] text-[#132338]/70 dark:text-[#B4C1D1] border-[#132338]/15 dark:border-[#E3E8EE]/15'
                  }`}
                >
                  {autoSyncNotes ? 'Preenchimento Auto: Ativo' : 'Preenchimento Auto: Manual'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const generated = buildAutoOrderNotes(currentOrder.environments || []);
                    setAutoSyncNotes(true);
                    handleFieldChange('notes', generated);
                    onShowToast('Resumo atualizado com base nos ambientes!', 'info');
                  }}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#E0A24A]/15 hover:bg-[#E0A24A]/25 text-[#9E6614] dark:text-[#E0A24A] border border-[#E0A24A]/35 transition flex items-center gap-1 cursor-pointer"
                  title="Gerar linhas AMB:01, máquinas, quadros e acessórios automaticamente"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Gerar dos Ambientes</span>
                </button>
              </div>
            </div>
            <textarea
              rows={3}
              value={currentOrder.notes || ''}
              onChange={e => {
                setAutoSyncNotes(false);
                handleFieldChange('notes', e.target.value);
              }}
              placeholder={'AMB:01 4XMTU750P00M3B0G2P0P5 - QC-QC00501300000\nAMB:02 2X... - QC-... - ACESSÓRIOS: ...'}
              className="w-full border border-[#132338]/20 dark:border-[#E3E8EE]/20 rounded-xl p-2.5 text-xs font-mono leading-relaxed text-[#132338] dark:text-white bg-white dark:bg-[#0D1A2B] placeholder:text-[#132338]/40 dark:placeholder:text-[#B4C1D1]/50 focus:ring-2 focus:ring-[#E0A24A] focus:border-[#E0A24A] focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* Focus Mode Sticky Banner when focusedEnvId is active */}
      {focusedEnvId && (
        <div className="bg-gradient-to-r from-[#132338] via-[#192F4B] to-[#0D1A2B] border border-[#E0A24A]/45 text-white p-4 rounded-2xl shadow-md flex flex-col md:flex-row md:items-center justify-between gap-3 no-print animate-in fade-in duration-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#E0A24A]/20 border border-[#E0A24A]/40 flex items-center justify-center text-[#E0A24A] font-black shadow-inner">
              <Maximize2 className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-black uppercase tracking-wider bg-[#E0A24A] text-[#132338] px-2.5 py-0.5 rounded-full">
                  Modo de Foco Ativo
                </span>
                <span className="text-xs text-[#B4C1D1] hidden sm:inline">
                  (Pressione <kbd className="px-1.5 py-0.5 bg-black/30 rounded text-[10px] font-mono text-[#E3E8EE]">Esc</kbd> para sair)
                </span>
              </div>
              <p className="text-xs text-[#E3E8EE]/90 mt-0.5">
                As demais seções e ambientes estão ocultos para você editar com precisão e foco este ambiente.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Environment switcher dropdown while in focus mode */}
            <div className="flex items-center gap-1.5 bg-black/25 p-1 rounded-xl border border-[#E3E8EE]/15">
              <label className="text-[11px] font-bold text-[#E0A24A] px-2">Ambiente:</label>
              <select
                value={focusedEnvId}
                onChange={(e) => setFocusedEnvId(e.target.value)}
                className="bg-[#0D1A2B] text-white text-xs font-bold rounded-lg px-2.5 py-1.5 border border-[#E3E8EE]/20 focus:outline-none focus:ring-2 focus:ring-[#E0A24A]"
              >
                {currentOrder.environments.map((env, idx) => (
                  <option key={env.id} value={env.id}>
                    {idx + 1}. {env.name || `Ambiente ${idx + 1}`}
                  </option>
                ))}
              </select>

              {/* Quick prev / next buttons */}
              <button
                type="button"
                onClick={() => {
                  const currentIdx = currentOrder.environments.findIndex(e => e.id === focusedEnvId);
                  if (currentIdx > 0) {
                    setFocusedEnvId(currentOrder.environments[currentIdx - 1].id);
                  }
                }}
                disabled={currentOrder.environments.findIndex(e => e.id === focusedEnvId) <= 0}
                className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40 disabled:hover:bg-transparent text-white transition text-xs font-bold cursor-pointer"
                title="Ambiente Anterior"
              >
                ← Ant
              </button>
              <button
                type="button"
                onClick={() => {
                  const currentIdx = currentOrder.environments.findIndex(e => e.id === focusedEnvId);
                  if (currentIdx !== -1 && currentIdx < currentOrder.environments.length - 1) {
                    setFocusedEnvId(currentOrder.environments[currentIdx + 1].id);
                  }
                }}
                disabled={currentOrder.environments.findIndex(e => e.id === focusedEnvId) >= currentOrder.environments.length - 1}
                className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40 disabled:hover:bg-transparent text-white transition text-xs font-bold cursor-pointer"
                title="Próximo Ambiente"
              >
                Próx →
              </button>
            </div>

            <button
              type="button"
              onClick={() => setFocusedEnvId(null)}
              className="px-3.5 py-2 text-xs font-bold bg-[#E0A24A] hover:bg-[#EBB364] text-[#132338] rounded-xl transition flex items-center gap-1.5 shadow-sm active:scale-95 cursor-pointer"
              title="Voltar para a visualização completa do pedido (Esc)"
            >
              <Minimize2 className="w-4 h-4" />
              <span>Sair do Foco</span>
            </button>
          </div>
        </div>
      )}

      {/* Technical Summary Bar (Hidden in Focus Mode) */}
      {!focusedEnvId && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 no-print">
          <motion.div
            whileHover={{ y: -2 }}
            className="glass-card p-3.5 rounded-2xl flex items-center gap-3 group"
          >
            <div className="w-9 h-9 rounded-xl bg-[#132338]/10 dark:bg-[#0D1A2B] text-[#132338] dark:text-[#E0A24A] border border-[#132338]/15 dark:border-[#E0A24A]/25 flex items-center justify-center font-bold">
              <Layers className="w-5 h-5 group-hover:scale-110 transition-transform" />
            </div>
            <div>
              <span className="text-[11px] text-[#132338]/65 dark:text-[#B4C1D1] font-semibold uppercase block">Ambientes</span>
              <strong className="text-base font-bold text-[#132338] dark:text-white font-mono tabular-nums">{totalEnvironments}</strong>
            </div>
          </motion.div>

          <motion.div
            whileHover={{ y: -2 }}
            className="glass-card p-3.5 rounded-2xl flex items-center gap-3 group"
          >
            <div className="w-9 h-9 rounded-xl bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/20 flex items-center justify-center font-bold">
              <Fan className="w-5 h-5 animate-spin-slow" />
            </div>
            <div>
              <span className="text-[11px] text-[#132338]/65 dark:text-[#B4C1D1] font-semibold uppercase block">Máquinas Totais</span>
              <strong className="text-base font-bold text-[#132338] dark:text-white font-mono tabular-nums">{totalMachines}</strong>
            </div>
          </motion.div>

          <motion.div
            whileHover={{ y: -2 }}
            className="glass-card p-3.5 rounded-2xl flex items-center gap-3 group"
          >
            <div className="w-9 h-9 rounded-xl bg-[#E0A24A]/15 text-[#9E6614] dark:text-[#E0A24A] border border-[#E0A24A]/30 flex items-center justify-center font-bold">
              <Cpu className="w-5 h-5 group-hover:rotate-12 transition-transform" />
            </div>
            <div>
              <span className="text-[11px] text-[#132338]/65 dark:text-[#B4C1D1] font-semibold uppercase block">Quadro de Comando</span>
              <strong className="text-base font-bold text-[#132338] dark:text-white font-mono tabular-nums">{totalPanelItems}</strong>
            </div>
          </motion.div>

          <motion.div
            whileHover={{ y: -2 }}
            className="glass-card p-3.5 rounded-2xl flex items-center gap-3 group"
          >
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 flex items-center justify-center font-bold">
              <Plug className="w-5 h-5 group-hover:-rotate-12 transition-transform" />
            </div>
            <div>
              <span className="text-[11px] text-[#132338]/65 dark:text-[#B4C1D1] font-semibold uppercase block">Acessórios</span>
              <strong className="text-base font-bold text-[#132338] dark:text-white font-mono tabular-nums">{totalAccessories}</strong>
            </div>
          </motion.div>
        </div>
      )}

      {/* Technical Specifications Section */}
      <div className="space-y-4 no-print">
        {!focusedEnvId && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 glass-surface p-4 rounded-2xl">
            <div>
              <h3 className="text-base font-bold text-[#132338] dark:text-white flex items-center gap-2">
                <Layers className="w-5 h-5 text-[#9E6614] dark:text-[#E0A24A]" />
                Especificações Técnicas por Ambiente
              </h3>
              <p className="text-xs text-[#132338]/70 dark:text-[#B4C1D1]">
                Cadastre e configure máquinas, quadro de comando e acessórios com suas respectivas quantidades
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Environment Layout Mode Switcher */}
              <div className="inline-flex bg-[#E3E8EE] dark:bg-[#0D1A2B] p-1 rounded-xl border border-[#132338]/15 dark:border-[#E3E8EE]/15 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setEnvDisplayMode('tabs')}
                  className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition cursor-pointer ${
                    envDisplayMode === 'tabs'
                      ? 'bg-[#132338] dark:bg-[#E0A24A] text-[#E0A24A] dark:text-[#132338] shadow-xs font-bold'
                      : 'text-[#132338]/70 dark:text-[#B4C1D1] hover:text-[#132338] dark:hover:text-white'
                  }`}
                  title="Visualizar um ambiente por vez em abas"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>Abas por Ambiente</span>
                </button>

                <button
                  type="button"
                  onClick={() => setEnvDisplayMode('cards')}
                  className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition cursor-pointer ${
                    envDisplayMode === 'cards'
                      ? 'bg-[#132338] dark:bg-[#E0A24A] text-[#E0A24A] dark:text-[#132338] shadow-xs font-bold'
                      : 'text-[#132338]/70 dark:text-[#B4C1D1] hover:text-[#132338] dark:hover:text-white'
                  }`}
                  title="Visualizar todos os ambientes empilhados"
                >
                  <ListOrdered className="w-3.5 h-3.5" />
                  <span>Lista Completa</span>
                </button>
              </div>

              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.95 }}
                type="button"
                onClick={handleAddEnvironment}
                className="px-3.5 py-1.5 text-xs font-bold bg-[#E0A24A] hover:bg-[#EBB364] text-[#132338] rounded-xl transition flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Adicionar Ambiente</span>
              </motion.button>
            </div>
          </div>
        )}

        {/* Tabs Bar when envDisplayMode is 'tabs' and NOT in focus mode */}
        {!focusedEnvId && envDisplayMode === 'tabs' && currentOrder.environments && currentOrder.environments.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-2">
            {currentOrder.environments.map((env, idx) => (
              <div
                key={env.id || idx}
                onClick={() => setActiveEnvTab(idx)}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveEnvTab(idx);
                  }
                }}
                role="button"
                tabIndex={0}
                className={`group px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 flex-shrink-0 border cursor-pointer select-none ${
                  activeEnvTab === idx
                    ? 'bg-[#132338] dark:bg-[#E0A24A] text-[#E0A24A] dark:text-[#132338] border-[#132338] dark:border-[#E0A24A] shadow-md'
                    : 'bg-[#F3F5F8] dark:bg-[#132338] hover:bg-[#E3E8EE] dark:hover:bg-[#192F4B] text-[#132338] dark:text-[#E3E8EE] border-[#132338]/15 dark:border-[#E3E8EE]/15'
                }`}
              >
                <span className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-mono font-bold ${
                  activeEnvTab === idx ? 'bg-[#E0A24A] text-[#132338] dark:bg-[#132338] dark:text-[#E0A24A]' : 'bg-[#E3E8EE] dark:bg-[#0D1A2B] text-[#132338] dark:text-[#B4C1D1]'
                }`}>
                  {idx + 1}
                </span>
                <span className="truncate max-w-[150px]">{env.name || `Ambiente ${idx + 1}`}</span>
                {env.operatingTemperature && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-mono ${
                    activeEnvTab === idx ? 'bg-cyan-500/25 text-cyan-200 dark:bg-[#132338]/15 dark:text-[#132338]' : 'bg-cyan-50 dark:bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border border-cyan-200 dark:border-cyan-400/30'
                  }`} title={`Temperatura de Operação: ${env.operatingTemperature}`}>
                    {env.operatingTemperature}
                  </span>
                )}
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${
                  activeEnvTab === idx ? 'bg-white/15 text-white dark:bg-[#132338]/15 dark:text-[#132338]' : 'bg-[#E3E8EE] dark:bg-[#0D1A2B] text-[#132338]/75 dark:text-[#B4C1D1]'
                }`}>
                  {env.machines?.length || 0} máq
                </span>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setFocusedEnvId(env.id);
                  }}
                  className={`p-1 rounded-md transition cursor-pointer ${
                    activeEnvTab === idx 
                      ? 'text-[#E0A24A] dark:text-[#132338] hover:bg-white/15 dark:hover:bg-[#132338]/15' 
                      : 'text-[#132338]/45 dark:text-[#B4C1D1] hover:text-[#9E6614] dark:hover:text-[#E0A24A] hover:bg-[#E0A24A]/15'
                  }`}
                  title="Focar este ambiente em tela inteira"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handlePromptRemoveEnvironment(idx);
                  }}
                  className={`p-1 rounded-md transition cursor-pointer ${
                    activeEnvTab === idx 
                      ? 'text-[#E3E8EE]/75 dark:text-[#132338]/75 hover:text-red-400 dark:hover:text-red-700 hover:bg-white/15 dark:hover:bg-[#132338]/15' 
                      : 'text-[#132338]/45 dark:text-[#B4C1D1] hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/15'
                  }`}
                  title={`Excluir ${env.name || `Ambiente ${idx + 1}`}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}

            <button
              type="button"
              onClick={handleAddEnvironment}
              className="px-3 py-2 rounded-xl text-xs font-semibold bg-[#E0A24A]/15 hover:bg-[#E0A24A]/25 text-[#9E6614] dark:text-[#E0A24A] border border-[#E0A24A]/35 transition flex items-center gap-1.5 flex-shrink-0 cursor-pointer"
              title="Adicionar Novo Ambiente"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ Novo</span>
            </button>
          </div>
        )}

        {/* Environments Container with Liquid Droplet Transition */}
        {(!currentOrder.environments || currentOrder.environments.length === 0) ? (
          <div className="glass-surface p-12 rounded-2xl border-dashed text-center text-[#132338]/65 dark:text-[#B4C1D1]">
            <Layers className="w-12 h-12 mx-auto mb-3 text-[#9E6614] dark:text-[#E0A24A] opacity-75" />
            <p className="text-sm font-semibold text-[#132338] dark:text-[#E3E8EE]">Nenhum ambiente adicionado a este pedido.</p>
            <p className="text-xs text-[#132338]/65 dark:text-[#B4C1D1] mt-1 mb-4">
              Ambientes agrupam as máquinas, quadros de comando e acessórios necessários.
            </p>
            <button
              type="button"
              onClick={handleAddEnvironment}
              className="px-4 py-2 bg-[#E0A24A] hover:bg-[#EBB364] text-[#132338] font-bold text-xs rounded-xl transition inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              Adicionar Primeiro Ambiente
            </button>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <DropletView
              key={focusedEnvId ? `focus-${focusedEnvId}` : envDisplayMode === 'tabs' ? `env-tab-${activeEnvTab}` : 'env-all'}
              origin="50% 4%"
              className="space-y-6"
            >
            {(focusedEnvId
              ? currentOrder.environments
                  .map((env, envIdx) => ({ env, envIdx }))
                  .filter(({ env }) => env.id === focusedEnvId)
              : (envDisplayMode === 'tabs'
                  ? (currentOrder.environments[activeEnvTab] 
                      ? [{ env: currentOrder.environments[activeEnvTab], envIdx: activeEnvTab }] 
                      : (currentOrder.environments[0] ? [{ env: currentOrder.environments[0], envIdx: 0 }] : []))
                  : currentOrder.environments.map((env, envIdx) => ({ env, envIdx }))
                )
            ).map(({ env, envIdx }) => (
              <div
                key={env.id || envIdx}
                className={`glass-surface rounded-2xl overflow-hidden transition-all duration-200 ${
                  focusedEnvId === env.id ? 'border-[#E0A24A] ring-2 ring-[#E0A24A]/50 shadow-xl' : ''
                }`}
              >
                {/* Environment Bar Header */}
                <div className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b ${
                  focusedEnvId === env.id
                    ? 'bg-[#E0A24A]/15 dark:bg-[#192F4B] border-[#E0A24A]/40 text-[#132338] dark:text-white'
                    : 'bg-[#E3E8EE]/90 dark:bg-[#0D1A2B] border-[#132338]/12 dark:border-[#E3E8EE]/15 text-[#132338] dark:text-white'
                }`}>
                  <div className="flex items-center gap-3 flex-grow">
                    <span className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs border ${
                      focusedEnvId === env.id
                        ? 'bg-[#E0A24A] text-[#132338] border-[#E0A24A] font-black'
                        : 'bg-[#132338] dark:bg-[#E0A24A]/20 text-[#E0A24A] border-[#132338]/20 dark:border-[#E0A24A]/35'
                    }`}>
                      {envIdx + 1}
                    </span>
                    <input
                      type="text"
                      value={env.name}
                      onChange={e => handleUpdateEnvName(envIdx, e.target.value)}
                      placeholder="Nome / Identificação do Ambiente (ex: Recepção, Câmara Fria)"
                      className="bg-white dark:bg-[#132338] border border-[#132338]/20 dark:border-[#E3E8EE]/20 text-[#132338] dark:text-white font-semibold text-sm px-3 py-1.5 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#E0A24A] focus:border-[#E0A24A] w-full sm:w-80"
                    />
                    {focusedEnvId === env.id && (
                      <span className="text-[10px] uppercase font-black tracking-wider px-2 py-0.5 rounded-md bg-[#E0A24A]/20 text-[#9E6614] dark:text-[#E0A24A] border border-[#E0A24A]/40 hidden md:inline-block">
                        Foco Ativo
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Focus Mode Toggle Button */}
                    <button
                      type="button"
                      onClick={() => {
                        if (focusedEnvId === env.id) {
                          setFocusedEnvId(null);
                        } else {
                          setFocusedEnvId(env.id);
                        }
                      }}
                      className={`px-3 py-1.5 text-xs font-bold rounded-lg transition flex items-center gap-1.5 border active:scale-95 cursor-pointer ${
                        focusedEnvId === env.id
                          ? 'bg-[#E0A24A] hover:bg-[#EBB364] text-[#132338] border-[#E0A24A] shadow-xs'
                          : 'bg-[#132338] hover:bg-[#192F4B] dark:bg-[#E0A24A] dark:hover:bg-[#EBB364] text-white dark:text-[#132338] border-[#132338] dark:border-[#E0A24A] shadow-xs'
                      }`}
                      title={focusedEnvId === env.id ? 'Sair do Modo de Foco (Esc)' : 'Focar este ambiente em tela inteira'}
                    >
                      {focusedEnvId === env.id ? (
                        <>
                          <Minimize2 className="w-3.5 h-3.5" />
                          <span>Sair do Foco</span>
                        </>
                      ) : (
                        <>
                          <Maximize2 className="w-3.5 h-3.5" />
                          <span>Modo de Foco</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDuplicateEnvironment(envIdx)}
                      className="px-2.5 py-1.5 text-xs text-[#132338] dark:text-[#E3E8EE] hover:text-[#132338] dark:hover:text-white bg-white dark:bg-[#132338] hover:bg-[#F3F5F8] dark:hover:bg-[#192F4B] rounded-lg transition flex items-center gap-1.5 border border-[#132338]/15 dark:border-[#E3E8EE]/15 cursor-pointer"
                      title="Duplicar este ambiente completo"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Duplicar</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handlePromptRemoveEnvironment(envIdx)}
                      className="px-2.5 py-1.5 text-xs text-red-700 dark:text-red-300 hover:text-red-800 dark:hover:text-red-200 bg-red-50 dark:bg-red-500/15 hover:bg-red-100 dark:hover:bg-red-500/25 rounded-lg transition flex items-center gap-1.5 border border-red-200 dark:border-red-400/30 active:scale-95 cursor-pointer"
                      title="Excluir ambiente"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Excluir</span>
                    </button>
                  </div>
                </div>

                {/* Environment Technical Configuration Bar (Temperatura de Operação & Distância da Evaporadora para Condensadora) */}
                <div className="bg-[#F3F5F8]/85 dark:bg-[#0D1A2B]/80 border-b border-[#132338]/10 dark:border-[#E3E8EE]/10 px-4 py-3.5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Temperatura de Operação */}
                    <div className="bg-white/95 dark:bg-[#132338]/85 rounded-xl p-3 border border-[#132338]/12 dark:border-[#E3E8EE]/12 space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-cyan-800 dark:text-cyan-300 flex items-center gap-1.5 uppercase tracking-wide">
                          <Thermometer className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                          <span>Temperatura de Operação</span>
                        </label>
                        {env.operatingTemperature && (
                          <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-cyan-50 dark:bg-cyan-500/15 text-cyan-800 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-400/30">
                            {env.operatingTemperature}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={env.operatingTemperature || ''}
                          onChange={e => handleUpdateEnvField(envIdx, 'operatingTemperature', e.target.value)}
                          placeholder="Ex: -18°C, +2°C a +4°C, 24°C"
                          className="w-full bg-[#F3F5F8] dark:bg-[#0D1A2B] border border-[#132338]/20 dark:border-[#E3E8EE]/20 rounded-lg px-3 py-1.5 text-xs text-[#132338] dark:text-white placeholder-[#132338]/40 dark:placeholder-[#B4C1D1]/50 font-semibold focus:outline-none focus:ring-2 focus:ring-cyan-500"
                        />
                      </div>

                      {/* Quick temperature presets */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <span className="text-[10px] text-[#132338]/60 dark:text-[#B4C1D1] font-medium">Atalhos:</span>
                        {['-22°C', '-18°C', '0°C', '+2°C', '+18°C', '+24°C'].map(temp => (
                          <button
                            key={temp}
                            type="button"
                            onClick={() => handleUpdateEnvField(envIdx, 'operatingTemperature', temp)}
                            className={`text-[10px] px-2 py-0.5 rounded-md font-semibold transition border cursor-pointer ${
                              env.operatingTemperature === temp
                                ? 'bg-cyan-600 text-white border-cyan-500 font-bold'
                                : 'bg-[#E3E8EE] dark:bg-[#0D1A2B] hover:bg-[#D5DEE8] dark:hover:bg-[#192F4B] text-[#132338] dark:text-[#B4C1D1] hover:text-[#132338] dark:hover:text-white border-[#132338]/12 dark:border-[#E3E8EE]/15'
                            }`}
                          >
                            {temp}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Distância da Evaporadora para Condensadora */}
                    <div className="bg-white/95 dark:bg-[#132338]/85 rounded-xl p-3 border border-[#132338]/12 dark:border-[#E3E8EE]/12 space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-[#9E6614] dark:text-[#E0A24A] flex items-center gap-1.5 uppercase tracking-wide">
                          <Ruler className="w-4 h-4 text-[#9E6614] dark:text-[#E0A24A]" />
                          <span>Distância Evaporadora → Condensadora</span>
                        </label>
                        {env.evaporatorDistance && (
                          <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-[#E0A24A]/15 text-[#9E6614] dark:text-[#E0A24A] border border-[#E0A24A]/35">
                            {env.evaporatorDistance}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={env.evaporatorDistance || ''}
                          onChange={e => handleUpdateEnvField(envIdx, 'evaporatorDistance', e.target.value)}
                          placeholder="Ex: 15m, 25 metros, 8m"
                          className="w-full bg-[#F3F5F8] dark:bg-[#0D1A2B] border border-[#132338]/20 dark:border-[#E3E8EE]/20 rounded-lg px-3 py-1.5 text-xs text-[#132338] dark:text-white placeholder-[#132338]/40 dark:placeholder-[#B4C1D1]/50 font-semibold focus:outline-none focus:ring-2 focus:ring-[#E0A24A] focus:border-[#E0A24A]"
                        />
                      </div>

                      {/* Quick distance presets */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <span className="text-[10px] text-[#132338]/60 dark:text-[#B4C1D1] font-medium">Atalhos:</span>
                        {['5m', '10m', '15m', '20m', '30m', '50m'].map(dist => (
                          <button
                            key={dist}
                            type="button"
                            onClick={() => handleUpdateEnvField(envIdx, 'evaporatorDistance', dist)}
                            className={`text-[10px] px-2 py-0.5 rounded-md font-semibold transition border cursor-pointer ${
                              env.evaporatorDistance === dist
                                ? 'bg-[#E0A24A] text-[#132338] border-[#E0A24A] font-bold'
                                : 'bg-[#E3E8EE] dark:bg-[#0D1A2B] hover:bg-[#D5DEE8] dark:hover:bg-[#192F4B] text-[#132338] dark:text-[#B4C1D1] hover:text-[#132338] dark:hover:text-white border-[#132338]/12 dark:border-[#E3E8EE]/15'
                            }`}
                          >
                            {dist}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Environment Sub-Sections */}
                <div className="p-5 space-y-6">
                  
                  {/* SECTION 1: MÁQUINAS */}
                  <div className="border border-[#132338]/12 dark:border-[#E3E8EE]/12 rounded-xl p-4 bg-[#F3F5F8]/70 dark:bg-[#0D1A2B]/50">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#132338]/10 dark:border-[#E3E8EE]/10 pb-2 mb-3">
                      <h4 className="text-xs font-bold text-[#132338] dark:text-white uppercase tracking-wider flex items-center gap-2">
                        <Fan className="w-4 h-4 text-[#9E6614] dark:text-[#E0A24A] animate-spin-slow" />
                        <span>Máquinas & Componentes</span>
                      </h4>
                      <div className="flex items-center gap-2">
                        {env.machines && env.machines.length > 0 && (
                          <button
                            type="button"
                            onClick={() => toggleAllMachines(envIdx)}
                            className="px-2.5 py-1 text-xs font-semibold bg-white hover:bg-[#E3E8EE] dark:bg-[#132338] dark:hover:bg-[#192F4B] text-[#132338] dark:text-[#E3E8EE] border border-[#132338]/15 dark:border-[#E3E8EE]/15 rounded-lg transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                            title="Minimizar ou expandir componentes de todas as máquinas deste ambiente"
                          >
                            {env.machines.every(m => !!collapsedMachines[m.id]) ? (
                              <>
                                <ChevronDown className="w-3.5 h-3.5 text-[#9E6614] dark:text-[#E0A24A]" />
                                <span>Expandir Todas</span>
                              </>
                            ) : (
                              <>
                                <ChevronUp className="w-3.5 h-3.5 text-[#132338]/60 dark:text-[#B4C1D1]" />
                                <span>Minimizar Todas</span>
                              </>
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleAddMachine(envIdx)}
                          className="px-2.5 py-1 text-xs font-bold bg-[#E0A24A]/15 hover:bg-[#E0A24A]/25 text-[#9E6614] dark:text-[#E0A24A] border border-[#E0A24A]/35 rounded-lg transition flex items-center gap-1 shadow-xs cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>+ Nova Máquina</span>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-5">
                      {(!env.machines || env.machines.length === 0) ? (
                        <p className="text-xs text-[#132338]/60 dark:text-[#B4C1D1] italic">Nenhuma máquina cadastrada neste ambiente.</p>
                      ) : (
                        env.machines.map((machine, mIdx) => (
                          <div
                            key={machine.id || mIdx}
                            className="bg-white/95 dark:bg-[#132338]/85 border border-[#132338]/12 dark:border-[#E3E8EE]/15 p-4 rounded-xl shadow-xs space-y-4"
                          >
                            {/* Machine Header Row: Model & Machine Quantity */}
                            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2.5 bg-[#E3E8EE]/60 dark:bg-[#0D1A2B]/80 p-3 rounded-lg border border-[#132338]/12 dark:border-[#E3E8EE]/12">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[11px] font-bold text-[#132338]/75 dark:text-[#B4C1D1] uppercase">Qtd Máquinas:</span>
                                <div className="flex items-center border border-[#132338]/20 dark:border-[#E3E8EE]/20 rounded-lg bg-white dark:bg-[#0D1A2B] overflow-hidden shadow-xs">
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateMachine(envIdx, mIdx, 'quantity', Math.max(1, (machine.quantity || 1) - 1))}
                                    className="w-7 h-7 flex items-center justify-center text-[#132338] dark:text-[#E3E8EE] hover:bg-[#E3E8EE] dark:hover:bg-[#192F4B] text-xs font-bold transition cursor-pointer"
                                    title="Diminuir quantidade de máquinas"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <input
                                    type="number"
                                    min="1"
                                    value={machine.quantity || 1}
                                    onChange={e => handleUpdateMachine(envIdx, mIdx, 'quantity', parseInt(e.target.value) || 1)}
                                    title="Quantidade de máquinas deste modelo"
                                    className="w-12 border-x border-[#132338]/15 dark:border-[#E3E8EE]/15 p-1 text-sm font-mono font-bold text-center text-[#132338] dark:text-white bg-transparent focus:outline-none focus:bg-[#E0A24A]/15"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateMachine(envIdx, mIdx, 'quantity', (machine.quantity || 1) + 1)}
                                    className="w-7 h-7 flex items-center justify-center text-[#132338] dark:text-[#E3E8EE] hover:bg-[#E3E8EE] dark:hover:bg-[#192F4B] text-xs font-bold transition cursor-pointer"
                                    title="Aumentar quantidade de máquinas"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>

                              <div className="flex-grow w-full">
                                <input
                                  type="text"
                                  value={machine.name}
                                  onChange={e => handleUpdateMachine(envIdx, mIdx, 'name', e.target.value)}
                                  placeholder="Modelo / Descrição da Máquina (ex: Chiller 5TR, Evaporador Teto)"
                                  className="w-full border border-[#132338]/20 dark:border-[#E3E8EE]/20 rounded-lg px-3 py-1.5 text-sm font-bold text-[#132338] dark:text-white bg-white dark:bg-[#0D1A2B] focus:ring-2 focus:ring-[#E0A24A] focus:border-[#E0A24A] focus:outline-none"
                                />
                              </div>

                              <div className="flex items-center gap-1.5 self-end sm:self-center">
                                <div 
                                  className="hidden sm:flex items-center gap-1 px-2.5 py-1 bg-[#E3E8EE] dark:bg-[#0D1A2B] text-[#132338] dark:text-[#E0A24A] text-xs font-bold rounded-lg border border-[#132338]/15 dark:border-[#E0A24A]/30"
                                  title="Quantidade de componentes cadastrados nesta máquina"
                                >
                                  <span>{machine.items?.length || 0} componentes</span>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => toggleMachineCollapsed(machine.id)}
                                  className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition flex items-center gap-1.5 shadow-xs cursor-pointer ${
                                    collapsedMachines[machine.id]
                                      ? 'bg-[#132338] dark:bg-[#E0A24A] text-[#E0A24A] dark:text-[#132338] border-[#132338] dark:border-[#E0A24A] hover:bg-[#192F4B] dark:hover:bg-[#EBB364]'
                                      : 'bg-white dark:bg-[#0D1A2B] text-[#132338] dark:text-[#E3E8EE] border-[#132338]/20 dark:border-[#E3E8EE]/20 hover:bg-[#E3E8EE] dark:hover:bg-[#192F4B]'
                                  }`}
                                  title={collapsedMachines[machine.id] ? "Expandir lista de componentes" : "Minimizar componentes"}
                                >
                                  {collapsedMachines[machine.id] ? (
                                    <>
                                      <ChevronDown className="w-3.5 h-3.5" />
                                      <span>Expandir</span>
                                    </>
                                  ) : (
                                    <>
                                      <ChevronUp className="w-3.5 h-3.5 text-[#132338]/60 dark:text-[#B4C1D1]" />
                                      <span>Minimizar</span>
                                    </>
                                  )}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleRemoveMachine(envIdx, mIdx)}
                                  className="p-1.5 text-[#132338]/45 dark:text-[#B4C1D1] hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/15 rounded-lg transition cursor-pointer"
                                  title="Remover Máquina"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>

                            {/* Collapsed State Bar (Only Machine Model Visible) */}
                            {collapsedMachines[machine.id] ? (
                              <div
                                onClick={() => toggleMachineCollapsed(machine.id)}
                                className="cursor-pointer text-xs text-[#132338]/75 dark:text-[#B4C1D1] hover:text-[#9E6614] dark:hover:text-[#E0A24A] hover:bg-[#E0A24A]/10 p-3 bg-[#F3F5F8] dark:bg-[#0D1A2B]/80 rounded-xl border border-dashed border-[#132338]/20 dark:border-[#E3E8EE]/20 transition flex items-center justify-between"
                                title="Clique para expandir e editar os componentes desta máquina"
                              >
                                <div className="flex items-center gap-2.5">
                                  <span className="font-bold text-[#132338] dark:text-white">Modelo: {machine.name || 'Sem especificação'}</span>
                                  <span className="text-[#132338]/40 dark:text-[#B4C1D1]/50">•</span>
                                  <span className="text-[#132338]/70 dark:text-[#B4C1D1]">{machine.items?.length || 0} componente(s) cadastrado(s) (minimizados)</span>
                                </div>
                                <span className="text-[#9E6614] dark:text-[#E0A24A] font-bold flex items-center gap-1 text-xs">
                                  <span>Ver / Editar Componentes</span>
                                  <ChevronDown className="w-4 h-4" />
                                </span>
                              </div>
                            ) : (
                              /* Machine Components Sub-List */
                              <div className="pl-2 sm:pl-4 border-l-2 border-[#E0A24A] space-y-3">
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div>
                                  <span className="text-xs font-bold text-[#132338] dark:text-[#E3E8EE] uppercase tracking-wide flex items-center gap-2">
                                    <span>Componentes da Máquina</span>
                                    <span className="text-[10px] bg-[#E3E8EE] dark:bg-[#0D1A2B] text-[#132338] dark:text-[#E0A24A] font-bold px-2 py-0.5 rounded-full border border-[#132338]/10 dark:border-[#E0A24A]/30">
                                      {machine.items?.length || 0} itens
                                    </span>
                                  </span>
                                  <span className="text-[11px] text-[#132338]/65 dark:text-[#B4C1D1] block">
                                    Adicione cada peça manualmente ou importe via planilha Excel (Código e Descrição)
                                  </span>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5 self-start sm:self-auto">
                                  <input
                                    type="file"
                                    ref={el => { machineFileInputRefs.current[machine.id] = el; }}
                                    accept=".xlsx,.xls,.csv"
                                    className="hidden"
                                    onChange={e => {
                                      const file = e.target.files?.[0];
                                      if (file) {
                                        handleImportMachineExcel(envIdx, mIdx, machine.name, file);
                                        e.target.value = '';
                                      }
                                    }}
                                  />

                                  <button
                                    type="button"
                                    onClick={() => machineFileInputRefs.current[machine.id]?.click()}
                                    className="text-xs text-emerald-800 dark:text-emerald-200 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:hover:bg-emerald-500/25 border border-emerald-300 dark:border-emerald-400/30 px-2.5 py-1 rounded-lg font-bold transition flex items-center gap-1.5 shadow-xs active:scale-95 cursor-pointer"
                                    title="Importar planilha Excel individual com Código (Ref) e Descrição para esta máquina"
                                  >
                                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-300" />
                                    <span>Importar Excel</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => downloadComponentsTemplate('maquina')}
                                    className="px-2 py-1 text-xs text-[#132338] dark:text-[#E3E8EE] bg-white hover:bg-[#E3E8EE] dark:bg-[#0D1A2B] dark:hover:bg-[#192F4B] border border-[#132338]/15 dark:border-[#E3E8EE]/15 rounded-lg font-medium transition flex items-center gap-1 shadow-xs cursor-pointer"
                                    title="Baixar planilha modelo Excel (.xlsx) com colunas Código (Ref) e Descrição"
                                  >
                                    <FileDown className="w-3.5 h-3.5 text-[#132338]/60 dark:text-[#B4C1D1]" />
                                    <span className="hidden md:inline">Modelo</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleAddMachineItem(envIdx, mIdx)}
                                    className="text-xs text-[#9E6614] dark:text-[#E0A24A] bg-[#E0A24A]/15 hover:bg-[#E0A24A]/25 border border-[#E0A24A]/35 px-2.5 py-1 rounded-lg font-bold transition flex items-center gap-1 cursor-pointer"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>+ Linha</span>
                                  </button>
                                </div>
                              </div>

                              {/* Quick Add Bar with Quantity for Machine */}
                              <div className="bg-[#E3E8EE]/75 dark:bg-[#0D1A2B]/85 border border-[#132338]/12 dark:border-[#E3E8EE]/15 rounded-xl p-2.5 flex flex-wrap items-center gap-2">
                                <span className="text-[11px] font-bold text-[#132338] dark:text-[#E0A24A] uppercase">Adicionar Rápido:</span>
                                
                                <div className="w-40 sm:w-48 flex-grow">
                                  <input
                                    type="text"
                                    list="catalogDatalist"
                                    value={quickMachineCode[machine.id] || ''}
                                    onChange={e => setQuickMachineCode(prev => ({ ...prev, [machine.id]: e.target.value }))}
                                    placeholder="Código (ex: COMP-01)"
                                    className="w-full border border-[#132338]/20 dark:border-[#E3E8EE]/20 rounded-lg px-2.5 py-1 text-xs font-mono font-bold uppercase text-[#132338] dark:text-[#E0A24A] bg-white dark:bg-[#132338] focus:outline-none focus:ring-2 focus:ring-[#E0A24A] focus:border-[#E0A24A]"
                                  />
                                </div>

                                <div className="flex items-center gap-1">
                                  <span className="text-[11px] font-bold text-[#132338] dark:text-[#B4C1D1]">Qtd:</span>
                                  <div className="flex items-center border border-[#132338]/20 dark:border-[#E3E8EE]/20 rounded-lg bg-white dark:bg-[#132338] overflow-hidden shadow-xs">
                                    <button
                                      type="button"
                                      onClick={() => setQuickMachineQty(prev => ({ ...prev, [machine.id]: Math.max(1, (prev[machine.id] || 1) - 1) }))}
                                      className="w-6 h-6 flex items-center justify-center text-[#132338] dark:text-[#E3E8EE] hover:bg-[#E3E8EE] dark:hover:bg-[#192F4B] text-xs font-bold cursor-pointer"
                                    >
                                      -
                                    </button>
                                    <input
                                      type="number"
                                      min="1"
                                      value={quickMachineQty[machine.id] ?? 1}
                                      onChange={e => setQuickMachineQty(prev => ({ ...prev, [machine.id]: Math.max(1, parseInt(e.target.value) || 1) }))}
                                      className="w-10 border-x border-[#132338]/15 dark:border-[#E3E8EE]/15 py-0.5 text-xs font-mono font-bold text-center text-[#132338] dark:text-white bg-transparent focus:outline-none"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => setQuickMachineQty(prev => ({ ...prev, [machine.id]: (prev[machine.id] || 1) + 1 }))}
                                      className="w-6 h-6 flex items-center justify-center text-[#132338] dark:text-[#E3E8EE] hover:bg-[#E3E8EE] dark:hover:bg-[#192F4B] text-xs font-bold cursor-pointer"
                                    >
                                      +
                                    </button>
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => handleQuickAddMachineItem(envIdx, mIdx, machine.id)}
                                  className="px-3 py-1 bg-[#E0A24A] hover:bg-[#EBB364] text-[#132338] rounded-lg text-xs font-bold transition flex items-center gap-1 shadow-xs active:scale-95 cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>Adicionar</span>
                                </button>
                              </div>

                              {/* Components Table Headers */}
                              {machine.items && machine.items.length > 0 && (
                                <div className="hidden sm:grid grid-cols-12 gap-2 px-2 text-[10px] font-bold text-[#132338]/60 dark:text-[#B4C1D1] uppercase tracking-wider">
                                  <div className="col-span-3">Código (Ref)</div>
                                  <div className="col-span-5">Descrição do Componente</div>
                                  <div className="col-span-3 text-center">Quantidade (Qtd)</div>
                                  <div className="col-span-1 text-right">Ação</div>
                                </div>
                              )}

                              {/* Components Rows */}
                              <div className="space-y-2">
                                {(!machine.items || machine.items.length === 0) ? (
                                  <p className="text-xs text-[#132338]/60 dark:text-[#B4C1D1] italic py-1">Nenhum componente cadastrado para esta máquina.</p>
                                ) : (
                                  machine.items.map((item, iIdx) => {
                                    const isInCatalog = catalog.some(c => c.code.toUpperCase() === (item.code || '').trim().toUpperCase());

                                    return (
                                      <div
                                        key={iIdx}
                                        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-[#F3F5F8]/90 dark:bg-[#0D1A2B]/80 border border-[#132338]/12 dark:border-[#E3E8EE]/12 p-2 rounded-xl transition hover:border-[#E0A24A]/50"
                                      >
                                        <div className="w-full sm:w-36 md:w-44 flex-shrink-0">
                                          <input
                                            type="text"
                                            list="catalogDatalist"
                                            value={item.code}
                                            onChange={e => handleMachineItemCodeChange(envIdx, mIdx, iIdx, e.target.value)}
                                            placeholder="Código (ex: COMP-01)"
                                            className="w-full border border-[#132338]/20 dark:border-[#E3E8EE]/20 rounded-lg px-2 py-1.5 text-xs font-mono font-bold uppercase text-[#9E6614] dark:text-[#E0A24A] bg-white dark:bg-[#132338] focus:ring-2 focus:ring-[#E0A24A] focus:border-[#E0A24A] focus:outline-none"
                                          />
                                        </div>

                                        <div className="flex-grow">
                                          <input
                                            type="text"
                                            value={item.name}
                                            onChange={e => handleMachineItemNameChange(envIdx, mIdx, iIdx, e.target.value)}
                                            placeholder="Descrição da peça ou componente"
                                            className="w-full border border-[#132338]/15 dark:border-[#E3E8EE]/15 bg-white dark:bg-[#132338] rounded-lg px-2 py-1.5 text-xs text-[#132338] dark:text-[#E3E8EE] focus:ring-2 focus:ring-[#E0A24A] focus:border-[#E0A24A] focus:outline-none"
                                          />
                                        </div>

                                        <div className="flex items-center justify-between sm:justify-start gap-1.5 flex-shrink-0">
                                          <span className="text-[10px] font-bold text-[#132338]/60 dark:text-[#B4C1D1] uppercase sm:hidden">Qtd:</span>
                                          <div className="flex items-center border border-[#132338]/20 dark:border-[#E3E8EE]/20 rounded-lg bg-white dark:bg-[#132338] overflow-hidden shadow-xs">
                                            <button
                                              type="button"
                                              onClick={() => handleMachineItemQtyChange(envIdx, mIdx, iIdx, Math.max(1, (item.quantity || 1) - 1))}
                                              className="w-7 h-7 flex items-center justify-center text-[#132338]/75 dark:text-[#E3E8EE] hover:bg-[#E3E8EE] dark:hover:bg-[#192F4B] text-xs font-bold transition select-none cursor-pointer"
                                              title="Diminuir quantidade"
                                            >
                                              <Minus className="w-3 h-3" />
                                            </button>
                                            <input
                                              type="number"
                                              min="1"
                                              value={item.quantity ?? 1}
                                              onChange={e => handleMachineItemQtyChange(envIdx, mIdx, iIdx, parseInt(e.target.value) || 1)}
                                              title="Quantidade do componente"
                                              className="w-12 text-center text-xs font-mono font-bold text-[#132338] dark:text-white bg-transparent border-x border-[#132338]/15 dark:border-[#E3E8EE]/15 py-1 focus:outline-none focus:bg-[#E0A24A]/15"
                                            />
                                            <button
                                              type="button"
                                              onClick={() => handleMachineItemQtyChange(envIdx, mIdx, iIdx, (item.quantity || 1) + 1)}
                                              className="w-7 h-7 flex items-center justify-center text-[#132338]/75 dark:text-[#E3E8EE] hover:bg-[#E3E8EE] dark:hover:bg-[#192F4B] text-xs font-bold transition select-none cursor-pointer"
                                              title="Aumentar quantidade"
                                            >
                                              <Plus className="w-3 h-3" />
                                            </button>
                                          </div>
                                        </div>

                                        <div className="flex items-center gap-1 justify-end flex-shrink-0">
                                          {item.code && item.name && !isInCatalog && (
                                            <button
                                              type="button"
                                              onClick={() => handleQuickSaveCatalog(item.code, item.name)}
                                              className="px-2 py-1 text-[10px] bg-[#E0A24A]/15 hover:bg-[#E0A24A]/25 text-[#9E6614] dark:text-[#E0A24A] rounded-lg font-semibold transition flex items-center gap-1 flex-shrink-0 cursor-pointer border border-[#E0A24A]/30"
                                              title="Salvar este código e nome no catálogo geral"
                                            >
                                              <Sparkles className="w-3 h-3" />
                                              <span className="hidden md:inline">+ Catálogo</span>
                                            </button>
                                          )}

                                          <button
                                            type="button"
                                            onClick={() => handleRemoveMachineItem(envIdx, mIdx, iIdx)}
                                            className="p-1.5 text-[#132338]/45 dark:text-[#B4C1D1] hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/15 rounded-lg transition cursor-pointer"
                                            title="Remover Item"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </div>
                                      </div>
                                    );
                                  })
                                )}
                              </div>
                            </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* SECTION 2: QUADRO DE COMANDO */}
                  <div className="border border-[#132338]/12 dark:border-[#E3E8EE]/12 rounded-xl p-4 bg-[#F3F5F8]/70 dark:bg-[#0D1A2B]/50">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#132338]/10 dark:border-[#E3E8EE]/10 pb-2 mb-3">
                      <h4 className="text-xs font-bold text-[#132338] dark:text-white uppercase tracking-wider flex items-center gap-2">
                        <Cpu className="w-4 h-4 text-[#9E6614] dark:text-[#E0A24A] animate-pulse" />
                        <span>Quadro de Comando do Ambiente</span>
                        <span className="text-[10px] bg-[#E0A24A]/20 text-[#9E6614] dark:text-[#E0A24A] font-bold px-2 py-0.5 rounded-full lowercase border border-[#E0A24A]/30">
                          {env.panel?.items?.length || 0} componentes
                        </span>
                      </h4>

                      <button
                        type="button"
                        onClick={() => togglePanelCollapsed(env.id)}
                        className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition flex items-center gap-1.5 shadow-xs cursor-pointer ${
                          collapsedPanels[env.id]
                            ? 'bg-[#E0A24A] text-[#132338] border-[#E0A24A] hover:bg-[#EBB364]'
                            : 'bg-white dark:bg-[#132338] text-[#132338] dark:text-[#E3E8EE] border-[#132338]/20 dark:border-[#E3E8EE]/20 hover:bg-[#E3E8EE] dark:hover:bg-[#192F4B]'
                        }`}
                        title={collapsedPanels[env.id] ? "Expandir componentes do quadro de comando" : "Minimizar componentes do quadro de comando"}
                      >
                        {collapsedPanels[env.id] ? (
                          <>
                            <ChevronDown className="w-3.5 h-3.5" />
                            <span>Expandir Quadro</span>
                          </>
                        ) : (
                          <>
                            <ChevronUp className="w-3.5 h-3.5 text-[#132338]/60 dark:text-[#B4C1D1]" />
                            <span>Minimizar</span>
                          </>
                        )}
                      </button>
                    </div>

                    {collapsedPanels[env.id] ? (
                      <div
                        onClick={() => togglePanelCollapsed(env.id)}
                        className="cursor-pointer text-xs text-[#132338]/75 dark:text-[#B4C1D1] hover:text-[#9E6614] dark:hover:text-[#E0A24A] hover:bg-[#E0A24A]/10 p-3 bg-white dark:bg-[#132338]/80 rounded-xl border border-dashed border-[#E0A24A]/50 transition flex items-center justify-between shadow-xs"
                        title="Clique para expandir e editar os componentes do quadro de comando"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2.5">
                          <span className="font-bold text-[#132338] dark:text-white">
                            Especificação: {env.panel?.description || 'Quadro Elétrico Padrão (Sem especificação descrita)'}
                          </span>
                          <span className="hidden sm:inline text-[#132338]/40 dark:text-[#B4C1D1]/50">•</span>
                          <span className="text-[#132338]/70 dark:text-[#B4C1D1]">
                            {env.panel?.items?.length || 0} componente(s) elétrico(s) (minimizados)
                          </span>
                        </div>
                        <span className="text-[#9E6614] dark:text-[#E0A24A] font-bold flex items-center gap-1 text-xs flex-shrink-0">
                          <span>Ver / Editar Componentes</span>
                          <ChevronDown className="w-4 h-4" />
                        </span>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div>
                          <label className="block text-xs font-semibold text-[#132338] dark:text-[#E3E8EE] mb-1">
                            Especificação Geral do Quadro
                          </label>
                          <input
                            type="text"
                            value={env.panel?.description || ''}
                            onChange={e => handleUpdatePanelDesc(envIdx, e.target.value)}
                            placeholder="Ex: Quadro Trifásico 380V c/ Partida Direta + Módulo CLP Siemens"
                            className="w-full border border-[#132338]/20 dark:border-[#E3E8EE]/20 rounded-lg p-2 text-sm bg-white dark:bg-[#132338] font-medium text-[#132338] dark:text-white focus:ring-2 focus:ring-[#E0A24A] focus:border-[#E0A24A] focus:outline-none"
                          />
                        </div>

                        <div className="bg-white/95 dark:bg-[#132338]/85 border border-[#132338]/12 dark:border-[#E3E8EE]/15 p-4 rounded-xl space-y-3">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                              <span className="text-xs font-bold text-[#132338] dark:text-[#E3E8EE] uppercase tracking-wide">
                                Componentes do Quadro
                              </span>
                              <span className="text-[11px] text-[#132338]/65 dark:text-[#B4C1D1] block">
                                Disjuntores, contatores, relés, CLP, bornes com suas quantidades
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 self-start sm:self-auto">
                              <input
                                type="file"
                                ref={el => { panelFileInputRefs.current[env.id] = el; }}
                                accept=".xlsx,.xls,.csv"
                                className="hidden"
                                onChange={e => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    handleImportPanelExcel(envIdx, file);
                                    e.target.value = '';
                                  }
                                }}
                              />

                              <button
                                type="button"
                                onClick={() => panelFileInputRefs.current[env.id]?.click()}
                                className="text-xs bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:hover:bg-emerald-500/25 border border-emerald-300 dark:border-emerald-400/30 px-2.5 py-1 rounded-lg font-bold transition flex items-center gap-1.5 shadow-xs active:scale-95 text-emerald-800 dark:text-emerald-200 cursor-pointer"
                                title="Importar planilha Excel individual com Código (Ref) e Descrição para este quadro"
                              >
                                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-300" />
                                <span>Importar Excel</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => downloadComponentsTemplate('quadro')}
                                className="px-2 py-1 text-xs text-[#132338] dark:text-[#E3E8EE] bg-white hover:bg-[#E3E8EE] dark:bg-[#0D1A2B] dark:hover:bg-[#192F4B] border border-[#132338]/15 dark:border-[#E3E8EE]/15 rounded-lg font-medium transition flex items-center gap-1 shadow-xs cursor-pointer"
                                title="Baixar planilha modelo Excel (.xlsx) com colunas Código (Ref) e Descrição"
                              >
                                <FileDown className="w-3.5 h-3.5 text-[#132338]/60 dark:text-[#B4C1D1]" />
                                <span className="hidden md:inline">Modelo</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleAddPanelItem(envIdx)}
                                className="text-xs text-[#9E6614] dark:text-[#E0A24A] bg-[#E0A24A]/15 hover:bg-[#E0A24A]/25 border border-[#E0A24A]/35 px-2.5 py-1 rounded-lg font-bold transition flex items-center gap-1 cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>+ Linha</span>
                              </button>
                            </div>
                          </div>

                          {/* Quick Add Bar with Quantity for Panel */}
                          <div className="bg-[#E0A24A]/10 border border-[#E0A24A]/30 rounded-xl p-2.5 flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-bold text-[#9E6614] dark:text-[#E0A24A] uppercase">Adicionar Rápido:</span>
                            
                            <div className="w-40 sm:w-48 flex-grow">
                              <input
                                type="text"
                                list="catalogDatalist"
                                value={quickPanelCode[env.id] || ''}
                                onChange={e => setQuickPanelCode(prev => ({ ...prev, [env.id]: e.target.value }))}
                                placeholder="Código (ex: DISJ-32)"
                                className="w-full border border-[#E0A24A]/40 rounded-lg px-2.5 py-1 text-xs font-mono font-bold uppercase text-[#9E6614] dark:text-[#E0A24A] bg-white dark:bg-[#0D1A2B] focus:outline-none focus:ring-2 focus:ring-[#E0A24A]"
                              />
                            </div>

                            <div className="flex items-center gap-1">
                              <span className="text-[11px] font-bold text-[#9E6614] dark:text-[#E0A24A]">Qtd:</span>
                              <div className="flex items-center border border-[#E0A24A]/40 rounded-lg bg-white dark:bg-[#0D1A2B] overflow-hidden shadow-xs">
                                <button
                                  type="button"
                                  onClick={() => setQuickPanelQty(prev => ({ ...prev, [env.id]: Math.max(1, (prev[env.id] || 1) - 1) }))}
                                  className="w-6 h-6 flex items-center justify-center text-[#132338] dark:text-[#E3E8EE] hover:bg-[#E3E8EE] dark:hover:bg-[#192F4B] text-xs font-bold cursor-pointer"
                                >
                                  -
                                </button>
                                <input
                                  type="number"
                                  min="1"
                                  value={quickPanelQty[env.id] ?? 1}
                                  onChange={e => setQuickPanelQty(prev => ({ ...prev, [env.id]: Math.max(1, parseInt(e.target.value) || 1) }))}
                                  className="w-10 border-x border-[#E0A24A]/25 py-0.5 text-xs font-mono font-bold text-center text-[#132338] dark:text-white bg-transparent focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => setQuickPanelQty(prev => ({ ...prev, [env.id]: (prev[env.id] || 1) + 1 }))}
                                  className="w-6 h-6 flex items-center justify-center text-[#132338] dark:text-[#E3E8EE] hover:bg-[#E3E8EE] dark:hover:bg-[#192F4B] text-xs font-bold cursor-pointer"
                                >
                                  +
                                </button>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleQuickAddPanelItem(envIdx, env.id)}
                              className="px-3 py-1 bg-[#E0A24A] hover:bg-[#EBB364] text-[#132338] rounded-lg text-xs font-bold transition flex items-center gap-1 shadow-xs active:scale-95 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Adicionar ao Quadro</span>
                            </button>
                          </div>

                          {/* Panel Table Headers */}
                          {env.panel?.items && env.panel.items.length > 0 && (
                            <div className="hidden sm:grid grid-cols-12 gap-2 px-2 text-[10px] font-bold text-[#132338]/60 dark:text-[#B4C1D1] uppercase tracking-wider">
                              <div className="col-span-3">Código (Ref)</div>
                              <div className="col-span-5">Descrição do Componente Elétrico</div>
                              <div className="col-span-3 text-center">Quantidade (Qtd)</div>
                              <div className="col-span-1 text-right">Ação</div>
                            </div>
                          )}

                          {/* Panel Items Rows */}
                          <div className="space-y-2">
                            {(!env.panel?.items || env.panel.items.length === 0) ? (
                              <p className="text-xs text-[#132338]/60 dark:text-[#B4C1D1] italic py-1">Nenhum componente elétrico cadastrado para este quadro.</p>
                            ) : (
                              env.panel.items.map((pItem, pIdx) => {
                                const isInCatalog = catalog.some(c => c.code.toUpperCase() === (pItem.code || '').trim().toUpperCase());

                                return (
                                  <div
                                    key={pIdx}
                                    className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-[#F3F5F8]/90 dark:bg-[#0D1A2B]/80 border border-[#132338]/12 dark:border-[#E3E8EE]/12 p-2 rounded-xl transition hover:border-[#E0A24A]/50"
                                  >
                                    <div className="w-full sm:w-36 md:w-44 flex-shrink-0">
                                      <input
                                        type="text"
                                        list="catalogDatalist"
                                        value={pItem.code}
                                        onChange={e => handlePanelItemCodeChange(envIdx, pIdx, e.target.value)}
                                        placeholder="Código (ex: DISJ-32)"
                                        className="w-full border border-[#132338]/20 dark:border-[#E3E8EE]/20 rounded-lg px-2 py-1.5 text-xs font-mono font-bold uppercase text-[#9E6614] dark:text-[#E0A24A] bg-white dark:bg-[#132338] focus:ring-2 focus:ring-[#E0A24A] focus:border-[#E0A24A] focus:outline-none"
                                      />
                                    </div>

                                    <div className="flex-grow">
                                      <input
                                        type="text"
                                        value={pItem.name}
                                        onChange={e => handlePanelItemNameChange(envIdx, pIdx, e.target.value)}
                                        placeholder="Descrição do componente elétrico"
                                        className="w-full border border-[#132338]/15 dark:border-[#E3E8EE]/15 bg-white dark:bg-[#132338] rounded-lg px-2 py-1.5 text-xs text-[#132338] dark:text-[#E3E8EE] focus:ring-2 focus:ring-[#E0A24A] focus:border-[#E0A24A] focus:outline-none"
                                      />
                                    </div>

                                    <div className="flex items-center justify-between sm:justify-start gap-1.5 flex-shrink-0">
                                      <span className="text-[10px] font-bold text-[#132338]/60 dark:text-[#B4C1D1] uppercase sm:hidden">Qtd:</span>
                                      <div className="flex items-center border border-[#132338]/20 dark:border-[#E3E8EE]/20 rounded-lg bg-white dark:bg-[#132338] overflow-hidden shadow-xs">
                                        <button
                                          type="button"
                                          onClick={() => handlePanelItemQtyChange(envIdx, pIdx, Math.max(1, (pItem.quantity || 1) - 1))}
                                          className="w-7 h-7 flex items-center justify-center text-[#132338]/75 dark:text-[#E3E8EE] hover:bg-[#E3E8EE] dark:hover:bg-[#192F4B] text-xs font-bold transition select-none cursor-pointer"
                                          title="Diminuir quantidade"
                                        >
                                          <Minus className="w-3 h-3" />
                                        </button>
                                        <input
                                          type="number"
                                          min="1"
                                          value={pItem.quantity ?? 1}
                                          onChange={e => handlePanelItemQtyChange(envIdx, pIdx, parseInt(e.target.value) || 1)}
                                          title="Quantidade do componente"
                                          className="w-12 text-center text-xs font-mono font-bold text-[#132338] dark:text-white bg-transparent border-x border-[#132338]/15 dark:border-[#E3E8EE]/15 py-1 focus:outline-none focus:bg-[#E0A24A]/15"
                                        />
                                        <button
                                          type="button"
                                          onClick={() => handlePanelItemQtyChange(envIdx, pIdx, (pItem.quantity || 1) + 1)}
                                          className="w-7 h-7 flex items-center justify-center text-[#132338]/75 dark:text-[#E3E8EE] hover:bg-[#E3E8EE] dark:hover:bg-[#192F4B] text-xs font-bold transition select-none cursor-pointer"
                                          title="Aumentar quantidade"
                                        >
                                          <Plus className="w-3 h-3" />
                                        </button>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-1 justify-end flex-shrink-0">
                                      {pItem.code && pItem.name && !isInCatalog && (
                                        <button
                                          type="button"
                                          onClick={() => handleQuickSaveCatalog(pItem.code, pItem.name)}
                                          className="px-2 py-1 text-[10px] bg-[#E0A24A]/15 hover:bg-[#E0A24A]/25 text-[#9E6614] dark:text-[#E0A24A] rounded-lg font-semibold transition flex items-center gap-1 flex-shrink-0 cursor-pointer border border-[#E0A24A]/30"
                                          title="Salvar este código e nome no catálogo geral"
                                        >
                                          <Sparkles className="w-3 h-3" />
                                          <span className="hidden md:inline">+ Catálogo</span>
                                        </button>
                                      )}

                                      <button
                                        type="button"
                                        onClick={() => handleRemovePanelItem(envIdx, pIdx)}
                                        className="p-1.5 text-[#132338]/45 dark:text-[#B4C1D1] hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/15 rounded-lg transition cursor-pointer"
                                        title="Remover Componente"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* SECTION 3: ACESSÓRIOS */}
                  <div className="border border-[#132338]/12 dark:border-[#E3E8EE]/12 rounded-xl p-4 bg-[#F3F5F8]/70 dark:bg-[#0D1A2B]/50">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#132338]/10 dark:border-[#E3E8EE]/10 pb-2 mb-3">
                      <h4 className="text-xs font-bold text-[#132338] dark:text-white uppercase tracking-wider flex items-center gap-2">
                        <Plug className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        <span>Acessórios & Periféricos</span>
                        <span className="text-[10px] bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 font-bold px-2 py-0.5 rounded-full lowercase">
                          {env.accessories?.length || 0} itens
                        </span>
                      </h4>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleAccessoryCollapsed(env.id)}
                          className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition flex items-center gap-1.5 shadow-xs cursor-pointer ${
                            collapsedAccessories[env.id]
                              ? 'bg-emerald-600 text-white border-emerald-500 hover:bg-emerald-500'
                              : 'bg-white dark:bg-[#132338] text-[#132338] dark:text-[#E3E8EE] border-[#132338]/20 dark:border-[#E3E8EE]/20 hover:bg-[#E3E8EE] dark:hover:bg-[#192F4B]'
                          }`}
                          title={collapsedAccessories[env.id] ? "Expandir lista de acessórios" : "Minimizar lista de acessórios"}
                        >
                          {collapsedAccessories[env.id] ? (
                            <>
                              <ChevronDown className="w-3.5 h-3.5" />
                              <span>Expandir Acessórios</span>
                            </>
                          ) : (
                            <>
                              <ChevronUp className="w-3.5 h-3.5 text-[#132338]/60 dark:text-[#B4C1D1]" />
                              <span>Minimizar</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleAddAccessory(envIdx)}
                          className="px-2.5 py-1 text-xs font-semibold bg-white hover:bg-emerald-50 dark:bg-emerald-500/15 dark:hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-200 border border-[#132338]/15 dark:border-emerald-400/30 rounded-lg transition flex items-center gap-1 shadow-xs cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>+ Linha</span>
                        </button>
                      </div>
                    </div>

                    {collapsedAccessories[env.id] ? (
                      <div
                        onClick={() => toggleAccessoryCollapsed(env.id)}
                        className="cursor-pointer text-xs text-[#132338]/75 dark:text-[#B4C1D1] hover:text-emerald-800 dark:hover:text-emerald-200 hover:bg-emerald-50/50 dark:hover:bg-emerald-500/10 p-3 bg-white dark:bg-[#132338]/80 rounded-xl border border-dashed border-emerald-300 dark:border-emerald-400/35 transition flex items-center justify-between shadow-xs"
                        title="Clique para expandir e editar os acessórios deste ambiente"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="font-bold text-[#132338] dark:text-white">
                            {env.accessories?.length || 0} acessório(s) / periférico(s) cadastrado(s) (minimizados)
                          </span>
                        </div>
                        <span className="text-emerald-700 dark:text-emerald-300 font-bold flex items-center gap-1 text-xs flex-shrink-0">
                          <span>Ver / Editar Acessórios</span>
                          <ChevronDown className="w-4 h-4" />
                        </span>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {/* Quick Add Bar with Quantity for Accessories */}
                        <div className="bg-emerald-50/75 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-400/25 rounded-xl p-2.5 flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-bold text-emerald-900 dark:text-emerald-200 uppercase">Adicionar Rápido:</span>
                          
                          <div className="w-40 sm:w-48 flex-grow">
                            <input
                              type="text"
                              list="catalogDatalist"
                              value={quickAccCode[env.id] || ''}
                              onChange={e => setQuickAccCode(prev => ({ ...prev, [env.id]: e.target.value }))}
                              placeholder="Código (ex: SENS-NTC)"
                              className="w-full border border-emerald-300 dark:border-emerald-400/35 rounded-lg px-2.5 py-1 text-xs font-mono font-bold uppercase text-emerald-900 dark:text-emerald-100 bg-white dark:bg-[#0D1A2B] focus:outline-none focus:ring-2 focus:ring-emerald-500"
                            />
                          </div>

                          <div className="flex items-center gap-1">
                            <span className="text-[11px] font-bold text-emerald-900 dark:text-emerald-200">Qtd:</span>
                            <div className="flex items-center border border-emerald-300 dark:border-emerald-400/35 rounded-lg bg-white dark:bg-[#0D1A2B] overflow-hidden shadow-xs">
                              <button
                                type="button"
                                onClick={() => setQuickAccQty(prev => ({ ...prev, [env.id]: Math.max(1, (prev[env.id] || 1) - 1) }))}
                                className="w-6 h-6 flex items-center justify-center text-[#132338] dark:text-[#E3E8EE] hover:bg-[#E3E8EE] dark:hover:bg-[#192F4B] text-xs font-bold cursor-pointer"
                              >
                                -
                              </button>
                              <input
                                type="number"
                                min="1"
                                value={quickAccQty[env.id] ?? 1}
                                onChange={e => setQuickAccQty(prev => ({ ...prev, [env.id]: Math.max(1, parseInt(e.target.value) || 1) }))}
                                className="w-10 border-x border-emerald-200 dark:border-[#E3E8EE]/15 py-0.5 text-xs font-mono font-bold text-center text-[#132338] dark:text-white bg-transparent focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => setQuickAccQty(prev => ({ ...prev, [env.id]: (prev[env.id] || 1) + 1 }))}
                                className="w-6 h-6 flex items-center justify-center text-[#132338] dark:text-[#E3E8EE] hover:bg-[#E3E8EE] dark:hover:bg-[#192F4B] text-xs font-bold cursor-pointer"
                              >
                                +
                              </button>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleQuickAddAccessory(envIdx, env.id)}
                            className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition flex items-center gap-1 shadow-xs active:scale-95 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Adicionar Acessório</span>
                          </button>
                        </div>

                        {/* Accessories Table Headers */}
                        {env.accessories && env.accessories.length > 0 && (
                          <div className="hidden sm:grid grid-cols-12 gap-2 px-2 text-[10px] font-bold text-[#132338]/60 dark:text-[#B4C1D1] uppercase tracking-wider">
                            <div className="col-span-3">Código (Ref)</div>
                            <div className="col-span-5">Descrição do Acessório / Periférico</div>
                            <div className="col-span-3 text-center">Quantidade (Qtd)</div>
                            <div className="col-span-1 text-right">Ação</div>
                          </div>
                        )}

                        {/* Accessories Rows */}
                        <div className="space-y-2">
                          {(!env.accessories || env.accessories.length === 0) ? (
                            <p className="text-xs text-[#132338]/60 dark:text-[#B4C1D1] italic py-1">Nenhum acessório adicional cadastrado para este ambiente.</p>
                          ) : (
                            env.accessories.map((acc, aIdx) => {
                              const isInCatalog = catalog.some(c => c.code.toUpperCase() === (acc.code || '').trim().toUpperCase());

                              return (
                                <div
                                  key={aIdx}
                                  className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-white/95 dark:bg-[#132338]/85 border border-[#132338]/12 dark:border-[#E3E8EE]/12 p-2 rounded-xl transition hover:border-emerald-400/50"
                                >
                                  <div className="w-full sm:w-36 md:w-44 flex-shrink-0">
                                    <input
                                      type="text"
                                      list="catalogDatalist"
                                      value={acc.code}
                                      onChange={e => handleAccessoryCodeChange(envIdx, aIdx, e.target.value)}
                                      placeholder="Código (ex: SENS-NTC)"
                                      className="w-full border border-[#132338]/20 dark:border-[#E3E8EE]/20 rounded-lg px-2 py-1.5 text-xs font-mono font-bold uppercase text-emerald-700 dark:text-emerald-300 bg-[#F3F5F8] dark:bg-[#0D1A2B] focus:bg-white dark:focus:bg-[#132338] focus:ring-2 focus:ring-[#E0A24A] focus:border-[#E0A24A] focus:outline-none"
                                    />
                                  </div>

                                  <div className="flex-grow">
                                    <input
                                      type="text"
                                      value={acc.name}
                                      onChange={e => handleAccessoryNameChange(envIdx, aIdx, e.target.value)}
                                      placeholder="Descrição do acessório ou periférico"
                                      className="w-full border border-[#132338]/15 dark:border-[#E3E8EE]/15 bg-[#F3F5F8] dark:bg-[#0D1A2B] focus:bg-white dark:focus:bg-[#132338] rounded-lg px-2 py-1.5 text-xs text-[#132338] dark:text-[#E3E8EE] focus:ring-2 focus:ring-[#E0A24A] focus:border-[#E0A24A] focus:outline-none"
                                    />
                                  </div>

                                  <div className="flex items-center justify-between sm:justify-start gap-1.5 flex-shrink-0">
                                    <span className="text-[10px] font-bold text-[#132338]/60 dark:text-[#B4C1D1] uppercase sm:hidden">Qtd:</span>
                                    <div className="flex items-center border border-[#132338]/20 dark:border-[#E3E8EE]/20 rounded-lg bg-white dark:bg-[#0D1A2B] overflow-hidden shadow-xs">
                                      <button
                                        type="button"
                                        onClick={() => handleAccessoryQtyChange(envIdx, aIdx, Math.max(1, (acc.quantity || 1) - 1))}
                                        className="w-7 h-7 flex items-center justify-center text-[#132338]/75 dark:text-[#E3E8EE] hover:bg-[#E3E8EE] dark:hover:bg-[#192F4B] text-xs font-bold transition select-none cursor-pointer"
                                        title="Diminuir quantidade"
                                      >
                                        <Minus className="w-3 h-3" />
                                      </button>
                                      <input
                                        type="number"
                                        min="1"
                                        value={acc.quantity ?? 1}
                                        onChange={e => handleAccessoryQtyChange(envIdx, aIdx, parseInt(e.target.value) || 1)}
                                        title="Quantidade do acessório"
                                        className="w-12 text-center text-xs font-mono font-bold text-[#132338] dark:text-white bg-transparent border-x border-[#132338]/15 dark:border-[#E3E8EE]/15 py-1 focus:outline-none focus:bg-emerald-50 dark:focus:bg-emerald-500/20"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => handleAccessoryQtyChange(envIdx, aIdx, (acc.quantity || 1) + 1)}
                                        className="w-7 h-7 flex items-center justify-center text-[#132338]/75 dark:text-[#E3E8EE] hover:bg-[#E3E8EE] dark:hover:bg-[#192F4B] text-xs font-bold transition select-none cursor-pointer"
                                        title="Aumentar quantidade"
                                      >
                                        <Plus className="w-3 h-3" />
                                      </button>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1 justify-end flex-shrink-0">
                                    {acc.code && acc.name && !isInCatalog && (
                                      <button
                                        type="button"
                                        onClick={() => handleQuickSaveCatalog(acc.code, acc.name)}
                                        className="px-2 py-1 text-[10px] bg-[#E0A24A]/15 hover:bg-[#E0A24A]/25 text-[#9E6614] dark:text-[#E0A24A] rounded-lg font-semibold transition flex items-center gap-1 flex-shrink-0 cursor-pointer border border-[#E0A24A]/30"
                                        title="Salvar este código e nome no catálogo geral"
                                      >
                                        <Sparkles className="w-3 h-3" />
                                        <span className="hidden md:inline">+ Catálogo</span>
                                      </button>
                                    )}

                                    <button
                                      type="button"
                                      onClick={() => handleRemoveAccessory(envIdx, aIdx)}
                                      className="p-1.5 text-[#132338]/45 dark:text-[#B4C1D1] hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/15 rounded-lg transition cursor-pointer"
                                      title="Remover Acessório"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                </div>
              </div>
            ))}
            </DropletView>
          </AnimatePresence>
        )}
      </div>

      {/* Modal Confirmation for Environment Deletion */}
      {envToDelete && (
        <div className="fixed inset-0 z-50 bg-[#0F1E31]/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#F3F5F8] dark:bg-[#132338] rounded-2xl max-w-md w-full p-6 shadow-2xl border border-[#132338]/15 dark:border-[#E3E8EE]/15">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400 mb-3">
              <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-500/15 flex items-center justify-center flex-shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-base font-bold text-[#132338] dark:text-white">Excluir Ambiente?</h4>
                <p className="text-xs text-[#132338]/65 dark:text-[#B4C1D1]">Esta ação não pode ser desfeita</p>
              </div>
            </div>

            <p className="text-sm text-[#132338]/80 dark:text-[#B4C1D1] mb-6 leading-relaxed">
              Tem certeza de que deseja remover o ambiente <strong className="text-[#132338] dark:text-white font-bold">"{envToDelete.name}"</strong>? 
              Todas as máquinas, quadro de comando e acessórios deste ambiente serão excluídos permanentemente.
            </p>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setEnvToDelete(null)}
                className="px-4 py-2 text-xs font-semibold text-[#132338] dark:text-[#E3E8EE] bg-[#E3E8EE] dark:bg-[#0D1A2B] hover:bg-[#D5DEE8] dark:hover:bg-[#192F4B] rounded-xl transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteEnvironment}
                className="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-500 rounded-xl transition flex items-center gap-1.5 shadow-sm shadow-red-500/20 active:scale-95 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Sim, Excluir Ambiente</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Nomenclature Decoder Modal Dialog */}
      {isNomenclatureModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0F1E31]/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150">
          <div className="bg-[#F3F5F8] dark:bg-[#132338] border border-[#132338]/15 dark:border-[#E3E8EE]/15 max-w-5xl w-full max-h-[92vh] flex flex-col rounded-2xl shadow-2xl overflow-hidden text-[#132338] dark:text-[#E3E8EE]">
            {/* Modal Header */}
            <div className="px-5 py-4 bg-[#E3E8EE] dark:bg-[#0D1A2B] border-b border-[#132338]/12 dark:border-[#E3E8EE]/15 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-[#E0A24A]/15 text-[#9E6614] dark:text-[#E0A24A] rounded-xl border border-[#E0A24A]/35">
                  <Sliders className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-[#132338] dark:text-white flex items-center gap-2">
                    <span>Decodificador de Nomenclatura Termoprol</span>
                    <span className="text-[10px] bg-[#E0A24A]/15 text-[#9E6614] dark:text-[#E0A24A] border border-[#E0A24A]/35 px-2 py-0.5 rounded-full font-mono">
                      Linha T (Rev-12) &amp; QC/QF (Rev-07)
                    </span>
                  </h3>
                  <p className="text-xs text-[#132338]/70 dark:text-[#B4C1D1]">
                    Preencha o modelo da máquina ou quadro de comando para inspecionar cada sigla ou aplicar ao ambiente selecionado
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                {currentOrder.environments && currentOrder.environments.length > 0 && (
                  <div className="hidden sm:flex items-center gap-1.5 bg-white dark:bg-[#132338] px-3 py-1.5 rounded-xl border border-[#132338]/15 dark:border-[#E3E8EE]/15 text-xs">
                    <span className="text-[#132338]/65 dark:text-[#B4C1D1] font-medium">Ambiente Alvo:</span>
                    <select
                      value={activeEnvTab}
                      onChange={e => setActiveEnvTab(Number(e.target.value))}
                      className="bg-transparent text-[#132338] dark:text-white font-bold focus:outline-none cursor-pointer"
                    >
                      {currentOrder.environments.map((env, eIdx) => (
                        <option key={env.id || eIdx} value={eIdx} className="bg-white dark:bg-[#132338] text-[#132338] dark:text-white">
                          Ambiente {eIdx + 1}: {env.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setIsNomenclatureModalOpen(false)}
                  className="p-1.5 text-[#132338]/60 dark:text-[#B4C1D1] hover:text-[#132338] dark:hover:text-white hover:bg-[#D5DEE8] dark:hover:bg-[#192F4B] rounded-lg transition text-base font-bold cursor-pointer"
                  title="Fechar Decodificador"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-6 overflow-y-auto flex-1">
              <NomenclatureDecoder
                initialMachineCode={currentOrder.environments[activeEnvTab]?.machineModelCode || ''}
                initialPanelCode={currentOrder.environments[activeEnvTab]?.panelModelCode || ''}
                onApplyMachineCode={(code, decoded) => {
                  handleApplyMachineNomenclature(activeEnvTab, code, decoded);
                  setIsNomenclatureModalOpen(false);
                }}
                onApplyPanelCode={(code, decoded) => {
                  handleApplyPanelNomenclature(activeEnvTab, code, decoded);
                  setIsNomenclatureModalOpen(false);
                }}
                compact={false}
                hideHeader={true}
              />
            </div>
          </div>
        </div>
      )}

      {/* Component Import Preview Modal */}
      {componentImportPreview && (() => {
        const totalItems = componentImportPreview.items.length;
        const blockedCount = componentImportPreview.items.filter(it => it.wasExcluded).length;
        const selectedCount = componentImportPreview.items.filter(it => it.selected).length;

        const displayedItems = componentImportPreview.items.filter(it => {
          if (componentImportPreview.filterTab === 'ready') return it.selected;
          if (componentImportPreview.filterTab === 'excluded') return it.wasExcluded;
          return true;
        });

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F1E31]/70 backdrop-blur-sm">
            <div className="bg-[#F3F5F8] dark:bg-[#132338] rounded-2xl shadow-2xl border border-[#132338]/15 dark:border-[#E3E8EE]/15 w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden text-[#132338] dark:text-[#E3E8EE]">
              {/* Modal Header */}
              <div className="px-6 py-4 bg-emerald-50/85 dark:bg-[#0D1A2B] border-b border-emerald-200/70 dark:border-[#E3E8EE]/15 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-500/20 flex items-center justify-center text-emerald-700 dark:text-emerald-300">
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#132338] dark:text-white">
                      Importação de Componentes via Excel
                    </h3>
                    <p className="text-xs text-[#132338]/70 dark:text-[#B4C1D1]">
                      Destino: <span className="font-semibold text-emerald-800 dark:text-emerald-300">{componentImportPreview.targetTitle}</span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setComponentImportPreview(null)}
                  className="p-1.5 text-[#132338]/55 dark:text-[#B4C1D1] hover:text-[#132338] dark:hover:text-white rounded-lg transition cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {/* Modal Content */}
              <div className="p-6 overflow-y-auto flex-1 space-y-4">
                {/* Warning if any items in this spreadsheet are in the blocked memory */}
                {blockedCount > 0 && (
                  <div className="bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-xl p-3 text-xs text-rose-900 dark:text-rose-200 flex items-start gap-2.5">
                    <Ban className="w-4 h-4 text-rose-600 dark:text-rose-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <strong>Proteção de Itens Bloqueados:</strong> Localizamos <strong>{blockedCount} componente(s)</strong> nesta planilha que foram excluídos anteriormente de outras listas e estão <strong>bloqueados para não serem importados</strong>.
                    </div>
                  </div>
                )}

                <div className="bg-white dark:bg-[#0D1A2B] rounded-xl p-3 border border-[#132338]/12 dark:border-[#E3E8EE]/15 text-xs text-[#132338]/75 dark:text-[#B4C1D1] flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Total: <strong className="text-[#132338] dark:text-white">{totalItems}</strong> itens encontrados | Selecionados para importar: <strong className="text-emerald-700 dark:text-emerald-300">{selectedCount}</strong>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const updated = componentImportPreview.items.map(it => ({ ...it, selected: !it.wasExcluded }));
                        setComponentImportPreview({ ...componentImportPreview, items: updated });
                      }}
                      className="text-[11px] font-bold text-[#9E6614] dark:text-[#E0A24A] hover:underline cursor-pointer"
                    >
                      Selecionar Não-Bloqueados
                    </button>
                    <span className="text-[#132338]/25 dark:text-[#E3E8EE]/20">|</span>
                    <button
                      type="button"
                      onClick={() => {
                        const updated = componentImportPreview.items.map(it => ({ ...it, selected: false }));
                        setComponentImportPreview({ ...componentImportPreview, items: updated });
                      }}
                      className="text-[11px] font-bold text-[#132338]/65 dark:text-[#B4C1D1] hover:underline cursor-pointer"
                    >
                      Desmarcar Todos
                    </button>
                  </div>
                </div>

                {/* Filter Tabs */}
                <div className="flex items-center gap-1 border-b border-[#132338]/12 dark:border-[#E3E8EE]/15 pb-1 text-xs">
                  <button
                    type="button"
                    onClick={() => setComponentImportPreview({ ...componentImportPreview, filterTab: 'all' })}
                    className={`px-3 py-1 rounded-lg font-bold transition cursor-pointer ${
                      componentImportPreview.filterTab === 'all'
                        ? 'bg-[#132338] dark:bg-[#E0A24A] text-[#E0A24A] dark:text-[#132338] shadow-xs'
                        : 'text-[#132338]/65 dark:text-[#B4C1D1] hover:text-[#132338] dark:hover:text-white'
                    }`}
                  >
                    Todos ({totalItems})
                  </button>
                  <button
                    type="button"
                    onClick={() => setComponentImportPreview({ ...componentImportPreview, filterTab: 'ready' })}
                    className={`px-3 py-1 rounded-lg font-bold transition cursor-pointer ${
                      componentImportPreview.filterTab === 'ready'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-[#132338]/65 dark:text-[#B4C1D1] hover:text-emerald-700 dark:hover:text-emerald-300'
                    }`}
                  >
                    A Importar ({selectedCount})
                  </button>
                  {blockedCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setComponentImportPreview({ ...componentImportPreview, filterTab: 'excluded' })}
                      className={`px-3 py-1 rounded-lg font-bold transition cursor-pointer ${
                        componentImportPreview.filterTab === 'excluded'
                          ? 'bg-rose-600 text-white shadow-xs'
                          : 'text-rose-600 dark:text-rose-400 hover:text-rose-800 dark:hover:text-rose-200'
                      }`}
                    >
                      Bloqueados ({blockedCount})
                    </button>
                  )}
                </div>

                {/* Items List Preview Table */}
                <div className="border border-[#132338]/12 dark:border-[#E3E8EE]/15 rounded-xl overflow-hidden shadow-xs">
                  <div className="max-h-60 overflow-y-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#E3E8EE] dark:bg-[#0D1A2B] text-[#132338] dark:text-[#E3E8EE] font-bold uppercase text-[10px] tracking-wider sticky top-0 border-b border-[#132338]/12 dark:border-[#E3E8EE]/15">
                        <tr>
                          <th className="px-3 py-2 w-10 text-center">Importar</th>
                          <th className="px-3 py-2 w-32">Código (Ref)</th>
                          <th className="px-3 py-2">Descrição</th>
                          <th className="px-3 py-2 w-16 text-center">Qtd</th>
                          <th className="px-3 py-2 w-32">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#132338]/10 dark:divide-[#E3E8EE]/10">
                        {displayedItems.map((it, idx) => {
                          const originalIdx = componentImportPreview.items.findIndex(orig => orig === it);
                          return (
                            <tr
                              key={idx}
                              className={`transition ${
                                it.selected
                                  ? 'bg-white dark:bg-[#132338] hover:bg-emerald-50/40 dark:hover:bg-emerald-500/10'
                                  : 'bg-[#E3E8EE]/45 dark:bg-[#0D1A2B]/60 opacity-65 hover:opacity-100'
                              }`}
                            >
                              <td className="px-3 py-2 text-center">
                                <input
                                  type="checkbox"
                                  checked={it.selected}
                                  onChange={() => {
                                    const updated = [...componentImportPreview.items];
                                    updated[originalIdx].selected = !updated[originalIdx].selected;
                                    setComponentImportPreview({ ...componentImportPreview, items: updated });
                                  }}
                                  className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                                />
                              </td>
                              <td className="px-3 py-2 font-mono font-bold text-[#9E6614] dark:text-[#E0A24A]">
                                {it.code}
                              </td>
                              <td className="px-3 py-2 text-[#132338] dark:text-[#E3E8EE] font-medium">
                                {it.name}
                              </td>
                              <td className="px-3 py-2 text-center font-bold text-[#132338] dark:text-white">
                                {it.quantity}
                              </td>
                              <td className="px-3 py-2">
                                {it.wasExcluded ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 dark:text-rose-200 bg-rose-50 dark:bg-rose-500/15 px-2 py-0.5 rounded-full border border-rose-200 dark:border-rose-500/30">
                                    <Ban className="w-3 h-3" />
                                    <span>Bloqueado</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-500/30">
                                    <span>Pronto</span>
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="bg-[#E0A24A]/15 border border-[#E0A24A]/35 rounded-xl p-3 text-xs text-[#132338] dark:text-[#E3E8EE] flex items-start gap-2">
                  <div className="font-bold text-[#9E6614] dark:text-[#E0A24A] mt-0.5">Aviso:</div>
                  <div>
                    Você pode <strong>Adicionar</strong> os {selectedCount} itens selecionados aos já existentes ou <strong>Substituir</strong> a lista atual. Itens desmarcados serão memorizados como bloqueados para não entrarem em outras listas.
                  </div>
                </div>
              </div>

              {/* Modal Actions */}
              <div className="px-6 py-4 bg-[#E3E8EE] dark:bg-[#0D1A2B] border-t border-[#132338]/12 dark:border-[#E3E8EE]/15 flex flex-col sm:flex-row items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setComponentImportPreview(null)}
                  className="px-4 py-2 text-xs font-semibold text-[#132338]/75 dark:text-[#B4C1D1] hover:text-[#132338] dark:hover:text-white transition self-stretch sm:self-auto text-center cursor-pointer"
                >
                  Cancelar
                </button>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    disabled={selectedCount === 0}
                    onClick={() =>
                      applyImportedComponents(
                        componentImportPreview.envIdx,
                        componentImportPreview.mIdx,
                        componentImportPreview.isPanel,
                        componentImportPreview.items,
                        false
                      )
                    }
                    className="flex-1 sm:flex-none px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Adicionar ({selectedCount}) aos Existentes</span>
                  </button>

                  <button
                    type="button"
                    disabled={selectedCount === 0}
                    onClick={() =>
                      applyImportedComponents(
                        componentImportPreview.envIdx,
                        componentImportPreview.mIdx,
                        componentImportPreview.isPanel,
                        componentImportPreview.items,
                        true
                      )
                    }
                    className="flex-1 sm:flex-none px-4 py-2 bg-[#E0A24A] hover:bg-[#EBB364] disabled:opacity-50 text-[#132338] text-xs font-bold rounded-xl shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>⟳ Substituir com ({selectedCount})</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Persistent Blocked Components Memory Modal */}
      {isExcludedModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F1E31]/70 backdrop-blur-sm">
          <div className="bg-[#F3F5F8] dark:bg-[#132338] rounded-2xl shadow-2xl border border-[#132338]/15 dark:border-[#E3E8EE]/15 w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden text-[#132338] dark:text-[#E3E8EE]">
            {/* Header */}
            <div className="px-6 py-4 bg-rose-50 dark:bg-[#0D1A2B] border-b border-rose-200/80 dark:border-[#E3E8EE]/15 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-500/20 flex items-center justify-center text-rose-700 dark:text-rose-300">
                  <Ban className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#132338] dark:text-white flex items-center gap-2">
                    <span>Memória de Itens Bloqueados</span>
                    <span className="text-xs bg-rose-200/70 dark:bg-rose-500/25 text-rose-800 dark:text-rose-200 font-bold px-2 py-0.5 rounded-full">
                      {blockedMemoryList.length} item(ns)
                    </span>
                  </h3>
                  <p className="text-xs text-[#132338]/70 dark:text-[#B4C1D1]">
                    Itens excluídos de qualquer máquina ou quadro ficam memorizados para não serem importados nem acrescentados em outras listas
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsExcludedModalOpen(false)}
                className="p-1.5 text-[#132338]/55 dark:text-[#B4C1D1] hover:text-[#132338] dark:hover:text-white rounded-lg transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto flex-1 space-y-4">
              <div className="bg-white dark:bg-[#0D1A2B] border border-[#132338]/12 dark:border-[#E3E8EE]/15 rounded-xl p-3 text-xs text-[#132338]/80 dark:text-[#B4C1D1] flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 flex-shrink-0 mt-0.5" />
                <div>
                  <strong>Memória Permanente Ativa:</strong> Mesmo que uma máquina ou lista seja apagada deste pedido, estes itens <strong>não serão importados</strong> de planilhas Excel nem poderão ser acrescentados via Adicionar Rápido em outras listas.
                </div>
              </div>

              <div className="bg-rose-50/50 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-400/25 rounded-xl p-3 space-y-2">
                <span className="text-xs font-bold text-rose-900 dark:text-rose-200 uppercase tracking-wide block">
                  Adicionar Código / Descrição para Bloquear Manualmente:
                </span>
                <div className="flex flex-col sm:flex-row items-center gap-2">
                  <input
                    type="text"
                    list="catalogDatalist"
                    value={newExcludedCode}
                    onChange={e => setNewExcludedCode(e.target.value)}
                    placeholder="Código (ex: COMP-01, VALV-02)"
                    className="w-full sm:w-44 border border-rose-300 dark:border-rose-400/35 rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold uppercase text-rose-950 dark:text-rose-100 bg-white dark:bg-[#0D1A2B] focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                  <input
                    type="text"
                    value={newExcludedName}
                    onChange={e => setNewExcludedName(e.target.value)}
                    placeholder="Descrição opcional (ou busca automática)"
                    className="w-full sm:flex-grow border border-rose-300 dark:border-rose-400/35 rounded-lg px-2.5 py-1.5 text-xs text-[#132338] dark:text-[#E3E8EE] bg-white dark:bg-[#0D1A2B] focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                  <button
                    type="button"
                    onClick={handleManualAddExcluded}
                    className="w-full sm:w-auto px-3.5 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>Bloquear Item</span>
                  </button>
                </div>
              </div>

              {blockedMemoryList.length > 0 && (
                <div className="flex items-center justify-between gap-3">
                  <input
                    type="text"
                    value={blockedSearchQuery}
                    onChange={e => setBlockedSearchQuery(e.target.value)}
                    placeholder="Filtrar itens bloqueados..."
                    className="w-full sm:w-64 border border-[#132338]/20 dark:border-[#E3E8EE]/20 rounded-lg px-3 py-1.5 text-xs bg-white dark:bg-[#0D1A2B] text-[#132338] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#E0A24A] focus:border-[#E0A24A]"
                  />
                  <span className="text-xs text-[#132338]/70 dark:text-[#B4C1D1]">
                    Exibindo {blockedMemoryList.filter(it => !blockedSearchQuery || it.code.toLowerCase().includes(blockedSearchQuery.toLowerCase()) || it.name.toLowerCase().includes(blockedSearchQuery.toLowerCase())).length} de {blockedMemoryList.length}
                  </span>
                </div>
              )}

              <div className="border border-[#132338]/12 dark:border-[#E3E8EE]/15 rounded-xl overflow-hidden shadow-xs">
                <div className="max-h-72 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#E3E8EE] dark:bg-[#0D1A2B] text-[#132338] dark:text-[#E3E8EE] font-bold uppercase text-[10px] tracking-wider sticky top-0 border-b border-[#132338]/12 dark:border-[#E3E8EE]/15">
                      <tr>
                        <th className="px-3 py-2.5 w-10 text-center">#</th>
                        <th className="px-3 py-2.5 w-36">Código (Ref)</th>
                        <th className="px-3 py-2.5">Descrição</th>
                        <th className="px-3 py-2.5 w-44">Origem do Bloqueio</th>
                        <th className="px-3 py-2.5 w-24 text-right">Ação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#132338]/10 dark:divide-[#E3E8EE]/10 bg-white dark:bg-[#132338]">
                      {blockedMemoryList.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-8 text-center text-[#132338]/60 dark:text-[#B4C1D1] italic">
                            Nenhum item bloqueado na memória no momento. Quando você excluir componentes de qualquer lista, eles aparecerão aqui automaticamente.
                          </td>
                        </tr>
                      ) : (
                        blockedMemoryList
                          .filter(it => !blockedSearchQuery || it.code.toLowerCase().includes(blockedSearchQuery.toLowerCase()) || it.name.toLowerCase().includes(blockedSearchQuery.toLowerCase()))
                          .map((it, idx) => (
                            <tr key={idx} className="hover:bg-rose-50/40 dark:hover:bg-rose-500/10">
                              <td className="px-3 py-2.5 text-center text-[#132338]/50 dark:text-[#B4C1D1] font-mono text-[11px]">
                                {idx + 1}
                              </td>
                              <td className="px-3 py-2.5 font-mono font-bold text-rose-800 dark:text-rose-300">
                                {it.code || 'SEM CÓDIGO'}
                              </td>
                              <td className="px-3 py-2.5 text-[#132338] dark:text-[#E3E8EE] font-medium">
                                {it.name || 'Sem descrição'}
                              </td>
                              <td className="px-3 py-2.5 text-[#132338]/65 dark:text-[#B4C1D1] text-[11px]">
                                {it.from || 'Lista excluída'}
                              </td>
                              <td className="px-3 py-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleUnexcludeItem(it.code, it.name)}
                                  className="px-2 py-1 bg-[#F3F5F8] dark:bg-[#0D1A2B] hover:bg-[#E3E8EE] dark:hover:bg-[#192F4B] text-[#9E6614] dark:text-[#E0A24A] border border-[#132338]/15 dark:border-[#E3E8EE]/15 rounded-lg text-[11px] font-bold transition shadow-xs cursor-pointer"
                                  title="Desbloquear este item para permitir importá-lo ou adicioná-lo novamente"
                                >
                                  Desbloquear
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
            <div className="px-6 py-4 bg-[#E3E8EE] dark:bg-[#0D1A2B] border-t border-[#132338]/12 dark:border-[#E3E8EE]/15 flex items-center justify-between">
              {blockedMemoryList.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('Tem certeza de que deseja limpar toda a memória de itens bloqueados? Todos os itens poderão ser importados novamente.')) {
                      handleClearAllExcluded();
                    }
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 rounded-lg transition cursor-pointer"
                >
                  Limpar Toda a Memória
                </button>
              ) : <div />}

              <button
                type="button"
                onClick={() => setIsExcludedModalOpen(false)}
                className="px-4 py-2 bg-[#132338] dark:bg-[#E0A24A] hover:bg-[#192F4B] dark:hover:bg-[#EBB364] text-white dark:text-[#132338] rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
              >
                Concluído / Fechar
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
