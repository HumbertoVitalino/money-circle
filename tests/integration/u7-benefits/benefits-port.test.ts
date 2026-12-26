import { afterAll } from "vitest";
import { createBenefitsPort } from "@/benefits/application/benefits-port";
import { benefitsPortContract } from "@/benefits/contracts/benefits-port.contract";
import type { BenefitsPortV1 } from "@/benefits/contracts/benefits-port.v1";
import { createBenefitRepository } from "@/benefits/infrastructure/benefit-repository";
import { closeDatabase } from "@/platform/db/client";
import { type PersonSession, withPersonTransaction } from "@/platform/db/person-transaction";
import { adminSql, appServerSql } from "../support/db";
import { todaySp } from "../support/cards";
import { arrangeNamedPerson } from "../support/organizers";

// Intent 261206, U7 (NFR8.12a): the contract suite of BenefitsPortV1 against the local database,
// so the repository, the restricted functions and Row Level Security answer as the in-memory
// doubles do. Each call opens the person's transaction, as the use cases do (path 1).
const admin = adminSql();
const appServer = appServerSql();

afterAll(async () => {
  await closeDatabase();
});

function portOver(session: PersonSession): BenefitsPortV1 {
  const run = <T>(work: (port: BenefitsPortV1) => Promise<T>) =>
    withPersonTransaction(session, (tx) =>
      work(createBenefitsPort({ repository: createBenefitRepository(tx) })),
    );
  return {
    listBenefits: () => run((p) => p.listBenefits()),
    createBenefit: (kind, name) => run((p) => p.createBenefit(kind, name)),
    renameBenefit: (id, name) => run((p) => p.renameBenefit(id, name)),
    archiveBenefit: (id) => run((p) => p.archiveBenefit(id)),
    restoreBenefit: (id) => run((p) => p.restoreBenefit(id)),
    recharge: (id, input) => run((p) => p.recharge(id, input)),
    listRecharges: (id, cursor) => run((p) => p.listRecharges(id, cursor)),
    deleteRecharge: (id) => run((p) => p.deleteRecharge(id)),
    getUsage: (id, month) => run((p) => p.getUsage(id, month)),
    isMyActiveBenefit: (id) => run((p) => p.isMyActiveBenefit(id)),
  };
}

benefitsPortContract("local database", async () => {
  const [ana, rafa] = await Promise.all([
    arrangeNamedPerson(appServer, admin, "b", "Ana"),
    arrangeNamedPerson(appServer, admin, "b", "Rafa"),
  ]);
  return { ana: portOver(ana), rafa: portOver(rafa), today: await todaySp(admin) };
});
