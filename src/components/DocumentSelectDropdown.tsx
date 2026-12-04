import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search, X, Check } from 'lucide-react';
import { DOCUMENT_TYPES } from '../data/documents';

interface DocumentSelectDropdownProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  hasError?: boolean;
}

function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function parseSelectedDocuments(raw: string): string[] {
  if (!raw.trim()) return [];
  return raw
    .split('; ')
    .map((item) => item.trim())
    .filter(Boolean);
}

export const DocumentSelectDropdown: React.FC<DocumentSelectDropdownProps> = ({
  value,
  onChange,
  placeholder,
  hasError,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedDocs = useMemo(() => parseSelectedDocuments(value), [value]);

  const filteredDocs = useMemo(() => {
    const query = normalizeText(searchTerm);
    if (!query) return DOCUMENT_TYPES;
    return DOCUMENT_TYPES.filter((doc) => normalizeText(doc).includes(query));
  }, [searchTerm]);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 0);
    } else {
      setSearchTerm('');
    }
  }, [isOpen]);

  const toggleDocument = (doc: string) => {
    const exists = selectedDocs.includes(doc);
    const next = exists
      ? selectedDocs.filter((item) => item !== doc)
      : [...selectedDocs, doc].sort((a, b) =>
          a.localeCompare(b, 'pt-BR', { sensitivity: 'base' })
        );
    onChange(next.join('; '));
  };

  const removeDocument = (doc: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = selectedDocs.filter((item) => item !== doc);
    onChange(next.join('; '));
  };

  return (
    <div ref={containerRef} className="relative">
      {/* Trigger button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full px-3 py-2 text-left text-sm bg-white rounded-lg border flex items-center justify-between gap-2 transition-colors cursor-pointer ${
          hasError
            ? 'border-rose-400 focus:ring-rose-500'
            : isOpen
            ? 'border-sky-600 ring-2 ring-sky-500/20'
            : 'border-slate-300 hover:border-slate-400 focus:ring-sky-500'
        } focus:outline-hidden focus:ring-2`}
        aria-expanded={isOpen}
      >
        <span
          className={`block truncate ${
            selectedDocs.length > 0 ? 'text-slate-900 font-medium' : 'text-slate-400'
          }`}
        >
          {selectedDocs.length === 0
            ? placeholder
            : selectedDocs.length === 1
            ? selectedDocs[0]
            : `${selectedDocs.length} documentos selecionados`}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
            isOpen ? 'rotate-180 text-sky-600' : ''
          }`}
        />
      </button>

      {/* Selected documents summary list (when 1 or more selected) */}
      {selectedDocs.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {selectedDocs.map((doc) => (
            <span
              key={doc}
              className="inline-flex items-center gap-1 px-2 py-0.5 text-xs bg-sky-50 text-sky-900 border border-sky-200 rounded-md"
            >
              <span className="truncate max-w-[260px] sm:max-w-[380px]">{doc}</span>
              <button
                type="button"
                onClick={(e) => removeDocument(doc, e)}
                className="text-sky-600 hover:text-rose-600 cursor-pointer shrink-0"
                title={`Remover ${doc}`}
                aria-label={`Remover ${doc}`}
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Searchable dropdown menu */}
      {isOpen && (
        <div className="absolute z-30 mt-1.5 w-full bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
          {/* Search box */}
          <div className="p-2 border-b border-slate-100 bg-slate-50/80">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Pesquisar documento na lista..."
                className="w-full pl-8 pr-7 py-1.5 text-xs sm:text-sm bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-sky-500"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="Limpar pesquisa"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Options list */}
          <div className="max-h-56 overflow-y-auto divide-y divide-slate-50">
            {filteredDocs.length === 0 ? (
              <div className="py-6 px-3 text-center text-xs text-slate-500">
                Nenhum documento encontrado para &quot;{searchTerm}&quot;.
              </div>
            ) : (
              filteredDocs.map((doc) => {
                const isSelected = selectedDocs.includes(doc);
                return (
                  <button
                    key={doc}
                    type="button"
                    onClick={() => toggleDocument(doc)}
                    className={`w-full px-3 py-2 text-left text-xs sm:text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-sky-50 text-sky-950 font-medium'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="leading-snug">{doc}</span>
                    <span
                      className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-sky-600 border-sky-600 text-white'
                          : 'border-slate-300 bg-white'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 stroke-[2.5]" />}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          {/* Footer bar */}
          <div className="px-3 py-1.5 border-t border-slate-100 bg-slate-50/80 flex items-center justify-between text-[11px] text-slate-500">
            <span>
              {selectedDocs.length === 0
                ? `${filteredDocs.length} documento(s) disponíveis`
                : `${selectedDocs.length} selecionado(s)`}
            </span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="font-semibold text-sky-700 hover:text-sky-900 cursor-pointer"
            >
              Concluir
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
