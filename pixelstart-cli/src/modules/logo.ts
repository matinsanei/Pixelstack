import chalk from 'chalk';

const P = '#7C3AED';

export const logo = `
  ${chalk.hex(P).bold('███╗   ███╗██╗██╗     ██╗██╗  ██╗███████╗██████╗ ')}
  ${chalk.hex(P).bold('████╗ ████║██║██║     ██║╚██╗██╔╝██╔════╝██╔══██╗')}
  ${chalk.hex(P).bold('██╔████╔██║██║██║     ██║ ╚███╔╝ █████╗  ██████╔╝')}
  ${chalk.hex(P).bold('██║╚██╔╝██║██║██║     ██║ ██╔██╗ ██╔══╝  ██╔══██╗')}
  ${chalk.hex(P).bold('██║ ╚═╝ ██║██║███████╗██║██╔╝ ██╗███████╗██║  ██║')}
  ${chalk.hex(P).bold('╚═╝     ╚═╝╚═╝╚══════╝╚═╝╚═╝  ╚═╝╚══════╝╚═╝  ╚═╝')}
  ${chalk.gray('              ━━━━━━━━━━━━━━━━━━━━━━━━━━━━')}
  ${chalk.gray('              DIGITAL EXPERIENCE PLATFORM')}
`;

export function showLogo(): void {
  console.clear();
  console.log(logo);
  console.log('');
}
