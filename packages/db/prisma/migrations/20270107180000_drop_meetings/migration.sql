-- deferred
-- No meeting provider remains: meetings, meeting calendars and shared meeting transcripts are removed.
-- A shared transcript was a view of its meeting row with no stored file, so its artifact goes too.
DROP TRIGGER IF EXISTS space_members_schedule_calendar_disconnect ON space_members;
DROP FUNCTION IF EXISTS schedule_departed_calendar_disconnect();
DELETE FROM "artifacts" WHERE "meetingSessionId" IS NOT NULL;
ALTER TABLE "artifacts" DROP COLUMN IF EXISTS "meetingSessionId";
DROP TABLE IF EXISTS "meeting_calendar_bookings";
DROP TABLE IF EXISTS "meeting_calendar_rules";
DROP TABLE IF EXISTS "meeting_calendar_connections";
DROP TABLE IF EXISTS "meeting_calendar_authorizations";
DROP TABLE IF EXISTS "meeting_allowance_uses";
DROP TABLE IF EXISTS "meeting_sessions";
