/// <reference types="node" />
/**
 * Safe, Idempotent Firestore -> Supabase Leads Migration Script
 *
 * Usage:
 *   1) Export leads JSON from Firestore (or pass a Bearer Firebase Admin ID token):
 *      Option A (JSON file):
 *        SUPABASE_URL="https://YOUR_PROJECT.supabase.co" \
 *        SUPABASE_SERVICE_ROLE_KEY="YOUR_SERVICE_ROLE_KEY" \
 *        npx tsx scripts/migrate-firestore-to-supabase.ts --file=./firestore-leads.json
 *
 *      Option B (Firestore REST API using an authenticated Admin Firebase ID token):
 *        SUPABASE_URL="https://YOUR_PROJECT.supabase.co" \
 *        SUPABASE_SERVICE_ROLE_KEY="YOUR_SERVICE_ROLE_KEY" \
 *        FIREBASE_ID_TOKEN="YOUR_ADMIN_FIREBASE_ID_TOKEN" \
 *        npx tsx scripts/migrate-firestore-to-supabase.ts
 *
 * Security:
 *   - NEVER hardcode SUPABASE_SERVICE_ROLE_KEY or commit it to git.
 *   - Safe to re-run: deduplicates via `source_external_id` (unique Firestore document ID).
 */

import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

interface RawLeadInput {
  id: string;
  name?: string;
  fullName?: string;
  phone?: string;
  whatsappNumber?: string;
  email?: string;
  city?: string;
  state?: string;
  interest?: string;
  interestType?: string;
  message?: string;
  status?: string;
  leadStatus?: string;
  ageConfirmed?: boolean;
  consent?: boolean;
  createdAt?: string | { _seconds?: number; seconds?: number };
  submittedAt?: string | { _seconds?: number; seconds?: number };
  updatedAt?: string | { _seconds?: number; seconds?: number };
}

function normalizePhone(raw: unknown): string {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

function normalizeInterest(raw: unknown): string {
  if (
    raw === 'Work From Home Business Opportunity' ||
    raw === 'Work From Home Opportunity' ||
    raw === 'Product Information' ||
    raw === 'Both'
  ) {
    return raw;
  }
  return 'Work From Home Business Opportunity';
}

function normalizeStatus(raw: unknown): string {
  if (
    raw === 'New' ||
    raw === 'Contacted' ||
    raw === 'Interested' ||
    raw === 'Follow-up' ||
    raw === 'Converted' ||
    raw === 'Not Interested'
  ) {
    return raw;
  }
  if (raw === 'Closed') {
    return 'Converted';
  }
  return 'New';
}

function parseTimestamp(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') {
    const parsed = new Date(val);
    return Number.isNaN(parsed.getTime())
      ? new Date().toISOString()
      : parsed.toISOString();
  }
  if (typeof val === 'object' && val !== null) {
    const obj = val as { seconds?: number; _seconds?: number };
    const sec = obj.seconds ?? obj._seconds;
    if (typeof sec === 'number') {
      return new Date(sec * 1000).toISOString();
    }
  }
  return new Date().toISOString();
}

function decodeFirestoreValue(field: Record<string, unknown>): unknown {
  if ('stringValue' in field) return field.stringValue;
  if ('booleanValue' in field) return field.booleanValue;
  if ('timestampValue' in field) return field.timestampValue;
  if ('integerValue' in field) return Number(field.integerValue);
  if ('doubleValue' in field) return Number(field.doubleValue);
  return undefined;
}

async function fetchFromFirestoreRest(
  idToken: string,
): Promise<RawLeadInput[]> {
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (!fs.existsSync(configPath)) {
    throw new Error('firebase-applet-config.json not found in workspace root.');
  }
  const fbCfg = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
    projectId: string;
    firestoreDatabaseId?: string;
  };
  const databaseId = fbCfg.firestoreDatabaseId || '(default)';
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${fbCfg.projectId}/databases/${encodeURIComponent(databaseId)}/documents/leads?pageSize=300`;

  const results: RawLeadInput[] = [];
  let pageToken: string | undefined;

  do {
    const url = pageToken
      ? `${baseUrl}&pageToken=${encodeURIComponent(pageToken)}`
      : baseUrl;
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    });
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Firestore REST error (${res.status}): ${body}`);
    }
    const json = (await res.json()) as {
      documents?: Array<{
        name: string;
        fields?: Record<string, Record<string, unknown>>;
      }>;
      nextPageToken?: string;
    };

    for (const docItem of json.documents || []) {
      const id = docItem.name.split('/').pop() || '';
      const rawFields = docItem.fields || {};
      const mapped: Record<string, unknown> = { id };
      for (const [k, v] of Object.entries(rawFields)) {
        mapped[k] = decodeFirestoreValue(v);
      }
      results.push(mapped as unknown as RawLeadInput);
    }
    pageToken = json.nextPageToken;
  } while (pageToken);

  return results;
}

