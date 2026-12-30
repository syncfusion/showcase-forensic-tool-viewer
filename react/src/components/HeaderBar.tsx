import { DropDownListComponent } from '@syncfusion/ej2-react-dropdowns';
import { TextBoxComponent } from '@syncfusion/ej2-react-inputs';
import { useMainViewModel } from '../viewmodels/MainViewModelContext';
import { FilterBar, FilterField, type FilterChip } from './FilterBar';

const DRILL_LABEL = { EvidenceType: 'Type', Application: 'App', Counterparty: 'Contact' } as const;

/** Shared filter bar (FR-10): the header dropdowns, search, and the filters set from charts, the graph and the heatmap. */
export function HeaderBar() {
  const vm = useMainViewModel();
  const chips: FilterChip[] = [];
  if (vm.drillSource && vm.drillValue !== null)
    chips.push({ label: DRILL_LABEL[vm.drillSource], value: vm.drillValue, onRemove: vm.clearDrillFilter });
  if (vm.timelineStart) chips.push({ label: 'Date', value: vm.timelineText(), onRemove: vm.clearTimelineFilter });

  return (
    <div className="fv-header">
      <FilterBar title="Case filters" note={vm.statusText} canReset={vm.hasActiveFilters} onReset={vm.clearAllFilters} chips={chips}>
        <FilterField label="Type" htmlFor="cboType">
          <DropDownListComponent id="cboType" popupWidth={180} dataSource={vm.evidenceTypes} value={vm.selectedEvidenceType}
            change={(e) => vm.setEvidenceType(e.value as string)} />
        </FilterField>
        <FilterField label="App" htmlFor="cboApp">
          <DropDownListComponent id="cboApp" popupWidth={180} dataSource={vm.applications} value={vm.selectedApplication}
            change={(e) => vm.setApplication(e.value as string)} />
        </FilterField>
        <FilterField label="Device" htmlFor="cboDevice">
          <DropDownListComponent id="cboDevice" popupWidth={220} dataSource={vm.devices} value={vm.selectedDevice}
            change={(e) => vm.setDevice(e.value as string)} />
        </FilterField>
        <FilterField label="Search" size="wide" htmlFor="txtSearch">
          <TextBoxComponent id="txtSearch" placeholder="Content, counterparty or device" showClearButton
            aria-label="Search content, counterparty or device" value={vm.freeTextSearch}
            input={(e) => vm.setFreeTextSearch(e.value)} change={(e) => vm.setFreeTextSearch(e.value ?? '')} />
        </FilterField>
      </FilterBar>
    </div>
  );
}
