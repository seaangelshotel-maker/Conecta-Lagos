import React from 'react';
import { CheckCircle2, AlertTriangle, MapPinOff } from 'lucide-react';
import { pinState } from '../services/adminFilters';

/** Selo da situação do pino: o cadastro mostra na hora se o local está registrado. */
export const PinStatus: React.FC<{ lat?: number; lng?: number; approx?: boolean }> = ({ lat, lng, approx }) => {
  const st = pinState({ lat, lng, locationApprox: approx });
  if (st === 'ok') return (
    <p data-testid="pin-status-ok" className="mt-2 text-xs font-bold text-emerald-600 flex items-center gap-1.5"><CheckCircle2 size={14} /> Pino registrado ({lat!.toFixed(5)}, {lng!.toFixed(5)}). Confira se está em cima do lugar certo.</p>
  );
  if (st === 'approx') return (
    <p data-testid="pin-status-approx" className="mt-2 text-xs font-bold text-amber-600 flex items-center gap-1.5"><AlertTriangle size={14} /> Pino aproximado (só pela rua). Mova o pino para o ponto exato.</p>
  );
  return (
    <p data-testid="pin-status-none" className="mt-2 text-xs font-bold text-red-600 flex items-center gap-1.5"><MapPinOff size={14} /> Sem pino. Sem ele o lugar não aparece no "perto de mim" nem na Rota. Use "Estou aqui", busque o endereço ou toque no mapa.</p>
  );
};
