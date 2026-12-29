import React, { useState, useRef, useEffect } from 'react';
import { cn } from '../../lib/utils';

export interface DropdownItem {
  key: string;
  label: React.ReactNode;
  icon?: React.ReactNode;
  danger?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}

interface DropdownProps {
  trigger: React.ReactNode;
  items: DropdownItem[];
  align?: 'left' | 'right';
  className?: string;
}

export const Dropdown: React.FC<DropdownProps> = ({
  trigger,
  items,
  align = 'right',
  className,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [effectiveAlign, setEffectiveAlign] = useState(align);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setIsOpen(false);
        const focusTarget =
          triggerRef.current?.querySelector<HTMLElement>(
            'button, [href], [tabindex]:not([tabindex="-1"])'
          ) || triggerRef.current;
        focusTarget?.focus();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // Flip the alignment if the menu would overflow the viewport edge.
  useEffect(() => {
    if (!isOpen) return;
    setEffectiveAlign(align);

    const frame = requestAnimationFrame(() => {
      const rect = menuRef.current?.getBoundingClientRect();
      if (!rect) return;
      if (rect.right > window.innerWidth) {
        setEffectiveAlign('left');
      } else if (rect.left < 0) {
        setEffectiveAlign('right');
      }
    });

    return () => cancelAnimationFrame(frame);
  }, [isOpen, align]);

  const handleItemClick = (item: DropdownItem) => {
    if (item.disabled) return;
    if (item.onClick) item.onClick();
    setIsOpen(false);
  };

  const isNativeInteractive =
    React.isValidElement(trigger) &&
    (trigger.type === 'button' || trigger.type === 'a' || typeof trigger.type !== 'string');

  const triggerNode = React.isValidElement(trigger)
    ? React.cloneElement(trigger as React.ReactElement<Record<string, unknown>>, {
        'aria-expanded': isOpen,
        'aria-haspopup': 'menu',
      })
    : trigger;

  return (
    <div className={cn('relative inline-block text-left', className)} ref={dropdownRef}>
      <div
        ref={triggerRef}
        role={isNativeInteractive ? undefined : 'button'}
        tabIndex={isNativeInteractive ? undefined : 0}
        aria-expanded={isNativeInteractive ? undefined : isOpen}
        aria-haspopup={isNativeInteractive ? undefined : 'menu'}
        onClick={() => setIsOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            setIsOpen((prev) => !prev);
          } else if (e.key === 'ArrowDown' && !isOpen) {
            e.preventDefault();
            setIsOpen(true);
          }
        }}
        className="cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        {triggerNode}
      </div>

      {isOpen && (
        <div
          ref={menuRef}
          className={cn(
            'absolute z-[1000] mt-2 w-48 max-w-[calc(100vw-2rem)] rounded-2xl bg-surface border border-outline-variant/60 shadow-md p-1.5 animate-in fade-in slide-in-from-top-2 duration-150',
            effectiveAlign === 'right' ? 'right-0' : 'left-0'
          )}
        >
          <div className="flex flex-col gap-0.5" role="menu" aria-orientation="vertical">
            {items.map((item) => (
              <button
                key={item.key}
                type="button"
                disabled={item.disabled}
                onClick={() => handleItemClick(item)}
                className={cn(
                  'w-full flex items-center gap-2.5 px-3 py-2.5 md:py-2 rounded-xl text-left text-[13px] font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
                  item.danger
                    ? 'text-error hover:bg-error/5'
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'
                )}
                role="menuitem"
              >
                {item.icon && <span className="shrink-0" aria-hidden="true">{item.icon}</span>}
                <span className="flex-1 truncate">{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
