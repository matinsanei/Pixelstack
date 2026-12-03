import chalk from 'chalk';

export function banner(): void {
  console.log(chalk.hex('#7C3AED').bold('  PIXELSTACK LITE'));
  console.log(chalk.gray('  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log('');
}

export function success(msg: string): void {
  console.log(chalk.green('  ✔ ') + msg);
}

export function error(msg: string): void {
  console.log(chalk.red('  ✘ ') + msg);
}

export function warn(msg: string): void {
  console.log(chalk.yellow('  ⚠ ') + msg);
}

export function info(msg: string): void {
  console.log(chalk.cyan('  ℹ ') + msg);
}

export function divider(): void {
  console.log(chalk.gray('  ───────────────────────────────────────────'));
}

export function dividerLine(): string {
  return String(chalk.gray('  ───────────────────────────────────────────'));
}

export function section(title: string): void {
  console.log('');
  console.log(chalk.hex('#7C3AED').bold(`  ▸ ${title}`));
  console.log('');
}
