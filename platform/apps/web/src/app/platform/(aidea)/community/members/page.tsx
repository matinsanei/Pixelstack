const MOCK_MEMBERS = [
  { id: 1, name: "Sara K.",   handle: "@sara_k",   role: "Founder",    avatar: "SK" },
  { id: 2, name: "Ali M.",    handle: "@ali_m",    role: "Designer",   avatar: "AM" },
  { id: 3, name: "Nora P.",   handle: "@nora_p",   role: "Engineer",   avatar: "NP" },
  { id: 4, name: "Dani R.",   handle: "@dani_r",   role: "Researcher", avatar: "DR" },
];

export default function MembersPage() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {MOCK_MEMBERS.map((m) => (
        <div
          key={m.id}
          className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-4 flex items-center gap-4 hover:border-indigo-300 dark:hover:border-indigo-600 transition-colors"
        >
          <div className="w-10 h-10 rounded-full bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center text-sm font-semibold text-indigo-600 dark:text-indigo-300 shrink-0">
            {m.avatar}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-medium text-gray-900 dark:text-white text-sm">{m.name}</p>
            <p className="text-xs text-gray-400">{m.handle} · {m.role}</p>
          </div>
          <button className="px-3 py-1 text-xs border border-gray-200 dark:border-gray-700 rounded-md text-gray-600 dark:text-gray-400 hover:border-indigo-400 hover:text-indigo-500 transition-colors shrink-0">
            Follow
          </button>
        </div>
      ))}
    </div>
  );
}
