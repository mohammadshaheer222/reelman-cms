'use client';

import { useState, useEffect, useCallback } from 'react';
import { Plus, Download } from 'lucide-react';
import { useClients, useStatuses } from '@/hooks/useClients';
import { ClientList, ViewMode } from '@/components/clients/ClientList';
import { ClientFilters } from '@/components/clients/ClientFilters';
import { QuickAddClient } from '@/components/clients/QuickAddClient';
import { Button } from '@/components/ui/button';
import { CardLoadingSkeleton } from '@/components/shared/LoadingSkeleton';
import { toast } from 'sonner';

export default function ClientsPage() {
  const [viewMode, setViewMode] = useState<ViewMode>('kanban');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [sort, setSort] = useState('newest');
  const [paymentStatus, setPaymentStatus] = useState('all');
  const [district, setDistrict] = useState('all');
  const [showArchived, setShowArchived] = useState(false);
  const [page, setPage] = useState(1);

  // Restore user's preferred view mode from URL search param or localStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const params = new URLSearchParams(window.location.search);
      const urlView = params.get('view') as ViewMode | null;
      if (urlView && ['kanban', 'grid', 'table', 'calendar', 'map'].includes(urlView)) {
        setViewMode(urlView);
        localStorage.setItem('reelman_clients_view_mode', urlView);
        return;
      }

      const saved = localStorage.getItem('reelman_clients_view_mode') as ViewMode | null;
      if (saved && ['kanban', 'grid', 'table', 'calendar', 'map'].includes(saved)) {
        setViewMode(saved);
        return;
      }
    } catch {
      // Ignore localStorage access errors
    }
  }, []);

  const handleViewModeChange = useCallback((mode: ViewMode) => {
    setViewMode(mode);
    try {
      localStorage.setItem('reelman_clients_view_mode', mode);
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.set('view', mode);
        window.history.replaceState({}, '', url.toString());
      }
    } catch {
      // Ignore
    }
  }, []);

  // Modal state
  const [addClientOpen, setAddClientOpen] = useState(false);
  const [preselectedStatusId, setPreselectedStatusId] = useState<string | undefined>(undefined);

  const handleAddClientForStatus = useCallback((statusId?: string) => {
    setPreselectedStatusId(statusId);
    setAddClientOpen(true);
  }, []);

  const { statuses, loading: statusesLoading } = useStatuses();

  const limit = viewMode === 'kanban' || viewMode === 'map' ? 150 : 30;

  const { clients, total, totalPages, loading: clientsLoading, refetch } = useClients({
    search,
    status: status === 'all' ? undefined : status,
    sort,
    paymentStatus,
    district,
    page: viewMode === 'kanban' || viewMode === 'map' ? 1 : page,
    limit,
    archived: showArchived,
  });

  const loading = (clientsLoading || statusesLoading) && clients.length === 0;

  // Global event listener for updates and additions
  useEffect(() => {
    const handleCreated = () => refetch();
    const handleUpdated = () => refetch();

    window.addEventListener('client-created', handleCreated);
    window.addEventListener('client-updated', handleUpdated);
    return () => {
      window.removeEventListener('client-created', handleCreated);
      window.removeEventListener('client-updated', handleUpdated);
    };
  }, [refetch]);

  // Export to CSV
  const handleExportCSV = () => {
    if (clients.length === 0) {
      toast.info('No leads to export.');
      return;
    }

    const headers = ['Name', 'Phone', 'Status', 'Date', 'Location', 'Confirmed Price', 'Advance Paid'];
    const rows = clients.map((c) => {
      const statusName = typeof c.status === 'object' ? c.status.name : c.status;
      return [
        `"${c.name || ''}"`,
        `"${c.phone || ''}"`,
        `"${statusName || ''}"`,
        `"${c.date || ''}"`,
        `"${c.location || c.district || ''}"`,
        `"${c.workPrice || 0}"`,
        `"${c.advancePaid || 0}"`,
      ].join(',');
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `leads_export_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Leads exported successfully!');
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 1. Page Header: Title & Primary Actions on the same single line on mobile */}
      <div className="flex items-center justify-between gap-2 w-full">
        <div className="flex items-center gap-2 min-w-0">
          <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-gray-900 dark:text-white tracking-tight truncate">
            Leads
          </h1>
          <span className="text-xs font-bold text-gray-500 bg-gray-100 dark:bg-neutral-800 px-2.5 py-0.5 rounded-full shrink-0">
            {total > 0 ? total : clients.length}
          </span>
        </div>

        {/* Action Buttons: Export & Add Lead in the same line */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 h-8.5 sm:h-9 px-2.5 sm:px-3.5 rounded-xl border-gray-200 dark:border-neutral-800 text-gray-700 dark:text-neutral-200 font-semibold text-xs hover:bg-gray-50 dark:hover:bg-neutral-800 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-gray-500" />
            <span>Export</span>
          </Button>

          <Button
            size="sm"
            onClick={() => {
              setPreselectedStatusId(undefined);
              setAddClientOpen(true);
            }}
            className="flex items-center gap-1.5 h-8.5 sm:h-9 px-2.5 sm:px-3.5 rounded-xl bg-[#111827] hover:bg-[#1f2937] text-white font-bold text-xs shadow-xs transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Lead</span>
          </Button>
        </div>
      </div>

      {/* 2. Controls Toolbar: View Switcher (Text only) + Filters Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3 bg-white dark:bg-[#14171d] p-2.5 sm:p-3 rounded-2xl shadow-xs">
        {/* View Switcher: Text only in exact order: Board, Cards, List, Calendar, Map */}
        <div className="flex items-center bg-gray-100/90 dark:bg-neutral-800/80 p-1 rounded-xl self-start sm:self-auto overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => handleViewModeChange('kanban')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              viewMode === 'kanban'
                ? 'bg-white dark:bg-[#1a1e27] text-[#111827] dark:text-white shadow-xs'
                : 'text-gray-500 hover:text-gray-900 dark:text-neutral-400'
            }`}
          >
            Board
          </button>
          <button
            type="button"
            onClick={() => handleViewModeChange('grid')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              viewMode === 'grid'
                ? 'bg-white dark:bg-[#1a1e27] text-[#111827] dark:text-white shadow-xs'
                : 'text-gray-500 hover:text-gray-900 dark:text-neutral-400'
            }`}
          >
            Cards
          </button>
          <button
            type="button"
            onClick={() => handleViewModeChange('table')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              viewMode === 'table'
                ? 'bg-white dark:bg-[#1a1e27] text-[#111827] dark:text-white shadow-xs'
                : 'text-gray-500 hover:text-gray-900 dark:text-neutral-400'
            }`}
          >
            List
          </button>
          <button
            type="button"
            onClick={() => handleViewModeChange('calendar')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              viewMode === 'calendar'
                ? 'bg-white dark:bg-[#1a1e27] text-[#111827] dark:text-white shadow-xs'
                : 'text-gray-500 hover:text-gray-900 dark:text-neutral-400'
            }`}
          >
            Calendar
          </button>
          <button
            type="button"
            onClick={() => handleViewModeChange('map')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              viewMode === 'map'
                ? 'bg-white dark:bg-[#1a1e27] text-[#111827] dark:text-white shadow-xs'
                : 'text-gray-500 hover:text-gray-900 dark:text-neutral-400'
            }`}
          >
            Map
          </button>
        </div>

        {/* Filter & Search Bar */}
        <div className="w-full lg:max-w-xl">
          <ClientFilters
            search={search}
            onSearchChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            status={status}
            onStatusChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
            sort={sort}
            onSortChange={(v) => {
              setSort(v);
              setPage(1);
            }}
            statuses={statuses}
            paymentStatus={paymentStatus}
            onPaymentStatusChange={(p) => {
              setPaymentStatus(p);
              setPage(1);
            }}
            district={district}
            onDistrictChange={(d) => {
              setDistrict(d);
              setPage(1);
            }}
            showArchived={showArchived}
            onShowArchivedChange={(a) => {
              setShowArchived(a);
              setPage(1);
            }}
            onResetFilters={() => {
              setSearch('');
              setStatus('all');
              setPaymentStatus('all');
              setDistrict('all');
              setShowArchived(false);
              setSort('newest');
              setPage(1);
            }}
          />
        </div>
      </div>

      {/* 3. Content View */}
      {loading ? (
        <CardLoadingSkeleton count={6} />
      ) : (
        <ClientList
          clients={clients}
          total={total}
          totalPages={totalPages}
          page={page}
          statuses={statuses}
          viewMode={viewMode}
          onViewModeChange={handleViewModeChange}
          onPageChange={setPage}
          onAddClient={() => {
            setPreselectedStatusId(undefined);
            setAddClientOpen(true);
          }}
          onAddClientForStatus={handleAddClientForStatus}
          sort={sort}
          search={search}
          paymentStatus={paymentStatus}
          district={district}
        />
      )}

      {/* Quick Add Client Dialog */}
      <QuickAddClient
        open={addClientOpen}
        onOpenChange={setAddClientOpen}
        defaultStatusId={preselectedStatusId}
        onSuccess={() => {
          refetch();
        }}
      />
    </div>
  );
}
