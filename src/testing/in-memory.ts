// In-memory repositories for the domain and application unit tests (unit-test-instructions:
// "portas falsas em memória"). They mimic what the person can see under RLS: rows of the
// organizers where she has an active membership. Used only by tests.
import { randomUUID } from "node:crypto";
import type {
  UserProfileRecord,
  UserProfileRepository,
} from "@/account/infrastructure/user-profile-repository";
import type {
  CategoryRecord,
  CategoryRepository,
} from "@/categories/infrastructure/category-repository";
import type {
  TransactionRecord,
  TransactionRepository,
} from "@/ledger/infrastructure/transaction-repository";
import type { MembershipRepository } from "@/organizers/infrastructure/membership-repository";
import type {
  OrganizerKind,
  OrganizerRepository,
} from "@/organizers/infrastructure/organizer-repository";

interface StoredOrganizer {
  id: string;
  name: string;
  kind: OrganizerKind;
  personalOwnerId: string | null;
}

interface StoredMembership {
  id: string;
  organizerId: string;
  personId: string;
  role: "owner" | "member";
  status: "active" | "ended";
  joinedAt: Date;
  lastUsedAt: Date | null;
}

export interface InMemoryStore {
  profiles: UserProfileRecord[];
  organizers: StoredOrganizer[];
  memberships: StoredMembership[];
  categories: CategoryRecord[];
  transactions: TransactionRecord[];
  clock: number;
}

export function createInMemoryStore(): InMemoryStore {
  return {
    profiles: [],
    organizers: [],
    memberships: [],
    categories: [],
    transactions: [],
    clock: 0,
  };
}

export interface InMemoryRepositories {
  profiles: UserProfileRepository;
  organizers: OrganizerRepository;
  memberships: MembershipRepository;
  categories: CategoryRepository;
  transactions: TransactionRepository;
}

