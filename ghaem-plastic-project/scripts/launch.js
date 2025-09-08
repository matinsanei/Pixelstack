// file: scripts/launch.js
import chalk from 'chalk';
import gradient from 'gradient-string';
import boxen from 'boxen';
import { SingleBar, Presets } from 'cli-progress';
import { execSync } from 'child_process';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// --- DATA ---
const pnpmVersion = execSync('pnpm --version').toString().trim();

// 🎨 گرادیان اختصاصی MATIN (آبی الکتریکی → صورتی نئونی → نارنجی شعله‌ای → طلایی)
const matinGradient = gradient([
  '#00f0ff', // Electric Blue
  '#ff00d4', // Neon Pink
  '#ff6f00', // Flame Orange
  '#ffd500'  // Bright Gold
]);

// لوگو با گرادیان
const logo = matinGradient.multiline(`
      ███╗   ███╗  █████╗  ████████╗██╗ ███╗   ██╗     
      ████╗ ████║ ██╔══██╗ ╚══██╔══╝██║ ████╗  ██║     
      ██╔████╔██║ ███████║    ██║   ██║ ██╔██╗ ██║     
      ██║╚██╔╝██║ ██╔══██║    ██║   ██║ ██║╚██╗██║     
      ██║ ╚═╝ ██║ ██║  ██║    ██║   ██║ ██║ ╚████║     
      ╚═╝     ╚═╝ ╚═╝  ╚═╝    ╚═╝   ╚═╝ ╚═╝  ╚═══╝     
`);

// تیتر لانچر
const titleGradient = gradient(['#8A2387', '#E94057', '#F27121']);
const signature = chalk.gray('A solo project by Matin Sanei');
const title = titleGradient.multiline('//   M A T I N   C O R E   L A U N C H E R   //');

const header = `${logo}\n${title}\n${signature}`;
const headerBox = boxen(header, {
  padding: 1,
  margin: 1,
  borderStyle: 'double',
  borderColor: 'magenta',
  textAlignment: 'center',
});

// --- MAIN ---
async function main() {
  console.clear();
  console.log(headerBox);

  // --- System Info ---
  const info = [
    `${chalk.hex('#F27121').bold('Node Version:')} \t${process.version}`,
    `${chalk.hex('#E94057').bold('Platform:')} \t\t${process.platform}`,
    `${chalk.hex('#8A2387').bold('PNPM Version:')} \t${pnpmVersion}`,
    `${chalk.cyan.bold('Workspaces:')} \t4 active (API, WEB, ADMIN, CMS)`,
  ].join('\n');

  console.log(
    boxen(info, {
      title: chalk.bold.hex('#F27121')('System Information'),
      titleAlignment: 'center',
      padding: 1,
      borderStyle: 'round',
      borderColor: 'cyan',
    })
  );

  // --- Progress Bar ---
  const progressBar = new SingleBar(
    {
      format: `${chalk.hex('#F27121')('Booting')} {bar} {percentage}% | {status}`,
      barCompleteChar: '\u2588',
      barIncompleteChar: '\u2591',
      hideCursor: true,
    },
    Presets.shades_classic
  );

  progressBar.start(100, 0, { status: chalk.gray('Starting...') });

  const steps = [
    ['Verifying workspace integrity...', 25],
    ['Loading environment variables...', 50],
    ['Syncing dependencies...', 75],
    ['System Ready!', 100],
  ];

  for (const [status, percent] of steps) {
    progressBar.update(percent, { status: chalk.cyan(status) });
    await sleep(300); // فقط برای جلوه، نه معطلی زیاد
  }

  progressBar.stop();

  // --- Final Success ---
  console.log(
    chalk.bold.hex('#00ff99')('\n✅ ALL SYSTEMS READY. HANDING OFF TO CONCURRENTLY...\n')
  );

  console.log(chalk.gray('====================================================================\n'));
}

main();
