-- The waiting list feature was removed. A status that used the Waiting list behaviour becomes a normal status
-- (admins can rename or remove it on the Statuses screen), and its role permission is dropped.
UPDATE "Stage" SET "kind" = 'ACTIVE' WHERE "kind" = 'WAITING';
DELETE FROM "RolePermission" WHERE "permission" = 'waiting.view';
