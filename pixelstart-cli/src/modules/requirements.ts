import { execSync, spawnSync } from 'child_process';
import inquirer from 'inquirer';
import chalk from 'chalk';
import { success, error, warn, info, section } from './ui.js';

const P = '#7C3AED';
const R = '#EF4444';
const G = '#22C55E';
const Y = '#EAB308';
const C = '#06B6D4';

function c(hex: string, text: string): string {
  return String(chalk.hex(hex)(text));
}

function cb(hex: string, text: string): string {
  return String(chalk.hex(hex).bold(text));
}

type Platform = 'linux' | 'darwin' | 'win32';

function getPlatform(): Platform {
  return process.platform as Platform;
}

function isRoot(): boolean {
  if (getPlatform() === 'win32') return true;
  try {
    execSync('id -u', { stdio: 'pipe' });
    return execSync('id -u', { encoding: 'utf-8', stdio: 'pipe' }).trim() === '0';
  } catch {
    return false;
  }
}

function run(cmd: string, opts: { sudo?: boolean } = {}): boolean {
  try {
    const full = opts.sudo && !isRoot() ? `sudo ${cmd}` : cmd;
    execSync(full, { stdio: 'pipe', timeout: 120000 });
    return true;
  } catch {
    return false;
  }
}

function parseVersion(output: string): string {
  return output.replace(/^[^\d]*/, '').split('+')[0].trim();
}

function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const na = pa[i] || 0;
    const nb = pb[i] || 0;
    if (na > nb) return 1;
    if (na < nb) return -1;
  }
  return 0;
}

// ── Install functions per platform ──────────────────────────────────────────

function getNodeInstallCmd(platform: Platform): string[] {
  switch (platform) {
    case 'linux':
      return [
        'curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -',
        'sudo apt-get install -y nodejs',
      ];
    case 'darwin':
      return ['brew install node@22'];
    case 'win32':
      return ['winget install OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements'];
  }
}

function getDockerInstallCmd(platform: Platform): string[] {
  switch (platform) {
    case 'linux':
      return [
        'curl -fsSL https://get.docker.com | sudo sh',
        'sudo usermod -aG docker $USER',
      ];
    case 'darwin':
      return ['brew install --cask docker'];
    case 'win32':
      return ['winget install Docker.DockerDesktop --accept-package-agreements --accept-source-agreements'];
  }
}

function getPnpmInstallCmd(): string[] {
  return ['npm install -g pnpm@9'];
}

// ── Main check logic ────────────────────────────────────────────────────────

interface Requirement {
  name: string;
  command: string;
  minVersion?: string;
  required: boolean;
  getInstallCmd: (platform: Platform) => string[];
  installHint: string;
}

interface CheckResult {
  name: string;
  installed: boolean;
  version?: string;
  meetsMin?: boolean;
  required: boolean;
  minVersion?: string;
  installCmds: string[];
  installHint: string;
}

const REQUIREMENTS: Requirement[] = [
  {
    name: 'Node.js',
    command: 'node --version',
    minVersion: '22.0.0',
    required: true,
    getInstallCmd: getNodeInstallCmd,
    installHint: 'https://nodejs.org/',
  },
  {
    name: 'Docker',
    command: 'docker --version',
    required: true,
    getInstallCmd: getDockerInstallCmd,
    installHint: 'https://docs.docker.com/get-docker/',
  },
  {
    name: 'Docker Compose',
    command: 'docker compose version',
    required: true,
    getInstallCmd: () => [],
    installHint: 'Included with Docker Desktop',
  },
  {
    name: 'pnpm',
    command: 'pnpm --version',
    minVersion: '9.0.0',
    required: false,
    getInstallCmd: getPnpmInstallCmd,
    installHint: 'npm install -g pnpm@9',
  },
];

