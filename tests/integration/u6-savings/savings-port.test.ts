import { afterAll } from "vitest";
import { closeDatabase } from "@/platform/db/client";
import { type PersonSession, withPersonTransaction } from "@/platform/db/person-transaction";
import { createSavingsPort } from "@/savings/application/savings-port";
import { savingsPortContract } from "@/savings/contracts/savings-port.contract";
import type { SavingsPortV1 } from "@/savings/contracts/savings-port.v1";
import { createSavingsRepository } from "@/savings/infrastructure/savings-repository";
import { adminSql, appServerSql } from "../support/db";
import { setWealthAs } from "../support/balance";
import { todaySp } from "../support/cards";
import { currentMonth, shiftMonth } from "../support/ledger";
import { arrangeNamedPerson } from "../support/organizers";
import { arrangeWealthFrom } from "../support/savings";

// Intent 261206, U6 (NFR8.12): the contract suite of SavingsPortV1 against the local database, so
// the repository, the restricted functions and Row Level Security answer as the in-memory doubles
// do. Each call opens the person's transaction, as the use cases do (path 1).
const admin = adminSql();
const appServer = appServerSql();

afterAll(async () => {
  await closeDatabase();
});

function portOver(session: PersonSession): SavingsPortV1 {
  const run = <T>(work: (port: SavingsPortV1) => Promise<T>) =>
    withPersonTransaction(session, (tx) =>
      work(createSavingsPort({ repository: createSavingsRepository(tx) })),
    );
  return {
    listMyBoxes: () => run((p) => p.listMyBoxes()),
    createBox: (name, initial) => run((p) => p.createBox(name, initial)),
    renameBox: (boxId, name) => run((p) => p.renameBox(boxId, name)),
    invest: (boxId, input) => run((p) => p.invest(boxId, input)),
    redeem: (boxId, input) => run((p) => p.redeem(boxId, input)),
    updateValue: (boxId, cents) => run((p) => p.updateValue(boxId, cents)),
    archiveBox: (boxId) => run((p) => p.archiveBox(boxId)),
    restoreBox: (boxId) => run((p) => p.restoreBox(boxId)),
    listBoxMovements: (boxId, cursor) => run((p) => p.listBoxMovements(boxId, cursor)),
    deleteMovement: (movementId) => run((p) => p.deleteMovement(movementId)),
    getMonthlyMovements: (from, to) => run((p) => p.getMonthlyMovements(from, to)),
    getBoxesTotal: () => run((p) => p.getBoxesTotal()),
  };
}

savingsPortContract("local database", async () => {
  const month = await currentMonth(admin);
  const startMonth = shiftMonth(month, -2);
  const [ana, rafa, bia] = await Promise.all([
    arrangeNamedPerson(appServer, admin, "s", "Ana"),
    arrangeNamedPerson(appServer, admin, "s", "Rafa"),
    arrangeNamedPerson(appServer, admin, "s", "Bia"),
  ]);
  await arrangeWealthFrom(admin, ana.id, startMonth, 100_000);
  await setWealthAs(appServer, rafa.id, 0);
  return {
    ana: portOver(ana),
    rafa: portOver(rafa),
    bia: portOver(bia),
    startMonth,
    today: await todaySp(admin),
  };
});
