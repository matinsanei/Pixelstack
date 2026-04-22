import React, { useState, useEffect, useMemo, FC } from 'react';
import { useDesktopStore, WindowInstance } from '../../../styles/desktopStore';
import './TaskManager.css';

// ============================================================================
// == Type Definitions
// ============================================================================
interface PerformanceWithMemory extends Performance {
  memory?: {
    totalJSHeapSize: number;
    usedJSHeapSize: number;
    jsHeapSizeLimit: number;
  };
}

interface Process extends WindowInstance {
  mockStats: {
    cpu: number;
    memory: number;
    disk: number;
    network: number;
  };
}

// ============================================================================
// == Helper: Utility Functions
// ============================================================================
const formatBytes = (bytes: number, decimals = 2): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
};

const getAppIcon = (appId: string): string => {
    const iconMap: { [key: string]: string } = {
        'code-editor': '💻',
        'shader-editor': '🎨',
        'node-logic-editor': '🧠',
        'file-manager': '🗂️',
        'component-library': '📚',
        'project-dashboard': '📈',
        'task-manager': '🛠️',
        'default': '⚙️'
    };
    return iconMap[appId] || iconMap['default'];
};


// ============================================================================
// == Component: Real-time Resource Graph (The Cool Part!)
// ============================================================================
interface ResourceGraphProps {
  label: string;
  value: number;
  unit: string;
  detail: string;
  color: string;
  dataPoints: number[];
}

const ResourceGraph: FC<ResourceGraphProps> = ({ label, value, unit, detail, color, dataPoints }) => {
    const graphId = useMemo(() => `grad-${label.replace(' ', '')}`, [label]);

    const pathData = useMemo(() => {
        const width = 100;
        const height = 40;
        if (dataPoints.length < 2) return `M 0,${height}`;
        
        const step = width / (dataPoints.length - 1);
        const points = dataPoints.map((p, i) => {
            const y = height - (p / 100) * height;
            return `${i * step},${Math.max(0, Math.min(height, y))}`;
        });

        return `M ${points[0]} L ${points.slice(1).join(' ')}`;
    }, [dataPoints]);

    const areaPathData = `${pathData} L 100,40 L 0,40 Z`;

    return (
        <div className="resource-graph-item">
            <div className="graph-header">
                <span className="graph-label">{label}</span>
                <span className="graph-detail">{detail}</span>
            </div>
            <div className="graph-display">
                <div className="graph-value">{value.toFixed(1)}<span className="graph-unit">{unit}</span></div>
                <div className="graph-svg-container">
                    <svg viewBox="0 0 100 40" preserveAspectRatio="none">
                        <defs>
                            <linearGradient id={graphId} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor={color} stopOpacity={0.4} />
                                <stop offset="100%" stopColor={color} stopOpacity={0.05} />
                            </linearGradient>
                        </defs>
                        <path d={areaPathData} fill={`url(#${graphId})`} stroke="none" />
                        <path d={pathData} fill="none" stroke={color} strokeWidth="1.5" />
                    </svg>
                </div>
            </div>
        </div>
    );
};

// ============================================================================
// == View: Performance Tab
// ============================================================================
const PerformanceView: FC = () => {
    const [history, setHistory] = useState<{ [key: string]: number[] }>({
        cpu: Array(30).fill(0),
        mem: Array(30).fill(0),
        disk: Array(30).fill(0),
        net: Array(30).fill(0),
    });
    const [stats, setStats] = useState({ cpu: 0, mem: { used: 0, total: 1 }, disk: 0, net: 0 });

    useEffect(() => {
        const intervalId = setInterval(() => {
            const newCpu = Math.min(100, 5 + Math.random() * 20 + (Math.random() > 0.9 ? 40 : 0));
            const newDisk = Math.min(100, Math.random() * 5 + (Math.random() > 0.95 ? 60 : 0));
            const newNet = Math.min(100, Math.random() * 2 + (Math.random() > 0.98 ? 30 : 0));

            let memInfo = { used: stats.mem.used, total: stats.mem.total };
            const performance_with_mem = performance as PerformanceWithMemory;
            if (performance_with_mem.memory) {
                memInfo = {
                    used: performance_with_mem.memory.usedJSHeapSize,
                    total: performance_with_mem.memory.jsHeapSizeLimit,
                };
            }
            const memPercent = (memInfo.used / memInfo.total) * 100;
            
            setStats({ cpu: newCpu, mem: memInfo, disk: newDisk, net: newNet });
            setHistory(prev => ({
                cpu: [...prev.cpu.slice(1), newCpu],
                mem: [...prev.mem.slice(1), memPercent],
                disk: [...prev.disk.slice(1), newDisk],
                net: [...prev.net.slice(1), newNet],
            }));
        }, 1200);
        return () => clearInterval(intervalId);
    }, [stats.mem.used, stats.mem.total]);

    return (
        <div className="tm-performance-view">
            <ResourceGraph 
                label="CPU"
                value={stats.cpu}
                unit="%"
                detail="Simulated Usage"
                color="#007ACC"
                dataPoints={history.cpu}
            />
            <ResourceGraph 
                label="Memory"
                value={(stats.mem.used / stats.mem.total) * 100}
                unit="%"
                detail={`${formatBytes(stats.mem.used)} / ${formatBytes(stats.mem.total)}`}
                color="#107C10"
                dataPoints={history.mem}
            />
            <ResourceGraph 
                label="Disk"
                value={stats.disk}
                unit="%"
                detail="Simulated I/O"
                color="#F2C500"
                dataPoints={history.disk}
            />
            <ResourceGraph 
                label="Network"
                value={stats.net}
                unit="Mbps"
                detail="Simulated Traffic"
                color="#8E44AD"
                dataPoints={history.net}
            />
        </div>
    );
};

