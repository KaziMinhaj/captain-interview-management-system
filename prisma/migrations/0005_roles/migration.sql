-- Move User.role from a fixed enum to editable roles with per-action permissions.
ALTER TABLE "User" ALTER COLUMN "role" TYPE TEXT USING "role"::text;
DROP TYPE "Role";

CREATE TABLE "Role" (
  "id" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "isSystem" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Role_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Role_key_key" ON "Role"("key");
CREATE UNIQUE INDEX "Role_name_key" ON "Role"("name");

CREATE TABLE "RolePermission" (
  "id" TEXT NOT NULL,
  "roleId" TEXT NOT NULL,
  "permission" TEXT NOT NULL,
  "scope" TEXT NOT NULL DEFAULT 'ALL',
  CONSTRAINT "RolePermission_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "RolePermission_roleId_permission_key" ON "RolePermission"("roleId", "permission");
ALTER TABLE "RolePermission" ADD CONSTRAINT "RolePermission_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "Role" ("id","key","name","description","isSystem") VALUES ('role_admin','ADMIN','Admin','Full access, including users, roles and lists.',true);
INSERT INTO "Role" ("id","key","name","description","isSystem") VALUES ('role_recruiter','RECRUITER','Recruiter','Adds and manages candidates and positions.',true);
INSERT INTO "Role" ("id","key","name","description","isSystem") VALUES ('role_hiring_manager','HIRING_MANAGER','Hiring manager','Sees candidates for the positions they manage.',true);
INSERT INTO "Role" ("id","key","name","description","isSystem") VALUES ('role_interviewer','INTERVIEWER','Interviewer','Sees only candidates assigned to them.',true);
INSERT INTO "RolePermission" ("id","roleId","permission","scope") VALUES ('role_admin_candidate.view','role_admin','candidate.view','ALL');
INSERT INTO "RolePermission" ("id","roleId","permission","scope") VALUES ('role_admin_candidate.create','role_admin','candidate.create','ALL');
INSERT INTO "RolePermission" ("id","roleId","permission","scope") VALUES ('role_admin_candidate.edit','role_admin','candidate.edit','ALL');
INSERT INTO "RolePermission" ("id","roleId","permission","scope") VALUES ('role_admin_candidate.export','role_admin','candidate.export','ALL');
INSERT INTO "RolePermission" ("id","roleId","permission","scope") VALUES ('role_admin_application.move','role_admin','application.move','ALL');
INSERT INTO "RolePermission" ("id","roleId","permission","scope") VALUES ('role_admin_remark.hide','role_admin','remark.hide','ALL');
INSERT INTO "RolePermission" ("id","roleId","permission","scope") VALUES ('role_admin_waiting.view','role_admin','waiting.view','ALL');
INSERT INTO "RolePermission" ("id","roleId","permission","scope") VALUES ('role_admin_job.view','role_admin','job.view','ALL');
INSERT INTO "RolePermission" ("id","roleId","permission","scope") VALUES ('role_admin_job.create','role_admin','job.create','ALL');
INSERT INTO "RolePermission" ("id","roleId","permission","scope") VALUES ('role_admin_job.edit','role_admin','job.edit','ALL');
INSERT INTO "RolePermission" ("id","roleId","permission","scope") VALUES ('role_admin_users.manage','role_admin','users.manage','ALL');
INSERT INTO "RolePermission" ("id","roleId","permission","scope") VALUES ('role_admin_roles.manage','role_admin','roles.manage','ALL');
INSERT INTO "RolePermission" ("id","roleId","permission","scope") VALUES ('role_admin_lists.manage','role_admin','lists.manage','ALL');
INSERT INTO "RolePermission" ("id","roleId","permission","scope") VALUES ('role_admin_audit.view','role_admin','audit.view','ALL');
INSERT INTO "RolePermission" ("id","roleId","permission","scope") VALUES ('role_recruiter_candidate.view','role_recruiter','candidate.view','ALL');
INSERT INTO "RolePermission" ("id","roleId","permission","scope") VALUES ('role_recruiter_candidate.create','role_recruiter','candidate.create','ALL');
INSERT INTO "RolePermission" ("id","roleId","permission","scope") VALUES ('role_recruiter_candidate.edit','role_recruiter','candidate.edit','ALL');
INSERT INTO "RolePermission" ("id","roleId","permission","scope") VALUES ('role_recruiter_candidate.export','role_recruiter','candidate.export','ALL');
INSERT INTO "RolePermission" ("id","roleId","permission","scope") VALUES ('role_recruiter_application.move','role_recruiter','application.move','ALL');
INSERT INTO "RolePermission" ("id","roleId","permission","scope") VALUES ('role_recruiter_waiting.view','role_recruiter','waiting.view','ALL');
INSERT INTO "RolePermission" ("id","roleId","permission","scope") VALUES ('role_recruiter_job.view','role_recruiter','job.view','ALL');
INSERT INTO "RolePermission" ("id","roleId","permission","scope") VALUES ('role_recruiter_job.create','role_recruiter','job.create','ALL');
INSERT INTO "RolePermission" ("id","roleId","permission","scope") VALUES ('role_recruiter_job.edit','role_recruiter','job.edit','ALL');
INSERT INTO "RolePermission" ("id","roleId","permission","scope") VALUES ('role_hiring_manager_candidate.view','role_hiring_manager','candidate.view','OWN');
INSERT INTO "RolePermission" ("id","roleId","permission","scope") VALUES ('role_hiring_manager_application.move','role_hiring_manager','application.move','OWN');
INSERT INTO "RolePermission" ("id","roleId","permission","scope") VALUES ('role_hiring_manager_job.edit','role_hiring_manager','job.edit','OWN');
INSERT INTO "RolePermission" ("id","roleId","permission","scope") VALUES ('role_interviewer_candidate.view','role_interviewer','candidate.view','OWN');

ALTER TABLE "User" ADD COLUMN "roleId" TEXT;
UPDATE "User" SET "roleId" = r."id" FROM "Role" r WHERE r."key" = "User"."role";
ALTER TABLE "User" ALTER COLUMN "roleId" SET NOT NULL;
ALTER TABLE "User" ADD CONSTRAINT "User_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "User" DROP COLUMN "role";
