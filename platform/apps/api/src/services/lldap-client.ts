import { logger } from '../utils/logger.js';
import { lldapBreaker } from './circuit-breaker.service.js';

const LLDAP_BASE_URL = process.env.LLDAP_API_URL || 'http://lldap:17170';
const LLDAP_ADMIN_USER = process.env.LLDAP_ADMIN_USER || 'admin';
const LLDAP_ADMIN_PASSWORD = process.env.LLDAP_ADMIN_PASSWORD || '';
const LLDAP_TIMEOUT_MS = 10000;

let cachedToken: { token: string; expiresAt: number } | null = null;

async function login(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now()) {
    return cachedToken.token;
  }

  const res = await lldapBreaker.execute(async () => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), LLDAP_TIMEOUT_MS);
    try {
      return await fetch(`${LLDAP_BASE_URL}/auth/simple/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: LLDAP_ADMIN_USER, password: LLDAP_ADMIN_PASSWORD }),
        signal: ctrl.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  });

  if (!res.ok) {
    const body = await res.text();
    logger.error(`[LLDAP] Login failed (${res.status}): ${body}`);
    throw new Error(`LLDAP login failed (${res.status})`);
  }

  const data = (await res.json()) as { token: string };
  if (!data.token) {
    throw new Error('LLDAP login returned no token');
  }

  // JWT is valid for 1 day; refresh after 12h to be safe.
  cachedToken = { token: data.token, expiresAt: Date.now() + 12 * 60 * 60 * 1000 };
  return data.token;
}

async function graphql<T>(query: string, variables?: Record<string, unknown>): Promise<T> {
  const token = await login();
  const res = await lldapBreaker.execute(async () => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), LLDAP_TIMEOUT_MS);
    try {
      return await fetch(`${LLDAP_BASE_URL}/api/graphql`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ query, variables }),
        signal: ctrl.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  });

  if (!res.ok) {
    const body = await res.text();
    logger.error(`[LLDAP] GraphQL failed (${res.status}): ${body}`);
    throw new Error(`LLDAP GraphQL request failed (${res.status})`);
  }

  const data = (await res.json()) as { data?: T; errors?: Array<{ message: string }> };
  const errors = data.errors;
  if (errors && errors.length > 0) {
    const firstError = errors[0]!;
    throw new Error(`LLDAP GraphQL error: ${firstError.message}`);
  }
  if (data.data === undefined) {
    throw new Error('LLDAP GraphQL response missing data');
  }
  return data.data;
}

export interface LdapUser {
  id: string;
  email: string;
  displayName: string;
  firstName: string;
  lastName: string;
  groups: Array<{ id: number; displayName: string }>;
}

export interface LdapGroup {
  id: number;
  displayName: string;
  users: Array<{ id: string }>;
}

export async function lldapListUsers(): Promise<LdapUser[]> {
  return graphql<{ users: LdapUser[] }>(`query { users { id email displayName firstName lastName groups { id displayName } } }`).then(
    (r) => r.users
  );
}

export async function lldapGetUser(userId: string): Promise<LdapUser | null> {
  try {
    const r = await graphql<{ user: LdapUser }>(`query($id: String!) { user(userId: $id) { id email displayName firstName lastName groups { id displayName } } }`, { id: userId });
    return r.user || null;
  } catch {
    return null;
  }
}

export async function lldapListGroups(): Promise<LdapGroup[]> {
  return graphql<{ groups: LdapGroup[] }>(`query { groups { id displayName users { id } } }`).then((r) => r.groups);
}

export async function lldapCreateGroup(displayName: string): Promise<LdapGroup> {
  return graphql<{ createGroup: LdapGroup }>(
    `mutation($name: String!) { createGroup(name: $name) { id displayName } }`,
    { name: displayName }
  ).then((r) => r.createGroup);
}

export async function lldapEnsureGroup(displayName: string): Promise<LdapGroup> {
  const groups = await lldapListGroups();
  const existing = groups.find((g) => g.displayName === displayName);
  if (existing) return existing;
  return lldapCreateGroup(displayName);
}

export async function lldapCreateUser(input: {
  id: string;
  email?: string;
  displayName?: string;
  firstName?: string;
  lastName?: string;
}): Promise<LdapUser> {
  return graphql<{ createUser: LdapUser }>(
    `mutation($user: CreateUserInput!) { createUser(user: $user) { id email displayName firstName lastName } }`,
    { user: input }
  ).then((r) => r.createUser);
}

export async function lldapUpdateUser(input: {
  id: string;
  email?: string;
  displayName?: string;
  firstName?: string;
  lastName?: string;
}): Promise<void> {
  await graphql<{ updateUser: { ok: boolean } }>(
    `mutation($user: UpdateUserInput!) { updateUser(user: $user) { ok } }`,
    { user: input }
  );
}

export async function lldapDeleteUser(userId: string): Promise<void> {
  await graphql<{ deleteUser: { ok: boolean } }>(
    `mutation($id: String!) { deleteUser(userId: $id) { ok } }`,
    { id: userId }
  );
}

export async function lldapAddUserToGroup(userId: string, groupId: number): Promise<void> {
  await graphql<{ addUserToGroup: { ok: boolean } }>(
    `mutation($userId: String!, $groupId: Int!) { addUserToGroup(userId: $userId, groupId: $groupId) { ok } }`,
    { userId, groupId }
  );
}

export async function lldapRemoveUserFromGroup(userId: string, groupId: number): Promise<void> {
  await graphql<{ removeUserFromGroup: { ok: boolean } }>(
    `mutation($userId: String!, $groupId: Int!) { removeUserFromGroup(userId: $userId, groupId: $groupId) { ok } }`,
    { userId, groupId }
  );
}

/**
 * Set a user's password via the LDAP extended password operation.
 * LLDAP deliberately exposes no GraphQL mutation for this; the OPAQUE-based
 * operation is only reachable over LDAP. We bind as the admin user and issue
 * the RFC 3062 password modify extended operation.
 */
export async function lldapSetPassword(userId: string, password: string): Promise<void> {
  // Dynamic import so ldapjs is only required when LLDAP password ops are used.
  // Depending on the CJS/ESM interop of the installed ldapjs build, `createClient`
  // may be a top-level named export or nested under `default`.
  const ldapModule: any = await import('ldapjs');
  const ldap = ldapModule.createClient ? ldapModule : ldapModule.default;
  const createClient = ldap?.createClient;
  if (typeof createClient !== 'function') {
    throw new Error('ldapjs createClient unavailable in this build');
  }

  const client: any = createClient({
    url: process.env.LLDAP_LDAP_URL || 'ldap://lldap:3890',
    reconnect: false,
  });

  const baseDn = process.env.LLDAP_LDAP_BASE_DN || 'dc=artemify,dc=cloud';
  const adminDn = `cn=${LLDAP_ADMIN_USER},ou=people,${baseDn}`;
  const userDn = `cn=${userId},ou=people,${baseDn}`;

  await new Promise<void>((resolve, reject) => {
    client.bind(adminDn, LLDAP_ADMIN_PASSWORD, (err: Error | null) => {
      if (err) reject(err);
      else resolve();
    });
  });

  await new Promise<void>((resolve, reject) => {
    // ldapjs v3 exop signature is `exop(name, value, controls?, callback)` —
    // passing an object throws "name (string) is required". The requestValue
    // is the RFC 3062 text form (field: value) as a Buffer.
    const passwordModifyOid = '1.3.6.1.4.1.4203.1.11.1';
    const requestValue = Buffer.from(
      `userIdentity:${userDn}\nnewPassword:${password}`,
      'utf8',
    );
    client.exop(passwordModifyOid, requestValue, (err: Error | null) => {
      if (err) reject(err);
      else resolve();
    });
  });

  client.unbind();
}