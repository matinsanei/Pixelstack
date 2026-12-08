// src/services/edge-access.service.ts
//
// Edge (Authelia/LLDAP) access provisioning for hub shop owners.
//
// Hub auth is OTP/passwordless and stays that way. The Authelia gate in
// front of artemis.* / cms.* needs LDAP passwords, so each owner gets:
//   1. an LLDAP identity (id derived from hub email, mail = hub email —
//      Authelia's users_filter accepts uid OR mail, so owners log in with
//      the same email they use on the hub),
//   2. membership in the `clients` group (Authelia rule, one_factor),
//   3. ONE edge password for all edge domains (shown once, mirrored to the
//      shop vault as EDGE_PASSWORD for owner reveal — same pattern as CMS).
//
// User/group management goes through the LLDAP GraphQL API with the service
// admin JWT. Passwords CANNOT be set over GraphQL — they are set with the
// official lldap_set_password binary via `docker exec` into the lldap
// container (custom-api mounts the docker socket RW for exactly this).

import axios from "axios";
import crypto from "crypto";
import { spawn } from "child_process";
import { setSecret } from "./shop-secrets.service.js";
import { logger } from "../utils/logger.js";

export const EDGE_PASSWORD_KEY = "EDGE_PASSWORD";
export const EDGE_CLIENTS_GROUP = "clients";

const LLDAP_URL = process.env.LLDAP_URL || "http://lldap:17170";
// Base URL as seen FROM INSIDE the lldap container (for lldap_set_password).
const LLDAP_INNER_URL = process.env.LLDAP_INNER_URL || "http://127.0.0.1:17170";
const LLDAP_ADMIN_USERNAME = process.env.LLDAP_ADMIN_USERNAME || "admin";
const LLDAP_CONTAINER = process.env.LLDAP_CONTAINER || "pixelstack_lldap";
const LLDAP_SET_PASSWORD_BIN =
  process.env.LLDAP_SET_PASSWORD_BIN || "/app/lldap_set_password";

// --- service admin JWT (cached, refreshed on 401) ---------------------------

let cachedJwt: string | null = null;
let jwtValidUntil = 0;

async function adminToken(): Promise<string> {
  if (cachedJwt && Date.now() < jwtValidUntil - 60_000) return cachedJwt;
  const password = process.env.LLDAP_ADMIN_PASSWORD || "";
  if (!password) {
    throw new Error(
      "LLDAP_ADMIN_PASSWORD not configured — edge provisioning unavailable.",
    );
  }
  // NOTE: LLDAP has NO GraphQL login mutation — auth is REST:
  // POST /auth/simple/login {username,password} → {token, refreshToken}.
  const res = await axios.post(
    `${LLDAP_URL}/auth/simple/login`,
    { username: LLDAP_ADMIN_USERNAME, password },
    { timeout: 10_000 },
  );
  const token = res.data?.token;
  if (!token) {
    throw new Error(
      `LLDAP admin login failed: ${JSON.stringify(res.data).slice(0, 200)}`,
    );
  }
  cachedJwt = token;
  jwtValidUntil = Date.now() + 50 * 60_000; // JWTs live ~1 day; refresh early
  return token;
}

async function gql<T>(query: string, variables?: unknown): Promise<T> {
  const doCall = async (token: string) =>
    axios
      .post(
        `${LLDAP_URL}/api/graphql`,
        { query, variables },
        { timeout: 15_000, headers: { Authorization: `Bearer ${token}` } },
      )
      .then((r) => {
        if (r.data?.errors?.length) {
          const err: any = new Error(
            r.data.errors.map((e: any) => e.message).join("; ").slice(0, 300),
          );
          err.graphqlErrors = r.data.errors;
          throw err;
        }
        return r.data.data as T;
      });
  try {
    return await doCall(await adminToken());
  } catch (error: any) {
    if (error?.response?.status === 401) {
      cachedJwt = null;
      return doCall(await adminToken());
    }
    throw error;
  }
}

// --- username mapping (LLDAP ids cannot contain @) --------------------------

export function usernameFor(email: string): string {
  const id = String(email || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^[_.-]+|[_.-]+$/g, "")
    .slice(0, 64);
  if (!id) throw new Error("Cannot derive an LLDAP username from empty email.");
  return id;
}

