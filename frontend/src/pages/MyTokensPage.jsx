import { PlusCircle, Search, Ticket } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import EmptyState from '../components/EmptyState';
import LoadingSpinner from '../components/LoadingSpinner';
import QRCodeModal from '../components/QRCodeModal';
import TokenCard from '../components/TokenCard';
import { useSocket } from '../hooks/useSocket';
import { useToast } from '../hooks/useToast';
import DashboardLayout from '../layouts/DashboardLayout';
import { extractErrorMessage } from '../services/api';
import { tokenService } from '../services/tokenService';

export const MyTokensPage = () => {
  const { socket } = useSocket();
  const { toast } = useToast();

  const [tokens, setTokens] = useState([]);
  const [scope, setScope] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedQR, setSelectedQR] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);

  const loadTokens = useCallback(async () => {
    try {
      setLoading(true);
      const params = scope === 'all' ? {} : { scope };
      const res = await tokenService.getMyTokens(params);
      setTokens(res.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to fetch your tokens.'));
    } finally {
      setLoading(false);
    }
  }, [scope, toast]);

  useEffect(() => {
    loadTokens();
  }, [loadTokens]);

  useEffect(() => {
    if (!socket) return undefined;
    const onUpdate = () => loadTokens();
    socket.on('notification:new', onUpdate);
    socket.on('queue:updated', onUpdate);
    return () => {
      socket.off('notification:new', onUpdate);
      socket.off('queue:updated', onUpdate);
    };
  }, [socket, loadTokens]);

  const handleCancel = async (tokenId) => {
    try {
      setCancellingId(tokenId);
      await tokenService.cancel(tokenId);
      toast.success('Token cancelled successfully.');
      loadTokens();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to cancel token.'));
    } finally {
      setCancellingId(null);
    }
  };

  const filteredTokens = tokens.filter((token) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      token.tokenNumber?.toLowerCase().includes(q) ||
      token.service?.name?.toLowerCase().includes(q) ||
      token.serviceCenter?.name?.toLowerCase().includes(q)
    );
  });

  return (
    <DashboardLayout title="My Tokens">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex bg-white border border-slate-200 rounded-xl p-1 shadow-xs">
            {[
              { id: 'all', label: 'All Tokens' },
              { id: 'active', label: 'Active' },
              { id: 'history', label: 'History' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setScope(tab.id)}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  scope === tab.id
                    ? 'bg-brand-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search token, center..."
              className="pl-9 pr-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15 w-52 sm:w-60"
            />
          </div>
        </div>

        <Link to="/generate-token" className="btn-primary self-start sm:self-auto">
          <PlusCircle className="h-4 w-4" />
          New Token
        </Link>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading tokens..." />
      ) : filteredTokens.length === 0 ? (
        <EmptyState
          icon={Ticket}
          title={searchQuery ? 'No matching tokens' : 'No tokens found'}
          description={
            searchQuery
              ? 'Try clearing your search filter or switching tabs.'
              : 'You have no tokens matching this filter yet.'
          }
          action={
            <Link to="/generate-token" className="btn-primary">
              Generate Digital Token
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredTokens.map((token) => (
            <TokenCard
              key={token._id}
              token={token}
              onShowQR={setSelectedQR}
              onCancel={handleCancel}
              cancellingId={cancellingId}
            />
          ))}
        </div>
      )}

      <QRCodeModal token={selectedQR} onClose={() => setSelectedQR(null)} />
    </DashboardLayout>
  );
};

export default MyTokensPage;
