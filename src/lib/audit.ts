import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";

/** Append-only audit trail (FR-ADM-4). The DB blocks UPDATE and DELETE on this table. */
export async function audit(entry: {
  actorId?: string | null;
  action: string;
  targetType?: string;
  targetId?: string;
  meta?: Prisma.InputJsonValue;
}) {
  await db.auditLog.create({
    data: {
      actorId: entry.actorId ?? null,
      action: entry.action,
      targetType: entry.targetType,
      targetId: entry.targetId,
      meta: entry.meta,
    },
  });
}
