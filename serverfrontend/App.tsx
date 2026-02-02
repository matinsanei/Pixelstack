import React, { useState, useEffect, useCallback } from 'react';
import { Sidebar } from './components/Sidebar';
import { StatusIndicator } from './components/StatusIndicator';
import { WelcomePage } from './components/WelcomePage';
import { LoginPage } from './components/LoginPage';
import { VisualEditor } from './components/VisualEditor';
import { AiIcon, ContainerIcon, DatabaseIcon, LogsIcon, RequestsIcon, SecurityIcon } from './components/IconComponents';
import * as api from './services/apiClient';
import { useAuth, AuthProvider } from './components/AuthContext';
import * as gemini from './services/geminiService';
import * as dockerApi from './services/dockerApiService';
import { DockerContainer, LogEntry, ApiRequest, DatabaseStatus, SecurityEvent, LogLevel, SecurityRiskLevel } from './types';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line } from 'recharts';
import { RealTimeLogs } from './components/RealTimeLogs';

// --- Helper Components (defined outside main App component) ---

const LoadingSpinner: React.FC = () => (
    <div className="flex justify-center items-center h-full">
        <svg className="animate-spin h-8 w-8 text-primary-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
    </div>
);

const ErrorDisplay: React.FC<{ message: string }> = ({ message }) => (
    <div className="bg-gradient-danger bg-opacity-10 border-2 border-danger-500 text-danger-100 px-6 py-4 rounded-xl shadow-danger-glow animate-fade-in" role="alert">
        <div className="flex items-center">
            <svg className="w-6 h-6 mr-3" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd"/>
            </svg>
            <div>
                <strong className="font-bold text-lg">Error</strong>
                <span className="block mt-1">{message}</span>
            </div>
        </div>
    </div>
);

const PageHeader: React.FC<{ title: string; subtitle: string; children?: React.ReactNode }> = ({ title, subtitle, children }) => (
    <div className="mb-8 flex justify-between items-center animate-fade-in">
        <div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-primary-400 to-accent-400 bg-clip-text text-transparent">{title}</h1>
            <p className="text-gray-400 mt-2 text-lg">{subtitle}</p>
        </div>
        <div>{children}</div>
    </div>
);

const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
    <div className={`glass-card p-6 hover-lift transition-all duration-300 ${className}`}>
        {children}
    </div>
);

// --- Main Views ---

