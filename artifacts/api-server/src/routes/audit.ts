import { Router } from "express";
import { desc, eq } from "drizzle-orm";
import { auditEventsTable, usersTable, db } from "@workspace/db";
import { requireAuth } from "../middlewares/auth";

const router = Router();

router.get("/audit-events", requireAuth, async (_req, res): Promise<void> => {
  const rows = await db
    .select({
      id: auditEventsTable.id,
      entityType: auditEventsTable.entityType,
      entityId: auditEventsTable.entityId,
      action: auditEventsTable.action,
      beforeData: auditEventsTable.beforeData,
      afterData: auditEventsTable.afterData,
      createdAt: auditEventsTable.createdAt,
      createdBy: auditEventsTable.createdBy,
      createdByName: usersTable.name,
    })
    .from(auditEventsTable)
    .leftJoin(usersTable, eq(auditEventsTable.createdBy, usersTable.id))
    .orderBy(desc(auditEventsTable.createdAt))
    .limit(300);

  res.json(
    rows.map((row) => ({
      ...row,
      createdAt: row.createdAt.toISOString(),
      createdByName: row.createdByName ?? null,
    })),
  );
});

export default router;
