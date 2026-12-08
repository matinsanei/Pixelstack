import fs from 'fs';
import path from 'path';
import { spawn, execSync, exec } from 'child_process';
import os from 'os';
import chalk from 'chalk';
import { info, success, error, warn } from './ui.js';

export interface XrayConfig {
  vlessUuid: string;
  vlessPort: number;
  serverName: string;
  domain: string;
}

export class XrayProxy {
  private projectDir: string;
  private config: XrayConfig;
  private xrayBinPath: string;
  private configPath: string;
  private logPath: string;
  private pidPath: string;
  private process: ReturnType<typeof spawn> | null = null;

  constructor(projectDir: string, domain: string) {
    this.projectDir = projectDir;
    this.config = {
      vlessUuid: '24aba207-f9af-428c-9377-37779699ffe0',
      vlessPort: 31238,
      serverName: 'PixelStack-Laptop',
      domain,
    };

    const xrayDir = path.join(projectDir, '.xray');
    this.xrayBinPath = path.join(xrayDir, 'xray');
    this.configPath = path.join(xrayDir, 'config.json');
    this.logPath = path.join(xrayDir, 'xray.log');
    this.pidPath = path.join(xrayDir, 'xray.pid');
  }

  private getLocalIp(): string {
    try {
      if (os.platform() === 'win32') {
        // Windows
        const result = execSync('ipconfig | findstr /i "IPv4 Address"').toString();
        const match = result.match(/\d+\.\d+\.\d+\.\d+/);
        return match ? match[0] : '127.0.0.1';
      } else {
        // Linux/macOS
        const result = execSync('ip route get 1 2>/dev/null | awk \'{print $7; exit}\'').toString().trim();
        return result || '127.0.0.1';
      }
    } catch {
      return '127.0.0.1';
    }
  }

  private async downloadXray(): Promise<boolean> {
    if (fs.existsSync(this.xrayBinPath)) {
      info('Xray binary already exists');
      return true;
    }

    const platform = os.platform();
    const arch = os.arch();
    
    let downloadUrl = '';
    let binaryName = 'xray';

    if (platform === 'win32' && arch === 'x64') {
      downloadUrl = 'https://github.com/XTLS/Xray-core/releases/latest/download/Xray-windows-64.zip';
      binaryName = 'xray.exe';
    } else if (platform === 'darwin') {
      downloadUrl = 'https://github.com/XTLS/Xray-core/releases/latest/download/Xray-macos-64.zip';
    } else if (platform === 'linux') {
      if (arch === 'x64') {
        downloadUrl = 'https://github.com/XTLS/Xray-core/releases/latest/download/Xray-linux-64.zip';
      } else if (arch === 'arm64') {
        downloadUrl = 'https://github.com/XTLS/Xray-core/releases/latest/download/Xray-linux-arm64-v8a.zip';
      }
    }

    if (!downloadUrl) {
      error(`Unsupported platform: ${platform} ${arch}`);
      return false;
    }

    info(`Downloading Xray for ${platform}-${arch}...`);

    try {
      const tempDir = path.join(this.projectDir, '.xray-temp');
      fs.mkdirSync(tempDir, { recursive: true });

      // Download using curl or wget
      const downloadCmd = `curl -L ${downloadUrl} -o ${path.join(tempDir, 'xray.zip')}`;
      execSync(downloadCmd, { stdio: 'inherit' });

      // Extract
      execSync(`unzip -o ${path.join(tempDir, 'xray.zip')} -d ${tempDir}`);

      // Copy binary
      const extractedPath = path.join(tempDir, binaryName);
      if (fs.existsSync(extractedPath)) {
        fs.copyFileSync(extractedPath, this.xrayBinPath);
        
        // Make executable on non-Windows
        if (platform !== 'win32') {
          fs.chmodSync(this.xrayBinPath, 0o755);
        }
      }

      // Cleanup
      fs.rmSync(tempDir, { recursive: true, force: true });

      success('Xray binary downloaded successfully');
      return true;
    } catch (err) {
      error(`Failed to download Xray: ${err}`);
      return false;
    }
  }

  private generateConfig(): void {
    const ip = this.getLocalIp();
    const config = {
      log: {
        loglevel: 'warning',
      },
      dns: {
        hosts: {
          [`domain:${this.config.domain}`]: ip,
          'domain:pixelstack.local': '192.168.49.2',
        },
        servers: [
          {
            address: 'localhost',
            domains: ['geosite:private'],
            skipFallback: true,
          },
          '8.8.8.8',
        ],
        queryStrategy: 'UseIPv4',
        disableCache: true,
      },
      routing: {
        domainStrategy: 'IPIfNonMatch',
        rules: [
          {
            inboundTag: ['vless-in'],
            outboundTag: 'dns-out',
            type: 'field',
            port: '53',
          },
        ],
      },
      inbounds: [
        {
          tag: 'vless-in',
          port: this.config.vlessPort,
          listen: '0.0.0.0',
          protocol: 'vless',
          settings: {
            clients: [
              {
                id: this.config.vlessUuid,
                flow: '',
              },
            ],
            decryption: 'none',
          },
          streamSettings: {
            network: 'tcp',
            tcpSettings: {},
          },
          sniffing: {
            enabled: true,
            destOverride: ['http'],
            routeOnly: true,
          },
        },
      ],
      outbounds: [
        {
          tag: 'direct',
          protocol: 'freedom',
          settings: {
            domainStrategy: 'AsIs',
          },
        },
        {
          tag: 'dns-out',
          protocol: 'dns',
          settings: {},
        },
      ],
    };

    fs.mkdirSync(path.dirname(this.configPath), { recursive: true });
    fs.writeFileSync(this.configPath, JSON.stringify(config, null, 2));
    info('Xray config generated');
  }

