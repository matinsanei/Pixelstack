const MOCK_SPACES = [
  { id: 1, name: "AI Builders",      members: 1240, desc: "Building with AI, sharing learnings"       },
  { id: 2, name: "Indie Hackers IR", members: 430,  desc: "Iranian indie makers & founders"           },
  { id: 3, name: "Design Systems",   members: 870,  desc: "Tokens, components, and consistency"       },
];

export default function SpacesPage() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {MOCK_SPACES.map((space) => (
        <div
          key={space.id}
          className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-5 hover:border-indigo-300 dark:hover:border-indigo-600 transition-colors cursor-pointer"
        >
          <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-900 flex items-center justify-center text-lg mb-3">
            🌐
          </div>
          <h3 className="font-semibold text-gray-900 dark:text-white">{space.name}</h3>
          <p className="text-sm text-gray-400 mt-1 mb-3">{space.desc}</p>
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-400">{space.members.toLocaleString()} members</span>
            <button className="px-3 py-1 text-xs bg-indigo-600 text-white rounded-md hover:bg-indigo-700">
              Join
            </button>
          </div>
        </div>
      ))}

      {/* Create new space card */}
      <a
        href="/platform/community/spaces/new"
        className="rounded-xl border border-dashed border-gray-300 dark:border-gray-700 p-5 flex flex-col items-center justify-center text-center hover:border-indigo-400 transition-colors cursor-pointer"
      >
        <span className="text-3xl mb-2">＋</span>
        <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Create a Space</p>
      </a>
    </div>
  );
}