// ============================================================================
// == View: Processes Tab
// ============================================================================
const ProcessesView: FC = () => {
    const windows = useDesktopStore(state => state.windows);
    const { closeWindow, focusWindow } = useDesktopStore.getState();
    const [processes, setProcesses] = useState<Process[]>([]);

    useEffect(() => {
        const intervalId = setInterval(() => {
            setProcesses(
                windows.map(win => {
                    const existing = processes.find(p => p.id === win.id);
                    // Mock data with some persistence and noise
                    const cpu = existing?.mockStats.cpu ? Math.max(0.1, existing.mockStats.cpu + (Math.random() - 0.5) * 2) : Math.random() * 5;
                    const mem = existing?.mockStats.memory || 50 + Math.random() * 150;
                    return {
                        ...win,
                        mockStats: {
                            cpu: parseFloat(cpu.toFixed(1)),
                            memory: parseFloat(mem.toFixed(1)),
                            disk: parseFloat((Math.random() > 0.8 ? Math.random() * 2 : 0).toFixed(1)),
                            network: parseFloat((Math.random() > 0.9 ? Math.random() * 0.5 : 0).toFixed(1)),
                        }
                    };
                })
            );
        }, 2000);
        return () => clearInterval(intervalId);
    }, [windows]); // Rerun if the base window list changes

    return (
        <div className="tm-processes-view">
            <div className="process-list-header">
                <span className="col-name">Name</span>
                <span className="col-status">Status</span>
                <span className="col-cpu">CPU</span>
                <span className="col-mem">Memory</span>
                <span className="col-disk">Disk</span>
                <span className="col-net">Network</span>
            </div>
            <div className="process-list-body">
                {processes.length > 0 ? processes.map(proc => (
                    <div key={proc.id} className={`process-item ${proc.isFocused ? 'focused' : ''}`} onClick={() => focusWindow(proc.id)}>
                        <div className="col-name">
                            <span className="app-icon">{getAppIcon(proc.appId)}</span>
                            {proc.title}
                        </div>
                        <div className="col-status"><span className="status-badge">Running</span></div>
                        <div className="col-cpu">{proc.mockStats.cpu.toFixed(1)} %</div>
                        <div className="col-mem">{proc.mockStats.memory.toFixed(1)} MB</div>
                        <div className="col-disk">{proc.mockStats.disk.toFixed(1)} MB/s</div>
                        <div className="col-net">{proc.mockStats.network.toFixed(1)} Mbps</div>
                        <div className="process-item-actions">
                            <button onClick={(e) => { e.stopPropagation(); closeWindow(proc.id); }} className="end-task-btn">End task</button>
                        </div>
                    </div>
                )) : (
                    <div className="no-processes">No running user applications.</div>
                )}
            </div>
        </div>
    );
};

// ============================================================================
// == Main Component: TaskManager
// ============================================================================
const TaskManager: FC = () => {
    const [activeTab, setActiveTab] = useState<'processes' | 'performance'>('performance');

    return (
        <div className="task-manager-shell">
            <nav className="tm-nav">
                <button 
                    className={`tm-nav-btn ${activeTab === 'processes' ? 'active' : ''}`}
                    onClick={() => setActiveTab('processes')}>
                    Processes
                </button>
                <button 
                    className={`tm-nav-btn ${activeTab === 'performance' ? 'active' : ''}`}
                    onClick={() => setActiveTab('performance')}>
                    Performance
                </button>
            </nav>
            <main className="tm-content">
                {activeTab === 'processes' && <ProcessesView />}
                {activeTab === 'performance' && <PerformanceView />}
            </main>
        </div>
    );
};

export default TaskManager;
