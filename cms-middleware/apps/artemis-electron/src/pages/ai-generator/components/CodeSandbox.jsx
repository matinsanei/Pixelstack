import React from 'react';
import { Code } from 'lucide-react';

export default function CodeSandbox({ code }) {
  return (
    <div className="hidden lg:flex lg:col-span-3 flex-col min-h-0">
      <div className="bg-white/[0.02] backdrop-blur-2xl border border-purple-500/20 rounded-2xl p-4 h-full flex flex-col">
        <div className="flex items-center gap-2 mb-3">
          <Code className="w-4 h-4 text-purple-400" />
          <span className="text-sm font-semibold text-white/80">Live Preview</span>
        </div>
        <div className="flex-1 bg-black/40 rounded-lg border border-white/5 flex items-center justify-center text-white/40 text-sm">
          {code ? (
            <iframe
              title="sandbox"
              srcDoc={code}
              className="w-full h-full rounded-lg"
              sandbox="allow-scripts"
            />
          ) : (
            <div className="text-center">
              <Code className="w-10 h-10 mx-auto mb-2 opacity-30" />
              <p>Generated component will appear here</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}