import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/auth";
import type { AuthSession } from "@/lib/auth/session-context";

const mocks = vi.hoisted(() => ({
  listClients: vi.fn(),
  listProjects: vi.fn(),
  listGates: vi.fn(),
  listLogs: vi.fn(),
}));

vi.mock("@/auth", () => ({ auth: vi.fn(), signOut: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((to: string) => {
    throw new Error(`redirect:${to}`);
  }),
}));
vi.mock("@/lib/db/mongodb", () => ({
  connectMongo: async () => ({ ready: true }),
}));
vi.mock("@/lib/linear/get-linear-runtime", () => ({
  getLinearRuntime: async () => ({
    syncLogs: { listByTenant: mocks.listLogs },
  }),
}));
vi.mock("@/lib/operator-pilot/config", () => ({ pilotEnabled: () => false }));
vi.mock("@/lib/clients/clients-api", () => ({
  handleListClients: mocks.listClients,
}));
vi.mock("@/lib/clients/get-client-service", () => ({
  getClientService: async () => ({}),
}));
vi.mock("@/lib/projects/projects-api", () => ({
  handleListProjectsForClient: mocks.listProjects,
}));
vi.mock("@/lib/projects/get-project-service", () => ({
  getProjectService: async () => ({}),
}));
vi.mock("@/lib/policy-gates/policy-gates-api", () => ({
  handleListPolicyGates: mocks.listGates,
}));
vi.mock("@/lib/policy-gates/get-policy-gate-service", () => ({
  getPolicyGateService: async () => ({}),
}));

import DashboardPage from "./page";

const tenantId = "tenant-default";
const operator: AuthSession = {
  user: { id: "user-operator", role: "agent-operator", tenantId },
};
const client = {
  id: "client-1",
  name: "Acme Co",
  tenantId,
  pipelineStage: "lead" as const,
  leadScore: 0,
  createdAt: "2026-01-01T00:00:00.000Z",
};
const project = {
  id: "project-1",
  tenantId,
  clientId: client.id,
  name: "Website rebuild",
  budget: 12000,
  spend: 250,
  depositTotal: 0,
  timelineStart: "2026-01-01",
  timelineEnd: "2026-03-01",
  createdAt: "2026-01-01T00:00:00.000Z",
};
const gate = {
  id: "gate-1",
  tenantId,
  actionType: "sow_send" as const,
  status: "pending" as const,
  payload: {},
  projectId: project.id,
  requestedBy: "agent-operator:user-1",
  correlationId: "correlation-1",
  effectRan: false,
  createdAt: "2026-01-01T00:00:00.000Z",
};

const signIn = (session: AuthSession | null) => {
  vi.mocked(auth as unknown as () => Promise<AuthSession | null>).mockResolvedValue(session);
};

const render = async () => renderToStaticMarkup(await DashboardPage());

describe("operator dashboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    signIn(operator);
    mocks.listLogs.mockResolvedValue([]);
    mocks.listClients.mockResolvedValue({ status: 200, body: [client] });
    mocks.listProjects.mockResolvedValue({ status: 200, body: [project] });
    mocks.listGates.mockResolvedValue({ status: 200, body: [gate] });
  });

  it("shows tenant projects and actionable pending approvals", async () => {
    const html = await render();

    expect(html).toContain("Projects (1)");
    expect(html).toContain("Website rebuild");
    expect(html).toContain("Acme Co · Budget 12000 · Spend 250");
    expect(html).toContain('href="/dashboard/projects/project-1"');
    expect(html).toContain("Pending approvals (1)");
    expect(html).toContain('href="/dashboard/policy-gates?gateId=gate-1"');
    expect(html).toContain("Requested by agent-operator:user-1");
    expect(html).toContain('href="/dashboard/policy-gates"');
    expect(mocks.listClients).toHaveBeenCalledWith({
      session: operator,
      service: {},
    });
    expect(mocks.listProjects).toHaveBeenCalledWith({
      session: operator,
      service: {},
      clientId: client.id,
    });
    expect(mocks.listGates).toHaveBeenCalledWith({
      session: operator,
      service: {},
      pendingOnly: true,
    });
  });

  it("shows empty states when there are no projects or pending approvals", async () => {
    mocks.listClients.mockResolvedValue({ status: 200, body: [] });
    mocks.listGates.mockResolvedValue({ status: 200, body: [] });

    const html = await render();

    expect(html).toContain("No projects yet.");
    expect(html).toContain("No pending approvals.");
  });

  it("redirects a visitor before reading dashboard data", async () => {
    signIn(null);

    await expect(render()).rejects.toThrow("redirect:/signin");
    expect(mocks.listClients).not.toHaveBeenCalled();
    expect(mocks.listProjects).not.toHaveBeenCalled();
    expect(mocks.listGates).not.toHaveBeenCalled();
  });
});
