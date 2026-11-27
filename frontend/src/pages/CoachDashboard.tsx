import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Calendar, Users, Award, FileSpreadsheet, CreditCard, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import PlayerProfile from '@/components/coach/PlayerProfile';

// Hooks
import { usePlayers } from '@/features/coach/hooks/usePlayers';
import { useAttendance } from '@/features/coach/hooks/useAttendance';
import { useTournaments } from '@/features/coach/hooks/useTournaments';
import { useRegistrations } from '@/features/coach/hooks/useRegistrations';
import { usePayments } from '@/features/coach/hooks/usePayments';

// Tabs
import AttendanceTab from '@/features/coach/tabs/AttendanceTab';
import PlayersTab from '@/features/coach/tabs/PlayersTab';
import TournamentsTab from '@/features/coach/tabs/TournamentsTab';
import RegistrationsTab from '@/features/coach/tabs/RegistrationsTab';
import PaymentsTab, { PaymentsSection } from '@/features/coach/tabs/PaymentsTab';
import ReportsTab, { ReportsSection } from '@/features/coach/tabs/ReportsTab';

// Dialogs
import RemovePlayerDialog from '@/features/coach/dialogs/RemovePlayerDialog';
import CancelTournamentDialog from '@/features/coach/dialogs/CancelTournamentDialog';

