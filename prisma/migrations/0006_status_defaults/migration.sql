-- Default status list: Applied, Called for interview, Interviewed, Hired, Rejected, Waiting list, Withdrawn.
-- Admins manage the list afterwards. Existing records keep their history:
-- Screening -> Called for interview, Interviews -> Interviewed, Decision/Offer records move to Interviewed.

UPDATE "Stage" SET "name" = 'Called for interview'
  WHERE "name" = 'Screening'
    AND NOT EXISTS (SELECT 1 FROM "Stage" x WHERE x."templateId" = "Stage"."templateId" AND x."name" = 'Called for interview');
UPDATE "Stage" SET "name" = 'Interviewed'
  WHERE "name" = 'Interviews'
    AND NOT EXISTS (SELECT 1 FROM "Stage" x WHERE x."templateId" = "Stage"."templateId" AND x."name" = 'Interviewed');

UPDATE "Application" a SET "stageId" = t."id"
  FROM "Stage" old JOIN "Stage" t ON t."templateId" = old."templateId" AND t."name" = 'Interviewed'
  WHERE a."stageId" = old."id" AND old."name" IN ('Decision', 'Offer');
UPDATE "StageChange" c SET "toStageId" = t."id"
  FROM "Stage" old JOIN "Stage" t ON t."templateId" = old."templateId" AND t."name" = 'Interviewed'
  WHERE c."toStageId" = old."id" AND old."name" IN ('Decision', 'Offer');
UPDATE "StageChange" c SET "fromStageId" = t."id"
  FROM "Stage" old JOIN "Stage" t ON t."templateId" = old."templateId" AND t."name" = 'Interviewed'
  WHERE c."fromStageId" = old."id" AND old."name" IN ('Decision', 'Offer');
DELETE FROM "Stage" s WHERE s."name" IN ('Decision', 'Offer')
  AND NOT EXISTS (SELECT 1 FROM "Application" a WHERE a."stageId" = s."id")
  AND NOT EXISTS (SELECT 1 FROM "StageChange" c WHERE c."toStageId" = s."id" OR c."fromStageId" = s."id");

-- Reorder in two steps because (templateId, order) is unique.
UPDATE "Stage" SET "order" = "order" + 100;
UPDATE "Stage" SET "order" = CASE "name"
  WHEN 'Applied' THEN 1 WHEN 'Called for interview' THEN 2 WHEN 'Interviewed' THEN 3
  WHEN 'Hired' THEN 4 WHEN 'Rejected' THEN 5 WHEN 'Waiting list' THEN 6 WHEN 'Withdrawn' THEN 7
  ELSE "order" END
  WHERE "name" IN ('Applied', 'Called for interview', 'Interviewed', 'Hired', 'Rejected', 'Waiting list', 'Withdrawn');
