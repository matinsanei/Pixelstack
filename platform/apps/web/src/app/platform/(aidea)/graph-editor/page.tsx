import { GraphCanvas } from './components/GraphCanvas';
import { GraphToolbar } from './components/GraphToolbar';
import { GraphSidebar } from './components/GraphSidebar';
import { NodeEditor } from './components/NodeEditor';
import { EdgeEditor } from './components/EdgeEditor';
import { GraphExport } from './components/GraphExport';

export default function GraphEditorPage() {
  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] bg-[#0A0A0F] overflow-hidden">
      <GraphToolbar />
      
      <div className="flex flex-1 overflow-hidden">
        <GraphCanvas />
        <GraphSidebar />
      </div>

      {/* Modals */}
      <NodeEditor />
      <EdgeEditor />
      <GraphExport />
    </div>
  );
}
