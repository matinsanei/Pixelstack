import chalk from 'chalk';
import { success, error, warn, info, divider, section } from './ui.js';

const SUPABASE_URL = 'https://qnuzhgozszftvvxsnaos.supabase.co';
const ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFudXpoZ296c3pmdHZ2eHNuYW9zIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM0MjEwODMsImV4cCI6MjA5ODk5NzA4M30.q3mgpAS8nm1OtvnlKuOgTEi_vLmb46bV0sf3bS-fSCg';
const EDGE_FUNCTION = `${SUPABASE_URL}/functions/v1/proxy-package`;

export interface LicenseValidation {
  success: boolean;
  downloadToken: string;
  expiresAt: string;
  imageTag: string;
  remainingDownloads: number;
}

export interface DownloadResult {
  success: boolean;
  token: string;
  image: string;
  owner: string;
  imageName: string;
  tag: string;
  registry: string;
}

export async function validateLicense(licenseKey: string, imageTag: string): Promise<LicenseValidation | null> {
  try {
    const res = await fetch(EDGE_FUNCTION, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': ANON_KEY,
      },
      body: JSON.stringify({ license: licenseKey, imageTag }),
    });

    const data = await res.json() as any;

    if (!res.ok || data.error) {
      error(data.error || 'License validation failed');
      if (data.details) info(data.details);
      return null;
    }

    return data as LicenseValidation;
  } catch (err) {
    error(`Network error: ${err}`);
    return null;
  }
}

export async function exchangeDownloadToken(token: string): Promise<DownloadResult | null> {
  try {
    const res = await fetch(EDGE_FUNCTION, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': ANON_KEY,
      },
      body: JSON.stringify({ downloadToken: token }),
    });

    const data = await res.json() as any;

    if (!res.ok || data.error) {
      error(data.error || 'Token exchange failed');
      if (data.details) info(data.details);
      return null;
    }

    return data as DownloadResult;
  } catch (err) {
    error(`Network error: ${err}`);
    return null;
  }
}

export function buildDockerCommands(result: DownloadResult): { login: string; pull: string } {
  const login = `echo ${result.token} | docker login ${result.registry} -u ${result.owner} --password-stdin`;
  const pull = `docker pull ${result.image}`;
  return { login, pull };
}

export async function showLicense(): Promise<{ key: string; imageTag: string } | null> {
  section('License');

  console.log(chalk.white('  Enter your PixelStack license key to download the image.'));
  console.log('');

  const { key } = await import('inquirer').then(m => m.default.prompt([
    {
      type: 'input',
      name: 'key',
      message: chalk.white('License key:'),
      validate: (input: string) => input.trim().length > 0 || 'License key is required',
    },
  ]));

  console.log('');
  info('Validating license...');
  console.log('');

  const result = await validateLicense(key.trim(), 'latest');

  if (!result) {
    error('License validation failed.');
    console.log('');
    return null;
  }

  success('License validated!');
  info(`Remaining downloads today: ${chalk.bold(String(result.remainingDownloads))}`);
  console.log('');

  return { key: key.trim(), imageTag: result.imageTag };
}
