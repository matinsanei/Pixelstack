// A simple logger utility with colored output

import chalk from 'chalk'; // ایمپورت کردن کتابخانه chalk

const getTimestamp = () => new Date().toISOString();

export const logger = {
  info: (message, ...args) => {
    // رنگ آبی برای INFO
    console.log(chalk.blue(`[INFO] ${getTimestamp()}: ${message}`), ...args);
  },
  warn: (message, ...args) => {
    // رنگ زرد برای WARN
    console.warn(chalk.yellow(`[WARN] ${getTimestamp()}: ${message}`), ...args);
  },
  error: (message, ...args) => {
    // رنگ قرمز برای ERROR
    console.error(chalk.red(`[ERROR] ${getTimestamp()}: ${message}`), ...args);
  },
  // می‌تونی متدهای جدیدی برای رنگ‌های دیگه هم اضافه کنی
  success: (message, ...args) => {
    // رنگ سبز برای SUCCESS
    console.log(chalk.green(`[SUCCESS] ${getTimestamp()}: ${message}`), ...args);
  },
  debug: (message, ...args) => {
    // رنگ خاکستری برای DEBUG
    console.log(chalk.gray(`[DEBUG] ${getTimestamp()}: ${message}`), ...args);
  }
};
