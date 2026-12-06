import React from 'react';
import { AppAmenity } from '../types';
import { amenityScore } from '../services/amenityScore';
import { amenityAppliesTo, businessKind, placeTypes, groupAmenities, AmenityGroup } from '../data/amenityCatalog';

interface Props {
  category?: string;
  subcategory?: string;
  name?: string;
  /** Lista completa (catálogo + criadas pelo admin). */
  defs: AppAmenity[];
  selected: string[];
  onChange: (next: string[]) => void;
}

/**
 * Seletor de comodidades do cadastro: mostra só o que se aplica ao tipo do negócio, em seções.
 * Comodidade já marcada que não se aplica mais (empresa trocou de categoria) continua visível para poder ser tirada.
 */
export const AmenityPicker: React.FC<Props> = ({ category, subcategory, name, defs, selected, onChange }) => {
  const kind = businessKind({ category, subcategory, name });
  const types = placeTypes({ category, subcategory, name });
  const applicable = defs.filter(d => amenityAppliesTo(d, kind, types));
  const leftovers = defs.filter(d => selected.includes(d.id) && !amenityAppliesTo(d, kind, types));
  const sections = groupAmenities(applicable.map(d => ({ ...d, group: (d.group || 'geral') as AmenityGroup, kinds: d.kinds })));
  const score = amenityScore({ category, subcategory, name, amenities: selected });
  const labelOf = (id: string) => defs.find(d => d.id === id)?.label || id;
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter(x => x !== id) : [...selected, id]);

  const chip = (d: AppAmenity) => {
    const on = selected.includes(d.id);
    return (
      <button key={d.id} type="button" onClick={() => toggle(d.id)} aria-pressed={on} data-testid={`pick-${d.id}`}
        className={`flex items-center gap-3 p-3 rounded-2xl border transition-all text-left ${on ? 'bg-ocean-600 border-ocean-600 text-white shadow-md' : 'bg-slate-50 border-slate-100 text-slate-500 hover:bg-slate-100'}`}>
        <div className={`w-2 h-2 rounded-full shrink-0 ${on ? 'bg-white' : 'bg-slate-300'}`} />
        <span className="text-xs font-bold">{d.label}</span>
      </button>
    );
  };

  return (
    <div className="space-y-5" data-testid="amenity-picker">
      {score.target > 0 && (
        <div data-testid="amenity-score" className="rounded-2xl border border-slate-100 bg-white p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-black">
            <span className="text-slate-700">Comodidades: {score.selected} de {score.target} sugeridas · nível {score.label}</span>
            <span className={score.level === 'completo' ? 'text-emerald-600' : score.level === 'bom' ? 'text-amber-600' : 'text-red-600'}>{score.pct}%</span>
          </div>
          <div className="h-2 rounded-full bg-slate-100 overflow-hidden"><div className={`h-full ${score.level === 'completo' ? 'bg-emerald-500' : score.level === 'bom' ? 'bg-amber-500' : 'bg-red-500'}`} style={{ width: `${score.pct}%` }} /></div>
          <p className="text-[11px] text-slate-500">Marque tudo o que o lugar realmente tem. Quanto mais específico, em mais filtros de busca ele aparece.{score.missing.length > 0 && <> Falta marcar, se for verdade: {score.missing.map(labelOf).join(', ')}.</>}</p>
        </div>
      )}
      {sections.map(sec => (
        <div key={sec.group}>
          <p className="text-[11px] font-black uppercase tracking-wider text-slate-400 mb-2">{sec.label}</p>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">{sec.items.map(i => chip(i as AppAmenity))}</div>
        </div>
      ))}
      {leftovers.length > 0 && (
        <div>
          <p className="text-[11px] font-black uppercase tracking-wider text-amber-600 mb-2">Marcadas, mas não se aplicam a este tipo de negócio</p>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">{leftovers.map(chip)}</div>
        </div>
      )}
    </div>
  );
};
