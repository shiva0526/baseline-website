import { useState, useEffect } from 'react';
import { useToast } from '@/components/ui/use-toast';
import { getAttendance, updateAttendance, downloadAttendanceReport } from '@/api/attendance';
import { getPayments, type PaymentMap } from '@/api/payments';
import { getPlayers } from '@/api/players';
import type { Player } from '@/types/coach';

export const formatLocalYmd = (d: Date): string => {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
};

export const shiftDays = (baseStr: string, days: number): string => {
  const [y, m, d] = baseStr.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dateObj.getFullYear()}-${pad(dateObj.getMonth() + 1)}-${pad(dateObj.getDate())}`;
};

export const isDateDisabled = (dateStr: string): boolean => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const targetDate = new Date(y, m - 1, d);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const daysDiff = Math.ceil((targetDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  return targetDate > today && daysDiff > 3;
};

export function useAttendance(
  players: Player[],
  setPlayers: React.Dispatch<React.SetStateAction<Player[]>>,
  paymentRefreshTrigger?: number
) {
  const { toast } = useToast();

  const [selectedDate, setSelectedDate] = useState<string>(() => formatLocalYmd(new Date()));
  const [currentMonth, setCurrentMonth] = useState<Date>(() => new Date());
  const [attendance, setAttendance] = useState<Record<string, Record<number, boolean>>>({});
  const [unsavedDates, setUnsavedDates] = useState<Record<string, boolean>>({});
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [monthlyPayments, setMonthlyPayments] = useState<PaymentMap | null>(null);

  // Sync currentMonth whenever selectedDate's month/year changes (e.g. mobile week swipe / date tap)
  useEffect(() => {
    if (!selectedDate) return;
    const parts = selectedDate.split('-');
    if (parts.length < 2) return;
    const y = Number(parts[0]);
    const m = Number(parts[1]);
    if (!y || !m) return;

    if (currentMonth.getFullYear() !== y || currentMonth.getMonth() + 1 !== m) {
      setCurrentMonth(new Date(y, m - 1, 1));
    }
  }, [selectedDate, currentMonth]);

  const getCalendarDates = () => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const today = new Date();
    const todayString = formatLocalYmd(today);
    const dates = [];
    for (let i = 1; i <= daysInMonth; i++) {
      const date = new Date(year, month, i);
      const dateString = formatLocalYmd(date);
      const isFuture = date > today;
      const daysDiff = Math.ceil((date.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      dates.push({
        date: i, fullDate: dateString,
        dayName: date.toLocaleDateString('en-US', { weekday: 'short' }),
        isDisabled: isFuture && daysDiff > 3, isToday: dateString === todayString
      });
    }
    return dates;
  };
  const calendarDates = getCalendarDates();

  const handleAttendanceToggle = (playerId: number, checked: boolean) => {
    if (isDateDisabled(selectedDate)) return;

    setAttendance((prev) => {
      const prevForDate = prev[selectedDate] || {};
      return { ...prev, [selectedDate]: { ...prevForDate, [playerId]: checked } };
    });
    setUnsavedDates((prev) => ({ ...prev, [selectedDate]: true }));
  };

  // Re-fetch monthly player attendance counts whenever currentMonth changes
  useEffect(() => {
    let active = true;
    const month = currentMonth.getMonth() + 1;
    const year = currentMonth.getFullYear();
    getPlayers(month, year)
      .then((data) => {
        if (active) setPlayers(data);
      })
      .catch(console.error);
    return () => {
      active = false;
    };
  }, [currentMonth, setPlayers]);

  // Re-fetch monthly payment statuses whenever currentMonth or saved payments change
  useEffect(() => {
    let active = true;
    const month = currentMonth.getMonth() + 1;
    const year = currentMonth.getFullYear();
    getPayments(month, year)
      .then((map) => {
        if (active) setMonthlyPayments(map);
      })
      .catch(() => {
        if (active) setMonthlyPayments(null);
      });
    return () => {
      active = false;
    };
  }, [currentMonth, paymentRefreshTrigger]);

  useEffect(() => {
    let mounted = true;
    setAttendanceLoading(true);
    getAttendance(selectedDate).then((map) => {
      if (!mounted) return;
      setAttendance((prev) => ({ ...prev, [selectedDate]: map }));
      setUnsavedDates((prev) => ({ ...prev, [selectedDate]: false }));
    }).catch(() => { if (mounted) setAttendance((prev) => ({ ...prev, [selectedDate]: {} })); })
      .finally(() => { if (mounted) setAttendanceLoading(false); });
    return () => { mounted = false; };
  }, [selectedDate]);

  const handleUpdateAttendance = async () => {
    try {
      await updateAttendance(selectedDate, attendance[selectedDate] || {});
      const [yStr, mStr] = selectedDate.split('-');
      const y = Number(yStr) || currentMonth.getFullYear();
      const m = Number(mStr) || (currentMonth.getMonth() + 1);
      const updated = await getPlayers(m, y);
      setPlayers(updated);
      setUnsavedDates((prev) => ({ ...prev, [selectedDate]: false }));
      toast({ title: "Attendance Updated" });
    } catch { toast({ title: "Error", variant: "destructive" }); }
  };

  const handleDownloadReport = async () => {
    try {
      const blob = await downloadAttendanceReport({ date: selectedDate });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `attendance_report_${selectedDate}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast({ title: "Report Downloaded" });
    } catch { toast({ title: "Download Failed", variant: "destructive" }); }
  };

  const navigateMonth = (direction: 'prev' | 'next') => {
    setCurrentMonth(prev => {
      const newMonth = new Date(prev.getFullYear(), prev.getMonth() + (direction === 'next' ? 1 : -1), 1);
      const m = String(newMonth.getMonth() + 1).padStart(2, '0');
      setSelectedDate(`${newMonth.getFullYear()}-${m}-01`);
      return newMonth;
    });
  };

  const getWeekDates = (centerDate: string) => {
    const [y, m, d] = centerDate.split('-').map(Number);
    const center = new Date(y, m - 1, d);
    const day = center.getDay();
    // Start from Monday (0 is Sunday)
    const monday = new Date(center);
    monday.setDate(center.getDate() - (day === 0 ? 6 : day - 1));
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = formatLocalYmd(today);
    return Array.from({ length: 7 }, (_, i) => {
      const dateObj = new Date(monday);
      dateObj.setDate(monday.getDate() + i);
      const fullDate = formatLocalYmd(dateObj);
      const isFuture = dateObj > today;
      const daysDiff = Math.ceil((dateObj.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      return {
        date: dateObj.getDate(),
        fullDate,
        dayName: dateObj.toLocaleDateString('en-US', { weekday: 'short' }),
        isDisabled: isFuture && daysDiff > 3,
        isToday: fullDate === todayStr,
      };
    });
  };

  return {
    selectedDate, setSelectedDate,
    currentMonth,
    attendance,
    unsavedDates,
    attendanceLoading,
    monthlyPayments,
    calendarDates,
    getWeekDates,
    handleAttendanceToggle,
    handleUpdateAttendance,
    handleDownloadReport,
    navigateMonth,
  };
}
