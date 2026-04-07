export default function IdeasPage() {
  return (
    <div className="grid grid-cols-1 gap-4">
      {/* Empty State */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-dashed border-gray-300 dark:border-gray-700 p-16 text-center">
        <span className="text-4xl">🌱</span>
        <h2 className="mt-4 font-semibold text-gray-700 dark:text-gray-200">No ideas yet</h2>
        <p className="text-sm text-gray-400 dark:text-gray-500 mt-1 mb-4">
          Ideas from you and people you follow will appear here
        </p><a
          href="/platform/ideas/new"
          className="inline-block px-4 py-2 bg-indigo-600 text-white text-sm rounded-md hover:bg-indigo-700"
        >
          Create first idea
        </a>
      </div>
    </div>
  );
}
