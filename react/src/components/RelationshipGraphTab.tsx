import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { RotateCcw } from 'lucide-react';
import {
  ChildArrangement, ComplexHierarchicalTree, ConnectionPointOrigin, ConnectorConstraints, DiagramComponent,
  DiagramTools, Inject, LineDistribution, NodeConstraints, SelectorConstraints, SnapConstraints, type ConnectorModel, type IClickEventArgs, type NodeModel,
} from '@syncfusion/ej2-react-diagrams';
import { useMemo, useRef } from 'react';
import { useMainViewModel } from '../viewmodels/MainViewModelContext';
import { useAppPalette } from './palette';

/** Contact-to-device communication map (FR-05) rendered with the Syncfusion Diagram. */
export function RelationshipGraphTab() {
  const vm = useMainViewModel();
  // The diagram paints its own background and connector lines, so they follow the theme (card surface / link colour).
  const { theme, colors } = useAppPalette();
  const DEVICE_COLOR = colors.graphDevice;
  const CONTACT_COLOR = colors.graphContact;
  const diagramRef = useRef<DiagramComponent>(null);
  const { graph } = vm;

  const { nodes, connectors } = useMemo(() => {
    const nodes: NodeModel[] = graph.Nodes.map((n) => {
      const device = n.Kind === 'Device';
      return {
        id: n.Id,
        width: 195,
        height: 40,
        constraints: (NodeConstraints.Default | NodeConstraints.ReadOnly) & ~NodeConstraints.Drag & ~NodeConstraints.Resize & ~NodeConstraints.Rotate,
        shape: { type: 'Basic', shape: 'Rectangle', cornerRadius: 4 },
        style: { fill: device ? DEVICE_COLOR : CONTACT_COLOR, strokeColor: 'transparent' },
        // Name left-aligned; contacts also get a white count pill on the right (as in the WPF node template).
        annotations: [
          {
            id: 'name',
            content: n.Name,
            width: device ? 175 : 125,
            offset: { x: 0, y: 0.5 },
            horizontalAlignment: 'Left',
            margin: { left: 10 },
            style: { color: colors.graphNodeText, fontSize: 12, bold: true, textAlign: 'Left', textOverflow: 'Ellipsis', textWrapping: 'NoWrap' },
          },
          ...(device ? [] : [{
            id: 'count',
            // The record count, right-aligned in the node's own label ink (readable on the node fill).
            content: n.RecordCount.toLocaleString('en-US'),
            width: 10 + n.RecordCount.toLocaleString('en-US').length * 6.5,
            height: 15,
            offset: { x: 1, y: 0.5 },
            horizontalAlignment: 'Right' as const,
            margin: { right: 10 },
            style: { color: colors.graphNodeText, fontSize: 11, bold: true },
          }]),
        ],
        tooltip: { content: device ? `Device: ${n.Name}` : `${n.Name}: ${n.RecordCount.toLocaleString('en-US')} records` },
      };
    });
    const connectors: ConnectorModel[] = graph.Edges.map((e) => ({
      id: `${e.Contact}|${e.Device}`,
      sourceID: e.SourceId,
      targetID: e.TargetId,
      type: 'Orthogonal',
      cornerRadius: 0,
      constraints: (ConnectorConstraints.Default | ConnectorConstraints.Tooltip) & ~ConnectorConstraints.Select & ~ConnectorConstraints.Drag,
      style: { strokeColor: colors.graphLink, strokeWidth: 1.4 },
      targetDecorator: { shape: 'None' },
      tooltip: { content: `${e.Device} - ${e.Contact}: ${e.Count.toLocaleString('en-US')} records` },
    }));
    return { nodes, connectors };
  }, [graph, colors, DEVICE_COLOR, CONTACT_COLOR]);

  /** Opens with the whole map fitted into the canvas (never magnified past 100%), so no node starts cropped. */
  const fitMap = () => setTimeout(() => {
    diagramRef.current?.fitToPage({ mode: 'Page', region: 'Content', canZoomIn: false, margin: { top: 16, bottom: 16, left: 16, right: 16 } });
  });

  const onClick = (args: IClickEventArgs) => {
    const id = (args.actualObject as NodeModel | undefined)?.id;
    if (id && graph.Nodes.some((n) => n.Id === id)) setTimeout(() => vm.onGraphNodeTapped(id)); // deferred: VM rebuilds the diagram
  };

  return (
    <div className="fv-graph-tab">
      <section className="e-card fv-panel fv-graph-toolbar">
        <div>
          <h2>Contact-to-device communication map</h2>
          <div className="fv-muted">{vm.graphHint}</div>
        </div>
        <ul className="fv-legend" aria-label="Node types">
          <li><span className="fv-dot is-device" aria-hidden="true" /> Device</li>
          <li><span className="fv-dot is-contact" aria-hidden="true" /> Contact</li>
        </ul>
        <div className="fv-toolbar-actions">
          <ButtonComponent cssClass="e-outline fv-action" title="Zoom and pan back to the fitted view" onClick={vm.resetGraphView}>
            <RotateCcw size={16} aria-hidden="true" />
            Reset view
          </ButtonComponent>
          <ButtonComponent cssClass="e-outline fv-action" disabled={!vm.hasActiveFilters} onClick={vm.clearGraphFocus}>Clear focus</ButtonComponent>
        </div>
      </section>

      <section className="e-card fv-panel fv-graph-canvas">
        {graph.Nodes.length > 0 && (
          <DiagramComponent
            // Re-created on every graph rebuild / reset so layout and fit start fresh.
            key={`${vm.graphVersion}-${vm.graphViewResetToken}-${theme}`}
            backgroundColor={colors.surface}
            id="relationshipDiagram"
            ref={diagramRef}
            width="100%"
            height="100%"
            nodes={nodes}
            connectors={connectors}
            tool={DiagramTools.ZoomPan | DiagramTools.SingleSelect}
            snapSettings={{ constraints: SnapConstraints.None }}
            selectedItems={{ constraints: SelectorConstraints.None }}
            scrollSettings={{ scrollLimit: 'Diagram' }}
            // Same layout as the WPF view: devices on the left, contacts stacked on the right, all
            // connectors routed into one shared vertical trunk; fitted to the canvas on open, never zoomed in past 100%.
            layout={{
              type: 'ComplexHierarchicalTree',
              orientation: 'LeftToRight',
              horizontalSpacing: 70,
              verticalSpacing: 14,
              horizontalAlignment: 'Center',
              verticalAlignment: 'Top',
              margin: { top: 0, left: 0 },
              connectionPointOrigin: ConnectionPointOrigin.SamePoint,
              arrangement: ChildArrangement.Linear,
            }}
            created={fitMap}
            click={onClick}
          >
            <Inject services={[ComplexHierarchicalTree, LineDistribution]} />
          </DiagramComponent>
        )}
        <div className="fv-overlay-hint">scroll = zoom  /  drag background = pan</div>
      </section>

      <section className="e-card fv-panel fv-graph-info">
        <strong>Selected node:</strong>
        <span className="fv-selection">{vm.graphSelectionInfo}</span>
      </section>
    </div>
  );
}
