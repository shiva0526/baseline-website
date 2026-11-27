import { useState, useMemo } from 'react';
import { Check, Download, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TabsContent } from '@/components/ui/tabs';
import { motion, AnimatePresence } from 'framer-motion';
import { PAYMENT_MONTHS } from '../hooks/usePayments';
import type { PaymentMap } from '@/api/payments';
import type { Player } from '@/types/coach';

interface PaymentsSectionProps {
  players: Player[];
  selectedMonth: number;
  setSelectedMonth: (month: number) => void;
  selectedYear: number;
  setSelectedYear: (year: number) => void;
  paymentMap: PaymentMap;
  hasUnsavedChanges: boolean;
  paymentsLoading: boolean;
  savingPayments: boolean;
  downloadingReport: boolean;
  togglePlayerPayment: (playerId: number) => void;
  setMultiplePayments: (playerIds: number[], paid: boolean) => void;
  handleSavePayments: () => void;
  handleDownloadPaymentReport: () => void;
  compact?: boolean;
}

export const PaymentsSection = ({
  players,
  selectedMonth,
  setSelectedMonth,
  selectedYear,
  setSelectedYear,
  paymentMap,
  hasUnsavedChanges,
  paymentsLoading,
  savingPayments,
  downloadingReport,
  togglePlayerPayment,
  setMultiplePayments,
  handleSavePayments,
  handleDownloadPaymentReport,
  compact = false,
}: PaymentsSectionProps) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBatch, setSelectedBatch] = useState<'All' | 'Batch 1' | 'Batch 2'>('All');

  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    return [currentYear - 2, currentYear - 1, currentYear, currentYear + 1];
  }, []);

  const filteredPlayers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return players.filter((player) => {
      const matchesSearch =
        !q ||
        player.name.toLowerCase().includes(q) ||
        (player.phone && player.phone.includes(searchQuery));
      const playerBatch = (player.batch || 'Batch 1').trim();
      const matchesBatch = selectedBatch === 'All' || playerBatch === selectedBatch;
      return matchesSearch && matchesBatch;
    });
  }, [players, searchQuery, selectedBatch]);

  const paidCount = useMemo(
    () => players.filter((p) => Boolean(paymentMap[p.id])).length,
    [players, paymentMap]
  );
  const unpaidCount = players.length - paidCount;

  const allVisiblePaid =
    filteredPlayers.length > 0 &&
    filteredPlayers.every((p) => Boolean(paymentMap[p.id]));

  const handleToggleAllVisible = () => {
    setMultiplePayments(
      filteredPlayers.map((p) => p.id),
      !allVisiblePaid
    );
  };

  return (
    <div className={compact ? 'space-y-4 pt-2' : 'space-y-6'}>
      {/* Month Selection & Report Download Controls */}
      <div className="bg-gray-800/40 border border-gray-700/70 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="grid grid-cols-2 gap-2 sm:gap-3 flex-1 max-w-md">
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">
                Select Month
              </label>
              <select
                aria-label="Payment month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-primary"
              >
                {PAYMENT_MONTHS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">
                Year
              </label>
              <select
                aria-label="Payment year"
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-primary"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleDownloadPaymentReport}
              disabled={downloadingReport}
              className="flex-1 sm:flex-none bg-gray-900/70 border-gray-700 text-white hover:bg-gray-800 min-h-[40px]"
            >
              <Download size={16} className="mr-2" />
              {downloadingReport ? 'Downloading...' : 'Download Report'}
            </Button>
            {!compact && (
              <Button
                type="button"
                onClick={handleSavePayments}
                disabled={paymentsLoading || savingPayments || !hasUnsavedChanges}
                className="flex-1 sm:flex-none bg-primary text-black hover:bg-primary/90 font-semibold min-h-[40px]"
              >
                <Save size={16} className="mr-2" />
                {savingPayments ? 'Saving...' : 'Save Payments'}
              </Button>
            )}
          </div>
        </div>

        {/* Summary Counts */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs sm:text-sm">
          <span className="bg-green-900/30 text-green-300 border border-green-800/70 px-3 py-1 rounded-full font-medium">
            Paid: {paidCount}
          </span>
          <span className="bg-gray-800 text-gray-300 border border-gray-700 px-3 py-1 rounded-full font-medium">
            Unpaid: {unpaidCount}
          </span>
          <span className="text-gray-400">Total: {players.length}</span>
          {hasUnsavedChanges && (
            <span className="text-primary text-xs font-medium sm:ml-auto">
              Unsaved changes
            </span>
          )}
        </div>
      </div>

      {/* Batch Filter & Select All */}
      <div className="flex flex-wrap items-center gap-2">
        {(['All', 'Batch 1', 'Batch 2'] as const).map((batch) => (
          <button
            key={batch}
            type="button"
            onClick={() => setSelectedBatch(batch)}
            className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all touch-manipulation min-h-[38px] ${
              selectedBatch === batch
                ? 'bg-primary text-black font-semibold'
                : 'bg-gray-800 text-gray-400 hover:text-white hover:bg-gray-700'
            }`}
          >
            {batch}
          </button>
        ))}

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleToggleAllVisible}
          disabled={filteredPlayers.length === 0}
          className="ml-auto bg-gray-800/50 border-gray-700 text-white hover:bg-gray-700 min-h-[38px]"
        >
          {allVisiblePaid ? 'Unselect All' : 'Select All'}
        </Button>
      </div>

      {/* Search */}
      <input
        type="text"
        placeholder="Search players..."
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        className="w-full bg-gray-800 border-gray-700 rounded-lg px-4 py-2.5 lg:py-2 text-white text-sm"
      />

      {/* Student List */}
      {paymentsLoading ? (
        <div className="py-10 text-center text-sm text-gray-400">
          Loading payment records...
        </div>
      ) : filteredPlayers.length === 0 ? (
        <div className="py-10 text-center text-sm text-gray-400 bg-gray-800/20 rounded-xl border border-dashed border-gray-700/60">
          No players found.
        </div>
      ) : (
        <div className={compact ? 'space-y-2' : 'space-y-3 max-h-[500px] overflow-y-auto pr-2'}>
          <AnimatePresence>
            {filteredPlayers.map((player) => {
              const isPaid = Boolean(paymentMap[player.id]);
              return (
                <motion.div
                  key={player.id}
                  layout
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => togglePlayerPayment(player.id)}
                  className={`flex items-center gap-3 sm:gap-4 p-3 sm:p-4 rounded-xl border cursor-pointer transition-all touch-manipulation ${
                    isPaid
                      ? 'bg-primary/10 border-primary/40'
                      : 'bg-gray-800/30 border-gray-700 hover:border-gray-600'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 transition-all ${
                      isPaid ? 'bg-primary border-primary' : 'border-gray-600'
                    }`}
                  >
                    {isPaid && <Check size={12} className="text-black" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-sm sm:text-base text-white truncate">
                      {player.name}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs sm:text-sm text-gray-400 mt-0.5">
                      <span className="bg-primary/20 text-primary px-2 rounded-full text-xs">
                        {player.program}
                      </span>
                      <span className="bg-blue-500/20 text-blue-300 px-2 rounded-full text-xs">
                        {player.batch || 'Batch 1'}
                      </span>
                      {player.phone && <span className="text-xs">📞 {player.phone}</span>}
                    </div>
                  </div>
                  <span
                    className={`text-xs px-2.5 py-1 rounded-full font-medium flex-shrink-0 ${
                      isPaid
                        ? 'bg-green-900/40 text-green-300 border border-green-700/60'
                        : 'bg-gray-800 text-gray-400 border border-gray-700'
                    }`}
                  >
                    {isPaid ? 'Paid' : 'Unpaid'}
                  </span>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {compact && (
        <div className="sticky bottom-0 z-20 -mx-4 px-4 pt-3 pb-2 bg-gradient-to-t from-gray-900 via-gray-900/95 to-transparent">
          <Button
            type="button"
            onClick={handleSavePayments}
            disabled={paymentsLoading || savingPayments || !hasUnsavedChanges}
            className="w-full h-14 text-base font-semibold shadow-2xl bg-primary text-black hover:bg-primary/90"
          >
            {savingPayments
              ? 'Saving...'
              : hasUnsavedChanges
                ? 'Save Payments'
                : '✓ All Saved'}
          </Button>
        </div>
      )}
    </div>
  );
};

type PaymentsTabProps = Omit<PaymentsSectionProps, 'compact'>;

const PaymentsTab = (props: PaymentsTabProps) => {
  return (
    <TabsContent value="payments" className="space-y-6 sm:space-y-8">
      <div className="bg-gray-900/40 p-4 sm:p-6 rounded-xl border border-gray-800 shadow-2xl">
        <h2 className="text-xl font-bold mb-6 text-primary">Monthly Fee Payments</h2>
        <PaymentsSection {...props} />
      </div>
    </TabsContent>
  );
};

export default PaymentsTab;
