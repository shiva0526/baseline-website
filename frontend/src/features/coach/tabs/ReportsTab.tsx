import { useState, useMemo } from 'react';
import { Calendar, CalendarDays, Check, Download, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TabsContent } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/use-toast';
import { motion, AnimatePresence } from 'framer-motion';
import { downloadAttendanceReport } from '@/api/attendance';
import { formatLocalYmd } from '../hooks/useAttendance';
import type { Player } from '@/types/coach';

const MONTHS = [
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

interface ReportsSectionProps {
  players: Player[];
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  selectedPlayerIds: Set<number>;
  setSelectedPlayerIds: React.Dispatch<React.SetStateAction<Set<number>>>;
  compact?: boolean;
}

export const ReportsSection = ({
  players,
  searchQuery,
  setSearchQuery,
  selectedPlayerIds,
  setSelectedPlayerIds,
  compact = false,
}: ReportsSectionProps) => {
  const { toast } = useToast();
  const now = new Date();

  const [reportMode, setReportMode] = useState<'month' | 'date'>('month');
  const [selectedMonth, setSelectedMonth] = useState<number>(() => now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(() => now.getFullYear());
  const [selectedDate, setSelectedDate] = useState<string>(() => formatLocalYmd(now));
  const [playerScope, setPlayerScope] = useState<'all' | 'selected'>('all');
  const [downloading, setDownloading] = useState(false);

  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    return [currentYear - 2, currentYear - 1, currentYear, currentYear + 1];
  }, []);

  const visiblePlayers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return players;
    return players.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.phone && p.phone.includes(searchQuery))
    );
  }, [players, searchQuery]);

  const allVisibleSelected =
    visiblePlayers.length > 0 &&
    visiblePlayers.every((p) => selectedPlayerIds.has(p.id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedPlayerIds(new Set());
    } else {
      setSelectedPlayerIds(new Set(visiblePlayers.map((p) => p.id)));
    }
  };

  const togglePlayer = (playerId: number) => {
    setSelectedPlayerIds((prev) => {
      const next = new Set(prev);
      if (next.has(playerId)) next.delete(playerId);
      else next.add(playerId);
      return next;
    });
  };

  const handleDownload = async () => {
    if (playerScope === 'selected' && selectedPlayerIds.size === 0) {
      toast({
        title: 'No players selected',
        description: 'Select at least one player below or switch to Every Player.',
        variant: 'destructive',
      });
      return;
    }

    if (reportMode === 'date' && !selectedDate) {
      toast({
        title: 'Select a date',
        description: 'Please pick a specific date for the report.',
        variant: 'destructive',
      });
      return;
    }

    setDownloading(true);
    try {
      const playerIds =
        playerScope === 'selected' ? Array.from(selectedPlayerIds) : undefined;

      const blob =
        reportMode === 'date'
          ? await downloadAttendanceReport({ date: selectedDate, playerIds })
          : await downloadAttendanceReport({
              month: selectedMonth,
              year: selectedYear,
              playerIds,
            });

      const monthName =
        MONTHS.find((m) => m.value === selectedMonth)?.label || String(selectedMonth);
      const scopeSuffix = playerScope === 'selected' ? '_selected' : '';
      const filename =
        reportMode === 'date'
          ? `attendance_report_${selectedDate}${scopeSuffix}.xlsx`
          : `attendance_report_${monthName}_${selectedYear}${scopeSuffix}.xlsx`;

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast({ title: 'Report Downloaded' });
    } catch {
      toast({ title: 'Download Failed', variant: 'destructive' });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className={compact ? 'space-y-4 pt-2' : 'space-y-6'}>
      {/* Attendance Report Download Options */}
      <div className="bg-gray-800/40 border border-gray-700/70 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm sm:text-base font-semibold text-white">
            Download Attendance Report
          </h3>
          <span className="text-xs text-gray-400">
            {playerScope === 'all'
              ? `Including all ${players.length} players`
              : `Including ${selectedPlayerIds.size} selected player${selectedPlayerIds.size === 1 ? '' : 's'}`}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
          {/* 1. Report Period Type */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-gray-400">
              Report Type
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setReportMode('month')}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium border transition-all ${
                  reportMode === 'month'
                    ? 'bg-primary text-black border-primary font-semibold'
                    : 'bg-gray-900/70 text-gray-300 border-gray-700 hover:bg-gray-800'
                }`}
              >
                <CalendarDays size={15} />
                Month
              </button>
              <button
                type="button"
                onClick={() => setReportMode('date')}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium border transition-all ${
                  reportMode === 'date'
                    ? 'bg-primary text-black border-primary font-semibold'
                    : 'bg-gray-900/70 text-gray-300 border-gray-700 hover:bg-gray-800'
                }`}
              >
                <Calendar size={15} />
                Specific Date
              </button>
            </div>
          </div>

          {/* 2. Month/Year or Specific Date Picker */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-gray-400">
              {reportMode === 'month' ? 'Select Month & Year' : 'Select Date'}
            </label>
            {reportMode === 'month' ? (
              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="Report month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  className="bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-primary"
                >
                  {MONTHS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Report year"
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-primary"
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <input
                type="date"
                aria-label="Report date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-primary [color-scheme:dark]"
              />
            )}
          </div>

          {/* 3. Player Scope: Every Player vs Selected Players */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-gray-400">
              Players Included
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPlayerScope('all')}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium border transition-all ${
                  playerScope === 'all'
                    ? 'bg-primary text-black border-primary font-semibold'
                    : 'bg-gray-900/70 text-gray-300 border-gray-700 hover:bg-gray-800'
                }`}
              >
                <Users size={15} />
                Every Player
              </button>
              <button
                type="button"
                onClick={() => setPlayerScope('selected')}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium border transition-all ${
                  playerScope === 'selected'
                    ? 'bg-primary text-black border-primary font-semibold'
                    : 'bg-gray-900/70 text-gray-300 border-gray-700 hover:bg-gray-800'
                }`}
              >
                <Check size={15} />
                Selected ({selectedPlayerIds.size})
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
          <p className="text-xs text-gray-400">
            {playerScope === 'selected' && selectedPlayerIds.size === 0
              ? 'Select players from the list below to download a selected-players report.'
              : reportMode === 'date'
                ? 'Downloads daily attendance with total present, batch counts, and student names.'
                : 'Downloads monthly attendance summary with expected and attended classes.'}
          </p>
          <Button
            type="button"
            onClick={handleDownload}
            disabled={
              downloading ||
              (playerScope === 'selected' && selectedPlayerIds.size === 0)
            }
            className="bg-primary text-black hover:bg-primary/90 font-semibold"
          >
            <Download size={16} className="mr-2" />
            {downloading ? 'Downloading...' : 'Download Report'}
          </Button>
        </div>
      </div>

      {/* Player Selection */}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={toggleSelectAll}
          className="bg-gray-800/50 border-gray-700 text-white hover:bg-gray-700"
        >
          {allVisibleSelected ? 'Deselect All' : 'Select All'}
        </Button>
      </div>

      <input
        type="text"
        placeholder="Search players..."
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2 text-white text-sm"
      />

      <p className="text-xs sm:text-sm text-gray-500">
        {selectedPlayerIds.size} of {visiblePlayers.length} selected
      </p>

      <div className={compact ? 'space-y-2' : 'space-y-3 max-h-[500px] overflow-y-auto pr-2'}>
        <AnimatePresence>
          {visiblePlayers.map((player) => {
            const isSelected = selectedPlayerIds.has(player.id);
            return (
              <motion.div
                key={player.id}
                layout
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => togglePlayer(player.id)}
                className={`flex items-center gap-3 sm:gap-4 p-3 sm:p-4 rounded-xl border cursor-pointer transition-all touch-manipulation ${
                  isSelected
                    ? 'bg-primary/10 border-primary/40'
                    : 'bg-gray-800/30 border-gray-700 hover:border-gray-600'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 transition-all ${
                    isSelected ? 'bg-primary border-primary' : 'border-gray-600'
                  }`}
                >
                  {isSelected && <Check size={12} className="text-black" />}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-sm sm:text-base text-white truncate">
                    {player.name}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs sm:text-sm text-gray-400 mt-0.5">
                    <span className="bg-primary/20 text-primary px-2 rounded-full text-xs">
                      {player.program}
                    </span>
                    {player.batch && (
                      <span className="bg-blue-500/20 text-blue-300 px-2 rounded-full text-xs">
                        {player.batch}
                      </span>
                    )}
                    {player.phone && <span className="text-xs">📞 {player.phone}</span>}
                    <span className="text-xs">{player.attendedClasses} classes attended</span>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
};

type ReportsTabProps = Omit<ReportsSectionProps, 'compact'>;

const ReportsTab = (props: ReportsTabProps) => {
  return (
    <TabsContent value="reports" className="space-y-8">
      <div className="bg-gray-900/40 p-6 rounded-xl border border-gray-800 shadow-2xl">
        <h2 className="text-xl font-bold mb-6 text-primary">
          Player & Attendance Reports
        </h2>
        <ReportsSection {...props} />
      </div>
    </TabsContent>
  );
};

export default ReportsTab;
