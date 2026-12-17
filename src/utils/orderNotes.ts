import { Environment } from '../types';

function formatPanelToken(rawPanel: string): string {
  const clean = rawPanel.trim();
  if (!clean) return '';
  if (/^Q[CF]-/i.test(clean)) {
    return clean.toUpperCase();
  }
  // If it's a compact code token without spaces (e.g. QC00501300000 or QFBTU...)
  if (/^[A-Z0-9._-]+$/i.test(clean)) {
    return `QC-${clean.toUpperCase()}`;
  }
  return clean;
}

export function formatEnvironmentSummaryLine(env: Environment, index: number): string {
  const ambPrefix = `AMB:${String(index + 1).padStart(2, '0')}`;

  // Build machine list: e.g. 4XMTU750P00M3B0G2P0P5
  const machineTokens: string[] = [];
  (env.machines || []).forEach((m, mIdx) => {
    const qty = Math.max(1, Number(m.quantity) || 1);
    const modelName = (m.name || '').trim();
    const fallbackCode = mIdx === 0 ? (env.machineModelCode || '').trim() : '';
    const modelLabel = modelName || fallbackCode;
    if (modelLabel) {
      machineTokens.push(`${qty}X${modelLabel}`);
    }
  });

  // If no machines array items had names, check machineModelCode alone
  if (machineTokens.length === 0 && env.machineModelCode?.trim()) {
    machineTokens.push(`1X${env.machineModelCode.trim()}`);
  }

  // Panel code or description
  const rawPanel = (env.panelModelCode || '').trim() || (env.panel?.description || '').trim();
  const panelToken = formatPanelToken(rawPanel);

  // Accessories with non-empty code or name
  const validAccessories = (env.accessories || []).filter(
    acc => Boolean(acc.code?.trim() || acc.name?.trim())
  );
  const accessoryTokens = validAccessories.map(acc => {
    const qty = Math.max(1, Number(acc.quantity) || 1);
    const name = (acc.name || '').trim();
    const code = (acc.code || '').trim();
    const label = name && code ? `${name} (${code})` : name || code;
    return `${qty}X ${label}`;
  });

  let line = ambPrefix;
  if (machineTokens.length > 0) {
    line += ` ${machineTokens.join(' + ')}`;
  } else if (env.name?.trim()) {
    line += ` ${env.name.trim()}`;
  }

  if (panelToken) {
    line += ` - ${panelToken}`;
  }

  if (accessoryTokens.length > 0) {
    line += ` - ACESSÓRIOS: ${accessoryTokens.join(', ')}`;
  }

  return line;
}

export function buildAutoOrderNotes(environments: Environment[] = []): string {
  if (!environments || environments.length === 0) return '';
  return environments
    .map((env, idx) => formatEnvironmentSummaryLine(env, idx))
    .filter(Boolean)
    .join('\n');
}
