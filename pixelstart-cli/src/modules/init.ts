import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import inquirer from 'inquirer';
import chalk from 'chalk';
import { section, success, error, warn, info, divider } from './ui.js';
import { validateLicense, exchangeDownloadToken, buildDockerCommands, type LicenseValidation, type DownloadResult } from './license.js';

interface ProjectConfig {
  name: string;
  directory: string;
  port: number;
  dbPassword: string;
  licenseKey: string;
}

export async function initProject(): Promise<void> {
  section('Project Setup');

  const config = await inquirer.prompt<ProjectConfig>([
    {
      type: 'input',
      name: 'name',
      message: chalk.white('Project name:'),
      default: 'my-pixelstack',
      validate: (input: string) => {
        if (!/^[a-z0-9-_]+$/.test(input)) return 'Use lowercase, numbers, hyphens only';
        return true;
      },
    },
    {
      type: 'input',
      name: 'directory',
      message: chalk.white('Install directory:'),
      default: (answers: { name: string }) => `./${answers.name}`,
    },
    {
      type: 'number',
      name: 'port',
      message: chalk.white('Base port (HTTP):'),
      default: 80,
    },
    {
      type: 'password',
      name: 'dbPassword',
      message: chalk.white('Database password:'),
      mask: '*',
      validate: (input: string) => input.length >= 8 || 'Min 8 characters',
    },
    {
      type: 'input',
      name: 'licenseKey',
      message: chalk.white('License key:'),
      validate: (input: string) => input.trim().length > 0 || 'License key is required',
    },
  ]);

  console.log('');
  info(`Creating project in ${chalk.bold(config.directory)}`);

  try {
    fs.mkdirSync(config.directory, { recursive: true });

    const envContent = `# PixelStack Lite Configuration
NODE_ENV=production
POSTGRES_USER=pixelstack
POSTGRES_PASSWORD=${config.dbPassword}
POSTGRES_DB=pixelstack_db
STRAPI_DB_NAME=strapi_core_db
REDIS_HOST=localhost
REDIS_PORT=6379
MINIO_ROOT_USER=minioadmin
MINIO_ROOT_PASSWORD=minioadmin
MINIO_BUCKET=strapi-uploads
MINIO_ENDPOINT=http://localhost:9000
MINIO_PUBLIC_URL=http://localhost/media
API_PORT=3000
STRAPI_PORT=1337
WEB_PORT=3001
ARTEMIS_PORT=3100
ADMIN_PORT=4028
ARTEMIS_FE_PORT=4029
BASE_PORT=${config.port}
`;

    fs.writeFileSync(path.join(config.directory, '.env'), envContent);
    success('Created .env');

    fs.writeFileSync(path.join(config.directory, '.gitignore'), `node_modules/
.env
*.log
data/
`);
    success('Created .gitignore');

    console.log('');
    info('Validating license...');
    console.log('');

    const licenseResult = await validateLicense(config.licenseKey.trim(), 'latest');

    if (!licenseResult) {
      error('License validation failed. Project files created but Docker image not downloaded.');
      info('You can retry later with: pixelstart pull');
      printNextSteps(config);
      return;
    }

    success('License validated!');
    info(`Remaining downloads today: ${chalk.bold(String(licenseResult.remainingDownloads))}`);
    console.log('');

    info('Generating download token...');
    const downloadResult = await exchangeDownloadToken(licenseResult.downloadToken);

    if (!downloadResult) {
      error('Failed to generate download token. Project files created but Docker image not downloaded.');
      info('You can retry later with: pixelstart pull');
      printNextSteps(config);
      return;
    }

    console.log('');
    info('Pulling Docker image...');
    console.log('');

    try {
      const { login, pull } = buildDockerCommands(downloadResult);
      execSync(login, { stdio: 'inherit' });
      execSync(pull, { stdio: 'inherit' });
      console.log('');
      success(`Docker image ${chalk.bold(downloadResult.image)} pulled successfully!`);
    } catch (err) {
      error('Docker pull failed. You can retry manually:');
      console.log('');
      const { login, pull } = buildDockerCommands(downloadResult);
      console.log(chalk.white(`  ${login}`));
      console.log(chalk.white(`  ${pull}`));
    }

    console.log('');
    success(`Project "${chalk.bold(config.name)}" created!`);
    printNextSteps(config);

  } catch (err) {
    error(`Failed to create project: ${err}`);
    process.exit(1);
  }
}

function printNextSteps(config: ProjectConfig): void {
  console.log('');
  info('Next steps:');
  console.log(chalk.white(`  cd ${config.directory}`));
  console.log(chalk.white('  pixelstart up'));
  console.log('');
}
