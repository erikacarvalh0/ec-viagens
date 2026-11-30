import { Prisma } from "@prisma/client";
import { notFound, redirect } from "next/navigation";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ExpectedError, ExternalServiceError, isPrismaError, logUnexpectedError } from "./errors";

function caught(fn: () => never): unknown {
  try {
    fn();
  } catch (error) {
    return error;
  }
}

function uniqueViolation() {
  return new Prisma.PrismaClientKnownRequestError("Unique constraint failed on whatsapp 11999990000", {
    code: "P2002",
    clientVersion: "test",
  });
}

describe("logUnexpectedError", () => {
  afterEach(() => vi.restoreAllMocks());

  it("logs unexpected errors with context but without the message", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);

    logUnexpectedError("profile.updateProfile", uniqueViolation());

    expect(log).toHaveBeenCalledOnce();
    const event = JSON.parse(String(log.mock.calls[0][0]));
    expect(event).toMatchObject({
      event: "unexpected_error",
      context: "profile.updateProfile",
      name: "PrismaClientKnownRequestError",
      code: "P2002",
    });
    expect(JSON.stringify(event)).not.toContain("11999990000");
  });

  it("logs the status and codes of external service errors", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);

    logUnexpectedError(
      "payments.issueCharge",
      new ExternalServiceError("Asaas rejected 529.982.247-25", { status: 400, codes: ["invalid_cpfCnpj"] }),
    );

    const event = JSON.parse(String(log.mock.calls[0][0]));
    expect(event).toMatchObject({
      name: "ExternalServiceError",
      details: { status: 400, codes: ["invalid_cpfCnpj"] },
    });
    expect(JSON.stringify(event)).not.toContain("529.982.247-25");
  });

  it("does not log expected errors", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);

    logUnexpectedError("trips.save", new ExpectedError("Forbidden"));

    expect(log).not.toHaveBeenCalled();
  });

  it("re-throws Next.js redirects and not-found signals", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const redirectError = caught(() => redirect("/login"));
    const notFoundError = caught(() => notFound());

    expect(() => logUnexpectedError("x", redirectError)).toThrow();
    expect(() => logUnexpectedError("x", notFoundError)).toThrow();
    expect(log).not.toHaveBeenCalled();
  });
});

describe("isPrismaError", () => {
  it("matches known request errors by code", () => {
    expect(isPrismaError(uniqueViolation(), "P2002")).toBe(true);
    expect(isPrismaError(uniqueViolation(), "P2025")).toBe(false);
    expect(isPrismaError(new Error("P2002"), "P2002")).toBe(false);
  });
});
