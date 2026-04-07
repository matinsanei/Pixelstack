export default function BYOMSettingsPage() {
  return (
    <div className="space-y-10 p-4 bg-[#0c0c0e] text-white min-h-screen">

      {/* Header */}
      <div className="border-b border-white/10 pb-6">
        <h2 className="text-3xl font-extrabold text-white tracking-tight">Bring Your Own Model</h2>
        <p className="text-sm text-gray-400 mt-2">
          Connect your own AI model API keys for enhanced privacy, control, and cost management.
        </p>
      </div>

      {/* Info Banner */}
      <div className="bg-[#1a1a21] border border-blue-700/40 rounded-xl p-6 backdrop-blur-md shadow-inner">
        <div className="flex gap-4 items-start">
          <span className="text-blue-400 text-xl flex-shrink-0">
            {/* Info Icon SVG */}
            <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="10"></circle>
              <path d="M12 8h.01"></path>
              <path d="M11 12h1v4h1"></path>
            </svg>
          </span>
          <div>
            <h4 className="text-base font-bold text-blue-300">Enterprise Feature</h4>
            <p className="text-sm text-gray-300 mt-1 leading-relaxed">
              Utilize your own API keys to maintain absolute control over your data and operational costs. Your credentials are securely encrypted and never shared.
            </p>
          </div>
        </div>
      </div>

      {/* OpenAI Section */}
      <section className="bg-[#1a1a21] rounded-xl border border-white/10 p-8 shadow-md">
        <div className="flex items-start justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center text-white font-extrabold text-xl shadow-lg">
              AI
            </div>
            <div>
              <h3 className="text-xl font-bold text-white">OpenAI</h3>
              <p className="text-sm text-gray-400">GPT-4, GPT-3.5-turbo, DALL-E 3</p>
            </div>
          </div>
          <span className="px-3 py-1.5 text-xs font-medium bg-green-500/20 text-green-400 rounded-full border border-green-500/30">
            Connected
          </span>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">API Key</label>
            <div className="flex gap-3">
              <input
                type="password"
                defaultValue="sk-proj-••••••••••••••••••••"
                className="flex-1 px-4 py-2.5 bg-[#0c0c0e] border border-white/15 rounded-lg text-white font-mono text-sm focus:ring-indigo-500 focus:border-indigo-500"
              />
              <button className="px-5 py-2.5 bg-white/10 text-white text-sm font-medium rounded-lg hover:bg-white/15 transition-colors duration-200">
                Update
              </button>
            </div>
          </div>

          <div className="p-4 bg-[#121216] rounded-lg border border-white/5 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-200">Default Model</p>
              <p className="text-xs text-gray-400">gpt-4-turbo-preview</p>
            </div>
            <button className="text-sm text-indigo-400 hover:underline font-medium">
              Change
            </button>
          </div>

          <button className="text-sm text-red-500 hover:underline font-medium">
            Disconnect OpenAI
          </button>
        </div>
      </section>

      {/* Anthropic Section */}
      <section className="bg-[#1a1a21] rounded-xl border border-white/10 p-8 shadow-md">
        <div className="flex items-start justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-orange-500 to-red-600 flex items-center justify-center text-white font-extrabold text-xl shadow-lg">
              A
            </div>
            <div>
              <h3 className="text-xl font-bold text-white">Anthropic</h3>
              <p className="text-sm text-gray-400">Claude 3 Opus, Sonnet, Haiku</p>
            </div>
          </div>
          <span className="px-3 py-1.5 text-xs font-medium bg-gray-700/30 text-gray-400 rounded-full border border-gray-700/50">
            Not Connected
          </span>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">API Key</label>
            <div className="flex gap-3">
              <input
                type="password"
                placeholder="sk-ant-api03-••••••••••••••••••••"
                className="flex-1 px-4 py-2.5 bg-[#0c0c0e] border border-white/15 rounded-lg text-white font-mono text-sm focus:ring-indigo-500 focus:border-indigo-500"
              />
              <button className="px-5 py-2.5 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors duration-200">
                Connect
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Google AI Section */}
      <section className="bg-[#1a1a21] rounded-xl border border-white/10 p-8 shadow-md">
        <div className="flex items-start justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-extrabold text-xl shadow-lg">
              G
            </div>
            <div>
              <h3 className="text-xl font-bold text-white">Google AI</h3>
              <p className="text-sm text-gray-400">Gemini Pro, Gemini Ultra</p>
            </div>
          </div>
          <span className="px-3 py-1.5 text-xs font-medium bg-gray-700/30 text-gray-400 rounded-full border border-gray-700/50">
            Not Connected
          </span>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">API Key</label>
            <div className="flex gap-3">
              <input
                type="password"
                placeholder="AIzaSy••••••••••••••••••••"
                className="flex-1 px-4 py-2.5 bg-[#0c0c0e] border border-white/15 rounded-lg text-white font-mono text-sm focus:ring-indigo-500 focus:border-indigo-500"
              />
              <button className="px-5 py-2.5 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors duration-200">
                Connect
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Usage Stats Section */}
      <section className="bg-[#1a1a21] rounded-xl border border-white/10 p-8 shadow-md">
        <h3 className="text-xl font-bold text-white mb-6">Usage This Month</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-5 bg-[#0c0c0e] rounded-lg border border-white/5">
            <p className="text-sm text-gray-400">Total Requests</p>
            <p className="text-3xl font-extrabold text-white mt-2">1,247</p>
          </div>
          <div className="p-5 bg-[#0c0c0e] rounded-lg border border-white/5">
            <p className="text-sm text-gray-400">Tokens Used</p>
            <p className="text-3xl font-extrabold text-white mt-2">2.4M</p>
          </div>
          <div className="p-5 bg-[#0c0c0e] rounded-lg border border-white/5">
            <p className="text-sm text-gray-400">Est. Cost</p>
            <p className="text-3xl font-extrabold text-white mt-2">$47.20</p>
          </div>
        </div>
      </section>

    </div>
  );
}
