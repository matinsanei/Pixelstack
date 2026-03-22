// Path: src/services/dashboard.service.ts

import api from "./api";
import { logger } from "@/lib/logger";
import type { DashboardData, Profile, Session } from "@/types";

/**
 * Dashboard Service
 *
 * Aggregates all data required for the user dashboard by querying
 * multiple backend endpoints in parallel. The service is designed
 * for production reliability and partial-failure tolerance.
 *
 * Behavior:
 * - Executes requests concurrently to minimize latency.
 * - Uses Promise.allSettled to tolerate partial failures.
 * - Logs structured events with request correlation IDs.
 * - Returns a normalized DashboardData object.
 *
 * @param userId       Unique user identifier (used for trace logging)
 * @param accessToken  Bearer access token used for API authentication
 * @returns DashboardData object or null if a critical failure occurs
 */
export async function fetchDashboardData(
  userId: string,
  accessToken: string
): Promise<DashboardData | null> {
  const requestId = crypto.randomUUID();

  logger.info(
    `[DashboardService:${requestId}] Fetching dashboard data for user ${userId}`
  );

  /**
   * Shared authentication header used across all API requests.
   */
  const authHeader = {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  };

  try {
    /**
     * Execute requests concurrently to reduce total response latency.
     * Promise.allSettled ensures all requests complete even if one fails.
     */
    const results = await Promise.allSettled([
      api.get<{ profile: Profile }>("/users/me/profile", authHeader),
      api.get<{ sessions: Session[] }>("/sessions/me", authHeader),
    ]);

    let profile: Profile | null = null;
    let sessions: Session[] = [];

    /**
     * Profile request handling
     */
    if (results[0].status === "fulfilled") {
      profile = results[0].value.data.profile;

      logger.info(
        `[DashboardService:${requestId}] Profile data retrieved successfully`
      );
    } else {
      logger.error(
        `[DashboardService:${requestId}] Profile request failed`,
        results[0].reason
      );
    }

    /**
     * Sessions request handling
     */
    if (results[1].status === "fulfilled") {
      sessions = results[1].value.data.sessions;

      logger.info(
        `[DashboardService:${requestId}] ${sessions.length} active sessions retrieved`
      );
    } else {
      logger.error(
        `[DashboardService:${requestId}] Sessions request failed`,
        results[1].reason
      );
    }

    /**
     * Construct normalized dashboard payload
     */
    const dashboardData: DashboardData = {
      profile,
      sessions,
    };

    logger.info(
      `[DashboardService:${requestId}] Dashboard data aggregation completed`
    );

    return dashboardData;
  } catch (error) {
    /**
     * Catch block is triggered only for unexpected runtime failures
     * such as runtime exceptions or infrastructure-level issues.
     */
    logger.error(
      `[DashboardService:${requestId}] Critical service failure`,
      error
    );

    return null;
  }
}