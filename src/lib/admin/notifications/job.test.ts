import {afterEach,beforeEach,expect,it,vi} from "vitest";
const m=vi.hoisted(()=>({request:vi.fn(),deliver:vi.fn(),candidates:vi.fn()}));
vi.mock("server-only",()=>({}));
vi.mock("./delivery-store",()=>({AdminDeliveryStore:class{request=m.request;candidates=m.candidates;},frozenSenderMatches:vi.fn(),inspectAdminEmailSuppression:vi.fn()}));
vi.mock("./delivery",()=>({deliverAdminNotifications:m.deliver}));
import {runAdminNotificationWork} from "./job";
const uid="9469b123-33aa-44ee-aaaa-222222222222";
beforeEach(()=>{
 vi.stubEnv("RESEND_FROM_EMAIL","JnUITS <no-reply@jnuits.org.bd>");vi.stubEnv("RESEND_REPLY_TO","no-reply@jnuits.org.bd");vi.stubEnv("RESEND_API_KEY","synthetic-key");
 vi.clearAllMocks();m.request.mockImplementation(async(name:string)=>name==="collect_admin_security_notices"?{read:1,created:2,backlog:false}:{enabled:false,notices:[],subjects:[],digestEnd:true});
 m.deliver.mockResolvedValue({attempted:0,accepted:0,suppressed:0,failed:0,uncertain:0,errors:[]});
});
afterEach(()=>vi.unstubAllEnvs());
it("sends security alerts only, even with existing monthly subscribers", async () => {
 const batch = {enabled:true, digestEnd:false, notices:[{id:uid,recipientUserId:uid,email:"fixture@local.invalid",title:"Admin role changed",summary:"An account changed.",actorLabel:"Fixture",occurredAt:"2026-10-16T04:00:00Z"}],subjects:[{userId:uid,email:"fixture@local.invalid"}]};
 m.request.mockImplementation(async name=>name==="collect_admin_security_notices"?{read:1,created:1,backlog:false}:name==="get_admin_notification_batch"?batch:uid);
 m.candidates.mockResolvedValue([]);
 m.deliver.mockImplementation(async(options,deps)=>{
  await deps.candidates(uid,options.maxSends);
  return {attempted:1,accepted:1,errors:[]};
 });
 const result=await runAdminNotificationWork({leaseId:uid,dryRun:false,now:new Date("2026-09-30T18:30:00Z"),deadline:new Date(Date.now()+20000)});
 expect(result).toMatchObject({sends:1,digests:0,backlog:false,errors:[]});
 expect(m.candidates.mock.calls).toEqual([[uid,10,"security"]]);
 expect(m.request.mock.calls.map(call=>call[0])).toEqual(["collect_admin_security_notices","get_admin_notification_batch","queue_admin_notice_email"]);
 expect(m.request.mock.calls[1][1].p_month).toBe("2026-10");
});
it("collects panel notices independently of optional email activation",async()=>{
 const result=await runAdminNotificationWork({leaseId:uid,dryRun:false,now:new Date(),deadline:new Date(Date.now()+20000)});
 expect(result.notices).toBe(2);expect(result.sends).toBe(0);expect(m.deliver).not.toHaveBeenCalled();
 expect(m.request).toHaveBeenCalledWith("collect_admin_security_notices",{p_limit:500,p_dry_run:false,p_lease_id:uid});
});
it("never sends or generates monthly mail from an operator dry run",async()=>{
 await runAdminNotificationWork({leaseId:uid,dryRun:true,now:new Date(),deadline:new Date(Date.now()+20000)});
 expect(m.request).toHaveBeenCalledTimes(1);expect(m.deliver).not.toHaveBeenCalled();
});
it("keeps unavailable private batch data explicit without leaking recipient details",async()=>{
 m.request.mockRejectedValue(new Error("recipient@private.invalid secret"));
 const result=await runAdminNotificationWork({leaseId:uid,dryRun:false,now:new Date(),deadline:new Date(Date.now()+20000)});
 expect(result.errors).toContain("notification_work_unavailable");expect(JSON.stringify(result)).not.toContain("private.invalid");
});
it("does no work once the existing job budget has expired",async()=>{
 await runAdminNotificationWork({leaseId:uid,dryRun:false,now:new Date(),deadline:new Date(0)});expect(m.request).not.toHaveBeenCalled();
});
