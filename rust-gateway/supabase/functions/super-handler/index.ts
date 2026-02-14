import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

// Environment variables
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
const PRIVATE_KEY = Deno.env.get('APP_PRIVATE_KEY') ?? 'your-hardcoded-private-key-here'

// Constants
const MAX_LICENSE_KEY_LENGTH = 100
const MAX_HARDWARE_ID_LENGTH = 200

/**
 * Enterprise-grade License Validation Handler
 * 
 * Features:
 * - HMAC-SHA256 signature generation (matches Rust implementation)
 * - Comprehensive input validation
 * - Audit logging for all validation attempts
 * - Proper error handling and status codes
 * - Hardware ID binding on first use
 */
serve(async (req) => {
  const startTime = Date.now()
  let requestId = crypto.randomUUID()
  
  try {
    // Validate HTTP method
    if (req.method !== 'POST') {
      return new Response(
        JSON.stringify({ error: 'Method not allowed', code: 405 }), 
        { status: 405, headers: { "Content-Type": "application/json" } }
      )
    }

    // Parse and validate request body
    const body = await req.json()
    const { license_key, hardware_id } = body

    // Input validation
    if (!license_key || typeof license_key !== 'string') {
      return respondWithError('Invalid license_key', 400, requestId)
    }
    
    if (!hardware_id || typeof hardware_id !== 'string') {
      return respondWithError('Invalid hardware_id', 400, requestId)
    }

    if (license_key.length > MAX_LICENSE_KEY_LENGTH) {
      return respondWithError('License key too long', 400, requestId)
    }

    if (hardware_id.length > MAX_HARDWARE_ID_LENGTH) {
      return respondWithError('Hardware ID too long', 400, requestId)
    }

    // Initialize Supabase client
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

    // Fetch license from database
    const { data: license, error: fetchError } = await supabase
      .from('licenses')
      .select('*')
      .eq('license_key', license_key)
      .single()

    // Log validation attempt
    await logValidationAttempt(supabase, {
      request_id: requestId,
      license_key,
      hardware_id,
      success: false,
      error_message: null,
      ip_address: req.headers.get('x-forwarded-for') || 'unknown'
    })

    // Check if license exists
    if (fetchError || !license) {
      await updateValidationLog(supabase, requestId, false, 'License not found')
      return respondWithError('License not found', 404, requestId)
    }

    // Validate license status
    const now = new Date()
    const expiry = new Date(license.expiry_date)
    
    if (!license.is_active) {
      await updateValidationLog(supabase, requestId, false, 'License is inactive')
      return respondWithError('License is inactive', 403, requestId)
    }

    if (expiry < now) {
      await updateValidationLog(supabase, requestId, false, 'License expired')
      return respondWithError('License expired', 403, requestId)
    }

    // Hardware ID binding logic
    if (!license.hardware_id) {
      // First activation - bind hardware ID
      const { error: updateError } = await supabase
        .from('licenses')
        .update({ 
          hardware_id,
          activated_at: new Date().toISOString(),
          last_validated_at: new Date().toISOString()
        })
        .eq('id', license.id)

      if (updateError) {
        console.error('Failed to bind hardware ID:', updateError)
        await updateValidationLog(supabase, requestId, false, 'Failed to bind hardware')
        return respondWithError('Internal server error', 500, requestId)
      }

      console.log(`License ${license_key} bound to hardware ${hardware_id}`)
    } else if (license.hardware_id !== hardware_id) {
      // Hardware ID mismatch
      await updateValidationLog(supabase, requestId, false, 'Hardware ID mismatch')
      return respondWithError('Hardware ID mismatch', 403, requestId)
    } else {
      // Valid license - update last validated timestamp
      await supabase
        .from('licenses')
        .update({ last_validated_at: new Date().toISOString() })
        .eq('id', license.id)
    }

    // Generate HMAC-SHA256 signature (matches Rust implementation)
    // Message format: license_key + hardware_id + expires_at
    const message = `${license_key}${hardware_id}${license.expiry_date}`
    const signature = await generateHmacSignature(message, PRIVATE_KEY)

    // Update validation log with success
    await updateValidationLog(supabase, requestId, true, null)

    // Return success response
    const responseTime = Date.now() - startTime
    console.log(`✓ License ${license_key} validated successfully in ${responseTime}ms`)

    return new Response(
      JSON.stringify({ 
        status: 'valid',
        signature: signature,
        expires_at: license.expiry_date,
        request_id: requestId
      }),
      { 
        status: 200,
        headers: { 
          "Content-Type": "application/json",
          "X-Request-ID": requestId,
          "X-Response-Time": `${responseTime}ms`
        } 
      }
    )

  } catch (err) {
    console.error('Unexpected error:', err)
    return respondWithError('Internal server error', 500, requestId)
  }
})

/**
 * Generate HMAC-SHA256 signature using Web Crypto API
 * This matches the Rust implementation using ring::hmac
 */
async function generateHmacSignature(message: string, key: string): Promise<string> {
  const encoder = new TextEncoder()
  const keyData = encoder.encode(key)
  const messageData = encoder.encode(message)

  // Import key for HMAC
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyData,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )

  // Generate HMAC signature
  const signatureBuffer = await crypto.subtle.sign(
    'HMAC',
    cryptoKey,
    messageData
  )

  // Convert to hex string
  const hashArray = Array.from(new Uint8Array(signatureBuffer))
  const signature = hashArray.map(b => b.toString(16).padStart(2, '0')).join('')

  return signature
}

/**
 * Log validation attempt to audit table
 */
async function logValidationAttempt(
  supabase: any, 
  logData: {
    request_id: string,
    license_key: string,
    hardware_id: string,
    success: boolean,
    error_message: string | null,
    ip_address: string
  }
) {
  try {
    await supabase
      .from('license_validation_logs')
      .insert({
        ...logData,
        created_at: new Date().toISOString()
      })
  } catch (err) {
    console.error('Failed to log validation attempt:', err)
  }
}

/**
 * Update validation log with final result
 */
async function updateValidationLog(
  supabase: any,
  requestId: string,
  success: boolean,
  errorMessage: string | null
) {
  try {
    await supabase
      .from('license_validation_logs')
      .update({ 
        success, 
        error_message: errorMessage,
        updated_at: new Date().toISOString()
      })
      .eq('request_id', requestId)
  } catch (err) {
    console.error('Failed to update validation log:', err)
  }
}

/**
 * Standard error response helper
 */
function respondWithError(message: string, status: number, requestId: string) {
  console.error(`✗ [${requestId}] Error ${status}: ${message}`)
  
  return new Response(
    JSON.stringify({ 
      error: message,
      code: status,
      request_id: requestId
    }),
    { 
      status,
      headers: { 
        "Content-Type": "application/json",
        "X-Request-ID": requestId
      } 
    }
  )
}
