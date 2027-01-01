# Pre-reduction schema snapshot

Application baseline: 89c79142b89beb1bd1bf9a8e87d7255686646650
PostgreSQL 17.6, pg_dump 17.12, custom format, schema only, all schemas.
SHA-256 of schema.dump.age: ec202467405f04275e40e5c792760cf14de50fa03a53484c211b446484e4fa70

The archive includes definitions, grants, policies, triggers and extension declarations.
The public, private, auth and storage schemas contain 136 tables and 149 policies.
The live migration history had 123 entries. Extension-owned objects are recreated
by their extensions. Table contents, role passwords, provider settings and external
files require separate recovery. This archive is separate from the nightly backup job.

Use age 1.4 or later and the separately held schema recovery identity.
Verify the checksum, then inspect the archive in an isolated recovery environment:

    age -d -i /secure/schema-recovery.agekey schema.dump.age | pg_restore --list

The encrypted file was decrypted and compared byte for byte with the original
archive. The object list and generated SQL were inspected. A full restore was
not performed. Use an isolated compatible Supabase instance for restore testing.
