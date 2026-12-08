'use client';

import React, { useState } from 'react';
import { FiServer, FiPlus, FiActivity, FiCopy, FiCheck } from 'react-icons/fi';
import { toast } from 'sonner';
import type { McpServerItem } from '../data/models';
import { DeleteButton } from '@/components/ui/delete-button';
import { CodeBlock } from '@/components/ui/code-block';

interface McpViewProps {
  isFa: boolean;
  servers: McpServerItem[];
  onAddServer: (server: Omit<McpServerItem, 'id' | 'latencyMs' | 'callsToday'>) => void;
  onToggleServer: (id: string) => void;
  onRemoveServer: (id: string) => void;
}

export default function McpView({
  isFa,
  servers,
  onAddServer,
  onToggleServer,
  onRemoveServer,
}: McpViewProps) {
  const [name, setName] = useState('');
  const [transport, setTransport] = useState<'streamable-http' | 'sse' | 'stdio'>('streamable-http');
  const [endpointOrCommand, setEndpointOrCommand] = useState('');
  const [description, setDescription] = useState('');
  const [toolsInput, setToolsInput] = useState('search_docs, query_db');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !endpointOrCommand.trim()) return;
    const tools = toolsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    onAddServer({
      name: name.trim(),
      transport,
      endpointOrCommand: endpointOrCommand.trim(),
      description:
        description.trim() ||
        (isFa ? 'سرور اختصاصی MCP متصل به گیت‌وی' : 'Custom MCP server attached to gateway'),
      tools: tools.length > 0 ? tools : ['default_tool'],
      enabled: true,
    });

    setName('');
    setEndpointOrCommand('');
    setDescription('');
    toast.success(isFa ? 'سرور MCP جدید اضافه شد' : 'MCP server added');
  };

  const mcpConfigJson = JSON.stringify(
    {
      mcpServers: Object.fromEntries(
        servers
          .filter((s) => s.enabled)
          .map((s) => [
            s.name.toLowerCase().replace(/\s+/g, '-'),
            s.transport === 'stdio'
              ? { command: s.endpointOrCommand.split(' ')[0], args: s.endpointOrCommand.split(' ').slice(1) }
              : { transport: s.transport, url: s.endpointOrCommand },
          ]),
      ),
    },
    null,
    2,
  );

  return (
    <div className="flex-1 px-4 sm:px-8 py-6">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="p-5 rounded-2xl bg-white dark:bg-[#141418] border border-black/10 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-bold text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
              <FiServer className="w-5 h-5 text-indigo-500" />
              <span>{isFa ? 'مدیریت و ساخت سرورهای MCP' : 'MCP Servers Builder & Registry'}</span>
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              {isFa
                ? 'ابزارها، دیتابیس‌ها و سرویس‌های خارجی را با پروتکل MCP به مدل‌های چت و API متصل کنید.'
                : 'Connect tools, databases, and external APIs via Model Context Protocol.'}
            </p>
          </div>
          <div className="text-xs px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-medium self-start sm:self-center">
            <span dir="ltr" className="inline-block">
              {servers.filter((s) => s.enabled).length} / {servers.length}
            </span>{' '}
            {isFa ? 'سرور فعال' : 'Active'}
          </div>
        </div>

        {/* Create New MCP Server Form */}
        <form
          onSubmit={handleSubmit}
          className="p-5 rounded-2xl bg-white dark:bg-[#141418] border border-black/10 dark:border-white/10 space-y-4"
        >
          <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {isFa ? 'افزودن / ساخت سرور MCP جدید' : 'Create / Add MCP Server'}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isFa ? 'نام سرور (مثلاً: CRM Tools)' : 'Server name (e.g. CRM Tools)'}
              className="h-10 px-3 rounded-xl bg-zinc-50 dark:bg-[#0B0B0E] border border-black/10 dark:border-white/10 text-xs text-zinc-900 dark:text-zinc-100 focus:border-indigo-500"
            />
            <select
              value={transport}
              onChange={(e) => setTransport(e.target.value as any)}
              className="h-10 px-3 rounded-xl bg-zinc-50 dark:bg-[#0B0B0E] border border-black/10 dark:border-white/10 text-xs text-zinc-900 dark:text-zinc-100 focus:border-indigo-500"
            >
              <option value="streamable-http">Streamable HTTP (Remote)</option>
              <option value="sse">SSE (Server-Sent Events)</option>
              <option value="stdio">stdio (Local CLI)</option>
            </select>
            <input
              type="text"
              dir="ltr"
              value={endpointOrCommand}
              onChange={(e) => setEndpointOrCommand(e.target.value)}
              placeholder={
                transport === 'stdio'
                  ? 'npx -y @modelcontextprotocol/server-github'
                  : 'https://mcp.artemify.cloud/custom/v1'
              }
              className="h-10 px-3 rounded-xl bg-zinc-50 dark:bg-[#0B0B0E] border border-black/10 dark:border-white/10 text-xs font-mono text-zinc-900 dark:text-zinc-100 focus:border-indigo-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={isFa ? 'توضیح کوتاه عملکرد...' : 'Short description...'}
              className="h-10 px-3 rounded-xl bg-zinc-50 dark:bg-[#0B0B0E] border border-black/10 dark:border-white/10 text-xs text-zinc-900 dark:text-zinc-100 focus:border-indigo-500"
            />
            <input
              type="text"
              dir="ltr"
              value={toolsInput}
              onChange={(e) => setToolsInput(e.target.value)}
              placeholder="tool_one, tool_two"
              className="h-10 px-3 rounded-xl bg-zinc-50 dark:bg-[#0B0B0E] border border-black/10 dark:border-white/10 text-xs font-mono text-zinc-900 dark:text-zinc-100 focus:border-indigo-500"
            />
            <button
              type="submit"
              disabled={!name.trim() || !endpointOrCommand.trim()}
              className="h-10 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-500 disabled:opacity-40 transition flex items-center justify-center gap-2"
            >
              <FiPlus className="w-4 h-4" />
              <span>{isFa ? 'ساخت و اتصال MCP' : 'Create & Attach MCP'}</span>
            </button>
          </div>
        </form>

        {/* Installed MCP Servers List */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {servers.map((srv) => (
            <div
              key={srv.id}
              className="p-5 rounded-2xl bg-white dark:bg-[#141418] border border-black/10 dark:border-white/10 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          srv.enabled ? 'bg-emerald-500' : 'bg-zinc-400'
                        }`}
                      />
                      <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                        {srv.name}
                      </h3>
                    </div>
                    <div className="text-[11px] font-mono text-zinc-400 mt-0.5 break-all" dir="ltr">
                      {srv.transport} • {srv.endpointOrCommand}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleServer(srv.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                      srv.enabled
                        ? 'bg-emerald-500/10 text-emerald-500'
                        : 'bg-zinc-200 dark:bg-white/10 text-zinc-500'
                    }`}
                  >
                    {srv.enabled ? (isFa ? 'فعال' : 'Enabled') : isFa ? 'غیرفعال' : 'Disabled'}
                  </button>
                </div>

                <p className="text-xs text-zinc-500 dark:text-zinc-400">{srv.description}</p>

                <div className="flex flex-wrap gap-1.5" dir="ltr">
                  {srv.tools.map((tool) => (
                    <span
                      key={tool}
                      className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-400"
                    >
                      {tool}()
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-black/5 dark:border-white/5 flex items-center justify-between">
                <div className="flex items-center gap-3 text-[11px] text-zinc-500" dir="ltr">
                  <span className="flex items-center gap-1">
                    <FiActivity className="w-3 h-3 text-emerald-500" />
                    {srv.latencyMs}ms
                  </span>
                  <span>{srv.callsToday} calls</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(srv.endpointOrCommand);
                      setCopiedId(srv.id);
                      toast.success(isFa ? 'آدرس کپی شد' : 'Endpoint copied');
                      setTimeout(() => setCopiedId(null), 1500);
                    }}
                    className="p-2 rounded-lg bg-zinc-100 dark:bg-white/10 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-white/15"
                  >
                    {copiedId === srv.id ? (
                      <FiCheck className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <FiCopy className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <DeleteButton onConfirm={() => onRemoveServer(srv.id)} />
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Exportable mcp.json */}
        <div className="rounded-2xl bg-[#0E0E12] border border-white/10 overflow-hidden p-4" dir="ltr">
          <CodeBlock code={mcpConfigJson} language="json" filename="mcp.json" />
        </div>
      </div>
    </div>
  );
}
