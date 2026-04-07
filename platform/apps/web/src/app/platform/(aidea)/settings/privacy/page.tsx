export default function PrivacySettingsPage() {
  // Consistent dark minimal colors
  const titleColorClass = "text-white";
  const sectionBgClass = "bg-[#141419] border border-white/10 rounded-lg"; // Sidebar-like background for sections
  const sectionHeaderClass = "text-lg font-semibold text-gray-300 dark:text-gray-300";
  const descriptionColorClass = "text-sm text-gray-400 dark:text-gray-500";
  const primaryTextColorClass = "text-gray-200 dark:text-gray-200";
  const secondaryTextColorClass = "text-gray-400 dark:text-gray-500";
  const switchTrackClass = "w-11 h-6 rounded-full peer-focus:ring-2 peer-focus:ring-blue-400/50 dark:peer-focus:ring-blue-500/40 peer dark:bg-[#2c2c35]";
  const switchThumbClass = "after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-full peer-checked:after:bg-blue-500 peer-checked:after:border-blue-500";
  const indigoButtonClass = "px-4 py-2 text-sm rounded-md bg-indigo-600 text-white hover:bg-indigo-700 transition-colors duration-200";
  const redButtonClass = "px-4 py-2 text-sm rounded-md bg-red-600 text-white hover:bg-red-700 transition-colors duration-200";
  const sectionDividerClass = "border-t border-gray-700 pt-4"; // For spacing and separation within sections

  return (
    <div className="space-y-10"> {/* Increased space between sections */}
      
      {/* Header */}
      <div>
        <h2 className={`text-3xl font-extrabold ${titleColorClass} tracking-tight`}>Privacy & Data Management</h2>
        <p className={`${descriptionColorClass} mt-2`}>
          Master your privacy settings and data sharing preferences with granular control.
        </p>
      </div>

      {/* Profile Visibility */}
      <section className={`${sectionBgClass} p-8`}> {/* Increased padding */}
        <h3 className={`${sectionHeaderClass} mb-5`}>Profile Visibility</h3> {/* Larger header */}
        
        <div className="space-y-6"> {/* Increased spacing */}
          <div className="flex items-center justify-between"> {/* Centered items */}
            <div>
              <p className={`text-base font-medium ${primaryTextColorClass}`}>Public Profile</p> {/* Larger text */}
              <p className={`${secondaryTextColorClass} mt-1.5`}> {/* Adjusted spacing */}
                Determine who can view your profile and the ideas you share.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" defaultChecked className="sr-only peer" />
              <div className={`w-14 h-7 ${switchTrackClass} dark:bg-[#2c2c35] ${switchThumbClass} peer-checked:bg-indigo-600`}></div>
            </label>
          </div>

          <hr className="border-gray-700" /> {/* Subtle Divider */}

          <div className="flex items-center justify-between">
            <div>
              <p className={`text-base font-medium ${primaryTextColorClass}`}>Show Email Address</p>
              <p className={`${secondaryTextColorClass} mt-1.5`}>
                Choose whether to publicly display your email address on your profile.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" className="sr-only peer" />
              <div className={`w-14 h-7 ${switchTrackClass} dark:bg-[#2c2c35] ${switchThumbClass} peer-checked:bg-indigo-600`}></div>
            </label>
          </div>

          <hr className="border-gray-700" />

          <div className="flex items-center justify-between">
            <div>
              <p className={`text-base font-medium ${primaryTextColorClass}`}>
                Enable Idea Indexing
              </p>
              <p className={`${secondaryTextColorClass} mt-1.5`}>
                Allow your public ideas to be discoverable in search results and feeds.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" defaultChecked className="sr-only peer" />
              <div className={`w-14 h-7 ${switchTrackClass} dark:bg-[#2c2c35] ${switchThumbClass} peer-checked:bg-indigo-600`}></div>
            </label>
          </div>
        </div>
      </section>

      {/* Data Controls */}
      <section className={`${sectionBgClass} p-8`}>
        <h3 className={`${sectionHeaderClass} mb-5`}>
          Data & AI Controls
        </h3>

        <div className="space-y-6">

          <div className="flex items-center justify-between">
            <div>
              <p className={`text-base font-medium ${primaryTextColorClass}`}>
                AI Training Contribution
              </p>
              <p className={`${secondaryTextColorClass} mt-1.5`}>
                Opt-in to allow anonymized data usage for improving our AI models.
              </p>
            </div>

            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" className="sr-only peer" />
              <div className={`w-14 h-7 ${switchTrackClass} dark:bg-[#2c2c35] ${switchThumbClass} peer-checked:bg-indigo-600`}></div>
            </label>
          </div>

          <hr className="border-gray-700" />

          <div className="flex items-center justify-between">
            <div>
              <p className={`text-base font-medium ${primaryTextColorClass}`}>
                Anonymous Analytics
              </p>
              <p className={`${secondaryTextColorClass} mt-1.5`}>
                Help us enhance your experience by sharing anonymous usage statistics.
              </p>
            </div>

            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" defaultChecked className="sr-only peer" />
              <div className={`w-14 h-7 ${switchTrackClass} dark:bg-[#2c2c35] ${switchThumbClass} peer-checked:bg-indigo-600`}></div>
            </label>
          </div>

        </div>
      </section>

      {/* Data Export */}
      <section className={`${sectionBgClass} p-8`}>
        <h3 className={`${sectionHeaderClass} mb-3`}>
          Export Your Data Archive
        </h3>

        <p className={`${secondaryTextColorClass} mb-5`}>
          Request a comprehensive archive of all your ideas, workspaces, and activity logs.
        </p>

        <button className={indigoButtonClass}>
          Request Data Export
        </button>
      </section>

      {/* Data Deletion */}
      <section className="border border-red-700/30 bg-red-50/5 dark:bg-red-900/15 rounded-lg p-8"> {/* Red accents for danger zone */}
        <h3 className={`text-lg font-semibold text-red-500 dark:text-red-400 mb-3`}>
          Permanent Account Deletion
        </h3>

        <p className="text-sm text-red-500/80 dark:text-red-400/80 mb-5">
          This action is irreversible. All your content and account data will be permanently erased.
        </p>

        <button className={`${redButtonClass} border border-red-600 hover:bg-red-700`}>
          Delete My Account & Data
        </button>
      </section>
    </div>
  );
}
