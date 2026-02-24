# White-Label Deployment Guide

This guide explains how to customize PixelStack for white-label deployments.

## Quick Start

1. **Copy the white-label environment template:**
   ```bash
   cp .env.whitelabel.example .env.local
   ```

2. **Edit `.env.local` with your branding:**
   ```bash
   nano .env.local
   ```

3. **Replace assets:**
   - Logo (light): `public/logo.svg`
   - Logo (dark): `public/logo-dark.svg`
   - Favicon: `public/favicon.ico`
   - Auth background: `public/auth-bg.jpg`

4. **Rebuild and restart:**
   ```bash
   pnpm build
   pnpm start
   ```

## Configuration Options

### Company Branding

```env
NEXT_PUBLIC_COMPANY_NAME="Acme Corp"
NEXT_PUBLIC_COMPANY_TAGLINE="Your Trusted E-Commerce Partner"
NEXT_PUBLIC_COMPANY_DESCRIPTION="Enterprise solutions for modern businesses"
```

### Contact Information

```env
NEXT_PUBLIC_SUPPORT_EMAIL=support@acmecorp.com
NEXT_PUBLIC_SALES_EMAIL=sales@acmecorp.com
NEXT_PUBLIC_SUPPORT_PHONE="+1 (800) 555-0123"
```

### Theme Colors

Customize the primary brand colors:

```env
NEXT_PUBLIC_PRIMARY_COLOR=#FF6B6B    # Red
NEXT_PUBLIC_SECONDARY_COLOR=#4ECDC4  # Teal
NEXT_PUBLIC_ACCENT_COLOR=#FFE66D     # Yellow
```

### Feature Toggles

Enable or disable authentication methods:

```env
NEXT_PUBLIC_ENABLE_GOOGLE_AUTH=true
NEXT_PUBLIC_ENABLE_PHONE_AUTH=false
NEXT_PUBLIC_ENABLE_EMAIL_AUTH=true
NEXT_PUBLIC_ENABLE_PASSWORD_AUTH=true
```

## Asset Requirements

### Logo Files

- **Format:** SVG (recommended) or PNG
- **Light version:** For use on dark backgrounds
- **Dark version:** For use on light backgrounds
- **Recommended size:** 200x50px (width x height)

### Favicon

- **Format:** ICO, PNG, or SVG
- **Sizes:** 16x16, 32x32, 48x48 (ICO should include all)

### Auth Background Image

- **Format:** JPG or WebP
- **Recommended size:** 1920x1080px
- **File size:** < 500KB (optimized)
- **Location:** `public/auth-bg.jpg`

## Advanced Customization

### Custom CSS Variables

Create `styles/white-label.css`:

```css
:root {
  --brand-primary: #your-color;
  --brand-secondary: #your-color;
  --brand-accent: #your-color;
}
```

### Custom Fonts

1. Add font files to `public/fonts/`
2. Update `tailwind.config.js`:

```js
fontFamily: {
  sans: ['Your Font', 'sans-serif'],
}
```

### Email Templates

Customize email templates in `src/emails/`:
- `welcome.tsx`
- `verification.tsx`
- `password-reset.tsx`

## Deployment Checklist

- [ ] Update all environment variables
- [ ] Replace logo files
- [ ] Replace favicon
- [ ] Replace auth background image
- [ ] Update email templates
- [ ] Test all authentication flows
- [ ] Update SEO metadata
- [ ] Update social media links
- [ ] Test dark mode
- [ ] Test mobile responsiveness
- [ ] Update legal pages (Privacy, Terms)
- [ ] Configure custom domain
- [ ] Set up SSL certificate
- [ ] Configure email service (SMTP)
- [ ] Test payment integration
- [ ] Update analytics tracking

## Multi-Tenant Setup

For serving multiple brands from one codebase:

1. **Use subdomain-based routing:**
   ```js
   // middleware.ts
   const hostname = request.headers.get('host');
   const tenant = getTenantFromHostname(hostname);
   ```

2. **Load tenant-specific config:**
   ```js
   import { getTenantConfig } from '@/config/tenants';
   const config = getTenantConfig(tenant);
   ```

3. **Serve tenant-specific assets:**
   ```
   public/
     tenants/
       acme/
         logo.svg
         auth-bg.jpg
       globex/
         logo.svg
         auth-bg.jpg
   ```

## Support

For white-label deployment support:
- Email: enterprise@pixelstack.cloud
- Docs: https://docs.pixelstack.cloud/white-label
- Slack: https://pixelstack.slack.com

## License

White-label deployments require an Enterprise license.
Contact sales@pixelstack.cloud for licensing information.
