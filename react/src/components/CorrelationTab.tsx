import { useMainViewModel } from '../viewmodels/MainViewModelContext';
import { EvidenceGrid } from './EvidenceGrids';

/** Master/detail correlation (FR-06): select a record, see every artifact linked to the same contact. */
export function CorrelationTab() {
  const vm = useMainViewModel();
  return (
    <div className="fv-correlation-tab">
      <section className="e-card fv-panel fv-banner">
        <strong>Select a record in the grid below - related evidence appears under it</strong>
      </section>
      <section className="e-card fv-panel fv-grid-card fv-corr-master">
        <EvidenceGrid id="correlationSourceGrid" records={vm.filteredRecords} columns="correlationSource" allowFiltering
          onSelect={(r) => vm.setCorrelationSelectedRecord(r)} />
      </section>
      <section className="e-card fv-panel fv-grid-card fv-corr-detail">
        <div className="fv-corr-summary">{vm.correlationSummary}</div>
        <EvidenceGrid id="relatedGrid" records={vm.relatedRecords} columns="related" emptyHint />
      </section>
    </div>
  );
}
