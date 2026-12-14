import type { Priority, Status } from "@/lib/constants";

/**
 * Plain, database-independent shape of a complaint used by every analytics
 * function. Keeping the algorithms free of Prisma makes them easy to unit test.
 */
export type ComplaintRecord = {
  id: number;
  code: string;
  roomNumber: string;
  reportedAt: Date;
  resolvedAt: Date | null;
  status: Status;
  priority: Priority;
  categoryId: number;
  categoryName: string;
  departmentId: number | null;
  departmentName: string | null;
  assigneeId: number | null;
  description: string;
};

export type ResolutionTargets = Record<Priority, number>; // hours per priority
