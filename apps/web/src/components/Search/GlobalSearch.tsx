import { Loader2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DeputyIndicators } from '@/components/ReportCard/DeputyIndicators';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { useDeputySearch } from '@/hooks/useDeputySearch';
import { cn } from '@/utils/cn';

interface GlobalSearchProps {
  className?: string;
  onClose?: () => void;
}

export function GlobalSearch({ className, onClose }: GlobalSearchProps) {
  const { searchTerm, setSearchTerm, results, isLoading, hasMinChars } = useDeputySearch();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (deputyId: string) => {
    navigate(`/deputado/${deputyId}`);
    handleClose();
  };

  const handleClose = () => {
    setIsOpen(false);
    setSearchTerm('');
    onClose?.();
  };

  const showDropdown = isOpen && hasMinChars;

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <Command
        shouldFilter={false}
        className="bg-transparent overflow-visible"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            handleClose();
          }
        }}
      >
        <div className="relative border-2 border-ink bg-neutral-1 text-neutral-12">
          <CommandInput
            value={searchTerm}
            onValueChange={(value) => {
              setSearchTerm(value);
              setIsOpen(true);
            }}
            onFocus={() => setIsOpen(true)}
            placeholder="Pesquisar deputado..."
            className="h-10 text-neutral-12"
            data-testid="global-search-input"
          />
          {isLoading && (
            <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-9 animate-spin" />
          )}
        </div>

        {/* Results Dropdown */}
        {showDropdown && (
          <div className="absolute top-full right-0 left-0 z-50 -mt-0.5 border-2 border-ink bg-neutral-1 text-neutral-12 md:left-auto md:w-96">
            <CommandList>
              {!isLoading && results.length === 0 && (
                <CommandEmpty>Nenhum deputado encontrado</CommandEmpty>
              )}
              {results.length > 0 && (
                <CommandGroup>
                  {results.map((deputy) => (
                    <CommandItem
                      key={deputy.id}
                      value={deputy.id}
                      onSelect={() => handleSelect(deputy.id)}
                      className="type-narrow flex items-center gap-3 px-3 py-2"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold truncate">{deputy.short_name}</div>
                        <div className="text-sm text-neutral-10 truncate">
                          {deputy.party_acronym}, {deputy.district_name}
                        </div>
                      </div>
                      <DeputyIndicators deputy={deputy} />
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
            </CommandList>
            <p className="hidden border-neutral-5 border-t px-3 py-2 text-neutral-10 text-xs md:block">
              Setas para navegar, Enter para abrir, Esc para fechar.
            </p>
          </div>
        )}
      </Command>
    </div>
  );
}