const DashboardView: React.FC = () => {
    const [stats, setStats] = useState({ containers: 0, errors: 0, avgResponse: 0, highRiskEvents: 0 });
    const [requestsData, setRequestsData] = useState<ApiRequest[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchData = useCallback(async () => {
        try {
            setLoading(true);
            const [containers, logs, requests, securityEvents] = await Promise.all([
                api.fetchContainers(),
                api.fetchLogs(),
                api.fetchApiRequests(),
                api.fetchSecurityEvents(),
            ]);
            
            setStats({
                containers: containers.filter(c => c.status === 'running').length,
                errors: logs.filter(l => l.level === LogLevel.ERROR).length,
                avgResponse: requests.length > 0 ? Math.round(requests.reduce((acc, r) => acc + r.responseTime, 0) / requests.length) : 0,
                highRiskEvents: securityEvents.filter(e => e.riskLevel === SecurityRiskLevel.HIGH || e.riskLevel === SecurityRiskLevel.CRITICAL).length
            });
            setRequestsData(requests.slice(0, 50).reverse());
        } catch (e) {
            setError('Failed to load dashboard data.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    if (loading) return <LoadingSpinner />;
    if (error) return <ErrorDisplay message={error} />;
    
    const chartData = requestsData.map(r => ({ name: new Date(r.timestamp).toLocaleTimeString(), ms: r.responseTime }));

    return (
        <div className="animate-fade-in">
            <PageHeader title="Dashboard" subtitle="Overview of your server's health and performance." />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                <Card className="group cursor-pointer">
                    <div className="flex items-center justify-between">
                        <div>
                            <div className="flex items-center gap-3 mb-3">
                                <div className="p-3 bg-primary-500/20 rounded-lg group-hover:bg-primary-500/30 transition-colors">
                                    <ContainerIcon className="w-6 h-6 text-primary-400" />
                                </div>
                            </div>
                            <p className="text-4xl font-bold text-white mb-1">{stats.containers}</p>
                            <p className="text-gray-400 text-sm">Running Containers</p>
                        </div>
                        <div className="w-16 h-16 bg-gradient-primary opacity-20 rounded-full blur-xl"></div>
                    </div>
                </Card>
                
                <Card className="group cursor-pointer">
                    <div className="flex items-center justify-between">
                        <div>
                            <div className="flex items-center gap-3 mb-3">
                                <div className="p-3 bg-danger-500/20 rounded-lg group-hover:bg-danger-500/30 transition-colors">
                                    <LogsIcon className="w-6 h-6 text-danger-400" />
                                </div>
                            </div>
                            <p className="text-4xl font-bold text-white mb-1">{stats.errors}</p>
                            <p className="text-gray-400 text-sm">Errors (24h)</p>
                        </div>
                        <div className="w-16 h-16 bg-gradient-danger opacity-20 rounded-full blur-xl"></div>
                    </div>
                </Card>
                
                <Card className="group cursor-pointer">
                    <div className="flex items-center justify-between">
                        <div>
                            <div className="flex items-center gap-3 mb-3">
                                <div className="p-3 bg-accent-500/20 rounded-lg group-hover:bg-accent-500/30 transition-colors">
                                    <RequestsIcon className="w-6 h-6 text-accent-400" />
                                </div>
                            </div>
                            <p className="text-4xl font-bold text-white mb-1">{stats.avgResponse} <span className="text-2xl text-gray-400">ms</span></p>
                            <p className="text-gray-400 text-sm">Avg. Response Time</p>
                        </div>
                        <div className="w-16 h-16 bg-gradient-success opacity-20 rounded-full blur-xl"></div>
                    </div>
                </Card>
                
                <Card className="group cursor-pointer">
                    <div className="flex items-center justify-between">
                        <div>
                            <div className="flex items-center gap-3 mb-3">
                                <div className="p-3 bg-warning-500/20 rounded-lg group-hover:bg-warning-500/30 transition-colors">
                                    <SecurityIcon className="w-6 h-6 text-warning-400" />
                                </div>
                            </div>
                            <p className="text-4xl font-bold text-white mb-1">{stats.highRiskEvents}</p>
                            <p className="text-gray-400 text-sm">High-Risk Events</p>
                        </div>
                        <div className="w-16 h-16 bg-gradient-warning opacity-20 rounded-full blur-xl"></div>
                    </div>
                </Card>
            </div>
            <Card>
                <h2 className="text-2xl font-bold text-white mb-6 flex items-center gap-3">
                    <div className="w-1 h-8 bg-gradient-primary rounded-full"></div>
                    Recent API Response Times
                </h2>
                <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                        <XAxis dataKey="name" stroke="#9CA3AF" style={{ fontSize: '12px' }} />
                        <YAxis stroke="#9CA3AF" style={{ fontSize: '12px' }} />
                        <YAxis stroke="#999" />
                        <Tooltip contentStyle={{ backgroundColor: '#1e1e1e', border: '1px solid #444' }}/>
                        <Legend />
                        <Line type="monotone" dataKey="ms" stroke="#007aff" strokeWidth={2} dot={false} />
                    </LineChart>
                </ResponsiveContainer>
            </Card>
        </div>
    );
};

const ContainersView: React.FC = () => {
    const [containers, setContainers] = useState<DockerContainer[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        api.fetchContainers()
            .then(setContainers)
            .catch(() => setError('Failed to fetch container data.'))
            .finally(() => setLoading(false));
    }, []);

    if (loading) return <LoadingSpinner />;
    if (error) return <ErrorDisplay message={error} />;

    return (
        <div>
            <PageHeader title="Containers" subtitle="Manage your Docker containers." />
            <Card>
                <table className="w-full text-left">
                    <thead>
                        <tr className="border-b border-gray-700">
                            <th className="p-4">Name</th>
                            <th className="p-4">Status</th>
                            <th className="p-4">Image</th>
                            <th className="p-4">CPU</th>
                            <th className="p-4">Memory</th>
                        </tr>
                    </thead>
                    <tbody>
                        {containers.map(c => (
                            <tr key={c.id} className="border-b border-gray-700 hover:bg-gray-700/50">
                                <td className="p-4 font-medium">{c.name}</td>
                                <td className="p-4"><StatusIndicator status={c.status} /></td>
                                <td className="p-4 text-gray-400">{c.image}</td>
                                <td className="p-4">{c.cpuUsage}%</td>
                                <td className="p-4">{c.memUsage}MB / {c.memLimit}MB</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </Card>
        </div>
    );
};


const LogViewer: React.FC = () => {
    const [containers, setContainers] = useState<{ name: string }[]>([]);
    const [selectedContainer, setSelectedContainer] = useState<string>('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        // Fetch real containers for live mode
        dockerApi.fetchContainers()
          .then(list => {
            const parsed = list.map(c => ({ name: c.Names }));
            setContainers(parsed);
            if (parsed.length > 0) setSelectedContainer(parsed[0].name);
            setLoading(false);
          })
          .catch((err) => {
            setError('Failed to load containers');
            setLoading(false);
          });
    }, []);

    if (loading) return <LoadingSpinner />;
    if (error) return <ErrorDisplay message={error} />;

    return (
        <div className="min-h-screen">
            <PageHeader title="Real-Time Container Logs" subtitle="Monitor live logs from Docker containers">
                <div className="flex gap-3 items-center flex-wrap">
                    <select
                        value={selectedContainer}
                        onChange={(e) => setSelectedContainer(e.target.value)}
                        className="bg-gray-700 border border-gray-600 text-white text-sm rounded-lg p-2 min-w-[200px] max-w-[300px]"
                    >
                        {containers.map((c) => (
                            <option key={c.name} value={c.name}>{c.name}</option>
                        ))}
                    </select>
                    <div className="text-xs text-gray-400 hidden sm:block">
                        {containers.length} containers available
                    </div>
                </div>
            </PageHeader>

            {selectedContainer && (
                <Card className="flex flex-col h-[calc(100vh-12rem)] min-h-[600px]">
                    <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-700 flex-wrap gap-2">
                        <div className="flex items-center gap-3 flex-wrap">
                            <div className="flex items-center gap-2">
                                <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                                <span className="text-sm text-gray-400 font-medium">Live Stream</span>
                            </div>
                            <div className="text-xs text-gray-500">
                                Container: <span className="text-white font-mono text-xs break-all">{selectedContainer}</span>
                            </div>
                        </div>
                        <div className="text-xs text-gray-500 hidden md:block">
                            Use controls in log viewer to pause/clear • Auto-scroll enabled
                        </div>
                    </div>
                    <div className="flex-1 min-h-0">
                        <RealTimeLogs containerName={selectedContainer} />
                    </div>
                </Card>
            )}
        </div>
    );
}

const ApiRequestsView: React.FC = () => {
    const [requests, setRequests] = useState<ApiRequest[]>([]);
    const [filteredRequests, setFilteredRequests] = useState<ApiRequest[]>([]);
    const [endpointFilter, setEndpointFilter] = useState('');
    const [statusCodeFilter, setStatusCodeFilter] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);

    useEffect(() => {
        api.fetchApiRequests()
            .then(setRequests)
            .catch(() => setError('Failed to load API requests.'))
            .finally(() => setLoading(false));
    }, []);

    useEffect(() => {
        const filtered = requests.filter(req => 
            req.endpoint.toLowerCase().includes(endpointFilter.toLowerCase()) &&
            req.statusCode.toString().startsWith(statusCodeFilter)
        );
        setFilteredRequests(filtered);
    }, [requests, endpointFilter, statusCodeFilter]);

    const handleAnalysis = async () => {
        setIsAnalyzing(true);
        setAiAnalysis(null);
        const analysis = await gemini.analyzeApiRequests(filteredRequests);
        setAiAnalysis(analysis);
        setIsAnalyzing(false);
    };

    const getStatusColor = (status: number) => {
        if (status >= 500) return 'bg-danger/80 text-white';
        if (status >= 400) return 'bg-warning/80 text-black';
        if (status >= 300) return 'bg-blue-500/80 text-white';
        if (status >= 200) return 'bg-accent/80 text-black';
        return 'bg-gray-600 text-white';
    };

    const getMethodColor = (method: string) => {
        switch(method) {
            case 'GET': return 'bg-green-600';
            case 'POST': return 'bg-blue-600';
            case 'PUT': return 'bg-yellow-600 text-black';
            case 'DELETE': return 'bg-red-600';
            case 'PATCH': return 'bg-purple-600';
            default: return 'bg-gray-500';
        }
    };
    
    return (
        <div>
             <PageHeader title="API Requests" subtitle="Monitor incoming API traffic.">
                <button 
                    onClick={handleAnalysis}
                    disabled={isAnalyzing || filteredRequests.length === 0}
                    className="flex items-center gap-2 bg-primary hover:bg-blue-600 text-white font-bold py-2 px-4 rounded-lg transition-colors disabled:bg-gray-600"
                >
                    <AiIcon />
                    {isAnalyzing ? 'Analyzing...' : 'Analyze with AI'}
                </button>
            </PageHeader>

            {isAnalyzing && <div className="mb-4"><LoadingSpinner /></div>}
            {aiAnalysis && (
                 <Card className="mb-8 prose prose-invert max-w-none prose-p:text-gray-300 prose-headings:text-white">
                    <h2 className="text-xl font-semibold mb-2 text-white">AI Request Analysis</h2>
                    <div dangerouslySetInnerHTML={{ __html: aiAnalysis.replace(/\n/g, '<br />') }} />
                 </Card>
            )}
            
            <Card>
                <div className="flex gap-4 mb-4">
                    <input
                        type="text"
                        placeholder="Filter by endpoint..."
                        value={endpointFilter}
                        onChange={e => setEndpointFilter(e.target.value)}
                        className="bg-gray-700 border border-gray-600 text-white text-sm rounded-lg focus:ring-primary focus:border-primary block w-full p-2.5"
                    />
                    <input
                        type="text"
                        placeholder="Filter by status code..."
                        value={statusCodeFilter}
                        onChange={e => setStatusCodeFilter(e.target.value)}
                        className="bg-gray-700 border border-gray-600 text-white text-sm rounded-lg focus:ring-primary focus:border-primary block w-48 p-2.5"
                    />
                </div>
                {loading ? <LoadingSpinner /> : error ? <ErrorDisplay message={error}/> : (
                    <div className="h-[65vh] overflow-y-auto">
                        <table className="w-full text-left">
                            <thead className="sticky top-0 bg-gray-800">
                                <tr className="border-b border-gray-700">
                                    <th className="p-4">Timestamp</th>
                                    <th className="p-4">Method</th>
                                    <th className="p-4">Endpoint</th>
                                    <th className="p-4">Status</th>
                                    <th className="p-4">IP Address</th>
                                    <th className="p-4">Response Time</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredRequests.length > 0 ? filteredRequests.map(req => (
                                    <tr key={req.id} className="border-b border-gray-700 hover:bg-gray-700/50">
                                        <td className="p-4 text-gray-400">{new Date(req.timestamp).toLocaleString()}</td>
                                        <td className="p-4"><span className={`px-2 py-1 text-xs font-bold rounded-md text-white ${getMethodColor(req.method)}`}>{req.method}</span></td>
                                        <td className="p-4 font-mono">{req.endpoint}</td>
                                        <td className="p-4"><span className={`px-2 py-1 text-xs font-bold rounded-md ${getStatusColor(req.statusCode)}`}>{req.statusCode}</span></td>
                                        <td className="p-4 text-gray-400">{req.ipAddress}</td>
                                        <td className="p-4">{req.responseTime}ms</td>
                                    </tr>
                                )) : (
                                    <tr>
                                        <td colSpan={6} className="text-center p-8 text-gray-500">No requests found for the selected filters.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>
        </div>
    );
};

const DatabaseView: React.FC = () => {
    const [dbStatus, setDbStatus] = useState<DatabaseStatus | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);

    useEffect(() => {
        api.fetchDatabaseStatus()
            .then(setDbStatus)
            .catch(() => setError('Failed to load database status.'))
            .finally(() => setLoading(false));
    }, []);
    
    const handleAnalyze = async () => {
        if (!dbStatus) return;
        setIsAnalyzing(true);
        setAiAnalysis(null);
        const analysis = await gemini.analyzeDatabaseHealth(dbStatus);
        setAiAnalysis(analysis);
        setIsAnalyzing(false);
    };

    if (loading) return <LoadingSpinner />;
    if (error) return <ErrorDisplay message={error} />;
    
    const connectionPercentage = dbStatus ? (dbStatus.connections / dbStatus.maxConnections) * 100 : 0;

    return (
        <div>
            <PageHeader title="Database Status" subtitle="Monitor the health and performance of your database.">
                <button 
                    onClick={handleAnalyze}
                    disabled={isAnalyzing || !dbStatus}
                    className="flex items-center gap-2 bg-primary hover:bg-blue-600 text-white font-bold py-2 px-4 rounded-lg transition-colors disabled:bg-gray-600"
                >
                    <AiIcon />
                    {isAnalyzing ? 'Analyzing Health...' : 'Analyze Health with AI'}
                </button>
            </PageHeader>

            {isAnalyzing && <div className="mb-4"><LoadingSpinner /></div>}
            {aiAnalysis && (
                 <Card className="mb-8 prose prose-invert max-w-none prose-p:text-gray-300 prose-headings:text-white">
                    <h2 className="text-xl font-semibold mb-2 text-white">AI Health Analysis</h2>
                    <div dangerouslySetInnerHTML={{ __html: aiAnalysis.replace(/\n/g, '<br />') }} />
                 </Card>
            )}

            {dbStatus && (
                <Card>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div>
                            <h3 className="text-lg font-semibold text-gray-400 mb-4">Details</h3>
                            <div className="space-y-4">
                                <div className="flex justify-between"><span>Name</span><span className="font-medium">{dbStatus.name}</span></div>
                                <div className="flex justify-between"><span>Version</span><span className="font-medium">{dbStatus.version}</span></div>
                                <div className="flex justify-between"><span>Uptime</span><span className="font-medium">{dbStatus.uptime}</span></div>
                                <div className="flex justify-between items-center"><span>Status</span><StatusIndicator status={dbStatus.status} /></div>
                            </div>
                        </div>
                        <div>
                             <h3 className="text-lg font-semibold text-gray-400 mb-4">Connections</h3>
                             <div className="flex justify-between font-medium text-lg">
                                <span>{dbStatus.connections}</span>
                                <span className="text-gray-400">{dbStatus.maxConnections}</span>
                             </div>
                             <div className="w-full bg-gray-700 rounded-full h-2.5 mt-2">
                                <div className="bg-primary h-2.5 rounded-full" style={{ width: `${connectionPercentage}%` }}></div>
                             </div>
                             <p className="text-right text-sm text-gray-400 mt-1">{connectionPercentage.toFixed(1)}% Used</p>
                        </div>
                    </div>
                </Card>
            )}
        </div>
    );
};

const SecurityView: React.FC = () => {
    const [events, setEvents] = useState<SecurityEvent[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    
    useEffect(() => {
        api.fetchSecurityEvents()
            .then(setEvents)
            .catch(() => setError('Failed to load security events.'))
            .finally(() => setLoading(false));
    }, []);
    
    const handleAnalysis = async () => {
        setIsAnalyzing(true);
        setAiAnalysis(null);
        const analysis = await gemini.analyzeSecurityThreats(events);
        setAiAnalysis(analysis);
        setIsAnalyzing(false);
    };

    const riskColors: { [key in SecurityRiskLevel]: string } = {
        low: 'border-l-4 border-blue-500',
        medium: 'border-l-4 border-yellow-500',
        high: 'border-l-4 border-orange-500',
        critical: 'border-l-4 border-red-500',
    };

    return (
        <div>
            <PageHeader title="Security Center" subtitle="Monitor and analyze security events.">
                <button 
                    onClick={handleAnalysis}
                    disabled={isAnalyzing}
                    className="flex items-center gap-2 bg-primary hover:bg-blue-600 text-white font-bold py-2 px-4 rounded-lg transition-colors disabled:bg-gray-600"
                >
                    <AiIcon />
                    {isAnalyzing ? 'Analyzing Threats...' : 'Analyze with AI'}
                </button>
            </PageHeader>

            {isAnalyzing && <div className="mb-4"><LoadingSpinner /></div>}
            {aiAnalysis && (
                 <Card className="mb-8 prose prose-invert max-w-none prose-p:text-gray-300 prose-headings:text-white">
                    <h2 className="text-xl font-semibold mb-2 text-white">AI Threat Analysis</h2>
                    <div dangerouslySetInnerHTML={{ __html: aiAnalysis.replace(/\n/g, '<br />') }} />
                 </Card>
            )}

            <Card>
                {loading ? <LoadingSpinner /> : error ? <ErrorDisplay message={error} /> : (
                    <div className="space-y-4 h-[70vh] overflow-y-auto pr-2">
                        {events.map(event => (
                            <div key={event.id} className={`bg-gray-700/50 p-4 rounded-lg ${riskColors[event.riskLevel]}`}>
                                <div className="flex justify-between items-center">
                                    <span className="font-bold text-lg">{event.type}</span>
                                    <span className="text-sm text-gray-400">{new Date(event.timestamp).toLocaleString()}</span>
                                </div>
                                <p className="text-gray-300 mt-1">{event.details}</p>
                                <p className="text-sm text-gray-500 mt-2">IP: {event.ipAddress} | Risk: <span className="font-semibold capitalize">{event.riskLevel}</span></p>
                            </div>
                        ))}
                    </div>
                )}
            </Card>
        </div>
    );
};


const SetupView: React.FC = () => {
    const [envFile, setEnvFile] = useState<{ filename: string; content: string } | null>(null);
    const [loadingEnv, setLoadingEnv] = useState(false);
    const [message, setMessage] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [isRestarting, setIsRestarting] = useState(false);

    const loadEnv = async () => {
        setLoadingEnv(true);
        setMessage(null);
        try {
            const ef = await api.fetchEnvFile();
            setEnvFile(ef);
        } catch (e) {
            setMessage('Failed to load env file.');
        } finally {
            setLoadingEnv(false);
        }
    };

    useEffect(() => { loadEnv(); }, []);

    const validateEnv = () => {
        if (!envFile) return;
        const lines = envFile.content.split('\n').filter(Boolean);
        const invalid = lines.some(l => !/^[A-Z0-9_]+=/.test(l));
        setMessage(invalid ? 'Validation failed: some lines are not KEY=VALUE' : 'Validation passed: all lines look OK');
    };

    const saveEnv = async () => {
        if (!envFile) return;
        setIsSaving(true);
        try {
            const res: any = await api.writeEnvFile(envFile.content);
            setMessage(res?.message || 'Saved');
        } catch (e) {
            setMessage('Failed to save env file.');
        } finally { setIsSaving(false); }
    };

    const restart = async (scope: string) => {
        if (!confirm(`Are you sure you want to restart ${scope}?`)) return;
        setIsRestarting(true);
        try {
            const res: any = await api.restartSystem(scope);
            setMessage(res?.message || 'Restart triggered.');
        } catch (e) {
            setMessage('Failed to trigger restart.');
        } finally { setIsRestarting(false); }
    };

    // Certificates
    const [certs, setCerts] = useState<Array<{ id: string; name: string; issuedTo: string; expiresAt: string; valid: boolean; content?: string }>>([]);
    const [loadingCerts, setLoadingCerts] = useState(false);
    const [uploadName, setUploadName] = useState('');
    const [uploadContent, setUploadContent] = useState('');
    const [certMessage, setCertMessage] = useState<string | null>(null);

    const loadCerts = async () => {
        setLoadingCerts(true);
        try {
            const list = await api.fetchCertificates();
            setCerts(list as any);
        } catch (e) {
            setCertMessage('Failed to load certificates.');
        } finally { setLoadingCerts(false); }
    };

    const handleUpload = async () => {
        if (!uploadName || !uploadContent) { setCertMessage('Provide name and certificate content.'); return; }
        setCertMessage(null);
        try {
            const res: any = await api.uploadCertificate(uploadName, uploadContent);
            setCertMessage(res?.message || 'Uploaded');
            await loadCerts();
            setUploadName(''); setUploadContent('');
        } catch (e) {
            setCertMessage('Upload failed.');
        }
    };

    const handleValidate = async (id: string) => {
        setCertMessage(null);
        try {
            const res: any = await api.validateCertificate(id);
            setCertMessage(res?.message || 'Validation complete.');
            await loadCerts();
        } catch (e) {
            setCertMessage('Validation failed.');
        }
    };

    useEffect(() => { loadCerts(); }, []);

    // Auth UI helper component (uses AuthContext)
    const AuthControls: React.FC = () => {
        const { isAdmin, signInAsAdmin, signOut } = useAuth();
        return (
            <div className="flex items-center gap-3">
                <div className={`text-xs px-2 py-1 rounded ${isAdmin ? 'bg-green-600 text-white' : 'bg-gray-700 text-gray-300'}`}>{isAdmin ? 'Signed in as Admin' : 'Not signed in'}</div>
                {!isAdmin ? (
                    <button onClick={signInAsAdmin} className="bg-accent text-black px-3 py-1 rounded text-sm" data-testid="signin-button">Sign in as admin (mock)</button>
                ) : (
                    <button onClick={signOut} className="bg-gray-700 text-white px-3 py-1 rounded text-sm" data-testid="signout-button">Sign out</button>
                )}
            </div>
        );
    };

    // services state
    const [services, setServices] = useState<Array<{ id: string; category: string; name: string; url: string; description: string }>>([]);
    const [loadingServices, setLoadingServices] = useState(false);
    const [serviceMsg, setServiceMsg] = useState<string | null>(null);

    const loadServiceAccessPoints = async () => {
        setLoadingServices(true);
        try {
            const list: any = await api.fetchServiceAccessPoints();
            setServices(list || []);
        } catch (e) {
            setServiceMsg('Failed to load service endpoints.');
        } finally { setLoadingServices(false); }
    };

    // Auth hook used in SetupView (top-level hook in component scope)
    const auth = useAuth();
    const isAdmin = auth.isAdmin;
    // System / monitoring state
    const [systemPrereqs, setSystemPrereqs] = useState<{ os: string; cpuCores: number; ramGB: number; storageGB: number; dockerVersion: string } | null>(null);
    const [metrics, setMetrics] = useState<{ cpuUsagePercent: number; ramUsagePercent: number; diskUsagePercent: number; loadAvg: string } | null>(null);
    const [monitoring, setMonitoring] = useState(true);

    const loadSystemPrereqs = async () => {
        try {
            const s: any = await api.fetchSystemPrereqs();
            setSystemPrereqs(s);
        } catch (e) {
            setCertMessage('Failed to load system prerequisites.');
        }
    };

    const loadSystemMetrics = async () => {
        try {
            const m: any = await api.fetchSystemMetrics();
            setMetrics(m);
        } catch (e) {
            setCertMessage('Failed to load system metrics.');
        }
    };

    useEffect(() => {
        loadSystemPrereqs();
        loadSystemMetrics();
        loadServiceAccessPoints();
        let interval: any = null;
        if (monitoring) {
            interval = setInterval(() => loadSystemMetrics(), 5000);
        }
        return () => { if (interval) clearInterval(interval); };
    }, [monitoring]);

    return (
        <div className="setup-page">
            <PageHeader title="Setup" subtitle="Validate env files, certificates, and restart services safely.">
                <div className="flex gap-2 items-center">
                    <button className="bg-primary text-white px-4 py-2 rounded" onClick={() => { loadEnv(); loadCerts(); }}>Reload</button>
                    {/* Mock auth controls */}
                    <AuthControls />
                </div>
            </PageHeader>

            {loadingEnv ? <LoadingSpinner /> : (
                <>
                    <Card className="mb-6">
                        <h2 className="text-xl font-semibold text-white mb-3">{envFile?.filename || '.env'}</h2>
                        <textarea value={envFile?.content || ''} onChange={(e) => setEnvFile({ ...(envFile || { filename: '.env', content: '' }), content: e.target.value })} rows={10} className="w-full bg-gray-800 p-3 rounded text-sm text-white" />
                        <div className="mt-3 flex gap-3">
                            <button onClick={validateEnv} className="bg-accent text-black font-bold px-4 py-2 rounded">Validate</button>
                            <button onClick={saveEnv} disabled={isSaving} className="bg-primary text-white px-4 py-2 rounded">{isSaving ? 'Saving...' : 'Save'}</button>
                        </div>
                        {message && <p className="text-sm mt-3 text-gray-300">{message}</p>}
                    </Card>

                    <Card className="mb-6">
                        <h2 className="text-xl font-semibold text-white mb-3">Certificates (Mock)</h2>
                        <p className="text-gray-400 mb-4">Upload and validate TLS/SSL certificates. This is currently mock-only and does not touch any system cert stores.</p>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                            <div>
                                <input type="text" placeholder="Certificate name (e.g. example.com)" value={uploadName} onChange={e => setUploadName(e.target.value)} className="w-full p-2 rounded bg-gray-800 text-white mb-2" />
                                <textarea rows={6} placeholder="Paste certificate content here (mock)" value={uploadContent} onChange={e => setUploadContent(e.target.value)} className="w-full p-2 rounded bg-gray-800 text-white" />
                                <div className="mt-3 flex gap-3">
                                    <button onClick={handleUpload} disabled={!isAdmin} className="bg-primary text-white px-4 py-2 rounded" data-testid="upload-button">Upload</button>
                                    <button onClick={() => { setUploadName(''); setUploadContent(''); }} className="bg-gray-700 text-white px-4 py-2 rounded">Clear</button>
                                </div>
                            </div>

                            <div>
                                <h3 className="text-lg font-semibold text-white mb-2">Installed Certificates</h3>
                                {loadingCerts ? <LoadingSpinner /> : (
                                    <div className="space-y-3">
                                        {certs.length === 0 ? <p className="text-gray-400">No certificates installed.</p> : certs.map(c => (
                                            <div key={c.id} className="p-3 rounded bg-gray-800">
                                                <div className="flex items-start justify-between gap-3">
                                                    <div>
                                                        <div className="font-semibold text-white">{c.name}</div>
                                                        <div className="text-gray-400 text-sm">Issued To: {c.issuedTo}</div>
                                                        <div className="text-gray-400 text-sm">Expires: {new Date(c.expiresAt).toLocaleDateString()}</div>
                                                    </div>
                                                    <div className="text-right">
                                                        <div className={`inline-block px-2 py-1 rounded text-xs ${c.valid ? 'bg-green-600 text-white' : 'bg-red-600 text-white'}`}>{c.valid ? 'Valid' : 'Invalid'}</div>
                                                        <div className="mt-2 flex flex-col gap-2">
                                                            <button onClick={() => handleValidate(c.id)} className="bg-accent text-black px-3 py-1 rounded text-sm">Validate</button>
                                                            <button onClick={() => { navigator.clipboard?.writeText(c.content || ''); setCertMessage('Certificate content copied to clipboard (mock).'); }} className="bg-gray-700 text-white px-3 py-1 rounded text-sm">Copy</button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        {certMessage && <p className="text-sm mt-3 text-gray-300">{certMessage}</p>}
                    </Card>

                    <Card className="mb-6">
                        <h2 className="text-xl font-semibold text-white mb-3">System Requirements</h2>
                        <p className="text-gray-400 mb-4">Check if the host meets minimum and recommended requirements.</p>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left">
                                <thead>
                                    <tr className="text-xs text-gray-400 uppercase tracking-wide border-b border-gray-700">
                                        <th className="p-3">Component</th>
                                        <th className="p-3">Minimum</th>
                                        <th className="p-3">Recommended</th>
                                        <th className="p-3">Current</th>
                                        <th className="p-3">Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {systemPrereqs && (
                                        <>
                                            <tr className="border-b border-gray-700">
                                                <td className="p-3">OS</td>
                                                <td className="p-3">Linux (Ubuntu/Debian)</td>
                                                <td className="p-3">Linux (Native)</td>
                                                <td className="p-3">{systemPrereqs.os}</td>
                                                <td className="p-3"><span className={`px-2 py-1 rounded text-sm ${systemPrereqs.os.toLowerCase().includes('linux') ? 'bg-green-600 text-white' : 'bg-red-600 text-white'}`}>{systemPrereqs.os.toLowerCase().includes('linux') ? 'OK' : 'Unsupported'}</span></td>
                                            </tr>
                                            <tr className="border-b border-gray-700">
                                                <td className="p-3">CPU Cores</td>
                                                <td className="p-3">2</td>
                                                <td className="p-3">4+</td>
                                                <td className="p-3">{systemPrereqs.cpuCores}</td>
                                                <td className="p-3">{systemPrereqs.cpuCores >= 4 ? <span className="px-2 py-1 rounded bg-green-600 text-white">Recommended</span> : systemPrereqs.cpuCores >= 2 ? <span className="px-2 py-1 rounded bg-yellow-600 text-black">Minimum</span> : <span className="px-2 py-1 rounded bg-red-600 text-white">Insufficient</span>}</td>
                                            </tr>
                                            <tr className="border-b border-gray-700">
                                                <td className="p-3">RAM</td>
                                                <td className="p-3">6 GB</td>
                                                <td className="p-3">8 GB+</td>
                                                <td className="p-3">{systemPrereqs.ramGB} GB</td>
                                                <td className="p-3">{systemPrereqs.ramGB >= 8 ? <span className="px-2 py-1 rounded bg-green-600 text-white">Recommended</span> : systemPrereqs.ramGB >= 6 ? <span className="px-2 py-1 rounded bg-yellow-600 text-black">Minimum</span> : <span className="px-2 py-1 rounded bg-red-600 text-white">Insufficient</span>}</td>
                                            </tr>
                                            <tr className="border-b border-gray-700">
                                                <td className="p-3">Storage</td>
                                                <td className="p-3">20 GB HDD</td>
                                                <td className="p-3">50 GB SSD</td>
                                                <td className="p-3">{systemPrereqs.storageGB} GB</td>
                                                <td className="p-3">{systemPrereqs.storageGB >= 50 ? <span className="px-2 py-1 rounded bg-green-600 text-white">Recommended</span> : systemPrereqs.storageGB >= 20 ? <span className="px-2 py-1 rounded bg-yellow-600 text-black">Minimum</span> : <span className="px-2 py-1 rounded bg-red-600 text-white">Insufficient</span>}</td>
                                            </tr>
                                            <tr className="border-b border-gray-700">
                                                <td className="p-3">Docker</td>
                                                <td className="p-3">v24.0+</td>
                                                <td className="p-3">Latest Stable</td>
                                                <td className="p-3">{systemPrereqs.dockerVersion}</td>
                                                <td className="p-3">{parseFloat(systemPrereqs.dockerVersion) >= 24 ? <span className="px-2 py-1 rounded bg-green-600 text-white">OK</span> : <span className="px-2 py-1 rounded bg-red-600 text-white">Update</span>}</td>
                                            </tr>
                                        </>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </Card>

                    <Card className="mb-6">
                        <h2 className="text-xl font-semibold text-white mb-3">Server Pressure</h2>
                        <p className="text-gray-400 mb-4">Real-time indicators showing current CPU, RAM and Disk usage.</p>

                        <div className="space-y-4">
                            <div>
                                <div className="flex justify-between mb-1"><div className="text-sm text-gray-300">CPU</div><div className="text-sm text-gray-300">{metrics ? `${metrics.cpuUsagePercent}%` : '—'}</div></div>
                                <div className="w-full bg-gray-700 h-3 rounded overflow-hidden">
                                    <div style={{ width: `${metrics?.cpuUsagePercent || 0}%` }} className={`h-3 ${metrics && metrics.cpuUsagePercent > 90 ? 'bg-red-600' : metrics && metrics.cpuUsagePercent > 70 ? 'bg-yellow-500' : 'bg-green-500'}`}></div>
                                </div>
                            </div>

                            <div>
                                <div className="flex justify-between mb-1"><div className="text-sm text-gray-300">RAM</div><div className="text-sm text-gray-300">{metrics ? `${metrics.ramUsagePercent}%` : '—'}</div></div>
                                <div className="w-full bg-gray-700 h-3 rounded overflow-hidden">
                                    <div style={{ width: `${metrics?.ramUsagePercent || 0}%` }} className={`h-3 ${metrics && metrics.ramUsagePercent > 90 ? 'bg-red-600' : metrics && metrics.ramUsagePercent > 70 ? 'bg-yellow-500' : 'bg-green-500'}`}></div>
                                </div>
                            </div>

                            <div>
                                <div className="flex justify-between mb-1"><div className="text-sm text-gray-300">Disk</div><div className="text-sm text-gray-300">{metrics ? `${metrics.diskUsagePercent}%` : '—'}</div></div>
                                <div className="w-full bg-gray-700 h-3 rounded overflow-hidden">
                                    <div style={{ width: `${metrics?.diskUsagePercent || 0}%` }} className={`h-3 ${metrics && metrics.diskUsagePercent > 90 ? 'bg-red-600' : metrics && metrics.diskUsagePercent > 70 ? 'bg-yellow-500' : 'bg-green-500'}`}></div>
                                </div>
                            </div>

                            <div className="flex items-center gap-3">
                                <button onClick={() => { loadSystemPrereqs(); loadSystemMetrics(); loadServiceAccessPoints(); }} className="bg-primary text-white px-4 py-2 rounded">Refresh</button>
                                <label className="text-sm text-gray-400 flex items-center gap-2"><input type="checkbox" checked={monitoring} onChange={(e) => setMonitoring(e.target.checked)} /> Live monitor</label>
                                <div className="ml-auto text-xs text-gray-400">Load Avg: {metrics?.loadAvg || '—'}</div>
                            </div>
                        </div>

                    </Card>

                    <Card className="mb-6">
                        <h2 className="text-xl font-semibold text-white mb-3">Service Access Points & Dashboards</h2>
                        <p className="text-gray-400 mb-4">Clickable service endpoints exposed by Traefik (mock data). Open in a new tab or copy the URL.</p>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left">
                                <thead>
                                    <tr className="text-xs text-gray-400 uppercase tracking-wide border-b border-gray-700">
                                        <th className="p-3">Category</th>
                                        <th className="p-3">Service</th>
                                        <th className="p-3">URL</th>
                                        <th className="p-3">Description</th>
                                        <th className="p-3">Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {loadingServices ? (
                                        <tr><td colSpan={5} className="p-6 text-center"><LoadingSpinner /></td></tr>
                                    ) : services.length === 0 ? (
                                        <tr><td colSpan={5} className="p-6 text-center text-gray-400">No service endpoints available.</td></tr>
                                    ) : services.map(s => (
                                        <tr key={s.id} className="border-b border-gray-700 hover:bg-gray-800/60 cursor-pointer">
                                            <td className="p-3 align-top text-sm text-gray-300">{s.category}</td>
                                            <td className="p-3 align-top font-semibold text-white">{s.name}</td>
                                            <td className="p-3 align-top text-sm text-blue-300 break-words max-w-[260px]">{s.url}</td>
                                            <td className="p-3 align-top text-sm text-gray-400">{s.description}</td>
                                            <td className="p-3 align-top text-sm">
                                                <div className="flex gap-2">
                                                    <button onClick={() => window.open(s.url, '_blank')} className="bg-primary text-white px-3 py-1 rounded text-sm">Open</button>
                                                    <button onClick={() => { navigator.clipboard?.writeText(s.url); setServiceMsg('URL copied to clipboard (mock).'); }} className="bg-gray-700 text-white px-3 py-1 rounded text-sm">Copy</button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {serviceMsg && <p className="text-sm mt-3 text-gray-300">{serviceMsg}</p>}
                    </Card>

                    <Card>
                        <h2 className="text-xl font-semibold text-white mb-3">System Controls</h2>
                        <p className="text-gray-400 mb-4">Restart services when configuration changes. Use with care — this will restart running containers and services.</p>
                        <div className="flex gap-3">
                            <button onClick={() => restart('all')} disabled={isRestarting || !isAdmin} className="bg-danger text-white px-4 py-2 rounded">{isRestarting ? 'Restarting...' : 'Restart All'}</button>
                            <button onClick={() => restart('backend')} disabled={isRestarting || !isAdmin} className="bg-warning text-black px-4 py-2 rounded">Restart Backend</button>
                            <button onClick={() => restart('frontend')} disabled={isRestarting || !isAdmin} className="bg-primary text-white px-4 py-2 rounded">Restart Frontend</button>
                        </div>
                        <p className="text-xs text-gray-500 mt-3">If your services do not restart, check the server logs.</p>
                    </Card>
                </>
            )}
        </div>
    );
};

// --- App Component ---

const App: React.FC = () => {
  // Persist active view in URL hash so refresh/back preserves current page
  const initialView = typeof window !== 'undefined' ? (window.location.hash.replace('#/', '').split(/[?#]/)[0] || 'dashboard') : 'dashboard';
  const [activeView, setActiveViewState] = useState(initialView);
  const [pendingRoute, setPendingRoute] = useState<string | null>(null);

  const { isAdmin } = useAuth();

  // Centralized navigation that enforces auth: if not admin, redirect to login and remember desired route
  const setActiveView = (view: string) => {
    if (!isAdmin && view !== 'login') {
      setPendingRoute(view);
      try { localStorage.setItem('pixelstack:pendingRoute', view); } catch (e) {}
      setActiveViewState('login');
      if (typeof window !== 'undefined') window.location.hash = '#/login';
      return;
    }

    setActiveViewState(view);
    try { localStorage.removeItem('pixelstack:pendingRoute'); } catch (e) {}
    if (typeof window !== 'undefined' && window.location.hash !== `#/${view}`) {
      window.location.hash = `#/${view}`;
    }
  };

  // Keep state in sync when user uses back/forward or manually changes hash
  useEffect(() => {
    const onHashChange = () => {
      const m = window.location.hash.replace('#/', '').split(/[?#]/)[0] || 'dashboard';
      setActiveViewState(m);
    };
    window.addEventListener('hashchange', onHashChange);

    // Listen for auth change events (dispatched by AuthProvider)
    const onAuthChange = () => {
      // Read pending route if any (set when redirecting to login)
      const pending = (typeof localStorage !== 'undefined' && localStorage.getItem('pixelstack:pendingRoute')) || null;
      if (isAdminStored()) {
        if (window.location.hash.replace('#/', '').split(/[?#]/)[0] === 'login') {
          if (pending) {
            window.location.hash = `#/${pending}`;
            try { localStorage.removeItem('pixelstack:pendingRoute'); } catch (e) {}
          } else {
            window.location.hash = '#/setup';
          }
        }
      }
      // force state sync
      setActiveViewState(prev => prev);
    };
    window.addEventListener('pixelstack:auth-change', onAuthChange as EventListener);

    // Ensure there's a hash present for direct links
    if (!window.location.hash) window.location.hash = `#/${initialView}`;

    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('pixelstack:auth-change', onAuthChange as EventListener);
    };
  }, []);

  // If the user becomes admin while on login, go to pendingRoute or dashboard
  useEffect(() => {
    if (isAdmin && activeView === 'login') {
      if (pendingRoute) {
        setActiveView(pendingRoute);
        setPendingRoute(null);
      } else {
        setActiveView('dashboard');
      }
    }
    // If user is not admin and is on a non-login route, force to login
    if (!isAdmin && activeView !== 'login') {
      setPendingRoute(activeView);
      setActiveView('login');
    }
  }, [isAdmin]);
  const [showWelcome, setShowWelcome] = useState(false);

  useEffect(() => {
    const hasVisited = localStorage.getItem('pixelstack-visited');
    if (!hasVisited) {
      setShowWelcome(true);
    }
  }, []);

  const handleWelcomeContinue = () => {
    setShowWelcome(false);
    localStorage.setItem('pixelstack-visited', 'true');
  };

  if (showWelcome) {
    return <WelcomePage onContinue={handleWelcomeContinue} />;
  }

  const renderView = () => {
    switch (activeView) {
      case 'dashboard':
        return <DashboardView />;
      case 'login':
        return <LoginPage onSuccess={() => { if (pendingRoute) { setActiveView(pendingRoute); setPendingRoute(null); } else { setActiveView('dashboard'); } }} />;
      case 'setup':
        return <SetupView />;
      case 'containers':
        return <ContainersView />;
      case 'logs':
        return <LogViewer />;
      case 'requests':
        return <ApiRequestsView />;
      case 'database':
        return <DatabaseView />;
      case 'security':
        return <SecurityView />;
      case 'visual-editor':
        return <VisualEditor />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <AuthProvider>
      <div className="flex min-h-screen bg-gradient-dark">
      {/* Background decorative elements */}
      <div className="fixed top-0 right-0 w-96 h-96 bg-primary-500/10 rounded-full blur-3xl opacity-30 pointer-events-none"></div>
      <div className="fixed bottom-0 left-0 w-96 h-96 bg-accent-500/10 rounded-full blur-3xl opacity-30 pointer-events-none"></div>
      
      <Sidebar activeView={activeView} setActiveView={setActiveView} />
      <main className="flex-1 ml-64 p-8 relative z-10">
        <div className="max-w-7xl mx-auto">
          {renderView()}
        </div>
      </main>
      </div>
    </AuthProvider>
  );
};

export default App;
function isAdminStored(): boolean {
    try {
        if (typeof localStorage === 'undefined') return false;
        return localStorage.getItem('pixelstack:isAdmin') === 'true';
    } catch (e) {
        return false;
    }
}

