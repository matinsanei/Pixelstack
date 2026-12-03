# PixelStack Lite CLI

The official CLI for PixelStack Lite — scaffold, license, and deploy PixelStack projects in minutes.

## Installation

```bash
npm install -g pixelstart
```

Or use directly with npx:

```bash
npx pixelstart init
```

## Features

- **One-command installation** – Set up a complete PixelStack environment
- **Domain configuration** – Custom domain support with SSL
- **Admin user setup** – Create first admin user during installation
- **Mobile testing** – Built-in Xray proxy for mobile device testing
- **Docker-based** – Uses Docker Compose for easy management
- **Cross-platform** – Works on Windows, macOS, and Linux
- **License management** – Validate and manage PixelStack licenses

## Quick Start

1. Install the CLI:
   ```bash
   npm install -g pixelstart
   ```

2. Create a new project:
   ```bash
   pixelstart init
   ```

3. Follow the interactive setup:
   - Enter project name and directory
   - Configure domain (custom domain support)
   - Set up database password
   - Enter your PixelStack license key
   - Configure admin user
   - Enable mobile testing proxy

4. Start your project:
   ```bash
   cd your-project-name
   pixelstart up
   ```

## Commands

### Project Management
- `pixelstart init` – Create a new PixelStack project
- `pixelstart pull` – Pull Docker image with license key

### Service Management
- `pixelstart up` – Start all services
- `pixelstart down` – Stop all services  
- `pixelstart status` – Show service status
- `pixelstart logs` – Stream service logs
- `pixelstart restart [service]` – Restart services
- `pixelstart reset` – Reset database (⚠️ deletes all data!)

### Mobile Testing
- `pixelstart proxy start` – Start Xray proxy for mobile testing
- `pixelstart proxy stop` – Stop proxy
- `pixelstart proxy status` – Show proxy status
- `pixelstart proxy link` – Get connection link

### Help
- `pixelstart --help` – Show help
- `pixelstart --version` – Show version

## Configuration

During installation, you can configure:

### Domain Settings
- Custom domain (e.g., `pixelstack.test`, `myapp.local`)
- HTTPS with self-signed certificates
- Automatic `/etc/hosts` entry (requires sudo)

### Admin User
- First admin email and password
- Admin username and full name
- Credentials saved securely

### Mobile Testing
- Xray proxy for testing on mobile devices
- QR code generation for easy setup
- DNS resolution through your local machine

## Project Structure

After installation, your project will have:

```
your-project/
├── .env              # Environment variables
├── docker-compose.yml # Docker Compose configuration
├── certs/            # SSL certificates (if using HTTPS)
├── scripts/          # Admin initialization scripts
└── .xray/            # Xray proxy files
```

## Environment Variables

Key environment variables:

- `DOMAIN` – Your custom domain
- `BASE_URL` – Base URL for the application
- `POSTGRES_PASSWORD` – Database password
- `ADMIN_EMAIL` – Admin email address
- `ADMIN_USERNAME` – Admin username
- `USE_HTTPS` – Enable/disable HTTPS
- `XRAY_ENABLED` – Enable/disable Xray proxy

## Mobile Testing Setup

1. Install **v2rayNG** from Play Store
2. Run: `pixelstart proxy start`
3. Scan the QR code shown
4. In v2rayNG settings:
   - Set **Routing rules** → **Global**
   - Enable **DNS routing**

## Troubleshooting

### Port Conflicts
If ports are already in use, change the base port during installation or modify `BASE_PORT` in `.env`.

### Docker Issues
Ensure Docker and Docker Compose are installed and running.

### SSL Certificate Warnings
When using self-signed certificates, browsers will show security warnings. This is normal for local development.

### Xray Proxy Not Working
- Check if your firewall allows port 31238
- Ensure your phone is on the same network
- Try restarting the proxy: `pixelstart proxy restart`

## License

PixelStack Lite requires a valid license key. Get your license from [pixelstack.cloud](https://pixelstack.cloud).

## Support

- Documentation: [docs.pixelstack.cloud](https://docs.pixelstack.cloud)
- Issues: [GitHub Issues](https://github.com/pixelstack/lite/issues)
- Community: [Discord](https://discord.gg/pixelstack)