// --- users & groups ----------------------------------------------------------

export async function lldapUserExists(username: string): Promise<boolean> {
  try {
    const data = await gql<{ user: { id: string } }>(
      `query($id:String!){user(userId:$id){id}}`,
      { id: username },
    );
    return !!data?.user?.id;
  } catch {
    return false;
  }
}

export async function ensureLldapUser(email: string, displayName?: string): Promise<{ id: string; created: boolean }> {
  const id = usernameFor(email);
  if (await lldapUserExists(id)) return { id, created: false };
  const name = (displayName || email.split("@")[0] || id).slice(0, 128);
  await gql(`mutation($u:CreateUserInput!){createUser(user:$u){id}}`, {
    u: { id, email: email.trim().toLowerCase(), displayName: name },
  });
  logger.info({ user: id }, "[edge-access] LLDAP user created");
  return { id, created: true };
}

async function clientsGroupId(): Promise<number> {
  const data = await gql<{ groups: { id: number; displayName: string }[] }>(
    `{groups{id displayName}}`,
  );
  const found = (data?.groups || []).find((g) => g.displayName === EDGE_CLIENTS_GROUP);
  if (found) return found.id;
  const created = await gql<{ createGroup: { id: number } }>(
    `mutation($n:String!){createGroup(name:$n){id}}`,
    { n: EDGE_CLIENTS_GROUP },
  );
  logger.info("[edge-access] LLDAP group 'clients' created");
  return created.createGroup.id;
}

export async function ensureClientsMembership(username: string): Promise<{ member: boolean }> {
  const data = await gql<{ user: { groups: { displayName: string }[] } }>(
    `query($id:String!){user(userId:$id){groups{displayName}}}`,
    { id: username },
  );
  const groups = data?.user?.groups?.map((g) => g.displayName) || [];
  if (groups.includes(EDGE_CLIENTS_GROUP)) return { member: true };
  // admins group membership is also sufficient at the Authelia layer, but
  // clients must never be added there — keep the two populations disjoint.
  const gid = await clientsGroupId();
  await gql(`mutation($u:String!,$g:Int!){addUserToGroup(userId:$u,groupId:$g){ok}}`, {
    u: username,
    g: gid,
  });
  logger.info({ user: username }, "[edge-access] added to 'clients' group");
  return { member: true };
}

// --- passwords (official binary via docker exec) ----------------------------

function dockerExec(args: string[], stdin: string): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn("docker", args, { timeout: 30_000 });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => (stdout += d.toString()));
    child.stderr.on("data", (d) => (stderr += d.toString()));
    child.on("error", reject);
    child.on("close", (code) =>
      code === 0 ? resolve({ stdout, stderr }) : reject(new Error(`docker ${args[1]} exited ${code}: ${stderr.slice(0, 300)}`)),
    );
    child.stdin.write(stdin);
    child.stdin.end();
  });
}

export async function setEdgePassword(
  slug: string,
  email: string,
  password: string,
): Promise<{ changed: boolean }> {
  if (!password || password.length < 12) {
    throw new Error("Edge password must be at least 12 characters.");
  }
  const { id } = await ensureLldapUser(email);
  await ensureClientsMembership(id);
  // lldap_set_password CLI: --base-url (as seen from inside lldap netns)
  // --username USER, new password via stdin.
  await dockerExec(
    ["exec", "-i", LLDAP_CONTAINER, LLDAP_SET_PASSWORD_BIN, "--base-url", LLDAP_INNER_URL, "--username", id],
    password + "\n"
  );
  await setSecret(slug, EDGE_PASSWORD_KEY, password, null);
  logger.info({ user: id, shop: slug }, "[edge-access] edge password set");
  return { changed: true };
}

export function generateEdgePassword(): string {
  return "edge-" + crypto.randomBytes(15).toString("base64url");
}

export interface EdgeLogin {
  username: string;
  exists: boolean;
  inClientsGroup: boolean;
}

export async function ensureEdgeLogin(email: string, displayName?: string): Promise<EdgeLogin> {
  const clean = String(email || "").trim().toLowerCase();
  if (!clean) throw new Error("Email required.");
  const { id, created } = await ensureLldapUser(clean, displayName);
  const { member } = await ensureClientsMembership(id);
  return { username: id, exists: !created, inClientsGroup: member };
}
