import {expect,it} from "vitest";
import {buildAdminSecurityEmail} from "./security-email";
it("renders safe peer security copy and one canonical private inbox link",()=>{
 const result=buildAdminSecurityEmail({title:'Admin role changed <script>',summary:'An account changed & remains private.',actorLabel:'<img src=x>',occurredAt:'2026-10-16T04:00:00Z'});
 expect(result.html).not.toContain('<script>');expect(result.html).not.toContain('<img src=x>');expect(result.html).toContain('&lt;img src=x&gt;');expect(result.text).toContain('https://jnuits.org.bd/admin/notifications');
});
