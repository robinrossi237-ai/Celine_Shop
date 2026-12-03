import { db, auditEventsTable } from "@workspace/db";

export type AuditPayload = {
  entityType: string;
  entityId?: number | null;
  action: string;
  beforeData?: unknown;
  afterData?: unknown;
  createdBy?: number | null;
};

export async function logAuditEvent(payload: AuditPayload) {
  await db.insert(auditEventsTable).values({
    entityType: payload.entityType,
    entityId: payload.entityId ?? null,
    action: payload.action,
    beforeData: payload.beforeData ?? null,
    afterData: payload.afterData ?? null,
    createdBy: payload.createdBy ?? null,
  });
}
