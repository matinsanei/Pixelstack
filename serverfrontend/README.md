<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

> Note: Several features in the `Setup` view are mock-only in development mode (controlled by `REACT_APP_USE_MOCKS`). These include:
>
> - Mock certificate upload / validation
> - Mock system prerequisites & metrics
> - Mock Service Access Points & Dashboards list (click to open or copy URLs)
>
> To wire these to your real backend, implement the `/api/setup/*` endpoints on the server and set `REACT_APP_USE_MOCKS=false`.

View your app in AI Studio: https://ai.studio/apps/drive/1thc-2lxIBlJzVSOiwg2lSh8EdkxhWnCs

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`
