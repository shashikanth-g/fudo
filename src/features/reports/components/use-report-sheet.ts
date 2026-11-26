import { useCallback, useState } from 'react';
import { ReportTarget } from './report-sheet';

export function useReportSheet() {
  const [target, setTarget] = useState<ReportTarget | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const openReport = useCallback((newTarget: ReportTarget) => {
    setTarget(newTarget);
    setIsOpen(true);
  }, []);

  const closeReport = useCallback(() => {
    setIsOpen(false);
    // Note: leave target intact until animation finishes or next open to avoid null crashes during dismissal
  }, []);

  return {
    isOpen,
    target,
    openReport,
    closeReport,
  };
}
