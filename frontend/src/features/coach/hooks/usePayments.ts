import { useState, useEffect, useCallback } from 'react';
import { useToast } from '@/components/ui/use-toast';
import { getPayments, updatePayments, downloadPaymentReport, type PaymentMap } from '@/api/payments';
import type { Player } from '@/types/coach';

export const PAYMENT_MONTHS = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
];

export function usePayments(players: Player[]) {
  const { toast } = useToast();
  const now = new Date();

  const [selectedMonth, setSelectedMonth] = useState<number>(() => now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(() => now.getFullYear());
  const [paymentMap, setPaymentMap] = useState<PaymentMap>({});
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [paymentsLoading, setPaymentsLoading] = useState(false);
  const [savingPayments, setSavingPayments] = useState(false);
  const [downloadingReport, setDownloadingReport] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number>(0);

  const loadPayments = useCallback(async (month: number, year: number) => {
    setPaymentsLoading(true);
    try {
      const map = await getPayments(month, year);
      setPaymentMap(map);
      setHasUnsavedChanges(false);
    } catch {
      setPaymentMap({});
      setHasUnsavedChanges(false);
    } finally {
      setPaymentsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPayments(selectedMonth, selectedYear);
  }, [selectedMonth, selectedYear, loadPayments]);

  const togglePlayerPayment = (playerId: number) => {
    setPaymentMap((prev) => ({
      ...prev,
      [playerId]: !prev[playerId],
    }));
    setHasUnsavedChanges(true);
  };

  const setMultiplePayments = (playerIds: number[], paid: boolean) => {
    setPaymentMap((prev) => {
      const next = { ...prev };
      playerIds.forEach((id) => {
        next[id] = paid;
      });
      return next;
    });
    setHasUnsavedChanges(true);
  };

  const handleSavePayments = async () => {
    setSavingPayments(true);
    try {
      const fullPayload: PaymentMap = {};
      players.forEach((p) => {
        fullPayload[p.id] = Boolean(paymentMap[p.id]);
      });
      await updatePayments(selectedMonth, selectedYear, fullPayload);
      setPaymentMap(fullPayload);
      setHasUnsavedChanges(false);
      setLastSavedAt(Date.now());
      const monthName = PAYMENT_MONTHS.find((m) => m.value === selectedMonth)?.label || selectedMonth;
      toast({
        title: 'Payments Saved',
        description: `Saved fee status for ${monthName} ${selectedYear}.`,
      });
    } catch {
      toast({ title: 'Failed to save payments', variant: 'destructive' });
    } finally {
      setSavingPayments(false);
    }
  };

  const handleDownloadPaymentReport = async () => {
    setDownloadingReport(true);
    try {
      const blob = await downloadPaymentReport(selectedMonth, selectedYear);
      const monthName = PAYMENT_MONTHS.find((m) => m.value === selectedMonth)?.label || selectedMonth;
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `payment_report_${monthName}_${selectedYear}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast({ title: 'Payment Report Downloaded' });
    } catch {
      toast({ title: 'Download Failed', variant: 'destructive' });
    } finally {
      setDownloadingReport(false);
    }
  };

  return {
    selectedMonth,
    setSelectedMonth,
    selectedYear,
    setSelectedYear,
    paymentMap,
    hasUnsavedChanges,
    paymentsLoading,
    savingPayments,
    downloadingReport,
    lastSavedAt,
    togglePlayerPayment,
    setMultiplePayments,
    handleSavePayments,
    handleDownloadPaymentReport,
  };
}
