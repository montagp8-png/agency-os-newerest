import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { AuthSession } from "@/lib/auth/session-context";

vi.mock("@/auth", () => ({
  auth: vi.fn(async (): Promise<AuthSession> => ({
    user: { id: "user-operator", role: "agent-operator", tenantId: "tenant-default" },
  })),
  signOut: vi.fn(),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/db/mongodb", () => ({ connectMongo: async () => ({ ready: true }) }));
vi.mock("@/lib/linear/get-linear-runtime", () => ({
  getLinearRuntime: async () => ({ syncLogs: { listByTenant: async () => [] } }),
}));
vi.mock("@/lib/clients/clients-api", () => ({
  handleListClients: async () => ({ status: 200, body: [] }),
}));
vi.mock("@/lib/clients/get-client-service", () => ({
  getClientService: async () => ({}),
}));
vi.mock("@/lib/projects/projects-api", () => ({
  handleListProjectsForClient: async () => ({ status: 200, body: [] }),
}));
vi.mock("@/lib/projects/get-project-service", () => ({
  getProjectService: async () => ({}),
}));
vi.mock("@/lib/policy-gates/policy-gates-api", () => ({
  handleListPolicyGates: async () => ({ status: 200, body: [] }),
}));
vi.mock("@/lib/policy-gates/get-policy-gate-service", () => ({
  getPolicyGateService: async () => ({}),
}));

import DashboardPage from "../page";

describe("dashboard", () => {
  it("links to the audit log next to the other operator pages", async () => {
    const html = renderToStaticMarkup(await DashboardPage());

    expect(html).toMatch(/href="\/dashboard\/policy-gates"[^>]*>Policy gates<\/a><a[^>]*href="\/dashboard\/audit-log"[^>]*>Audit log<\/a>/);
  });
});
