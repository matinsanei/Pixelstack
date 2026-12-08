import inquirer from 'inquirer';
import chalk from 'chalk';
import { section, dividerLine } from './ui.js';

const V = '#7C3AED';
const R = '#EF4444';
const Y = '#EAB308';
const G = '#22C55E';
const C = '#06B6D4';
const GR = '#6B7280';

function c(hex: string, text: string): string {
  return String(chalk.hex(hex)(text));
}

function cb(hex: string, text: string): string {
  return String(chalk.hex(hex).bold(text));
}

function renderNDA(): string {
  const lines: string[] = [];

  lines.push('');
  lines.push(cb(V, '  ╔══════════════════════════════════════════════════════════════╗'));
  lines.push(cb(V, '  ║') + cb('#FFFFFF', '       PIXELSTACK — NON-DISCLOSURE AGREEMENT                ') + cb(V, '║'));
  lines.push(cb(V, '  ╚══════════════════════════════════════════════════════════════╝'));
  lines.push('');
  lines.push(cb(R, '  ⚠  THIS IS A LEGALLY BINDING AGREEMENT. READ EVERY SECTION CAREFULLY.'));
  lines.push('');
  lines.push(c(GR, '  Before using PixelStack Lite, its CLI tools, source code, or any'));
  lines.push(c(GR, '  related materials, you MUST read and accept this agreement.'));
  lines.push('');
  lines.push(dividerLine());

  // 1. PARTIES
  lines.push(cb(V, '\n  1. PARTIES'));
  lines.push(c('#FFFFFF', '    This Non-Disclosure Agreement ("Agreement") is entered into between:'));
  lines.push('');
  lines.push(c(C, '    Disclosing Party:   PixelStack Labs ("Company")'));
  lines.push(c(C, '    Receiving Party:    The individual or entity using PixelStack ("Recipient")'));
  lines.push('');
  lines.push(c(Y, '    Effective Date:     Upon acceptance via CLI interaction.'));
  lines.push('');

  // 2. DEFINITION
  lines.push(dividerLine());
  lines.push(cb(V, '  2. DEFINITION OF CONFIDENTIAL INFORMATION'));
  lines.push(c('#FFFFFF', '    "Confidential Information" means any and all proprietary data, including'));
  lines.push(c('#FFFFFF', '    but not limited to:'));
  lines.push('');
  lines.push(c(C, '    (a) Source code, object code, and binary files'));
  lines.push(c(C, '    (b) Architecture, system design, and deployment configurations'));
  lines.push(c(C, '    (c) API endpoints, authentication mechanisms, and security models'));
  lines.push(c(C, '    (d) Database schemas, migrations, and seed data'));
  lines.push(c(C, '    (e) Business logic, algorithms, and proprietary workflows'));
  lines.push(c(C, '    (f) License keys, access tokens, and authentication credentials'));
  lines.push(c(C, '    (g) Documentation, guides, and internal communications'));
  lines.push(c(C, '    (h) Any derivative works or modifications thereof'));
  lines.push('');
  lines.push(cb(R, '      >>> ALL ABOVE ARE CONFIDENTIAL. NO EXCEPTIONS. <<<'));
  lines.push('');

  // 3. RESTRICTIONS
  lines.push(dividerLine());
  lines.push(cb(V, '  3. STRICT PROHIBITIONS'));
  lines.push(c('#FFFFFF', '    The Recipient SHALL NOT, under any circumstances:'));
  lines.push('');
  lines.push(cb(R, '    (a) Copy, duplicate, or reproduce Confidential Information'));
  lines.push(cb(R, '    (b) Disclose, publish, or share with any third party'));
  lines.push(cb(R, '    (c) Reverse-engineer, decompile, or disassemble any software'));
  lines.push(cb(R, '    (d) Create derivative works, forks, or competing products'));
  lines.push(cb(R, '    (e) Remove or alter any proprietary notices or watermarks'));
  lines.push(cb(R, '    (f) Use Confidential Information for any unauthorized purpose'));
  lines.push(cb(R, '    (g) Share license keys, download tokens, or access credentials'));
  lines.push(cb(R, '    (h) Host, publish, or distribute the software on any registry'));
  lines.push('');
  lines.push(cb(R, '  ⚠  VIOLATION OF ANY PROHIBITION MAY RESULT IN LEGAL ACTION.'));
  lines.push('');

  // 4. PERMITTED USE
  lines.push(dividerLine());
  lines.push(cb(V, '  4. PERMITTED USE'));
  lines.push(c('#FFFFFF', '    Recipient is granted a LIMITED, NON-TRANSFERABLE, REVOCABLE license to:'));
  lines.push('');
  lines.push(c(C, '    (a) Install and use PixelStack Lite for internal evaluation only'));
  lines.push(c(C, '    (b) Access documentation for the purpose of authorized testing'));
  lines.push(c(C, '    (c) Provide feedback to the Company (which becomes Company property)'));
  lines.push('');
  lines.push(cb(Y, '      This license does NOT grant ownership or redistribution rights.'));
  lines.push('');

  // 5. OBLIGATIONS
  lines.push(dividerLine());
  lines.push(cb(V, '  5. RECIPIENT OBLIGATIONS'));
  lines.push(c('#FFFFFF', '    The Recipient agrees to:'));
  lines.push('');
  lines.push(c(C, '    (a) Protect Confidential Information with at least the same degree'));
  lines.push(c(C, '        of care used to protect their own confidential information'));
  lines.push(c(C, '    (b) Limit access to personnel with a legitimate need-to-know'));
  lines.push(c(C, '    (c) Not transfer or assign this Agreement or any rights herein'));
  lines.push(c(C, '    (d) Immediately notify the Company of any unauthorized disclosure'));
  lines.push(c(C, '    (e) Return or destroy all Confidential Information upon request'));
  lines.push(c(C, '    (f) Cooperate with the Company in investigating any breach'));
  lines.push('');

  // 6. INTELLECTUAL PROPERTY
  lines.push(dividerLine());
  lines.push(cb(V, '  6. INTELLECTUAL PROPERTY'));
  lines.push(c('#FFFFFF', '    All Confidential Information remains the sole property of the Company.'));
  lines.push(c('#FFFFFF', '    Nothing in this Agreement grants the Recipient any rights in the'));
  lines.push(c('#FFFFFF', '    Company\'s intellectual property, including but not limited to:'));
  lines.push('');
  lines.push(c(C, '    (a) Patents, trademarks, copyrights, and trade secrets'));
  lines.push(c(C, '    (b) Any derivative works or improvements thereof'));
  lines.push(c(C, '    (c) Any data, analytics, or insights derived from the software'));
  lines.push('');
  lines.push(cb(R, '      >>> YOU OWN NOTHING. ALL RIGHTS RESERVED BY THE COMPANY. <<<'));
  lines.push('');

  // 7. BREACH
  lines.push(dividerLine());
  lines.push(cb(V, '  7. BREACH AND REMEDIES'));
  lines.push(c('#FFFFFF', '    In the event of a breach or threatened breach:'));
  lines.push('');
  lines.push(c(C, '    (a) The Company may seek immediate injunctive relief'));
  lines.push(c(C, '    (b) The Recipient shall be liable for all damages, costs, and'));
  lines.push(c(C, '        attorney\'s fees incurred by the Company'));
  lines.push(c(C, '    (c) The Company may terminate all access and licenses immediately'));
  lines.push(c(C, '    (d) The Recipient shall cooperate fully in any legal proceedings'));
  lines.push('');
  lines.push(cb(R, '  ⚠  BREACH MAY RESULT IN IRREVERSIBLE LEGAL CONSEQUENCES.'));
  lines.push('');

  // 8. TERM
  lines.push(dividerLine());
  lines.push(cb(V, '  8. TERM AND TERMINATION'));
  lines.push(c(C, '    (a) This Agreement is effective from the date of acceptance'));
  lines.push(c(C, '    (b) Remains in force for 3 (three) years from acceptance'));
  lines.push(c(C, '    (c) Confidentiality obligations survive termination indefinitely'));
  lines.push(c(C, '    (d) The Company may terminate at any time with written notice'));
  lines.push(c(C, '    (e) Upon termination, all materials must be destroyed within 7 days'));
  lines.push('');

  // 9. GOVERNING LAW
  lines.push(dividerLine());
  lines.push(cb(V, '  9. GOVERNING LAW AND JURISDICTION'));
  lines.push(c(C, '    (a) This Agreement is governed by applicable international laws'));
  lines.push(c(C, '    (b) Any disputes shall be resolved through binding arbitration'));
  lines.push(c(C, '    (c) The prevailing party is entitled to recover all costs'));
  lines.push(c(C, '    (d) Injunctive relief may be sought in any court of competent'));
  lines.push(c(C, '        jurisdiction without prior notice to the Recipient'));
  lines.push('');

  // 10. DISCLAIMER
  lines.push(dividerLine());
  lines.push(cb(V, '  10. DISCLAIMER OF WARRANTIES'));
  lines.push(cb(R, '    THE SOFTWARE IS PROVIDED "AS IS" WITHOUT WARRANTY OF ANY KIND.'));
  lines.push(cb(R, '    THE COMPANY DISCLAIMS ALL WARRANTIES, EXPRESS OR IMPLIED,'));
  lines.push(cb(R, '    INCLUDING BUT NOT LIMITED TO MERCHANTABILITY, FITNESS FOR A'));
  lines.push(cb(R, '    PARTICULAR PURPOSE, AND NON-INFRINGEMENT. THE COMPANY SHALL'));
  lines.push(cb(R, '    NOT BE LIABLE FOR ANY DAMAGES ARISING FROM USE OF THE SOFTWARE.'));
  lines.push('');

  // FINAL
  lines.push(dividerLine());
  lines.push('');
  lines.push(cb(R, '  ╔══════════════════════════════════════════════════════════════╗'));
  lines.push(cb(R, '  ║') + cb('#FFFFFF', '  BY ACCEPTING THIS AGREEMENT, YOU ACKNOWLEDGE THAT YOU    ') + cb(R, '║'));
  lines.push(cb(R, '  ║') + cb('#FFFFFF', '  HAVE READ, UNDERSTAND, AND AGREE TO ALL TERMS HEREIN.     ') + cb(R, '║'));
  lines.push(cb(R, '  ║') + cb('#FFFFFF', '  VIOLATION MAY RESULT IN LEGAL ACTION AND FINES.            ') + cb(R, '║'));
  lines.push(cb(R, '  ╚══════════════════════════════════════════════════════════════╝'));
  lines.push('');

  return lines.join('\n');
}

export async function showNDA(): Promise<boolean> {
  section('Legal Agreement');
  console.log(renderNDA());

  const { accepted } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'accepted',
      message: cb(R, '  I have read and accept all terms of this agreement:'),
      default: false,
    },
  ]);

  console.log('');

  if (!accepted) {
    console.log(cb(R, '  ✘ Installation cancelled. You must accept the NDA to continue.'));
    console.log('');
    return false;
  }

  console.log(cb(G, `  ✔ NDA accepted at ${new Date().toISOString()}`));
  console.log('');
  return true;
}