const CoachDashboard = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { logoutUser } = useAuth();

  const [activeTab, setActiveTab] = useState("attendance");
  const [showMoreSheet, setShowMoreSheet] = useState(false);
  const [moreActiveSection, setMoreActiveSection] = useState<'payments' | 'reports'>('payments');

  // --- Hooks ---
  const playerHook = usePlayers();
  const paymentHook = usePayments(playerHook.players);
  const attendanceHook = useAttendance(playerHook.players, playerHook.setPlayers, paymentHook.lastSavedAt);
  const tournamentHook = useTournaments();
  const registrationHook = useRegistrations();

  const handleLogout = async () => {
    await logoutUser();
    toast({ title: "Logged out successfully" });
    navigate('/', { replace: true });
  };

  // --- Player Profile View ---
  if (playerHook.selectedPlayer) return <PlayerProfile player={playerHook.selectedPlayer} onBack={() => playerHook.setSelectedPlayer(null)} onPlayerUpdated={(updated) => {
    playerHook.setPlayers(prev => prev.map(p => p.id === updated.id ? { ...p, ...updated } : p));
    playerHook.setSelectedPlayer({ ...playerHook.selectedPlayer!, ...updated });
  }} />;

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-950 via-black to-gray-900 text-white">
      {/* Header */}
      <motion.header initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="bg-gray-900/80 backdrop-blur-lg border-b border-gray-800/50 sticky top-0 z-30">
        <div className="container mx-auto px-3 sm:px-4 py-3 lg:py-4 flex justify-between items-center gap-2">
          <div className="flex items-center min-w-0">
            <Link to="/" className="flex-shrink-0"><img src="/images/Logo.png" alt="BaseLine" className="h-9 sm:h-12 mr-2 sm:mr-3" /></Link>
            <h1 className="text-base sm:text-xl font-bold truncate">Coach Dashboard</h1>
          </div>
          <Button variant="ghost" size="sm" onClick={handleLogout} className="text-gray-300 hover:text-white flex-shrink-0 min-h-[40px]"><LogOut size={18} className="sm:mr-2" /> <span className="hidden sm:inline">Logout</span></Button>
        </div>
      </motion.header>

      {/* Content */}
      <div className="container mx-auto px-4 py-6 pb-24 lg:py-8 lg:pb-8">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          {/* Desktop TabsList */}
          <TabsList className="hidden lg:grid grid-cols-6 w-full mb-8 bg-gray-900/50 backdrop-blur-sm">
            <TabsTrigger value="attendance" className="flex items-center gap-2"><Calendar className="h-4 w-4" /> Attendance</TabsTrigger>
            <TabsTrigger value="players" className="flex items-center gap-2"><Users className="h-4 w-4" /> Players</TabsTrigger>
            <TabsTrigger value="tournaments" className="flex items-center gap-2"><Award className="h-4 w-4" /> Tournaments</TabsTrigger>
            <TabsTrigger value="registrations" className="flex items-center gap-2"><FileSpreadsheet className="h-4 w-4" /> Registrations</TabsTrigger>
            <TabsTrigger value="payments" className="flex items-center gap-2"><CreditCard className="h-4 w-4" /> Payments</TabsTrigger>
            <TabsTrigger value="reports" className="flex items-center gap-2"><FileSpreadsheet className="h-4 w-4" /> Reports</TabsTrigger>
          </TabsList>

          {/* Tab Content */}
          <AttendanceTab
            {...attendanceHook}
            filteredPlayers={playerHook.filteredPlayers}
            searchQuery={playerHook.searchQuery}
            setSearchQuery={playerHook.setSearchQuery}
            selectedBatch={playerHook.selectedBatch}
            setSelectedBatch={playerHook.setSelectedBatch}
            setSelectedPlayer={playerHook.setSelectedPlayer}
          />
          <PlayersTab
            players={playerHook.players}
            newPlayer={playerHook.newPlayer}
            setNewPlayer={playerHook.setNewPlayer}
            handleAddPlayer={playerHook.handleAddPlayer}
            handleRemovePlayer={playerHook.handleRemovePlayer}
            setSelectedPlayer={playerHook.setSelectedPlayer}
          />
          <TournamentsTab
            allTournaments={tournamentHook.allTournaments}
            tournamentForm={tournamentHook.tournamentForm}
            setTournamentForm={tournamentHook.setTournamentForm}
            handleCreateTournament={tournamentHook.handleCreateTournament}
            handleCancelTournament={tournamentHook.handleCancelTournament}
          />
          <RegistrationsTab
            allTournaments={tournamentHook.allTournaments}
            pastTournaments={tournamentHook.pastTournaments}
            registrationsByTournament={registrationHook.registrationsByTournament}
            registrationsLoading={registrationHook.registrationsLoading}
            fetchRegistrationsForTournament={registrationHook.fetchRegistrationsForTournament}
            handleExportRegistrations={registrationHook.handleExportRegistrations}
          />
          <PaymentsTab players={playerHook.players} {...paymentHook} />
          <ReportsTab
            players={playerHook.players}
            searchQuery={playerHook.searchQuery}
            setSearchQuery={playerHook.setSearchQuery}
            selectedPlayerIds={playerHook.selectedPlayerIds}
            setSelectedPlayerIds={playerHook.setSelectedPlayerIds}
          />
        </Tabs>
      </div>

      {/* Dialogs */}
      <RemovePlayerDialog
        show={playerHook.showRemoveConfirm}
        player={playerHook.playerToRemove}
        onConfirm={playerHook.confirmRemovePlayer}
        onCancel={() => playerHook.setShowRemoveConfirm(false)}
      />
      <CancelTournamentDialog
        show={tournamentHook.showConfirmCancel}
        onConfirm={tournamentHook.confirmCancelTournament}
        onCancel={() => tournamentHook.setShowConfirmCancel(false)}
      />

      {/* MORE BOTTOM SHEET */}
      <AnimatePresence>
        {showMoreSheet && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowMoreSheet(false)}
              className="lg:hidden fixed inset-0 bg-black/60 z-30"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              className="lg:hidden fixed bottom-[64px] left-0 right-0 z-40 bg-gray-900 border-t border-gray-800 rounded-t-2xl max-h-[80vh] flex flex-col"
            >
              <div className="flex justify-center pt-3 pb-1 flex-shrink-0">
                <div className="w-10 h-1 bg-gray-700 rounded-full" />
              </div>
              <div className="flex gap-2 px-4 py-3 flex-shrink-0">
                <button
                  onClick={() => setMoreActiveSection('payments')}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    moreActiveSection === 'payments' ? 'bg-primary text-black' : 'bg-gray-800 text-gray-400'
                  }`}
                >
                  <CreditCard size={15} /> Payments
                </button>
                <button
                  onClick={() => setMoreActiveSection('reports')}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    moreActiveSection === 'reports' ? 'bg-primary text-black' : 'bg-gray-800 text-gray-400'
                  }`}
                >
                  <FileSpreadsheet size={15} /> Reports
                </button>
              </div>
              <div className={`overflow-y-auto flex-1 px-4 ${moreActiveSection === 'payments' ? 'pb-0' : 'pb-6'}`}>
                {moreActiveSection === 'payments' && (
                  <PaymentsSection compact players={playerHook.players} {...paymentHook} />
                )}
                {moreActiveSection === 'reports' && (
                  <ReportsSection
                    compact
                    players={playerHook.players}
                    searchQuery={playerHook.searchQuery}
                    setSearchQuery={playerHook.setSearchQuery}
                    selectedPlayerIds={playerHook.selectedPlayerIds}
                    setSelectedPlayerIds={playerHook.setSelectedPlayerIds}
                  />
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Bottom Navigation Bar — Mobile only */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-gray-900/95 backdrop-blur-lg border-t border-gray-800 safe-area-pb">
        <div className="flex items-center justify-around px-2 py-2">
          {[{ id: 'attendance', label: 'Attend', icon: Calendar }, { id: 'players', label: 'Players', icon: Users }, { id: 'tournaments', label: 'Events', icon: Award }, { id: 'registrations', label: 'Regs', icon: FileSpreadsheet }].map(tab => (
            <button key={tab.id} onClick={() => { setActiveTab(tab.id); setShowMoreSheet(false); }} className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-all min-w-[56px] touch-manipulation ${activeTab === tab.id && !showMoreSheet ? 'text-primary bg-primary/10' : 'text-gray-500 hover:text-gray-300'}`}>
              <tab.icon size={20} />
              <span className="text-[10px] font-medium leading-none">{tab.label}</span>
            </button>
          ))}
          <button onClick={() => setShowMoreSheet(prev => !prev)} className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-all min-w-[56px] touch-manipulation ${showMoreSheet ? 'text-primary bg-primary/10' : 'text-gray-500 hover:text-gray-300'}`}>
            <div className="flex items-center gap-[3px] h-5">
              <div className={`w-[5px] h-[5px] rounded-full transition-colors ${showMoreSheet ? 'bg-primary' : 'bg-current'}`} />
              <div className={`w-[5px] h-[5px] rounded-full transition-colors ${showMoreSheet ? 'bg-primary' : 'bg-current'}`} />
              <div className={`w-[5px] h-[5px] rounded-full transition-colors ${showMoreSheet ? 'bg-primary' : 'bg-current'}`} />
            </div>
            <span className="text-[10px] font-medium leading-none">More</span>
          </button>
        </div>
      </nav>
    </div>
  );
};

export default CoachDashboard;