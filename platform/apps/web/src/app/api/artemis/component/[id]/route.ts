// File: src/app/api/artemis/component/[id]/route.ts
// ACTION: Replace the entire file content with this simplified, refactored version.

import { NextRequest, NextResponse } from 'next/server';
import { getArtemisComponentCode } from '@/modules/artemis/lib/api'; // <-- IMPORT our centralized function
import { logger } from '@/lib/logger';

/**
 * @fileoverview Artemis Component API Route (Refactored)
 * @route /api/artemis/component/[id]
 *
 * This endpoint now acts as a secure public proxy. It delegates the actual
 * fetching logic to the centralized `getArtemisComponentCode` server utility,
 * ensuring code consistency and maintainability.
 */
export async function GET(
  request: NextRequest,
  context: { params: { id: string } } // Corrected context type for App Router
) {
  const { id } = context.params;

  try {
    // --- DELEGATION ---
    // All the complex logic (URL, headers, error handling) is now in one place.
    const componentCode = await getArtemisComponentCode(id);

    // We can still shape the public response if needed, but the core data comes from the utility.
    return NextResponse.json({
      code: componentCode,
      componentName: id, // Can be enhanced if getArtemisComponentCode returns more data
      timestamp: new Date().toISOString(),
    });

  } catch (error) {
    logger.error(`[API Route /api/artemis/component] Failed to get component '${id}':`, error);
    
    // Provide a generic error to the client. The detailed error is logged on the server.
    return NextResponse.json(
      {
        error: 'Failed to retrieve component.',
      },
      { status: 500 }
    );
  }
}


