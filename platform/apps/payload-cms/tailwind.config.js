/** @type {import('tailwindcss').Config} */
module.exports = {
    // Scoped build: only classes used inside src/admin-views are generated,
    // and every utility is scoped under #admin-vip-embed so Payload's own
    // admin styles are never affected (preflight disabled for the same reason).
    content: ['./src/admin-views/**/*.{js,jsx,ts,tsx}'],
    darkMode: 'class',
    important: '#admin-vip-embed',
    corePlugins: {
        preflight: false,
    },
    theme: {
        extend: {},
    },
    plugins: [],
}