function checkRequirement(req: Requirement, platform: Platform): CheckResult {
  try {
    const output = execSync(req.command, { encoding: 'utf-8', stdio: 'pipe' }).trim();
    const version = parseVersion(output);
    const meetsMin = req.minVersion ? compareVersions(version, req.minVersion) >= 0 : true;
    return {
      name: req.name, installed: true, version, meetsMin,
      required: req.required, minVersion: req.minVersion,
      installCmds: req.getInstallCmd(platform), installHint: req.installHint,
    };
  } catch {
    return {
      name: req.name, installed: false,
      required: req.required, minVersion: req.minVersion,
      installCmds: req.getInstallCmd(platform), installHint: req.installHint,
    };
  }
}

async function autoInstall(name: string, cmds: string[]): Promise<boolean> {
  console.log('');
  info(c(C, `Installing ${name}...`));
  console.log('');

  for (const cmd of cmds) {
    console.log(c(P, `  $ ${cmd}`));
    const sudo = cmd.startsWith('sudo');
    const ok = run(cmd, { sudo });
    if (!ok) {
      error(c(R, `Failed to install ${name}.`));
      info('You may need to run this command manually or check your internet connection.');
      return false;
    }
  }

  console.log('');
  success(c(G, `${name} installed successfully!`));
  return true;
}

export async function checkRequirements(): Promise<boolean> {
  section('System Requirements');

  const platform = getPlatform();
  const platformNames: Record<Platform, string> = { linux: 'Linux', darwin: 'macOS', win32: 'Windows' };
  info(c(C, `Detected platform: ${platformNames[platform]}`));
  if (!isRoot() && platform !== 'win32') {
    info(c(Y, 'Some operations may require sudo (password may be prompted)'));
  }
  console.log('');

  const results = REQUIREMENTS.map(r => checkRequirement(r, platform));
  let allPassed = true;

  for (const r of results) {
    if (!r.installed) {
      if (r.installCmds.length > 0) {
        const { wantInstall } = await inquirer.prompt([{
          type: 'confirm',
          name: 'wantInstall',
          message: cb(R, `  ${r.name} is not installed. Install it now?`),
          default: true,
        }]);

        if (wantInstall) {
          const ok = await autoInstall(r.name, r.installCmds);
          if (!ok) {
            if (r.required) allPassed = false;
          } else {
            // Re-check after install
            const recheck = checkRequirement(REQUIREMENTS.find(x => x.name === r.name)!, platform);
            if (recheck.installed && recheck.meetsMin !== false) {
              success(cb(G, `${r.name} ${recheck.version || ''}`));
            } else if (r.required) {
              allPassed = false;
            }
          }
        } else {
          error(`${chalk.bold(r.name)} is required but not installed.`);
          info(r.installHint);
          if (r.required) allPassed = false;
        }
      } else {
        error(`${chalk.bold(r.name)} not found`);
        info(r.installHint);
        if (r.required) allPassed = false;
      }
    } else if (r.meetsMin === false) {
      if (r.installCmds.length > 0) {
        const { wantUpgrade } = await inquirer.prompt([{
          type: 'confirm',
          name: 'wantUpgrade',
          message: cb(Y, `  ${r.name} ${r.version} is too old (need ${r.minVersion}+). Upgrade?`),
          default: true,
        }]);

        if (wantUpgrade) {
          const ok = await autoInstall(r.name, r.installCmds);
          if (!ok && r.required) allPassed = false;
        } else {
          if (r.required) allPassed = false;
        }
      } else {
        warn(`${chalk.bold(r.name)} ${r.version} — requires ${r.minVersion}+`);
        info(r.installHint);
        if (r.required) allPassed = false;
      }
    } else {
      success(`${chalk.bold(r.name)} ${chalk.gray(r.version || '')}`);
    }
  }

  console.log('');

  if (!allPassed) {
    error('Some required dependencies could not be installed.');
    info('Please install them manually and try again.');
    return false;
  }

  return true;
}
