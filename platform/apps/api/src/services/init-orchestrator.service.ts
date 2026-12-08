/**
 * Enterprise Initialization Orchestrator Service
 * Manages startup sequence, retries, and circuit breakers
 */

import { logger } from "../utils/logger.js";
import { getInitConfig, shouldLogError, type InitConfig } from "../config/init-config.js";

export interface InitTask {
  name: string;
  execute: () => Promise<any>;
  timeoutMs: number;
  retries: number;
  isCritical: boolean;
}

export class InitOrchestrator {
  private config: InitConfig;
  private tasks: Map<string, InitTask> = new Map();
  private results: Map<string, { success: boolean; error?: unknown; duration: number }> = new Map();

  constructor(config?: InitConfig) {
    this.config = config || getInitConfig();
  }

  /**
   * Register a task to be executed during initialization
   */
  registerTask(task: InitTask): void {
    this.tasks.set(task.name, task);
  }

  /**
   * Execute all tasks according to startup sequence
   */
  async executeStartupSequence(): Promise<void> {
    logger.info('Starting enterprise initialization sequence...');

    const startTime = Date.now();
    let criticalFailures = 0;

    for (const phase of this.config.startupSequence.phases) {
      logger.info(`Starting phase: ${phase.name}`);
      const phaseStart = Date.now();

      const phaseResults = await Promise.allSettled(
        phase.tasks.map(taskName => this.executeTask(taskName, phase.timeoutMs))
      );

      // Check for critical failures
      phaseResults.forEach((result, index) => {
        const taskName = phase.tasks[index] as string;
        const task = this.tasks.get(taskName);

        if (result.status === 'rejected' && task && task.isCritical && !phase.continueOnError) {
          criticalFailures++;
          const error = result.reason;
          if (shouldLogError(error, this.config)) {
            logger.error(`Critical task "${taskName}" failed:`, error instanceof Error ? error.message : String(error));
          }
        }
      });

      const phaseDuration = Date.now() - phaseStart;
      logger.info(`Phase "${phase.name}" completed in ${phaseDuration}ms`);

      if (criticalFailures > 0 && !phase.continueOnError) {
        logger.error(`Aborting startup due to ${criticalFailures} critical failures in phase "${phase.name}"`);
        throw new Error(`Startup aborted: ${criticalFailures} critical task(s) failed`);
      }
    }

    const totalDuration = Date.now() - startTime;
    logger.info(`Initialization sequence completed in ${totalDuration}ms`);

    // Log summary
    this.logSummary();
  }

  /**
   * Execute a single task with retries and timeout
   */
  private async executeTask(taskName: string, phaseTimeoutMs: number): Promise<void> {
    const task = this.tasks.get(taskName);
    if (!task) {
      throw new Error(`Task "${taskName}" not registered`);
    }

    const taskStart = Date.now();
    let lastError: unknown;

    for (let attempt = 1; attempt <= task.retries + 1; attempt++) {
      try {
        const timeout = Math.min(task.timeoutMs, phaseTimeoutMs);
        await this.executeWithTimeout(task.execute.bind(task), timeout);

        const duration = Date.now() - taskStart;
        this.results.set(taskName, { success: true, duration });

        logger.debug(`Task "${taskName}" completed successfully (attempt ${attempt})`);
        return;
      } catch (error) {
        lastError = error;

        if (attempt <= task.retries) {
          const retryDelay = 1000 * Math.pow(2, attempt - 1); // Exponential backoff
          logger.debug(`Task "${taskName}" failed, retrying in ${retryDelay}ms...`);
          await new Promise(resolve => setTimeout(resolve, retryDelay));
        }
      }
    }

    const duration = Date.now() - taskStart;
    this.results.set(taskName, { success: false, error: lastError, duration });

    if (task.isCritical) {
      throw lastError;
    } else {
      // Non-critical task failure
      if (shouldLogError(lastError, this.config)) {
        logger.warn(`Non-critical task "${taskName}" failed after ${task.retries + 1} attempts`);
      }
    }
  }

  /**
   * Execute a function with timeout
   */
  private async executeWithTimeout<T>(
    fn: () => Promise<T>,
    timeoutMs: number
  ): Promise<T> {
    return Promise.race([
      fn(),
      new Promise<T>((_, reject) =>
        setTimeout(() => reject(new Error(`Timeout after ${timeoutMs}ms`)), timeoutMs)
      )
    ]);
  }

  /**
   * Log initialization summary
   */
  private logSummary(): void {
    const successfulTasks = Array.from(this.results.entries()).filter(([, result]) => result.success);
    const failedTasks = Array.from(this.results.entries()).filter(([, result]) => !result.success);

    logger.info(`Initialization summary:`);
    logger.info(`  Successful tasks: ${successfulTasks.length}/${this.results.size}`);

    if (failedTasks.length > 0) {
      logger.warn(`  Failed tasks: ${failedTasks.length}`);
      failedTasks.forEach(([taskName, result]) => {
        const errorMessage = result.error instanceof Error ? result.error.message : String(result.error);
        logger.warn(`    - ${taskName}: ${errorMessage}`);
      });
    }
  }

  /**
   * Get task execution results
   */
  getResults(): Map<string, { success: boolean; error?: unknown; duration: number }> {
    return new Map(this.results);
  }
}

// Singleton instance for global use
export const initOrchestrator = new InitOrchestrator();