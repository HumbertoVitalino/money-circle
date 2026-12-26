import { DrizzleQueryError } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import {
  DatabaseUnavailableError,
  isConnectionError,
  MissingIdentityError,
  ServerConfigurationError,
  sqlStateOf,
  toDataAccessError,
  unwrapDriverError,
} from "./errors";

describe("data access errors", () => {
  it.each(["ECONNREFUSED", "CONNECT_TIMEOUT", "08006", "57P01"])(
    "treats %s as the database being unavailable",
    (code) => {
      expect(isConnectionError({ code })).toBe(true);
      expect(toDataAccessError({ code })).toBeInstanceOf(DatabaseUnavailableError);
    },
  );

  it.each([{ code: "23505" }, { code: 42 }, null, "ECONNREFUSED", new Error("x")])(
    "keeps %j as it is",
    (error) => {
      expect(isConnectionError(error)).toBe(false);
      expect(toDataAccessError(error)).toBe(error);
    },
  );

  it("unwraps a DrizzleQueryError so its parameters do not travel further", () => {
    const driver = Object.assign(new Error("duplicate key"), { code: "23505" });
    const wrapped = new DrizzleQueryError("insert ...", ["secret"], driver);
    expect(unwrapDriverError(wrapped)).toBe(driver);
    expect(sqlStateOf(wrapped)).toBe("23505");
    expect(toDataAccessError(wrapped)).toBe(driver);
    expect(sqlStateOf("text")).toBeUndefined();
    const connection = new DrizzleQueryError(
      "select 1",
      [],
      Object.assign(new Error("reset"), { code: "ECONNRESET" }),
    );
    expect(toDataAccessError(connection)).toBeInstanceOf(DatabaseUnavailableError);
  });

  it("keeps the type name for the logger and no data in the message", () => {
    expect(new MissingIdentityError().name).toBe("MissingIdentityError");
    expect(new DatabaseUnavailableError().name).toBe("DatabaseUnavailableError");
    const config = new ServerConfigurationError("DATABASE_URL");
    expect(config.name).toBe("ServerConfigurationError");
    expect(config.message).toContain("DATABASE_URL");
    const unavailable = new DatabaseUnavailableError();
    expect(toDataAccessError(unavailable)).toBe(unavailable);
  });
});
