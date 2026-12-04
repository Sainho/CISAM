import React, { useState, useEffect } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { Header } from './components/Header';
import { CisamForm } from './components/CisamForm';
import { RecordsList } from './components/RecordsList';
import { RecordsAccessGate } from './components/RecordsAccessGate';
import { StatsDashboard } from './components/StatsDashboard';
import { SuccessModal } from './components/SuccessModal';
import { RecordDetailModal } from './components/RecordDetailModal';
import { ChiefPasswordSetup } from './components/ChiefPasswordSetup';
import { ProntuarioRecord } from './types/form';
import { getRecords, saveRecord, updateRecordStatus, deleteRecord } from './utils/storage';
import { ChiefSession, CHIEF_ROLE } from './services/chiefAuth';

export default function App() {
  const [currentTab, setCurrentTab] = useState<'form' | 'records' | 'stats'>('form');
  const [records, setRecords] = useState<ProntuarioRecord[]>([]);
  const [submittedRecord, setSubmittedRecord] = useState<ProntuarioRecord | null>(null);
  const [selectedRecordForDetail, setSelectedRecordForDetail] = useState<ProntuarioRecord | null>(null);
  const [chiefSession, setChiefSession] = useState<ChiefSession | null>(null);
  const [passwordSetupToken, setPasswordSetupToken] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('definir-senha')?.trim();
    return token || null;
  });

  useEffect(() => {
    setRecords(getRecords());
  }, []);

  // Remove o token da barra de endereços após leitura para não permanecer no histórico do navegador
  useEffect(() => {
    if (!passwordSetupToken) return;
    const url = new URL(window.location.href);
    if (url.searchParams.has('definir-senha')) {
      url.searchParams.delete('definir-senha');
      const cleanUrl = `${url.pathname}${url.search}${url.hash}`;
      window.history.replaceState({}, document.title, cleanUrl);
    }
  }, [passwordSetupToken]);

  const isChiefAuthorized = Boolean(chiefSession && Date.now() < chiefSession.expiresAt);

  const handleChiefLock = () => {
    setChiefSession(null);
    setSelectedRecordForDetail(null);
  };

  const handleSaveRecord = (
    data: Omit<ProntuarioRecord, 'id' | 'protocolNumber' | 'createdAt'> & {
      protocolNumber?: string;
    }
  ): ProntuarioRecord => {
    const saved = saveRecord(data);
    setRecords((prev) => [saved, ...prev]);
    return saved;
  };

  const handleFormSuccess = (record: ProntuarioRecord) => {
    setSubmittedRecord(record);
  };

  const handleUpdateStatus = (id: string, status: ProntuarioRecord['status']) => {
    const updated = updateRecordStatus(id, status);
    setRecords(updated);
    if (selectedRecordForDetail && selectedRecordForDetail.id === id) {
      setSelectedRecordForDetail({ ...selectedRecordForDetail, status });
    }
  };

  const handleRecordUpdated = (updatedRecord: ProntuarioRecord) => {
    setRecords((prev) => prev.map((r) => (r.id === updatedRecord.id ? updatedRecord : r)));
    if (selectedRecordForDetail && selectedRecordForDetail.id === updatedRecord.id) {
      setSelectedRecordForDetail(updatedRecord);
    }
  };

  const handleDeleteRecord = (id: string) => {
    const updated = deleteRecord(id);
    setRecords(updated);
    if (selectedRecordForDetail && selectedRecordForDetail.id === id) {
      setSelectedRecordForDetail(null);
    }
  };

  const handlePrintSlipFromSuccess = (record: ProntuarioRecord) => {
    setSubmittedRecord(null);
    setSelectedRecordForDetail(record);
    setTimeout(() => {
      window.print();
    }, 300);
  };

  if (passwordSetupToken) {
    return (
      <ChiefPasswordSetup
        token={passwordSetupToken}
        onBackToApp={() => setPasswordSetupToken(null)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans selection:bg-sky-200">
        {/* Top Header */}
        <Header
          currentTab={currentTab}
          onSelectTab={setCurrentTab}
          recordCount={records.length}
          isChiefAuthenticated={isChiefAuthorized}
        />

        {/* Main Content Area */}
        <main className="flex-1 pb-12 print:pb-0">
          {currentTab === 'form' && (
            <CisamForm
              onSubmitSuccess={handleFormSuccess}
              onSaveRecord={handleSaveRecord}
            />
          )}

          {currentTab === 'records' &&
            (isChiefAuthorized ? (
              <>
                <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 print:hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-lg bg-emerald-50 border border-emerald-200/80 text-xs text-emerald-900">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                      <span>
                        Acesso LGPD autorizado — <strong>{CHIEF_ROLE}</strong>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleChiefLock}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-emerald-900 bg-white border border-emerald-200 hover:bg-emerald-100 rounded-md transition-colors cursor-pointer"
                    >
                      <Lock className="w-3 h-3" />
                      <span>Bloquear acesso</span>
                    </button>
                  </div>
                </div>
                <RecordsList
                  records={records}
                  onSelectRecord={(r) => setSelectedRecordForDetail(r)}
                  onDeleteRecord={handleDeleteRecord}
                  onNewRecord={() => setCurrentTab('form')}
                />
              </>
            ) : (
              <RecordsAccessGate
                onAuthenticated={setChiefSession}
                onBackToForm={() => setCurrentTab('form')}
              />
            ))}

          {currentTab === 'stats' && (
            <StatsDashboard
              records={records}
              onNavigateToRecords={() => setCurrentTab('records')}
              onNavigateToForm={() => setCurrentTab('form')}
            />
          )}
        </main>

        {/* Success Modal after Submission */}
        <SuccessModal
          record={submittedRecord}
          onClose={() => setSubmittedRecord(null)}
          onNewRecord={() => setSubmittedRecord(null)}
          onViewRecords={() => {
            setSubmittedRecord(null);
            setCurrentTab('records');
          }}
          onPrintSlip={handlePrintSlipFromSuccess}
        />

        {/* Record Detail Modal with Printable Layout */}
        <RecordDetailModal
          record={selectedRecordForDetail}
          chiefSession={chiefSession}
          onChiefAuthenticated={setChiefSession}
          onChiefLock={handleChiefLock}
          onClose={() => setSelectedRecordForDetail(null)}
          onUpdateStatus={handleUpdateStatus}
          onRecordUpdated={handleRecordUpdated}
        />
      </div>
  );
}
