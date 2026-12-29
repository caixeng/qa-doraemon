import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

export interface PrintPortalProps {
  children: React.ReactNode;
  active?: boolean;
}

/**
 * Portals a dedicated A4 printable document directly under document.body and
 * toggles `data-has-print-portal="true"` (ref-counted) so `@media print`
 * hides the live app shell / overlays and prints only the active portal sheet.
 */
export const PrintPortal: React.FC<PrintPortalProps> = ({ children, active = true }) => {
  useEffect(() => {
    if (!active || typeof document === 'undefined') return;

    const currentCount = Number(document.body.dataset.printPortalCount || '0');
    const nextCount = currentCount + 1;
    document.body.dataset.printPortalCount = String(nextCount);
    document.body.dataset.hasPrintPortal = 'true';

    return () => {
      const latestCount = Number(document.body.dataset.printPortalCount || '0');
      const decremented = Math.max(0, latestCount - 1);
      if (decremented === 0) {
        delete document.body.dataset.printPortalCount;
        delete document.body.dataset.hasPrintPortal;
      } else {
        document.body.dataset.printPortalCount = String(decremented);
      }
    };
  }, [active]);

  if (!active || typeof document === 'undefined') return null;

  return createPortal(
    <div
      data-print-portal="true"
      className="hidden print:block bg-white text-slate-900"
    >
      {children}
    </div>,
    document.body
  );
};
