import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";
import { Button } from "@/components/ui/button";
import { getSessionContext } from "@/lib/auth/session-context";
import { toAuthSession } from "@/lib/auth/to-auth-session";
import { resolveDashboardAccess } from "@/lib/auth/dashboard-access";
import { connectMongo } from "@/lib/db/mongodb";
import { pilotEnabled } from "@/lib/operator-pilot/config";
import { getLinearRuntime } from "@/lib/linear/get-linear-runtime";
import { handleListClients } from "@/lib/clients/clients-api";
import { getClientService } from "@/lib/clients/get-client-service";
import { handleListProjectsForClient } from "@/lib/projects/projects-api";
import { getProjectService } from "@/lib/projects/get-project-service";
import { getPolicyGateService } from "@/lib/policy-gates/get-policy-gate-service";
import { handleListPolicyGates } from "@/lib/policy-gates/policy-gates-api";
import type { PolicyGate } from "@/lib/policy-gates/schemas";
import type { Project } from "@/lib/projects/schemas";

export const dynamic = "force-dynamic";

type DashboardProject = { project: Project; clientName: string };

const DashboardPage = async () => {
  const authSession = toAuthSession(await auth());
  const context = getSessionContext(authSession);
  const access = resolveDashboardAccess(context);

  if (access.status === "redirect") {
    redirect(access.to);
  }

  const [mongo, { syncLogs }, clientService, projectService, gateService] =
    await Promise.all([
      connectMongo(),
      getLinearRuntime(),
      getClientService(),
      getProjectService(),
      getPolicyGateService(),
    ]);
  const [recentSyncLogs, listedClients, listedGates] = await Promise.all([
    syncLogs.listByTenant(context!.tenantId, 10),
    handleListClients({ session: authSession, service: clientService }),
    handleListPolicyGates({
      session: authSession,
      service: gateService,
      pendingOnly: true,
    }),
  ]);
  const clients = listedClients.status === 200 ? listedClients.body : [];
  const projectsByClient = await Promise.all(
    clients.map(async (client) => {
      const listedProjects = await handleListProjectsForClient({
        session: authSession,
        service: projectService,
        clientId: client.id,
      });
      return listedProjects.status === 200
        ? listedProjects.body.map((project) => ({
            project,
            clientName: client.name,
          }))
        : [];
    }),
  );
  const projects = projectsByClient.flat();
  const pendingGates: PolicyGate[] =
    listedGates.status === 200 ? listedGates.body : [];

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col gap-8 px-6 py-10">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium uppercase tracking-[0.2em] text-teal-800">
            AgencyOS
          </p>
          <h1 className="mt-2 text-3xl font-semibold text-slate-900">
            Dashboard
          </h1>
          <p className="mt-2 text-slate-600">
            Operator shell. Open Clients for CRM, review policy gates, or chat
            with the Project Manager agent.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {pilotEnabled() && (
            <Link href="/dashboard/operator-pilot" className="inline-flex h-8 items-center rounded-lg border border-teal-800 px-2.5 text-sm font-medium text-teal-900 hover:bg-teal-50">
              Operator pilot
            </Link>
          )}
          <Link
            href="/dashboard/agents"
            className="inline-flex h-8 items-center rounded-lg border border-teal-800 px-2.5 text-sm font-medium text-teal-900 hover:bg-teal-50"
          >
            Agents
          </Link>
          <Link
            href="/dashboard/agents/project-manager"
            className="inline-flex h-8 items-center rounded-lg border border-teal-800 px-2.5 text-sm font-medium text-teal-900 hover:bg-teal-50"
          >
            Project Manager
          </Link>
          <Link
            href="/dashboard/evals"
            className="inline-flex h-8 items-center rounded-lg border border-teal-800 px-2.5 text-sm font-medium text-teal-900 hover:bg-teal-50"
          >
            Evals
          </Link>
          <Link
            href="/dashboard/policy-gates"
            className="inline-flex h-8 items-center rounded-lg border border-teal-800 px-2.5 text-sm font-medium text-teal-900 hover:bg-teal-50"
          >
            Policy gates
          </Link>
          <Link
            href="/dashboard/audit-log"
            className="inline-flex h-8 items-center rounded-lg border border-teal-800 px-2.5 text-sm font-medium text-teal-900 hover:bg-teal-50"
          >
            Audit log
          </Link>
          <Link
            href="/dashboard/connections"
            className="inline-flex h-8 items-center rounded-lg border border-teal-800 px-2.5 text-sm font-medium text-teal-900 hover:bg-teal-50"
          >
            Connections
          </Link>
          <Link
            href="/dashboard/clients"
            className="inline-flex h-8 items-center rounded-lg bg-teal-800 px-2.5 text-sm font-medium text-white hover:bg-teal-700"
          >
            Clients
          </Link>
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/" });
            }}
          >
            <Button type="submit" variant="outline">
              Sign out
            </Button>
          </form>
        </div>
      </header>

      <section className="grid gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm md:grid-cols-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-500">Role</p>
          <p className="mt-1 font-medium text-slate-900">{context!.role}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-500">
            Tenant
          </p>
          <p className="mt-1 font-medium text-slate-900 wrap-anywhere">{context!.tenantId}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-500">
            Mongo
          </p>
          <p className="mt-1 font-medium text-slate-900">
            {mongo.ready ? "ready" : "not ready"}
          </p>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-900">
              Projects ({projects.length})
            </h2>
            <Link
              href="/dashboard/clients"
              className="text-sm font-medium text-teal-800 underline"
            >
              All clients
            </Link>
          </div>
          {projects.length === 0 ? (
            <p className="mt-3 text-sm text-slate-600">No projects yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {projects.map(({ project, clientName }) => (
                <li key={project.id} className="py-3">
                  <Link
                    href={`/dashboard/projects/${encodeURIComponent(project.id)}`}
                    className="font-medium text-teal-800 hover:underline"
                  >
                    {project.name}
                  </Link>
                  <p className="mt-1 text-sm text-slate-600">
                    {clientName} · Budget {project.budget} · Spend {project.spend}
                  </p>
                  <p className="text-xs text-slate-500">
                    {project.timelineStart} → {project.timelineEnd}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-900">
              Pending approvals ({pendingGates.length})
            </h2>
            <Link
              href="/dashboard/policy-gates"
              className="text-sm font-medium text-teal-800 underline"
            >
              Approval queue
            </Link>
          </div>
          {pendingGates.length === 0 ? (
            <p className="mt-3 text-sm text-slate-600">
              No pending approvals.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {pendingGates.map((gate) => (
                <li key={gate.id} className="py-3">
                  <Link
                    href={`/dashboard/policy-gates?gateId=${encodeURIComponent(gate.id)}`}
                    className="font-medium text-teal-800 hover:underline"
                  >
                    {gate.actionType.replaceAll("_", " ")}
                  </Link>
                  <p className="mt-1 text-sm text-slate-600">
                    Requested by {gate.requestedBy}
                    {gate.projectId ? (
                      <>
                        {" · "}
                        <Link
                          href={`/dashboard/projects/${encodeURIComponent(gate.projectId)}`}
                          className="text-teal-800 underline"
                        >
                          Open project
                        </Link>
                      </>
                    ) : null}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">
          Linear sync log
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Status/assignee mirror outcomes. Scope and description stay
          AgencyOS-owned; rejected tracker edits appear here.
        </p>
        {recentSyncLogs.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">No sync events yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100">
            {recentSyncLogs.map((log) => (
              <li key={log.id} className="py-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium uppercase tracking-wide text-slate-700">
                    {log.outcome}
                  </span>
                  <span className="text-xs text-slate-500">{log.direction}</span>
                  <span className="text-xs text-slate-400">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="mt-1 text-slate-800 wrap-anywhere">{log.message}</p>
                {log.rejectedFields && log.rejectedFields.length > 0 ? (
                  <p className="mt-1 text-xs text-amber-800">
                    Rejected fields: {log.rejectedFields.join(", ")}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
};

export default DashboardPage;