  async start(): Promise<boolean> {
    // Create .xray directory
    fs.mkdirSync(path.dirname(this.configPath), { recursive: true });

    // Download Xray if needed
    if (!(await this.downloadXray())) {
      return false;
    }

    // Generate config with current IP
    this.generateConfig();

    // Stop if already running
    if (await this.isRunning()) {
      info('Xray is already running, restarting...');
      await this.stop();
    }

    // Start Xray
    info('Starting Xray proxy...');
    
    try {
      this.process = spawn(this.xrayBinPath, ['run', '-c', this.configPath], {
        stdio: ['ignore', 'pipe', 'pipe'],
        detached: true,
      });

      // Write logs
      const logStream = fs.createWriteStream(this.logPath, { flags: 'a' });
      this.process.stdout?.pipe(logStream);
      this.process.stderr?.pipe(logStream);

      // Write PID
      if (this.process.pid) {
        fs.writeFileSync(this.pidPath, this.process.pid.toString());
      }

      this.process.unref();

      // Wait a moment to see if it starts successfully
      await new Promise(resolve => setTimeout(resolve, 1000));

      if (!(await this.isRunning())) {
        error('Failed to start Xray');
        return false;
      }

      success(`Xray proxy started (PID: ${this.process.pid})`);
      this.printConnectionInfo();
      return true;
    } catch (err) {
      error(`Failed to start Xray: ${err}`);
      return false;
    }
  }

  async stop(): Promise<boolean> {
    if (!(await this.isRunning())) {
      warn('Xray is not running');
      return true;
    }

    try {
      const pid = parseInt(fs.readFileSync(this.pidPath, 'utf8'));
      process.kill(pid, 'SIGTERM');
      
      // Wait for process to exit
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      if (fs.existsSync(this.pidPath)) {
        fs.unlinkSync(this.pidPath);
      }
      
      success('Xray proxy stopped');
      return true;
    } catch (err) {
      error(`Failed to stop Xray: ${err}`);
      return false;
    }
  }

  async isRunning(): Promise<boolean> {
    if (!fs.existsSync(this.pidPath)) {
      return false;
    }

    try {
      const pid = parseInt(fs.readFileSync(this.pidPath, 'utf8'));
      process.kill(pid, 0); // Check if process exists
      return true;
    } catch {
      return false;
    }
  }

  getConnectionLink(): string {
    const ip = this.getLocalIp();
    return `vless://${this.config.vlessUuid}@${ip}:${this.config.vlessPort}?security=none&type=tcp&headerType=none#${this.config.serverName}`;
  }

  private printConnectionInfo(): void {
    const ip = this.getLocalIp();
    const link = this.getConnectionLink();

    console.log(chalk.cyan('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
    console.log(chalk.bold('  Phone Setup (v2rayNG)'));
    console.log(chalk.cyan('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
    console.log();
    console.log(chalk.bold('  1.'), 'Install', chalk.green('v2rayNG'), 'from Play Store');
    console.log(chalk.bold('  2.'), 'Tap', chalk.green('+'), '(top right) →', chalk.green('Scan QR Code'));
    console.log(chalk.bold('  3.'), 'Scan the QR below');
    console.log();
    console.log(chalk.bold('  4.'), 'Tap', chalk.green('≡'), 'menu (top left) →', chalk.green('Settings'));
    console.log(chalk.bold('  5.'), 'Set', chalk.green('Routing rules'), '→', chalk.green('Global'));
    console.log(chalk.bold('  6.'), 'Still in Settings →', chalk.green('Enable DNS routing'), '= ON');
    console.log(chalk.bold('  7.'), 'Go back → Select profile → Tap', chalk.green('V'), 'to connect');
    console.log();
    console.log(chalk.cyan('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
    console.log();
    console.log(chalk.cyan('  Server:'), chalk.green(ip));
    console.log(chalk.cyan('  Port:'), chalk.green(this.config.vlessPort.toString()));
    console.log(chalk.cyan('  Link:'), link);
    console.log();

    // Generate QR code if qrencode is available
    try {
      execSync('which qrencode');
      execSync(`qrencode -t UTF8 "${link}"`, { stdio: 'inherit' });
      console.log();
      
      // Save QR image
      const qrPath = path.join(this.projectDir, '.xray', 'qr.png');
      execSync(`qrencode -o "${qrPath}" -s 10 "${link}"`);
      console.log(chalk.cyan('  QR image:'), qrPath);
    } catch {
      // qrencode not available
      console.log(chalk.yellow('  Install qrencode to show QR code:'));
      console.log(chalk.white('    sudo apt install qrencode  # Ubuntu/Debian'));
      console.log(chalk.white('    brew install qrencode     # macOS'));
    }
  }
}

export async function xrayCommand(projectDir: string, domain: string, command: string): Promise<void> {
  const proxy = new XrayProxy(projectDir, domain);

  switch (command) {
    case 'start':
      await proxy.start();
      break;
    case 'stop':
      await proxy.stop();
      break;
    case 'restart':
      await proxy.stop();
      await new Promise(resolve => setTimeout(resolve, 1000));
      await proxy.start();
      break;
    case 'status':
      if (await proxy.isRunning()) {
        success('Xray proxy is running');
        console.log(chalk.cyan('  Link:'), proxy.getConnectionLink());
      } else {
        error('Xray proxy is not running');
      }
      break;
    case 'link':
      console.log(proxy.getConnectionLink());
      break;
    default:
      error(`Unknown xray command: ${command}`);
      console.log(chalk.white('Available commands: start, stop, restart, status, link'));
  }
}