async function run() {
  const supabaseUrl = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    ''
  ).trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (!supabaseUrl || !serviceRoleKey) {
    console.error(
      'Missing SUPABASE_URL (or VITE_SUPABASE_URL) and/or SUPABASE_SERVICE_ROLE_KEY in environment.',
    );
    process.exit(1);
  }

  const fileArg = process.argv.find((a) => a.startsWith('--file='));
  const idToken = (process.env.FIREBASE_ID_TOKEN || '').trim();

  let rawLeads: RawLeadInput[] = [];
  if (fileArg) {
    const filePath = path.resolve(process.cwd(), fileArg.replace('--file=', ''));
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as
      | RawLeadInput[]
      | { leads: RawLeadInput[] };
    rawLeads = Array.isArray(parsed) ? parsed : parsed.leads || [];
  } else if (idToken) {
    rawLeads = await fetchFromFirestoreRest(idToken);
  } else {
    console.error(
      'Provide either --file=./firestore-leads.json or FIREBASE_ID_TOKEN="..." in env.',
    );
    process.exit(1);
  }

  console.log(`Loaded ${rawLeads.length} Firestore lead record(s).`);

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let validCount = 0;
  let skippedCount = 0;
  const rowsToInsert: Record<string, unknown>[] = [];

  for (const item of rawLeads) {
    const cleanName = String(item.name ?? item.fullName ?? '').trim();
    const cleanPhone = normalizePhone(item.phone ?? item.whatsappNumber);
    const interest = normalizeInterest(item.interest ?? item.interestType);
    const requiresAge =
      interest === 'Work From Home Business Opportunity' ||
      interest === 'Work From Home Opportunity' ||
      interest === 'Both';

    if (cleanName.length < 2 || !/^[6-9][0-9]{9}$/.test(cleanPhone)) {
      console.warn(
        `Skipping invalid record id=${item.id} (name="${cleanName}", phone="${cleanPhone}")`,
      );
      skippedCount += 1;
      continue;
    }

    const emailVal = item.email ? String(item.email).trim().slice(0, 150) : null;
    const cityVal = item.city ? String(item.city).trim().slice(0, 80) : null;
    const stateVal = item.state ? String(item.state).trim().slice(0, 80) : null;
    const msgVal = item.message
      ? String(item.message).trim().slice(0, 1000)
      : null;

    rowsToInsert.push({
      source_external_id: String(item.id),
      name: cleanName.slice(0, 100),
      phone: cleanPhone,
      email: emailVal || null,
      city: cityVal && cityVal.length >= 1 ? cityVal : null,
      state: stateVal || null,
      interest,
      message: msgVal || null,
      status: normalizeStatus(item.status ?? item.leadStatus),
      age_confirmed: requiresAge ? true : Boolean(item.ageConfirmed),
      consent: item.consent ?? true,
      created_at: parseTimestamp(item.createdAt ?? item.submittedAt),
      updated_at: parseTimestamp(
        item.updatedAt ?? item.createdAt ?? item.submittedAt,
      ),
    });
    validCount += 1;
  }

  if (rowsToInsert.length === 0) {
    console.log('No valid lead rows to migrate.');
    return;
  }

  const { error: upsertError } = await supabaseAdmin
    .from('leads')
    .upsert(rowsToInsert, {
      onConflict: 'source_external_id',
      ignoreDuplicates: true,
    });

  if (upsertError) {
    console.error('Supabase migration error:', upsertError.message);
    process.exit(1);
  }

  const { count, error: countError } = await supabaseAdmin
    .from('leads')
    .select('*', { count: 'exact', head: true })
    .not('source_external_id', 'is', null);

  if (countError) {
    console.warn('Could not verify migrated row count:', countError.message);
  } else {
    console.log(
      `Migration complete. Valid processed: ${validCount}, skipped: ${skippedCount}, total migrated rows in Supabase: ${count}.`,
    );
  }
}

void run();