export function inMemoryRepositories(store: InMemoryStore, personId: string): InMemoryRepositories {
  const isMember = (organizerId: string) =>
    store.memberships.some(
      (m) => m.organizerId === organizerId && m.personId === personId && m.status === "active",
    );
  const tick = () => {
    store.clock += 1;
    return store.clock;
  };

  const profiles: UserProfileRepository = {
    async insertActivated(profile) {
      if (store.profiles.some((p) => p.personId === profile.personId)) return false;
      store.profiles.push({ ...profile, createdAt: profile.activatedAt });
      return true;
    },
    async findByPersonId(id) {
      return id === personId ? (store.profiles.find((p) => p.personId === id) ?? null) : null;
    },
  };

  const organizers: OrganizerRepository = {
    async createPersonal({ organizerId, ownerPersonId, name }) {
      if (store.organizers.some((o) => o.personalOwnerId === ownerPersonId)) {
        throw Object.assign(new Error("duplicate personal organizer"), { code: "23505" });
      }
      store.organizers.push({
        id: organizerId,
        name,
        kind: "personal",
        personalOwnerId: ownerPersonId,
      });
    },
    async findPersonalOf(id) {
      const found = store.organizers.find((o) => o.kind === "personal" && o.personalOwnerId === id);
      return found ? { organizerId: found.id, name: found.name, kind: found.kind } : null;
    },
    async listForPerson(id) {
      return store.memberships
        .filter((m) => m.personId === id && m.status === "active")
        .map((m) => {
          const o = store.organizers.find((org) => org.id === m.organizerId);
          return {
            organizerId: m.organizerId,
            name: o?.name ?? "",
            kind: o?.kind ?? "personal",
            activeMemberCount: store.memberships.filter(
              (x) => x.organizerId === m.organizerId && x.status === "active",
            ).length,
          };
        });
    },
  };

  const memberships: MembershipRepository = {
    async createOwner({ membershipId, organizerId, personId: owner }) {
      store.memberships.push({
        id: membershipId,
        organizerId,
        personId: owner,
        role: "owner",
        status: "active",
        joinedAt: new Date(tick()),
        lastUsedAt: null,
      });
    },
    async findActive(organizerId, id) {
      const m = store.memberships.find(
        (x) => x.organizerId === organizerId && x.personId === id && x.status === "active",
      );
      const o = store.organizers.find((org) => org.id === organizerId);
      return m && o
        ? { organizerId, membershipId: m.id, role: m.role, organizerKind: o.kind }
        : null;
    },
    async listActiveUsage(id) {
      return store.memberships
        .filter((m) => m.personId === id && m.status === "active")
        .map((m) => ({
          organizerId: m.organizerId,
          organizerKind: store.organizers.find((o) => o.id === m.organizerId)?.kind ?? "personal",
          lastUsedAt: m.lastUsedAt,
        }));
    },
    async touchLastUsed(organizerId, id) {
      const m = store.memberships.find(
        (x) => x.organizerId === organizerId && x.personId === id && x.status === "active",
      );
      if (!m) return false;
      m.lastUsedAt = new Date(tick());
      return true;
    },
  };

  // Stands for the unique index on the name without case and accents.
  const normalized = (name: string) =>
    name.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR");
  const defaultOrder = (a: CategoryRecord, b: CategoryRecord) =>
    a.sortOrder - b.sortOrder ||
    a.name.localeCompare(b.name, "pt-BR") ||
    a.categoryId.localeCompare(b.categoryId);
  // Stands for the category_update policy: members only, never the default "Outras".
  const updatable = (organizerId: string, categoryId: string) =>
    store.categories.find(
      (c) =>
        c.organizerId === organizerId &&
        c.categoryId === categoryId &&
        isMember(organizerId) &&
        !(c.isDefault && c.name === "Outras"),
    );

  const categories: CategoryRepository = {
    async insertDefaults(organizerId, list) {
      for (const item of list) {
        store.categories.push({
          categoryId: randomUUID(),
          organizerId,
          name: item.name,
          kind: item.kind,
          isDefault: true,
          sortOrder: item.sortOrder,
          archivedAt: null,
        });
      }
    },
    async findById(categoryId) {
      const c = store.categories.find((x) => x.categoryId === categoryId);
      return c && isMember(c.organizerId) ? c : null;
    },
    async findNames(organizerId, ids) {
      return store.categories.filter(
        (c) => c.organizerId === organizerId && ids.includes(c.categoryId),
      );
    },
    async listActive(organizerId, kind) {
      return store.categories
        .filter((c) => c.organizerId === organizerId && c.kind === kind && c.archivedAt === null)
        .sort(defaultOrder);
    },
    async listAll(organizerId) {
      return store.categories
        .filter((c) => c.organizerId === organizerId)
        .sort((a, b) => a.kind.localeCompare(b.kind) || defaultOrder(a, b));
    },
    async findByName(organizerId, kind, name, exceptCategoryId) {
      return (
        store.categories.find(
          (c) =>
            c.organizerId === organizerId &&
            c.kind === kind &&
            c.categoryId !== exceptCategoryId &&
            normalized(c.name) === normalized(name),
        ) ?? null
      );
    },
    async insert({ organizerId, kind, name }) {
      if (await categories.findByName(organizerId, kind, name)) return null;
      const positions = store.categories
        .filter((c) => c.organizerId === organizerId && c.kind === kind)
        .map((c) => c.sortOrder);
      const record: CategoryRecord = {
        categoryId: randomUUID(),
        organizerId,
        name,
        kind,
        isDefault: false,
        sortOrder: Math.max(-1, ...positions) + 1,
        archivedAt: null,
      };
      store.categories.push(record);
      return record;
    },
    async rename(organizerId, categoryId, name) {
      const found = updatable(organizerId, categoryId);
      if (!found) return "refused";
      if (await categories.findByName(organizerId, found.kind, name, categoryId)) {
        return "duplicate";
      }
      found.name = name;
      return "renamed";
    },
    async archive(organizerId, categoryId) {
      const found = updatable(organizerId, categoryId);
      if (found) found.archivedAt = new Date(tick());
      return found !== undefined;
    },
    async restore(organizerId, categoryId) {
      const found = updatable(organizerId, categoryId);
      if (found) found.archivedAt = null;
      return found !== undefined;
    },
    async deleteByOrganizer(organizerId) {
      const isOwner = store.memberships.some(
        (m) =>
          m.organizerId === organizerId &&
          m.personId === personId &&
          m.role === "owner" &&
          m.status === "active",
      );
      if (!isOwner) throw Object.assign(new Error("not an active owner"), { code: "42501" });
      store.categories = store.categories.filter((c) => c.organizerId !== organizerId);
    },
  };

  const transactions: TransactionRepository = {
    async insertIdempotent(input) {
      const clash = store.transactions.some(
        (t) =>
          t.authorMembershipId === input.authorMembershipId &&
          t.idempotencyKey === input.idempotencyKey,
      );
      if (clash) return null;
      const record: TransactionRecord = {
        ...input,
        description: null,
        createdAt: new Date(Date.UTC(2026, 0, 1) + tick()).toISOString(),
      };
      store.transactions.push(record);
      return record;
    },
    async findByIdempotencyKey(authorMembershipId, key) {
      return (
        store.transactions.find(
          (t) => t.authorMembershipId === authorMembershipId && t.idempotencyKey === key,
        ) ?? null
      );
    },
    async countByCategory({ organizerId, authorMembershipId, kind }) {
      const uses = new Map<string, number>();
      for (const t of store.transactions) {
        if (
          t.organizerId === organizerId &&
          t.authorMembershipId === authorMembershipId &&
          t.kind === kind
        ) {
          uses.set(t.categoryId, (uses.get(t.categoryId) ?? 0) + 1);
        }
      }
      return [...uses].map(([categoryId, total]) => ({ categoryId, uses: total }));
    },
    async listBetween({ organizerId, fromDate, toDate, position, limit }) {
      const key = (t: { occurredOn: string; createdAt: string; transactionId: string }) =>
        `${t.occurredOn}|${t.createdAt}|${t.transactionId}`;
      return store.transactions
        .filter(
          (t) => t.organizerId === organizerId && t.occurredOn >= fromDate && t.occurredOn < toDate,
        )
        .filter((t) => !position || key(t) < key(position))
        .sort((a, b) => (key(a) < key(b) ? 1 : -1))
        .slice(0, limit);
    },
  };

  return { profiles, organizers, memberships, categories, transactions };
}
