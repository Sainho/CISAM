import React, { useState, useEffect } from 'react';
import { AuthProvider } from './contexts/AuthContext';
import { Header } from './components/Header';
import { CisamForm } from './components/CisamForm';
import { RecordsList } from './components/RecordsList';
import { StatsDashboard } from './components/StatsDashboard';
import { SuccessModal } from './components/SuccessModal';
import { RecordDetailModal } from './components/RecordDetailModal';
import { ProntuarioRecord } from './types/form';
import { getRecords, saveRecord, updateRecordStatus, deleteRecord } from './utils/storage';

export default function App() {
  const [currentTab, setCurrentTab] = useState<'form' | 'records' | 'stats'>('form');
  const [records, setRecords] = useState<ProntuarioRecord[]>([]);
  const [submittedRecord, setSubmittedRecord] = useState<ProntuarioRecord | null>(null);
  const [selectedRecordForDetail, setSelectedRecordForDetail] = useState<ProntuarioRecord | null>(null);

  useEffect(() => {
    setRecords(getRecords());
  }, []);

  const handleSaveRecord = (
    data: Omit<ProntuarioRecord, 'id' | 'protocolNumber' | 'createdAt'>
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

  return (
    <AuthProvider>
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans selection:bg-sky-200">
        {/* Top Header */}
        <Header
          currentTab={currentTab}
          onSelectTab={setCurrentTab}
          recordCount={records.length}
        />

        {/* Main Content Area */}
        <main className="flex-1 pb-12">
          {currentTab === 'form' && (
            <CisamForm
              onSubmitSuccess={handleFormSuccess}
              onSaveRecord={handleSaveRecord}
            />
          )}

          {currentTab === 'records' && (
            <RecordsList
              records={records}
              onSelectRecord={(r) => setSelectedRecordForDetail(r)}
              onDeleteRecord={handleDeleteRecord}
              onNewRecord={() => setCurrentTab('form')}
            />
          )}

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
          onClose={() => setSelectedRecordForDetail(null)}
          onUpdateStatus={handleUpdateStatus}
          onRecordUpdated={handleRecordUpdated}
        />
      </div>
    </AuthProvider>
  );
}
