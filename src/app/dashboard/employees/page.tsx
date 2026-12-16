export const dynamic = "force-dynamic";
import { getContext, rs } from "@/lib/app";
import { PageTitle, Field, Err, Ok, Empty } from "@/components/ui";
import { saveEmployee, deleteEmployee } from "../actions";
export default async function EmployeesPage({ searchParams }: { searchParams: Promise<any> }) {
  const ctx = await getContext(); const sp = await searchParams;
  const { data: emps } = await ctx.supabase.from("employees").select("*").eq("organization_id", ctx.orgId).is("deleted_at", null).order("full_name");
  const payroll = (emps ?? []).reduce((t: number, e: any) => t + (e.monthly_salary_paisa ?? 0), 0);
  return <><PageTitle title="Employees / HR" sub={`Monthly payroll total: ${rs(payroll)}`} />
    <Err msg={sp.error} /><Ok msg={sp.ok} />
    <div className="grid gap-4 lg:grid-cols-3">
      <section className="card h-fit"><h2 className="mb-3 font-semibold">Add employee</h2>
        <form action={saveEmployee} className="space-y-3">
          <Field label="Full name"><input name="full_name" required className="input" /></Field>
          <Field label="Position"><select name="position" className="input">
            {["Owner", "Branch Manager", "Cashier", "Waiter", "Chef", "Kitchen Staff", "Inventory Manager", "Delivery Rider", "Accountant"].map(p => <option key={p}>{p}</option>)}</select></Field>
          <Field label="Phone"><input name="phone" className="input" placeholder="03xx-xxxxxxx" /></Field>
          <Field label="Monthly salary (Rs)"><input name="salary" inputMode="decimal" className="input" placeholder="45000" /></Field>
          <Field label="Branch"><select name="branch_id" className="input">{ctx.branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
          <Field label="Hired on"><input name="hired_on" type="date" className="input" /></Field>
          <button className="btn w-full">Add employee</button>
        </form></section>
      <section className="card lg:col-span-2"><h2 className="mb-3 font-semibold">Staff ({emps?.length ?? 0})</h2>
        {!emps?.length ? <Empty text="No employees yet." /> :
        <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>Name</th><th>Position</th><th>Branch</th><th>Phone</th><th>Salary</th><th></th></tr></thead>
          <tbody>{emps.map((e: any) => <tr key={e.id}><td><b>{e.full_name}</b></td><td>{e.position ?? "—"}</td>
            <td>{ctx.branches.find((b: any) => b.id === e.branch_id)?.name ?? "—"}</td><td>{e.phone ?? "—"}</td>
            <td>{e.monthly_salary_paisa ? rs(e.monthly_salary_paisa) : "—"}</td>
            <td><form action={deleteEmployee}><input type="hidden" name="id" value={e.id} /><button className="btn-danger">Remove</button></form></td></tr>)}</tbody></table></div>}
      </section>
    </div></>;
}
