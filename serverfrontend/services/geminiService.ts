
import { GoogleGenAI } from "@google/genai";
import { LogEntry, SecurityEvent, DatabaseStatus, ApiRequest } from '../types';

// Lazy client getter to avoid throwing in browser when key is missing
const getAiClient = () => {
    const key = (process.env.API_KEY as string) || '';
    if (!key) {
        console.warn("API_KEY environment variable not set. AI features will be disabled.");
        return null;
    }
    try {
        return new GoogleGenAI({ apiKey: key });
    } catch (e) {
        console.warn("Failed to initialize GoogleGenAI client:", e);
        return null;
    }
};

const generateContent = async (prompt: string): Promise<string> => {
    const ai = getAiClient();
    if (!ai) return "AI analysis is disabled. Please configure the API_KEY environment variable.";
    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
        });
        return response.text;
    } catch (error) {
        console.error("Error calling Gemini API:", error);
        return "An error occurred while analyzing the data with AI. Please check the console for details.";
    }
};

export const summarizeLogs = async (logs: LogEntry[]): Promise<string> => {
    const logMessages = logs
        .filter(log => log.level === 'error' || log.level === 'warn')
        .map(log => `[${log.timestamp}] [${log.level.toUpperCase()}] ${log.service}: ${log.message}`)
        .join('\n');

    if (!logMessages) {
        return "No warning or error logs to analyze.";
    }

    const prompt = `
        You are a senior DevOps engineer. Analyze the following server logs and provide a concise, actionable summary.
        Focus on identifying root causes, patterns of failure, and suggest concrete steps for mitigation.
        Format your response in Markdown.

        Logs:
        ${logMessages}
    `;

    return generateContent(prompt);
};

export const analyzeSecurityThreats = async (events: SecurityEvent[]): Promise<string> => {
    const eventDetails = events
        .map(event => `[${event.timestamp}] [${event.riskLevel.toUpperCase()}] ${event.type} from ${event.ipAddress}: ${event.details}`)
        .join('\n');

    if (!eventDetails) {
        return "No security events to analyze.";
    }

    const prompt = `
        You are a cybersecurity expert. Analyze the following security events from a web server.
        Identify potential attack vectors, correlated activities, and the overall threat level.
        Provide a prioritized list of recommendations to enhance security.
        Format your response in Markdown.

        Security Events:
        ${eventDetails}
    `;

    return generateContent(prompt);
};

export const analyzeDatabaseHealth = async (dbStatus: DatabaseStatus): Promise<string> => {
    const prompt = `
        You are an expert PostgreSQL Database Administrator. Analyze the following database status report.
        Pay close attention to the connection count relative to the maximum allowed connections (${dbStatus.connections}/${dbStatus.maxConnections}).
        Provide a concise summary of the database's health and offer actionable recommendations for performance tuning, connection pool management, security, or preventative maintenance.
        Format the response in Markdown.

        Database Status:
        - Name: ${dbStatus.name} ${dbStatus.version}
        - Status: ${dbStatus.status}
        - Current Connections: ${dbStatus.connections}
        - Maximum Connections: ${dbStatus.maxConnections}
        - Uptime: ${dbStatus.uptime}
    `;

    return generateContent(prompt);
};

export const analyzeApiRequests = async (requests: ApiRequest[]): Promise<string> => {
    if (requests.length === 0) {
        return "No API requests to analyze.";
    }

    const requestDetails = requests
        .map(req => `${req.method} ${req.endpoint} - ${req.statusCode} (${req.responseTime}ms) from ${req.ipAddress}`)
        .join('\n');

    const prompt = `
        You are a Senior Site Reliability Engineer (SRE). Analyze the following list of API requests.
        Identify key patterns, performance bottlenecks, and potential issues. Specifically, look for:
        - Endpoints with unusually high response times.
        - Frequent error status codes (4xx or 5xx) and the endpoints they affect.
        - Any single IP address making an excessive number of requests or generating many errors.
        - General traffic patterns or anomalies.
        
        Provide a concise, actionable summary of your findings in Markdown format.

        API Requests:
        ${requestDetails}
    `;

    return generateContent(prompt);
};
