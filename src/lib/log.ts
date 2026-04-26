import chalk from "chalk";

export const log = {
  step(current: number, total: number, message: string): void {
    console.log(chalk.blue(`[${current}/${total}]`) + ` ${message}`);
  },
  success(message: string): void {
    console.log(chalk.green("  ✓ ") + message);
  },
  error(message: string): void {
    console.error(chalk.red("  ✗ ") + message);
  },
  warn(message: string): void {
    console.log(chalk.yellow("  ⚠ ") + message);
  },
  info(message: string): void {
    console.log(chalk.gray("  ℹ ") + message);
  },
  header(message: string): void {
    console.log("\n" + chalk.bold.blue(message));
    console.log(chalk.blue("─".repeat(60)));
  },
  blank(): void {
    console.log();
  },
};
