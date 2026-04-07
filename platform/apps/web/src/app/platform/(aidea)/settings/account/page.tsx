export default function AccountSettingsPage() {
  return (
    <div className="space-y-10">

      {/* Header */}
      <header className="mb-4">
        <h2 className="text-3xl font-bold text-white tracking-tight">Account Settings</h2>
        <p className="text-sm text-gray-400 mt-1">
          Manage your identity, account profile, and security configurations.
        </p>
      </header>

      {/* Profile Section */}
      <section className="rounded-2xl bg-[#141419]/70 border border-white/10 p-8 shadow-[0_0_40px_rgba(0,0,0,0.25)] backdrop-blur-xl">
        <h3 className="text-lg font-semibold text-white mb-6 tracking-tight">Profile</h3>

        <div className="space-y-6">

          {/* Avatar */}
          <div className="flex items-center gap-6">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white text-2xl font-bold shadow-lg">
              JD
            </div>

            <div>
              <button className="px-4 py-2 text-sm bg-white/5 text-white rounded-md hover:bg-white/10 transition border border-white/10">
                Change Avatar
              </button>
              <p className="text-xs text-gray-500 mt-2">JPG, PNG or GIF. Max 2MB.</p>
            </div>
          </div>

          {/* Name + Username */}
          <div className="grid grid-cols-2 gap-6">
            <InputField label="Full Name" defaultValue="John Doe" />
            <InputField label="Username" defaultValue="johndoe" />
          </div>

          {/* Email */}
          <InputField label="Email" type="email" defaultValue="john@example.com" />

          {/* Bio */}
          <InputArea
            label="Bio"
            defaultValue="Product designer & creative thinker"
          />

          {/* Save */}
          <PrimaryButton text="Save Changes" />
        </div>
      </section>

      {/* Security Section */}
      <section className="rounded-2xl bg-[#141419]/70 border border-white/10 p-8 shadow-[0_0_40px_rgba(0,0,0,0.25)] backdrop-blur-xl">
        <h3 className="text-lg font-semibold text-white mb-6 tracking-tight">Security</h3>

        <div className="space-y-6">
          <InputField label="Current Password" type="password" placeholder="••••••••" />

          <div className="grid grid-cols-2 gap-6">
            <InputField label="New Password" type="password" placeholder="••••••••" />
            <InputField label="Confirm Password" type="password" placeholder="••••••••" />
          </div>

          <PrimaryButton text="Update Password" />
        </div>
      </section>

      {/* Two-Factor */}
      <section className="rounded-2xl bg-[#141419]/70 border border-white/10 p-8 shadow-[0_0_40px_rgba(0,0,0,0.25)] backdrop-blur-xl">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-semibold text-white">Two-Factor Authentication</h3>
            <p className="text-sm text-gray-400 mt-1">
              Add an additional verification layer on top of your password.
            </p>
          </div>

          <button className="px-4 py-2 bg-green-600 text-white text-sm rounded-md hover:bg-green-700 transition">
            Enable 2FA
          </button>
        </div>
      </section>

      {/* Sessions */}
      <section className="rounded-2xl bg-[#141419]/70 border border-white/10 p-8 shadow-[0_0_40px_rgba(0,0,0,0.25)] backdrop-blur-xl">
        <h3 className="text-lg font-semibold text-white mb-4 tracking-tight">Active Sessions</h3>

        <div className="space-y-3">
          {[
            { device: "Chrome on MacOS", location: "Tehran, Iran", current: true },
            { device: "Safari on iPhone", location: "Tehran, Iran", current: false },
          ].map((session, i) => (
            <div
              key={i}
              className="flex items-center justify-between p-4 rounded-xl bg-white/5 border border-white/10"
            >
              <div>
                <p className="text-sm font-medium text-white">
                  {session.device}
                  {session.current && (
                    <span className="ml-2 text-xs text-green-400">(Current)</span>
                  )}
                </p>
                <p className="text-xs text-gray-500">{session.location}</p>
              </div>

              {!session.current && (
                <button className="text-sm text-red-400 hover:underline">
                  Revoke
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Danger Zone */}
      <section className="rounded-2xl bg-red-950/20 border border-red-700/40 p-8 shadow-[0_0_40px_rgba(255,0,0,0.12)] backdrop-blur-xl">
        <h3 className="text-lg font-semibold text-red-400 mb-2 tracking-tight">Danger Zone</h3>
        <p className="text-sm text-red-300 mb-5">
          Once you delete your account, recovery will not be possible.
        </p>

        <button className="px-4 py-2 bg-red-600 text-white text-sm rounded-md hover:bg-red-700 transition">
          Delete Account
        </button>
      </section>
    </div>
  );
}


/* ---------------------------------------------
   Smaller Reusable Enterprise Components
---------------------------------------------- */

function InputField({
  label,
  defaultValue,
  type = "text",
  placeholder,
}: {
  label: string;
  defaultValue?: string;
  type?: string;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-300 mb-1">{label}</label>
      <input
        type={type}
        defaultValue={defaultValue}
        placeholder={placeholder}
        className="w-full px-3 py-2 bg-[#0e0e11] border border-white/10 rounded-md text-white focus:ring-2 focus:ring-purple-600 focus:outline-none"
      />
    </div>
  );
}

function InputArea({
  label,
  defaultValue,
}: {
  label: string;
  defaultValue?: string;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-300 mb-1">{label}</label>
      <textarea
        rows={3}
        defaultValue={defaultValue}
        className="w-full px-3 py-2 bg-[#0e0e11] border border-white/10 rounded-md text-white focus:ring-2 focus:ring-purple-600 focus:outline-none"
      />
    </div>
  );
}

function PrimaryButton({ text }: { text: string }) {
  return (
    <button className="px-4 py-2 bg-purple-600 text-white text-sm rounded-md hover:bg-purple-700 transition shadow-[0_0_15px_rgba(155,80,255,0.25)]">
      {text}
    </button>
  );
}
