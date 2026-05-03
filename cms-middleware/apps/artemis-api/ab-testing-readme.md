## 📘 Understanding A/B Testing in Artemis – How It Works & How to Use It

**English – Full Explanation with Examples**

You’ve built a working A/B testing system, but you’re asking a fundamental question:  
> *Does the plugin need to support A/B testing, or does A/B testing only happen inside the plugin?*

The short answer: **The plugin does NOT need to know anything about A/B testing.**  
The A/B test lives *outside* the plugin, in the Artemis core, and controls which variant of the plugin is shown to each user.  
The plugin only receives the variant ID (e.g., `"A"` or `"B"`) as part of its normal configuration.

Let me explain step by step.

---

## 1. What A/B Testing Actually Does (In Simple Terms)

A/B testing is a **traffic splitter**.  
You have one plugin (e.g., `welcome-banner`) but you want to test two different versions of its content or behaviour.  
Instead of installing two different plugins, you create one **A/B test** that tells Artemis:

- **Who sees which variant** – based on a user ID hash.
- **How traffic is split** – e.g., 50% get variant A, 50% get variant B.
- **What to track** – impressions (views) and conversions (clicks, signups, etc.).

The test runs **independently** of the plugin. The plugin just receives `variantId` and changes its appearance/behaviour accordingly.

---

## 2. How the Artemis A/B Test Works Under the Hood

When you create an A/B test using the API or the UI, the system:

1. **Stores the test definition** – which plugin, which project, variants, traffic split.
2. **Exposes an endpoint** to resolve the variant for a given user:  
   `GET /api/ab-tests/resolve?testId=...&userId=...` → returns `"A"` or `"B"`.
3. **Records statistics** – every time a plugin calls `track` (impression/conversion), the numbers are stored.

The plugin itself never knows about the test ID. It just asks: “What variant should I show for this user?” and the answer comes from the Artemis API.

---

## 3. Example: Converting a Static Plugin into an A/B Test

Let’s use your `welcome-banner` plugin. Originally it has a fixed configuration:

```js
export default function WelcomeBanner({ title, backgroundColor }) {
  return React.createElement('div', { style: { backgroundColor } }, title);
}
```

To make it A/B‑testable, you modify its component **once** to read the variant from the API:

```js
import { useEffect, useState } from 'react';

export default function WelcomeBanner({ title, testId, userId }) {
  const [variant, setVariant] = useState(null);

  useEffect(() => {
    fetch(`/api/ab-tests/resolve?testId=${testId}&userId=${userId}`)
      .then(res => res.json())
      .then(data => setVariant(data.variantId));
  }, []);

  if (!variant) return null; // or loading spinner

  const styles = {
    backgroundColor: variant === 'A' ? '#2563eb' : '#16a34a',
    // rest of styles
  };

  return React.createElement('div', { style: styles }, title);
}
```

Now, the same plugin can show a **blue banner** for variant A and a **green banner** for variant B, without installing a second plugin.

---

## 4. What About Instances? Why `variant` Field in Component Vault?

You asked about the `variant` field when creating an **instance** in Component Vault.  
That field is **NOT** the same as A/B testing. It’s a manual label for distinguishing different configurations of the same plugin.

- **A/B test** → automatic, deterministic, based on user ID, tracks statistics.
- **Instance variant** → manual, static (e.g., you create instance A for one website and instance B for another).

They serve different purposes. For automated conversion optimization, use the A/B testing framework.

---

## 5. Benefits of This Architecture

| Benefit | Description |
|---------|-------------|
| **No plugin changes needed for test creation** | A/B tests are created in the dashboard, not in code. |
| **Single plugin, multiple variants** | One plugin can power dozens of tests (different colours, texts, etc.). |
| **Persistent user assignment** | FNV‑1a hash ensures the same user always sees the same variant. |
| **Real‑time stats** | Impressions and conversions are logged immediately. |
| **Dashboard‑friendly** | You can start/stop tests, see winners, export reports. |

---

## 6. How to Use A/B Testing in Your Workflow

1. **Write a plugin** that can accept a `variantId` prop (or fetch it from the resolve endpoint).
2. **Deploy the plugin** (install it in Artemis).
3. **Create an A/B test** from the UI or API:
   - Choose the plugin.
   - Define two or more variants (A, B, C…).
   - Set traffic split (e.g., 50/50).
   - Set status to `running`.
4. **In your frontend (Next.js)**, when rendering the plugin, pass `testId` and `userId` to it (the component will resolve the variant).
5. **Track conversions** – call the track endpoint whenever a user performs the desired action.
6. **Monitor stats** to see which variant wins.

---

## 7. Final Clarification

> Does the A/B test know anything about the plugin?  
> **No.** The test only knows `pluginId`. It doesn't care what the plugin renders.

> Does the plugin know about the A/B test?  
> **Only if you code it to.** The plugin can ignore the variant and behave the same for all users.

> What’s the connection?  
> The **Artemis frontend** (`layout-enricher`) passes `testId` and `userId` down to the plugin component. The component itself decides how to use that information.

---

## 8. Visual Summary

```
┌──────────────┐     ┌─────────────────────────────────────┐
│  Artemis API │     │  Next.js (layout-enricher)          │
│  /resolve    │◄────│  - gets page layout from CMS        │
│  /track      │     │  - fetches component bundle         │
└──────────────┘     │  - passes testId + userId to plugin │
         ▲           └─────────────────┬───────────────────┘
         │                             │
         │ resolve variant             │ calls resolve endpoint
         │                             ▼
┌──────────────┐              ┌─────────────────────┐
│ Plugin       │              │ Plugin Component    │
│ (welcome-    │◄─────────────│ fetches variantId   │
│  banner)     │              │ renders accordingly │
└──────────────┘              └─────────────────────┘
```

---

With this design, your **A/B testing is completely independent** from plugin logic. You can reuse the same plugin in many tests, and you never need to re‑bundle or redeploy it when creating a new experiment.

This is exactly how platforms like Google Optimize, VWO, or Optimizely work – the test lives in the platform, not in the application code.

Now you can safely create dozens of A/B tests, each with its own variants, and analyse the results – all without touching your plugin code again. 🚀