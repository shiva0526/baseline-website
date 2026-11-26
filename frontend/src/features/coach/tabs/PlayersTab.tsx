import { useState, useMemo } from 'react';
import { Plus, Trash2, Search, X, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TabsContent } from '@/components/ui/tabs';
import { motion, AnimatePresence } from 'framer-motion';
import type { Player, Program } from '@/types/coach';

interface PlayersTabProps {
  players: Player[];
  newPlayer: { name: string; program: Program; batch: string; phone: string };
  setNewPlayer: (p: { name: string; program: Program; batch: string; phone: string }) => void;
  handleAddPlayer: () => void;
  handleRemovePlayer: (player: Player) => void;
  setSelectedPlayer: (player: Player) => void;
}

const PlayersTab = ({
  players,
  newPlayer,
  setNewPlayer,
  handleAddPlayer,
  handleRemovePlayer,
  setSelectedPlayer,
}: PlayersTabProps) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBatch, setSelectedBatch] = useState<'All' | 'Batch 1' | 'Batch 2'>('All');

  const batch1Count = useMemo(
    () => players.filter((p) => p.batch?.toLowerCase() === 'batch 1').length,
    [players]
  );
  const batch2Count = useMemo(
    () => players.filter((p) => p.batch?.toLowerCase() === 'batch 2').length,
    [players]
  );

  const filteredPlayers = useMemo(() => {
    return players.filter((player) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        player.name.toLowerCase().includes(q) ||
        (player.phone && player.phone.toLowerCase().includes(q)) ||
        String(player.id).includes(q);

      const matchesBatch =
        selectedBatch === 'All' ||
        (player.batch && player.batch.toLowerCase() === selectedBatch.toLowerCase());

      return matchesSearch && matchesBatch;
    });
  }, [players, searchQuery, selectedBatch]);

  return (
    <TabsContent value="players" className="space-y-8">
      <div className="grid lg:grid-cols-2 gap-6 lg:gap-8">
        {/* Add Player */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="bg-gray-900/40 p-4 sm:p-6 rounded-xl border border-gray-800"
        >
          <h2 className="text-xl font-bold mb-6 text-primary">Add New Player</h2>
          <div className="space-y-4">
            <input
              className="w-full bg-gray-800 border-gray-700 rounded p-3 text-white placeholder:text-gray-500 focus:outline-none focus:border-primary"
              placeholder="Name"
              value={newPlayer.name}
              onChange={(e) => setNewPlayer({ ...newPlayer, name: e.target.value })}
            />
            <input
              className="w-full bg-gray-800 border-gray-700 rounded p-3 text-white placeholder:text-gray-500 focus:outline-none focus:border-primary"
              placeholder="Phone Number"
              value={newPlayer.phone}
              onChange={(e) => setNewPlayer({ ...newPlayer, phone: e.target.value })}
            />
            <select
              className="w-full bg-gray-800 border-gray-700 rounded p-3 text-white focus:outline-none focus:border-primary"
              value={newPlayer.batch}
              onChange={(e) => setNewPlayer({ ...newPlayer, batch: e.target.value })}
            >
              <option value="Batch 1">Batch 1</option>
              <option value="Batch 2">Batch 2</option>
            </select>
            <select
              className="w-full bg-gray-800 border-gray-700 rounded p-3 text-white focus:outline-none focus:border-primary"
              value={newPlayer.program}
              onChange={(e) => setNewPlayer({ ...newPlayer, program: e.target.value as Program })}
            >
              <option value="2-Day">2-Day Program</option>
              <option value="4-Day">4-Day Program</option>
            </select>
            <Button
              onClick={handleAddPlayer}
              className="w-full bg-primary text-black hover:bg-primary/90 font-semibold"
            >
              <Plus size={18} className="mr-2" /> Add Player
            </Button>
          </div>
        </motion.div>

        {/* Player List */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className="bg-gray-900/40 p-4 sm:p-6 rounded-xl border border-gray-800 flex flex-col"
        >
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-4 mb-4">
            <h2 className="text-lg sm:text-xl font-bold text-primary">Player Management</h2>
            <div className="flex items-center gap-1.5 text-xs text-gray-400 bg-gray-800/80 px-2.5 py-1 rounded-full border border-gray-700">
              <Users size={13} className="text-primary" />
              <span>
                {filteredPlayers.length}
                {filteredPlayers.length !== players.length ? ` / ${players.length}` : ''} players
              </span>
            </div>
          </div>

          {/* Search Bar */}
          <div className="relative mb-3">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
              size={16}
            />
            <input
              type="text"
              placeholder="Search by name or ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-gray-800/90 border border-gray-700 focus:border-primary focus:ring-1 focus:ring-primary rounded-lg pl-9 pr-8 py-2.5 text-white text-sm placeholder:text-gray-500 transition-all outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white p-0.5 rounded"
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            )}
          </div>

          {/* Batch Filter Bar */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-4">
            {(['All', 'Batch 1', 'Batch 2'] as const).map((batch) => {
              const isSelected = selectedBatch === batch;
              const count =
                batch === 'All' ? players.length : batch === 'Batch 1' ? batch1Count : batch2Count;
              return (
                <button
                  key={batch}
                  type="button"
                  onClick={() => setSelectedBatch(batch)}
                  className={`flex-1 sm:flex-none px-2.5 sm:px-3.5 py-2 sm:py-1.5 rounded-lg text-xs font-medium transition-all flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation min-h-[38px] ${isSelected
                    ? 'bg-primary text-black font-semibold shadow-sm'
                    : 'bg-gray-800 text-gray-400 hover:text-white hover:bg-gray-700 border border-gray-700/60'
                    }`}
                >
                  <span>{batch}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full leading-none font-semibold ${isSelected
                      ? 'bg-black/25 text-black'
                      : 'bg-gray-700 text-gray-300'
                      }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Scrollable Player Cards List */}
          <div className="space-y-3 lg:space-y-4 lg:max-h-[420px] lg:overflow-y-auto lg:pr-2 flex-1">
            {filteredPlayers.length === 0 ? (
              <div className="text-center py-10 px-4 text-gray-400 text-sm bg-gray-800/20 rounded-lg border border-dashed border-gray-700/60">
                <p className="font-medium text-gray-300">No players found</p>
                <p className="text-xs text-gray-500 mt-1">
                  {searchQuery || selectedBatch !== 'All'
                    ? 'Try adjusting your search query or batch filter.'
                    : 'Add a new player using the form on the left.'}
                </p>
                {(searchQuery || selectedBatch !== 'All') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedBatch('All');
                    }}
                    className="mt-3 text-xs text-primary hover:underline font-semibold cursor-pointer"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            ) : (
              <AnimatePresence>
                {filteredPlayers.map((player) => (
                  <motion.div
                    key={player.id}
                    layout
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="bg-gray-800/30 border border-gray-700 hover:border-gray-600 rounded-lg p-4 flex flex-col sm:flex-row justify-between sm:items-center gap-2 relative group transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="min-w-0">
                        <h3
                          className="font-semibold cursor-pointer hover:text-primary flex items-center gap-2 break-words"
                          onClick={() => setSelectedPlayer(player)}
                        >
                          {player.name}
                        </h3>
                        <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-sm text-gray-400 mt-1">
                          <span className="bg-primary/20 text-primary px-2 rounded-full text-xs font-medium">
                            {player.program}
                          </span>
                          <span className="bg-blue-500/20 text-blue-300 px-2 rounded-full text-xs font-medium">
                            {player.batch}
                          </span>
                          <span className="text-xs text-gray-500">ID: {player.id}</span>
                        </div>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemovePlayer(player)}
                      className="text-red-400 hover:bg-red-500/10 self-end sm:self-center"
                      title="Delete player"
                    >
                      <Trash2 size={16} />
                    </Button>
                  </motion.div>
                ))}
              </AnimatePresence>
            )}
          </div>
        </motion.div>
      </div>
    </TabsContent>
  );
};

export default PlayersTab;
